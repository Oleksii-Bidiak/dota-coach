import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { createDb } from "../db";
import {
  corpusLabels,
  matchReplayDerived,
  matches,
  replayAcquisitionAttempts,
  replayReachObservations,
} from "../db/schema";
import { assertDerivedShape } from "./readDerivedPlayback";
import { PARSER_VERSION } from "./replayParse";
import type { ReplayAttemptStatus, ReplayStore } from "./replayStore";

/**
 * The single definition of "parsed", so nothing can hold a second opinion.
 *
 * Exported because SPEC-0052's reach report needs the SAME answer the planner
 * gives: if the report counted a row the planner would still queue, the reach
 * rate would describe a coverage we do not have — which is exactly the split
 * ADR-0019 gate 1 exists to prevent. The comment inside `hasDerived` says this
 * predicate WILL be extended when the next stream lands, so leaving two copies
 * of it was a drift with a date on it rather than ordinary duplication.
 */
export const derivedIsComplete = () =>
  sql`${matchReplayDerived.raw} ?| array['creepDeaths','creepDeathsUnavailable']`;

/** Postgres adapter for the replay acquisition store (SPEC-0037). */
export function createPostgresReplayStore(
  db: ReturnType<typeof createDb>,
): ReplayStore {
  return {
    async listCandidates(cohort, sinceEpochSeconds) {
      // `startDateTime` lives inside the cached raw payload (epoch seconds),
      // exactly as the playback candidate query reads it. A row without the
      // field fails the comparison and is simply not a candidate.
      const rows = await db
        .select({ matchId: corpusLabels.matchId })
        .from(corpusLabels)
        .innerJoin(matches, eq(corpusLabels.matchId, matches.matchId))
        .where(
          and(
            eq(corpusLabels.cohort, cohort),
            sql`(${matches.raw}->>'startDateTime')::bigint >= ${sinceEpochSeconds}`,
          ),
        )
        // Oldest first — the match nearest the retention edge is the one a
        // stopped run loses forever, and a replay cannot be re-requested.
        .orderBy(
          asc(sql`(${matches.raw}->>'startDateTime')::bigint`),
          asc(corpusLabels.matchId),
        );
      return rows.map((row) => row.matchId);
    },

    async hasDerived(matchIds) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: matchReplayDerived.matchId })
        .from(matchReplayDerived)
        .where(
          and(
            inArray(matchReplayDerived.matchId, matchIds),
            // "Parsed" means parsed by a parser that produced everything today's
            // one does. The 149 rows banked before SPEC-0037 §F carry positions
            // and no creep deaths, and treating them as done would make the
            // decode table impossible to build on the very corpus it needs —
            // while their replays are still inside the retention window.
            // The key check, not a version column, because it says the true
            // thing directly; the next stream added will extend this predicate.
            //
            // `creepDeathsUnavailable` counts as done: the parser DID look and
            // recorded why it withheld the stream. Without this arm such a
            // match would be re-downloaded every week forever, which is a
            // 56 MB tax for an answer that will not change until the parser
            // itself does.
            //
            // Which is exactly what happened once already: the parser learned
            // hero-owned units and the two withheld matches had to be
            // re-queued by hand. The recipe is in the RUNBOOK — drop the key,
            // keep the positions, let the planner see an unfinished row.
            derivedIsComplete(),
          ),
        );
      return new Set(rows.map((row) => row.matchId));
    },

    async lastAttempts(matchIds) {
      if (matchIds.length === 0) {
        return new Map<number, ReplayAttemptStatus>();
      }
      const rows = await db
        .select({
          matchId: replayAcquisitionAttempts.matchId,
          status: replayAcquisitionAttempts.status,
        })
        .from(replayAcquisitionAttempts)
        .where(inArray(replayAcquisitionAttempts.matchId, matchIds));
      return new Map(
        rows.map((row) => [row.matchId, row.status as ReplayAttemptStatus]),
      );
    },

    async putDerived(matchId, raw) {
      // Checked BEFORE the insert, not on read. `ReplayParser.parse` returns
      // `unknown` and this port takes `unknown`, so until now a parser
      // regression banked silently into a corpus whose replays expire — and
      // surfaced one report at a time, long after re-acquisition stopped being
      // possible. A throw here becomes a failed attempt that KEEPS the `.dem`.
      assertDerivedShape(raw, matchId);
      await db
        .insert(matchReplayDerived)
        .values({ matchId, raw, parserVersion: PARSER_VERSION })
        // Last write wins, changed from first-write-wins by SPEC-0037 §F. The
        // old rule rested on "re-parsing cannot happen anyway, the .dem is gone
        // by then", which §F made false by re-downloading. ADR-0006's
        // store-once rule governs VENDOR payloads, which are immutable facts;
        // this row is a function of a replay and OUR parser, and the parser
        // improved. Overwriting only ever happens after a parse succeeded, so a
        // failed re-acquisition leaves the older row intact.
        .onConflictDoUpdate({
          target: matchReplayDerived.matchId,
          // `fetchedAt` too, and it was forgotten here exactly as
          // `refetchCorpusV2` once forgot it on `matches`: a column named "when
          // this was fetched" that silently keeps the FIRST insert's timestamp
          // through every overwrite is not a stale value, it is a false one.
          // Caught on the 2026-08-08 re-parse, where freshly rewritten rows
          // still read two days old and the run looked stalled.
          set: { raw, parserVersion: PARSER_VERSION, fetchedAt: new Date() },
        });
    },

    async getDerived(matchId) {
      const rows = await db
        .select({ raw: matchReplayDerived.raw })
        .from(matchReplayDerived)
        .where(eq(matchReplayDerived.matchId, matchId))
        .limit(1);
      return rows[0]?.raw;
    },

    async observeCluster(matchId, cluster) {
      // DO NOTHING, not DO UPDATE: re-observing a cluster restates a fact, and
      // an `observed_at` that crept forward on every wave would turn "when we
      // learned this" into "when we last ran", which is not the same question.
      await db
        .insert(replayReachObservations)
        .values({ matchId, cluster })
        .onConflictDoNothing({ target: replayReachObservations.matchId });
    },

    async clearAttempt(matchId) {
      await db
        .delete(replayAcquisitionAttempts)
        .where(eq(replayAcquisitionAttempts.matchId, matchId));
    },

    async markAttempt(matchId, status, detail) {
      const row = { matchId, status, detail: detail ?? null };
      await db
        .insert(replayAcquisitionAttempts)
        .values(row)
        .onConflictDoUpdate({
          target: replayAcquisitionAttempts.matchId,
          set: { status, detail: row.detail, lastAttemptAt: new Date() },
        });
    },
  };
}
