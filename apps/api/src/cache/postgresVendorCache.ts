import { and, eq, gt } from "drizzle-orm";

import type { createDb } from "../db";
import { benchmarks, matches } from "../db/schema";
import type { VendorCache } from "./vendorCache";

/** Postgres adapter for the vendor cache (ADR-0006). */
export function createPostgresVendorCache(
  db: ReturnType<typeof createDb>,
): VendorCache {
  return {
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
