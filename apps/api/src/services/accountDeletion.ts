import { count, eq, inArray, or } from "drizzle-orm";

import { accountCohort } from "../corpus/ingest";
import type { createDb } from "../db";
import {
  authHandoff,
  captureEntitlements,
  corpusLabels,
  events,
  focusSelections,
  ingestRuns,
  playerMatchSummaries,
  reports,
  roomReports,
  rooms,
  sessions,
} from "../db/schema";

/**
 * Account erasure (SPEC-0010). The schema has no foreign keys, so nothing
 * cascades and every table has to be named here: a table missing from this
 * module is personal data retained silently and forever.
 *
 * Who may call this is ADR-0009's question, not this module's — it is
 * operator-only until Steam OpenID verifies identity, because the erasure is
 * irreversible and a session today proves only that someone typed an account
 * id.
 */

/** Row counts per table, always including zeros — a zero is a fact, a missing key is a bug. */
export interface DeletionCounts {
  reports: number;
  roomReports: number;
  rooms: number;
  focusSelections: number;
  playerMatchSummaries: number;
  events: number;
  corpusLabels: number;
  ingestRuns: number;
  captureEntitlements: number;
  authHandoff: number;
  sessions: number;
}

export interface DeletionReport {
  steamAccountId: number;
  /** True when nothing was written — the counts are what WOULD have gone. */
  dryRun: boolean;
  deleted: DeletionCounts;
}

/**
 * The tables an erasure clears, in deletion order. Exported so a test can hold
 * it against the live schema: adding a table with a `steam_account_id` and
 * forgetting the deletion then fails a test instead of leaking quietly.
 *
 * `matches` is deliberately absent. A match row is one public game containing
 * nine other players who did not ask to be deleted, and it is a shared vendor
 * cache — erasing it would destroy other people's data to satisfy one person's
 * request. `docs/PRIVACY.md` says so out loud rather than implying otherwise.
 */
export const DELETED_TABLES = [
  "reports",
  // Attachments first, then the rooms they point at (SPEC-0073). Erasure
  // covers BOTH directions: rows this account attached to anyone's room, and
  // every attachment inside rooms this account created — a deleted creator's
  // room dies whole, it does not linger holding other people's layers.
  "room_reports",
  "rooms",
  // Goals the player set for themselves (SPEC-0017) — as personal as a report.
  "focus_selections",
  "player_match_summaries",
  "events",
  "corpus_labels",
  // Its cohort can be "account:<steam32>" — the same account-in-a-value shape
  // as corpus_labels. Caught by the manifest test on the day the table was
  // added, which is the only reason it is here.
  "ingest_runs",
  // What someone is subscribed to and until when (SPEC-0036) is squarely their
  // data. Erasing the row also ends the capture promise, which is correct: an
  // account that no longer exists must not keep costing vendor calls.
  "capture_entitlements",
  // An unspent sign-in code carries the account it would hand over; leaving
  // one behind would also leave a usable way back into a deleted account.
  "auth_handoff",
  "sessions",
] as const;

/** Tables that legitimately keep account data because it is not only ours to delete. */
export const RETAINED_TABLES = [
  // Only a nonce string Steam chose and when we saw it — no account, by
  // design, so replay protection survives an erasure.
  "openid_nonces",
  "matches",
  // Same reasoning as `matches`, same key (SPEC-0026): one public game's
  // playback for all ten players, no steam_account_id column of ours.
  "match_playback",
  // "This match id answered empty on this date" (SPEC-0036) — a fact about a
  // public match and our vendor, keyed the same way, about nobody.
  "playback_capture_attempts",
  // Our own parse of one public game's replay (SPEC-0037), keyed by match and
  // carrying all ten players — the same call as `match_playback`, for the same
  // reason: erasing it would destroy nine other people's data.
  "match_replay_derived",
  // Episode facts recomputed from the two rows above (SPEC-0068): keyed by
  // match, all ten players, no account column — the same call as its sources.
  "match_episode_facts",
  // "This match's replay was already 502 on this date" (SPEC-0037). A fact
  // about a public match and Valve's CDN, about nobody.
  "replay_acquisition_attempts",
  // "This match's replay was served from CDN host N" (SPEC-0052). A fact about
  // a public match and Valve's infrastructure — a host number, no account.
  "replay_reach_observations",
  "benchmarks",
  "vendor_call_counters",
] as const;

/**
 * Erases one account. Everything happens in a single transaction: a partial
 * deletion is the one outcome that must be impossible, because it leaves a
 * person half-erased with no record of which half.
 *
 * Counting and deleting both run inside that transaction, so a dry run's
 * numbers are exactly the numbers a real run would have deleted.
 */
