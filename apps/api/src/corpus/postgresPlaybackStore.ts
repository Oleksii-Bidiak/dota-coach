import { and, desc, eq, inArray, sql } from "drizzle-orm";

import type { createDb } from "../db";
import { corpusLabels, matchPlayback, matches } from "../db/schema";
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
        // Match ids grow over time, so id-descending = newest first — the
        // freshest matches have the longest remaining capture window.
        .orderBy(desc(corpusLabels.matchId));
      return rows.map((row) => row.matchId);
    },

    async hasPlayback(matchIds) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: matchPlayback.matchId })
        .from(matchPlayback)
        .where(inArray(matchPlayback.matchId, matchIds));
      return new Set(rows.map((row) => row.matchId));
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
