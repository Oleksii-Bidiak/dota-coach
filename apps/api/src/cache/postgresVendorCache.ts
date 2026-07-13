import { and, desc, eq, gt, inArray } from "drizzle-orm";

import type { createDb } from "../db";
import { benchmarks, matches, playerMatchSummaries } from "../db/schema";
import type { VendorCache } from "./vendorCache";

/** Postgres adapter for the vendor cache (ADR-0006). */
export function createPostgresVendorCache(
  db: ReturnType<typeof createDb>,
): VendorCache {
  return {
    async getPlayerSummaries(steamAccountId, limit) {
      // Match ids grow over time, so id-descending = newest first.
      const rows = await db
        .select({ raw: playerMatchSummaries.raw })
        .from(playerMatchSummaries)
        .where(eq(playerMatchSummaries.steamAccountId, steamAccountId))
        .orderBy(desc(playerMatchSummaries.matchId))
        .limit(limit);
      return rows.map((row) => row.raw);
    },

    async putPlayerSummaries(steamAccountId, rows) {
      if (rows.length === 0) return;
      // A finished match's summary is immutable — first write wins.
      await db
        .insert(playerMatchSummaries)
        .values(
          rows.map((row) => ({
            steamAccountId,
            matchId: row.matchId,
            raw: row.raw,
          })),
        )
        .onConflictDoNothing();
    },
    async getMatch(matchId) {
      const rows = await db
        .select({ raw: matches.raw })
        .from(matches)
        .where(eq(matches.matchId, matchId))
        .limit(1);
      return rows[0]?.raw;
    },

    async putMatch(matchId, raw) {
      // Finished matches are immutable — first write wins, ever.
      await db.insert(matches).values({ matchId, raw }).onConflictDoNothing();
    },

    async hasMatches(matchIds) {
      if (matchIds.length === 0) return new Set<number>();
      const rows = await db
        .select({ matchId: matches.matchId })
        .from(matches)
        .where(inArray(matches.matchId, matchIds));
      return new Set(rows.map((row) => row.matchId));
    },

    async getBenchmark(heroId, bracket, maxAgeMs) {
      const freshAfter = new Date(Date.now() - maxAgeMs);
      const rows = await db
        .select({ raw: benchmarks.raw })
        .from(benchmarks)
        .where(
          and(
            eq(benchmarks.heroId, heroId),
            eq(benchmarks.bracket, bracket),
            gt(benchmarks.fetchedAt, freshAfter),
          ),
        )
        .limit(1);
      return rows[0]?.raw;
    },

    async putBenchmark(heroId, bracket, raw) {
      await db
        .insert(benchmarks)
        .values({ heroId, bracket, raw })
        .onConflictDoUpdate({
          target: [benchmarks.heroId, benchmarks.bracket],
          set: { raw, fetchedAt: new Date() },
        });
    },
  };
}
