import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";

import type { createDb } from "../db";
import {
  corpusLabels,
  matchPlayback,
  matches,
  playbackCaptureAttempts,
} from "../db/schema";
import type { PlaybackStore } from "./playbackStore";

/** Postgres adapter for the playback capture store (SPEC-0026). */
export function createPostgresPlaybackStore(
  db: ReturnType<typeof createDb>,
): PlaybackStore {
  return {
    async listCandidates(cohort, sinceEpochSeconds) {
      // `startDateTime` lives inside the cached raw payload (epoch seconds).
      // A row without it — nothing pre-dates the field, but defensively —
      // fails the comparison and is simply not a candidate.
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
        // WINDOW-EDGE-FIRST (SPEC-0036 §c.4, reversing SPEC-0026). The
        // asymmetry is the rationale: under budget pressure a stopped run
        // loses the oldest match FOREVER — it ages out of the vendor's ~60-day
        // window before the next tick — while a fresh match still has ~59 days
        // of retry runway. Ordered by the payload's own start time rather than
        // by id, with the id only as a tiebreaker for determinism.
        .orderBy(
          asc(sql`(${matches.raw}->>'startDateTime')::bigint`),
          asc(corpusLabels.matchId),
        );
      return rows.map((row) => row.matchId);
    },

    async recentEmptyAttempts(matchIds, sinceEpochMs) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: playbackCaptureAttempts.matchId })
        .from(playbackCaptureAttempts)
        .where(
          and(
            inArray(playbackCaptureAttempts.matchId, matchIds),
            gte(playbackCaptureAttempts.lastEmptyAt, new Date(sinceEpochMs)),
          ),
        );
      return new Set(rows.map((row) => row.matchId));
    },

    async markEmptyAttempt(matchId, atEpochMs) {
      await db
        .insert(playbackCaptureAttempts)
        .values({ matchId, lastEmptyAt: new Date(atEpochMs) })
        .onConflictDoUpdate({
          target: playbackCaptureAttempts.matchId,
          set: { lastEmptyAt: new Date(atEpochMs) },
        });
    },

    async hasPlayback(matchIds) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: matchPlayback.matchId })
        .from(matchPlayback)
        .where(inArray(matchPlayback.matchId, matchIds));
      return new Set(rows.map((row) => row.matchId));
    },

    async coverage(cohort, sinceEpochSeconds) {
      // One pass over the same join `listCandidates` walks, counting instead
      // of listing: a subscriber's coverage line must never be worth a page of
      // match ids travelling to the browser.
      const rows = await db
        .select({
          inWindow: sql<number>`count(*)::int`,
          captured: sql<number>`count(${matchPlayback.matchId})::int`,
        })
        .from(corpusLabels)
        .innerJoin(matches, eq(corpusLabels.matchId, matches.matchId))
        .leftJoin(
          matchPlayback,
          eq(corpusLabels.matchId, matchPlayback.matchId),
        )
        .where(
          and(
            eq(corpusLabels.cohort, cohort),
            sql`(${matches.raw}->>'startDateTime')::bigint >= ${sinceEpochSeconds}`,
          ),
        );
      return {
        inWindow: rows[0]?.inWindow ?? 0,
        captured: rows[0]?.captured ?? 0,
      };
    },

    async putPlayback(matchId, raw) {
      await db
        .insert(matchPlayback)
        .values({ matchId, raw })
        .onConflictDoNothing();
    },

    async getPlayback(matchId) {
      const rows = await db
        .select({ raw: matchPlayback.raw })
        .from(matchPlayback)
        .where(eq(matchPlayback.matchId, matchId))
        .limit(1);
      return rows[0]?.raw;
    },
  };
}
