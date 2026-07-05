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
 * Raw ranked-history summary rows, one per (player, match) — SPEC-0002. A
 * finished match's summary never changes, so first write wins; MatchFacts are
 * mapped from these rows in-process (no derived table until SQL-side
 * aggregation is actually needed).
 */
export const playerMatchSummaries = pgTable(
  "player_match_summaries",
  {
    steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
    matchId: bigint("match_id", { mode: "number" }).notNull(),
    raw: jsonb("raw").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.steamAccountId, table.matchId] })],
);

/**
 * Daily vendor-call counters backing the hard quota budget: free-tier vendor
 * plans can silently upgrade to paid, so the API refuses calls past the
 * configured daily cap instead of overspending.
 */
export const vendorCallCounters = pgTable(
  "vendor_call_counters",
  {
    vendor: text("vendor").notNull(),
    /** UTC calendar day, e.g. "2026-07-04" — quotas reset at midnight UTC. */
    day: text("day").notNull(),
    calls: integer("calls").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.vendor, table.day] })],
);

/**
 * Bearer-token sessions (SPEC-0001 v1b): session plumbing so native clients
 * work later. A token is bound to one steamAccountId; Steam identity
 * verification is a future slice.
 */
export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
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
