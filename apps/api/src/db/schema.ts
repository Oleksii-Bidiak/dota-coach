import {
  bigint,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Vendor cache (ADR-0006). A finished match is immutable — its raw STRATZ
 * payload is stored once and never re-fetched. Mapping/analysis reruns over
 * this jsonb as detectors evolve, without spending vendor quota.
 */
export const matches = pgTable("matches", {
  matchId: bigint("match_id", { mode: "number" }).primaryKey(),
  raw: jsonb("raw").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Bracket-scoped hero benchmarks (ADR-0005). Unlike matches these go stale —
 * `fetched_at` drives the refresh window (and, later, patch-aware keys).
 */
export const benchmarks = pgTable(
  "benchmarks",
  {
    heroId: integer("hero_id").notNull(),
    bracket: text("bracket").notNull(),
    raw: jsonb("raw").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.heroId, table.bracket] })],
);
