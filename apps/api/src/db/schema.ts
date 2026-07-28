import {
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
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
 * Served coach reports (SPEC-0006). An LLM narrative is non-deterministic, so
 * a generated report is user data: rows are append-only and never updated —
 * re-requesting a match returns the stored row (0 LLM calls), `regenerate`
 * inserts a NEW row, and both remain readable as the history of what the user
 * actually saw. Latest row wins for display.
 */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
    matchId: bigint("match_id", { mode: "number" }).notNull(),
    /** The exact Report served, incl. narrativeSource and focusProgress. */
    report: jsonb("report").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // Both reads are "this player's reports, newest first" — the cache lookup by
  // match and the progress lookup for the latest focus.
  (table) => [
    index("reports_account_match_idx").on(
      table.steamAccountId,
      table.matchId,
      table.createdAt,
    ),
  ],
);

/**
 * Provenance for the dev corpus (SPEC-0004): which cohort a cached match was
 * collected for. `matches` stays untouched — a match can belong to several
 * cohorts, and the corpus can be re-scoped without re-fetching anything.
 */
export const corpusLabels = pgTable(
  "corpus_labels",
  {
    matchId: bigint("match_id", { mode: "number" }).notNull(),
    /** "account:<steam32>" | "public:<bracketBasicPair>" | "high-mmr". */
    cohort: text("cohort").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.matchId, table.cohort] })],
);

/**
 * Closed-beta event log (SPEC-0008). Append-only, written server-side on
 * successful requests; carries only the session's steam account id and a
 * timestamp — no IP, no user agent. Feedback lives here too
 * (`type = 'feedback_submitted'`) so one table tells the whole tester story.
 * Erased with the account (SPEC-0010) — the free-text feedback in `payload`
 * is personal data, and `services/accountDeletion.ts` is the one place that
 * knows which tables hold any. A new table with a `steam_account_id` must be
 * added there too; a test holds the manifest against this schema.
 */
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("events_account_created_idx").on(
      table.steamAccountId,
      table.createdAt,
    ),
  ],
);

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