export async function deleteAccount(
  db: ReturnType<typeof createDb>,
  steamAccountId: number,
  options: { dryRun?: boolean } = {},
): Promise<DeletionReport> {
  // Deleting by default would make a forgotten flag catastrophic rather than
  // merely annoying.
  const dryRun = options.dryRun ?? true;

  // The steam32 lives inside the cohort VALUE, not in a column, and the match
  // is exact: a LIKE 'account:22%' would take account 222 with it.
  const cohort = accountCohort(steamAccountId);

  const deleted = await db.transaction(async (tx) => {
    const reportRows = await tx
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.steamAccountId, steamAccountId));
    // Both directions (SPEC-0073): the account's own attachments anywhere,
    // plus every attachment inside rooms the account created.
    const ownRoomIds = tx
      .select({ id: rooms.id })
      .from(rooms)
      .where(eq(rooms.steamAccountId, steamAccountId));
    const roomReportsWhere = or(
      eq(roomReports.steamAccountId, steamAccountId),
      inArray(roomReports.roomId, ownRoomIds),
    );
    const roomReportRows = await tx
      .select({ value: count() })
      .from(roomReports)
      .where(roomReportsWhere);
    const roomRows = await tx
      .select({ value: count() })
      .from(rooms)
      .where(eq(rooms.steamAccountId, steamAccountId));
    const focusRows = await tx
      .select({ value: count() })
      .from(focusSelections)
      .where(eq(focusSelections.steamAccountId, steamAccountId));
    const summaryRows = await tx
      .select({ value: count() })
      .from(playerMatchSummaries)
      .where(eq(playerMatchSummaries.steamAccountId, steamAccountId));
    const eventRows = await tx
      .select({ value: count() })
      .from(events)
      .where(eq(events.steamAccountId, steamAccountId));
    const labelRows = await tx
      .select({ value: count() })
      .from(corpusLabels)
      .where(eq(corpusLabels.cohort, cohort));
    const runRows = await tx
      .select({ value: count() })
      .from(ingestRuns)
      .where(eq(ingestRuns.cohort, cohort));
    const entitlementRows = await tx
      .select({ value: count() })
      .from(captureEntitlements)
      .where(eq(captureEntitlements.steamAccountId, steamAccountId));
    const handoffRows = await tx
      .select({ value: count() })
      .from(authHandoff)
      .where(eq(authHandoff.steamAccountId, steamAccountId));
    const sessionRows = await tx
      .select({ value: count() })
      .from(sessions)
      .where(eq(sessions.steamAccountId, steamAccountId));

    if (!dryRun) {
      await tx
        .delete(reports)
        .where(eq(reports.steamAccountId, steamAccountId));
      // room_reports before rooms: the attachment filter reads the rooms rows.
      await tx.delete(roomReports).where(roomReportsWhere);
      await tx.delete(rooms).where(eq(rooms.steamAccountId, steamAccountId));
      await tx
        .delete(focusSelections)
        .where(eq(focusSelections.steamAccountId, steamAccountId));
      await tx
        .delete(playerMatchSummaries)
        .where(eq(playerMatchSummaries.steamAccountId, steamAccountId));
      await tx.delete(events).where(eq(events.steamAccountId, steamAccountId));
      await tx.delete(corpusLabels).where(eq(corpusLabels.cohort, cohort));
      await tx.delete(ingestRuns).where(eq(ingestRuns.cohort, cohort));
      await tx
        .delete(captureEntitlements)
        .where(eq(captureEntitlements.steamAccountId, steamAccountId));
      await tx
        .delete(authHandoff)
        .where(eq(authHandoff.steamAccountId, steamAccountId));
      // Last: this is also the token revocation the app has never had, and
      // cutting the caller's own session before the rest commits would 401 a
      // run that is still in progress.
      await tx
        .delete(sessions)
        .where(eq(sessions.steamAccountId, steamAccountId));
    }

    return {
      reports: reportRows[0]?.value ?? 0,
      roomReports: roomReportRows[0]?.value ?? 0,
      rooms: roomRows[0]?.value ?? 0,
      focusSelections: focusRows[0]?.value ?? 0,
      playerMatchSummaries: summaryRows[0]?.value ?? 0,
      events: eventRows[0]?.value ?? 0,
      corpusLabels: labelRows[0]?.value ?? 0,
      ingestRuns: runRows[0]?.value ?? 0,
      captureEntitlements: entitlementRows[0]?.value ?? 0,
      authHandoff: handoffRows[0]?.value ?? 0,
      sessions: sessionRows[0]?.value ?? 0,
    } satisfies DeletionCounts;
  });

  return { steamAccountId, dryRun, deleted };
}
