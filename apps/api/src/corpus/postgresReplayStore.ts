import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { createDb } from "../db";
import {
  corpusLabels,
  matchReplayDerived,
  matches,
  replayAcquisitionAttempts,
} from "../db/schema";
import type { ReplayAttemptStatus, ReplayStore } from "./replayStore";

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
        .where(inArray(matchReplayDerived.matchId, matchIds));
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
      await db
        .insert(matchReplayDerived)
        .values({ matchId, raw })
        .onConflictDoNothing();
    },

    async getDerived(matchId) {
      const rows = await db
        .select({ raw: matchReplayDerived.raw })
        .from(matchReplayDerived)
        .where(eq(matchReplayDerived.matchId, matchId))
        .limit(1);
      return rows[0]?.raw;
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
