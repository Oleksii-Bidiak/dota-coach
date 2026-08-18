import { count, eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import {
  captureEntitlements,
  corpusLabels,
  events,
  focusSelections,
  ingestRuns,
  matches,
  playerMatchSummaries,
  reports,
  roomReports,
  rooms,
  sessions,
} from "../db/schema";
import { loadEnvFiles } from "../env";
import { deleteAccount } from "./accountDeletion";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The erasure itself, against a real database. Everything that can go wrong
 * here is invisible to a typechecker: a WHERE that matches too much, a table
 * quietly missed, a neighbour's rows taken along.
 *
 * Skipped without a database — and CI has no Postgres service yet, so this
 * suite is exactly the one that must be run locally with `DATABASE_URL` set
 * before touching deletion code (docs/RUNBOOK.md).
 */
describe.skipIf(databaseUrl === undefined)("deleteAccount", () => {
  const db = createDb(databaseUrl!);
  // Fixed, absurd ids so a mistaken run cannot touch the founder's dev data.
  const TARGET = 990_000_001;
  const NEIGHBOUR = 990_000_002;
  // Shares the '990000001' prefix: proves the cohort match is exact.
  const PREFIXED = 990_000_0011;
  const MATCH_ID = 990_000_000_001;

  const cachedMatches = async (): Promise<number> => {
    const rows = await db.select({ value: count() }).from(matches);
    return rows[0]?.value ?? 0;
  };

  async function seed(steamAccountId: number): Promise<void> {
    await db.insert(reports).values({
      steamAccountId,
      matchId: MATCH_ID,
      report: { matchId: MATCH_ID },
    });
    await db.insert(playerMatchSummaries).values({
      steamAccountId,
      matchId: MATCH_ID,
      raw: { id: MATCH_ID },
    });
    await db.insert(events).values({
      steamAccountId,
      type: "feedback_submitted",
      payload: { text: "щось особисте" },
    });
    await db
      .insert(corpusLabels)
      .values({ matchId: MATCH_ID, cohort: `account:${steamAccountId}` })
      .onConflictDoNothing();
    await db
      .insert(ingestRuns)
      .values({ cohort: `account:${steamAccountId}`, status: "done" });
    await db.insert(focusSelections).values({
      steamAccountId,
      focus: { text: "g", metricId: "deaths", comparator: "<=", target: 6 },
    });
    await db
      .insert(captureEntitlements)
      .values({
        steamAccountId,
        plan: "comp",
        activeUntil: new Date("2027-01-01T00:00:00Z"),
      })
      .onConflictDoNothing();
    await db
      .insert(sessions)
      .values({ token: `tok-${steamAccountId}`, steamAccountId });
    // A room the account created, with their own report attached (SPEC-0073 —
    // creating a room IS the creator's opt-in).
    const roomRow = await db
      .insert(rooms)
      .values({
        token: `room-tok-${steamAccountId}`,
        matchId: MATCH_ID,
        steamAccountId,
      })
      .returning({ id: rooms.id });
    await db
      .insert(roomReports)
      .values({ roomId: roomRow[0]!.id, steamAccountId });
  }

  async function wipe(): Promise<void> {
    const ids = [TARGET, NEIGHBOUR, PREFIXED];
    // Attachments first (by account AND by room), then the rooms themselves.
    await db
      .delete(roomReports)
      .where(inArray(roomReports.steamAccountId, ids));
    await db
      .delete(roomReports)
      .where(
        inArray(
          roomReports.roomId,
          db
            .select({ id: rooms.id })
            .from(rooms)
            .where(inArray(rooms.steamAccountId, ids)),
        ),
      );
    await db.delete(rooms).where(inArray(rooms.steamAccountId, ids));
    for (const id of [TARGET, NEIGHBOUR, PREFIXED]) {
      await db.delete(reports).where(eq(reports.steamAccountId, id));
      await db
        .delete(playerMatchSummaries)
        .where(eq(playerMatchSummaries.steamAccountId, id));
      await db.delete(events).where(eq(events.steamAccountId, id));
      await db
        .delete(corpusLabels)
        .where(eq(corpusLabels.cohort, `account:${id}`));
      await db.delete(ingestRuns).where(eq(ingestRuns.cohort, `account:${id}`));
      await db
        .delete(focusSelections)
        .where(eq(focusSelections.steamAccountId, id));
      await db
        .delete(captureEntitlements)
        .where(eq(captureEntitlements.steamAccountId, id));
      await db.delete(sessions).where(eq(sessions.steamAccountId, id));
    }
    await db.delete(matches).where(eq(matches.matchId, MATCH_ID));
  }

  beforeEach(async () => {
    await wipe();
    // A shared vendor-cache row that must survive: nine other players live in
    // this payload and none of them asked to be deleted.
    await db
      .insert(matches)
      .values({ matchId: MATCH_ID, raw: { id: MATCH_ID } })
      .onConflictDoNothing();
  });

  afterAll(async () => {
    await wipe();
    await db.$client.end();
  });

  it("erases every personal table and reports what it removed", async () => {
    await seed(TARGET);
    // Both room directions (SPEC-0073): a neighbour's layer inside TARGET's
    // room dies with the room, and TARGET's layer inside a neighbour's room is
    // detached — while the neighbour's room itself survives.
    const targetRoom = await db
      .select({ id: rooms.id })
      .from(rooms)
      .where(eq(rooms.steamAccountId, TARGET));
    await db
      .insert(roomReports)
      .values({ roomId: targetRoom[0]!.id, steamAccountId: NEIGHBOUR });
    const neighbourRoom = await db
      .insert(rooms)
      .values({
        token: `room-tok-${NEIGHBOUR}-solo`,
        matchId: MATCH_ID,
        steamAccountId: NEIGHBOUR,
      })
      .returning({ id: rooms.id });
    await db
      .insert(roomReports)
      .values({ roomId: neighbourRoom[0]!.id, steamAccountId: TARGET });

    const report = await deleteAccount(db, TARGET, { dryRun: false });

    expect(report.dryRun).toBe(false);
    expect(report.deleted).toEqual({
      reports: 1,
      roomReports: 3,
      rooms: 1,
      focusSelections: 1,
      playerMatchSummaries: 1,
      events: 1,
      corpusLabels: 1,
      ingestRuns: 1,
      captureEntitlements: 1,
      authHandoff: 0,
      sessions: 1,
    });
    const left = await db
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.steamAccountId, TARGET));
    expect(left[0]?.value).toBe(0);
    // The neighbour's room outlives TARGET's erasure; only TARGET's layer left it.
    const neighbourRooms = await db
      .select({ value: count() })
      .from(rooms)
      .where(eq(rooms.steamAccountId, NEIGHBOUR));
    expect(neighbourRooms[0]?.value).toBe(1);
    const neighbourAttachments = await db
      .select({ value: count() })
      .from(roomReports)
      .where(eq(roomReports.roomId, neighbourRoom[0]!.id));
    expect(neighbourAttachments[0]?.value).toBe(0);
  });

  it("leaves the shared match cache alone", async () => {
    await seed(TARGET);
    const before = await cachedMatches();

    await deleteAccount(db, TARGET, { dryRun: false });

    expect(await cachedMatches()).toBe(before);
  });

  it("does not touch another account's rows", async () => {
    await seed(TARGET);
    await seed(NEIGHBOUR);

    await deleteAccount(db, TARGET, { dryRun: false });

    const neighbour = await deleteAccount(db, NEIGHBOUR, { dryRun: true });
    expect(neighbour.deleted).toEqual({
      reports: 1,
      roomReports: 1,
      rooms: 1,
      focusSelections: 1,
      playerMatchSummaries: 1,
      events: 1,
      corpusLabels: 1,
      ingestRuns: 1,
      captureEntitlements: 1,
      authHandoff: 0,
      sessions: 1,
    });
  });

  it("matches the corpus cohort exactly, never as a prefix", async () => {
    // 'account:9900000011' starts with 'account:990000001'. A LIKE would eat it.
    await db
      .insert(corpusLabels)
      .values({ matchId: MATCH_ID, cohort: `account:${PREFIXED}` })
      .onConflictDoNothing();
    await seed(TARGET);

    await deleteAccount(db, TARGET, { dryRun: false });

    const survivors = await db
      .select({ value: count() })
      .from(corpusLabels)
      .where(eq(corpusLabels.cohort, `account:${PREFIXED}`));
    expect(survivors[0]?.value).toBe(1);
  });

  it("a dry run deletes nothing and still reports the real numbers", async () => {
    await seed(TARGET);

    const dry = await deleteAccount(db, TARGET);

    expect(dry.dryRun).toBe(true);
    expect(dry.deleted.reports).toBe(1);
    const still = await db
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.steamAccountId, TARGET));
    expect(still[0]?.value).toBe(1);
  });

  it("succeeds with all zeros for an account that has no data", async () => {
    const report = await deleteAccount(db, TARGET, { dryRun: false });
    expect(report.deleted).toEqual({
      reports: 0,
      roomReports: 0,
      rooms: 0,
      focusSelections: 0,
      playerMatchSummaries: 0,
      events: 0,
      corpusLabels: 0,
      ingestRuns: 0,
      captureEntitlements: 0,
      authHandoff: 0,
      sessions: 0,
    });
  });

  it("is idempotent — a second run is a no-op, not an error", async () => {
    await seed(TARGET);
    await deleteAccount(db, TARGET, { dryRun: false });

    const again = await deleteAccount(db, TARGET, { dryRun: false });

    expect(again.deleted.sessions).toBe(0);
  });
});
