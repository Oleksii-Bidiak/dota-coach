import { count, desc, max, sql } from "drizzle-orm";

import type { createDb } from "../db";
import { corpusLabels } from "../db/schema";
import type { CorpusStore } from "./corpusStore";

/** Postgres adapter for the corpus provenance store (SPEC-0004). */
export function createPostgresCorpusStore(
  db: ReturnType<typeof createDb>,
): CorpusStore {
  return {
    async label(matchId, cohort) {
      // (match_id, cohort) is the primary key — a re-run is a no-op.
      await db
        .insert(corpusLabels)
        .values({ matchId, cohort })
        .onConflictDoNothing();
    },

    async stats() {
      const rows = await db
        .select({
          cohort: corpusLabels.cohort,
          matches: count(),
          lastAddedAt: max(corpusLabels.addedAt),
        })
        .from(corpusLabels)
        .groupBy(corpusLabels.cohort)
        .orderBy(desc(sql`count(*)`));
      return rows.map((row) => ({
        cohort: row.cohort,
        matches: row.matches,
        lastAddedAt: row.lastAddedAt?.getTime() ?? 0,
      }));
    },
  };
}
