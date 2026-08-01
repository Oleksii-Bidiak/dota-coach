import type { GameFocus, Report } from "@dotacoach/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createDb } from "../db";
import { reports } from "../db/schema";
import { loadEnvFiles } from "../env";
import { createPostgresReportStore } from "./postgresReportStore";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/**
 * The SQL the other adapters' tests cannot cover: jsonb predicates and ordering
 * are exactly where a typechecker is blind. Skipped when no database is around
 * (dev without Postgres); run it with `docker compose up -d && pnpm db:migrate`.
 */
describe.skipIf(databaseUrl === undefined)("createPostgresReportStore", () => {
  const db = createDb(databaseUrl!);
  const store = createPostgresReportStore(db);
  const STEAM_ID = 424_242;

  const focus: GameFocus = {
    text: "Die at most once before the 10:00 mark.",
    metricId: "laningDeaths",
    comparator: "<=",
    target: 1,
    insightId: "laning.deaths",
  };

  const makeReport = (overrides: Partial<Report> = {}): Report => ({
    matchId: 1,
    role: "pos1",
    bracket: "legend",
    narrative: "A report.",
    narrativeSource: "template",
    insights: [],
    ...overrides,
  });

  beforeEach(async () => {
    await db.delete(reports).where(eq(reports.steamAccountId, STEAM_ID));
  });

  afterAll(async () => {
    await db.delete(reports).where(eq(reports.steamAccountId, STEAM_ID));
  });

  it("round-trips a report and serves the newest row for a match", async () => {
    await store.insert(STEAM_ID, 100, makeReport({ narrative: "first" }));
    await store.insert(STEAM_ID, 100, makeReport({ narrative: "second" }));

    const latest = await store.getLatestForMatch(STEAM_ID, 100);
    expect((latest?.report as Report).narrative).toBe("second");
    expect(latest?.matchId).toBe(100);
  });

  it("tracks the focus from the most recent MATCH, not the most recent row", async () => {
    // The report for the newer match is written FIRST — ordering by insert time
    // would pick the wrong focus here.
    await store.insert(STEAM_ID, 200, makeReport({ matchId: 200, focus }));
    await store.insert(
      STEAM_ID,
      100,
      makeReport({
        matchId: 100,
        focus: { ...focus, text: "older", target: 9 },
      }),
    );

    const latest = await store.getLatestWithFocus(STEAM_ID);
    expect(latest?.matchId).toBe(200);
    expect(latest?.report.focus?.target).toBe(1);
  });

  it("only counts reports about EARLIER matches when beforeMatchId is set", async () => {
    await store.insert(STEAM_ID, 100, makeReport({ matchId: 100, focus }));
    await store.insert(STEAM_ID, 300, makeReport({ matchId: 300, focus }));

    expect((await store.getLatestWithFocus(STEAM_ID, 300))?.matchId).toBe(100);
    // Nothing precedes the earliest report.
    expect(await store.getLatestWithFocus(STEAM_ID, 100)).toBeUndefined();
  });

  it("ignores a report with no focus — including a literal JSON null", async () => {
    await store.insert(STEAM_ID, 100, makeReport({ matchId: 100, focus }));
    // `undefined` is dropped by JSON.stringify, so this is the shape a future
    // writer could actually persist. `-> 'focus' IS NOT NULL` would let it
    // through (jsonb null is not SQL NULL) and the focus lookup would break.
    await db.insert(reports).values({
      steamAccountId: STEAM_ID,
      matchId: 200,
      report: { ...makeReport({ matchId: 200 }), focus: null },
    });

    const latest = await store.getLatestWithFocus(STEAM_ID);
    expect(latest?.matchId).toBe(100);
  });
});
