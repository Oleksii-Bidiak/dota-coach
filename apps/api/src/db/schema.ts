import { sql } from "drizzle-orm";
import {
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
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
 * Raw STRATZ `playbackData` — the perishable tier-3 slice (ADR-0013),
 * captured while fresh by the weekly operator CLI (SPEC-0026). Not a column
 * on `matches`: a ~28 KB row and a ~800 KB row have different lifecycle and
 * backup costs, which is why SPEC-0022 excluded playback from the match query.
 * Store-once immutable like `matches`; the ABSENCE of a row is load-bearing —
 * it keeps a match a retry candidate until it ages out of the vendor window.
 * Keyed by match only (ten players' public game, no personal-data column), so
 * the GDPR deletion manifest is deliberately untouched.
 */
export const matchPlayback = pgTable("match_playback", {
  matchId: bigint("match_id", { mode: "number" }).primaryKey(),
  raw: jsonb("raw").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Derived output of our own `.dem` parse (SPEC-0037 ⚠ Q2). Deliberately the
 * same shape as `match_playback` — a row means the match has been parsed, and
 * the `.dem` it came from is already deleted (§C: transient by construction,
 * never stored, never cached). Store-once immutable like every ADR-0006 cache.
 *
 * The parallel to `match_playback` is the point rather than a coincidence: both
 * are mapped at the edge into the SAME `packages/core` domain types, so a
 * detector cannot tell which source it read. That is what makes the parser a
 * replacement for playback rather than a parallel universe, and what makes the
 * §E fire-rate comparison meaningful.
 *
 * Keyed by match only (ten players' public game, no personal-data column), so
 * the GDPR deletion manifest is untouched — same reasoning as `match_playback`.
 */
export const matchReplayDerived = pgTable("match_replay_derived", {
  matchId: bigint("match_id", { mode: "number" }).primaryKey(),
  raw: jsonb("raw").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  /**
   * Which build of our parser produced this row (SPEC-0037, added 2026-08-08).
   *
   * NULL means "banked before this column existed", which is a true and useful
   * statement rather than missing data — it names the rows whose provenance
   * cannot be recovered.
   *
   * It exists because the question arrived: the match clock was fixed on
   * 2026-08-08 (whole ticks instead of float seconds, see the parser README),
   * which moves sample phase by up to one tick and could move a creep death's
   * `clockSeconds` by a whole second. Rows banked before and after that fix
   * differ, most of their replays are past the 57-day window, and nothing in
   * the row said which was which. Provenance can only be recorded at write
   * time; it cannot be reconstructed afterwards.
   *
   * Deliberately NOT a re-parse trigger. Re-queueing every row below the
   * current version would put the whole corpus back in the download queue,
   * which is an operator's decision about weeks of transfer, not a side effect
   * of bumping a constant.
   */
  parserVersion: text("parser_version"),
  /**
   * Per-stream storage (ADR-0026, SPEC-0085, 01.3-07). Thirteen nullable
   * `jsonb` columns, one per array stream the parser writes, so a query
   * needing only `creepDeaths` stops detoasting `damage`, `modifiers` and
   * `itemStates` with it (SC5 — the mechanical cause of the three OOM tools
   * RUNBOOK calls "обхід, а не полагодження").
   *
   * `raw` still holds the WHOLE payload for every row banked before this
   * migration, and holds only the non-stream residue for a row banked after
   * it — `creepDeathsUnavailable` and anything not a known stream.
   *
   * A NULL stream column on a DECOMPOSED row means "the parser version
   * attempted this stream and this match had no such event" — a different
   * statement from the same NULL on a LEGACY row, where it means "this row
   * predates the column". `streamManifest` (below) is what tells the two
   * apart.
   */
  positions: jsonb("positions"),
  creepDeaths: jsonb("creep_deaths"),
  heroDeaths: jsonb("hero_deaths"),
  ownedUnits: jsonb("owned_units"),
  itemPurchases: jsonb("item_purchases"),
  itemUses: jsonb("item_uses"),
  damage: jsonb("damage"),
  modifiers: jsonb("modifiers"),
  playerRanks: jsonb("player_ranks"),
  goldLostSteps: jsonb("gold_lost_steps"),
  resourceSamples: jsonb("resource_samples"),
  itemStates: jsonb("item_states"),
  itemStateDescriptors: jsonb("item_state_descriptors"),
  /**
   * SPEC-0086, D-13 part 1 (01.3-08). Eleven MORE nullable per-stream jsonb
   * columns, on the identical convention the thirteen above already state —
   * NULL means "banked before this column existed" (a true and useful
   * statement, never missing data), additive only: no existing column is
   * altered and `raw` is untouched. These are the eleven observed-but-unread
   * combat-log types this plan closes: `HEAL`, `ABILITY`, `ABILITY_TRIGGER`,
   * `CRITICAL_DAMAGE`, `PLAYERSTATS`, `TEAM_BUILDING_KILL`, `KILLSTREAK`,
   * `MULTIKILL`, `BUYBACK`, `FIRST_BLOOD`, `GAME_STATE`.
   */
  heal: jsonb("heal"),
  abilityCast: jsonb("ability_cast"),
  abilityTrigger: jsonb("ability_trigger"),
  criticalDamage: jsonb("critical_damage"),
  playerStats: jsonb("player_stats"),
  teamBuildingKill: jsonb("team_building_kill"),
  killStreak: jsonb("kill_streak"),
  multiKill: jsonb("multi_kill"),
  buyback: jsonb("buyback"),
  firstBlood: jsonb("first_blood"),
  gameState: jsonb("game_state"),
  ownedUnitSamples: jsonb("owned_unit_samples"),
  /**
   * Phase 1.5, 01.5-03 (D-01/D-04). The Dota client's own post-match
   * scoreboard, ten rows per replay, one more nullable per-stream jsonb
   * column on the identical convention every column above already states —
   * NULL means "banked before this column existed" (a true and useful
   * statement, never missing data), additive only: no existing column is
   * altered and `raw` is untouched.
   */
  matchMetadataPlayers: jsonb("match_metadata_players"),
  /**
   * Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag, one more
   * nullable per-stream jsonb column on the identical convention every
   * column above already states — NULL means "banked before this column
   * existed" (a true and useful statement, never missing data), additive
   * only: no existing column is altered and `raw` is untouched.
   */
  gameEvents: jsonb("game_events"),
  /**
   * The stream manifest (ADR-0026, SPEC-0085, 01.3-07).
   *
   * 1. **What it is** — the list of stream keys the WRITING parser version
   *    ATTEMPTED to write, plus that version's string, as a jsonb object.
   * 2. **What NULL means** — "banked before this column existed", which is a
   *    true and useful statement rather than missing data — `parserVersion`'s
   *    own wording, repeated verbatim because the convention IS the point.
   * 3. **Why the question arrived** — `hasDerived` is a key-existence test
   *    that was never extended when the newer streams landed, so a coverage
   *    figure could not separate "this match had no such event" from "this
   *    match was parsed before we banked that stream": the corpus is 974 rows
   *    at ~0.5 MB against 16 at 21 MB. Provenance can only be recorded at
   *    write time.
   * 4. **What it is deliberately NOT** — a record of what came out non-empty
   *    (D-20), and not a re-parse trigger, for the same reason `parserVersion`
   *    is not one: re-queueing every row below the current manifest would put
   *    the whole corpus back in the download queue, which is an operator's
   *    decision, not a side effect of bumping a constant.
   */
  streamManifest: jsonb("stream_manifest"),
});

/**
 * Banked death-episode facts (SPEC-0068) — one row per match, the whole
 * `MatchEpisodes` payload as `computeMatchEpisodes` produced it.
 *
 * A DERIVED store, not a source: everything in it recomputes from
 * `match_replay_derived` / `match_playback` / `matches`, and it exists so that
 * (a) SPEC-0069's validation can iterate the corpus without re-deriving
 * episodes each pass, and (b) a `.dem`'s death does not take the computed
 * facts with it. `episode_version` mirrors `parser_version`'s reasoning: a
 * rule change re-banks VISIBLY (`--write` recomputes and stamps the new
 * version), never silently in place.
 *
 * Keyed by match only (ten players' public game, no personal-data column), so
 * the GDPR deletion manifest is untouched — the `match_replay_derived`
 * reasoning verbatim.
 */
export const matchEpisodeFacts = pgTable("match_episode_facts", {
  matchId: bigint("match_id", { mode: "number" }).primaryKey(),
  raw: jsonb("raw").notNull(),
  episodeVersion: integer("episode_version").notNull(),
  computedAt: timestamp("computed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * How a match's last replay-acquisition attempt ended (SPEC-0037 §A).
 *
 * Separate from `match_replay_derived` for the same reason
 * `playback_capture_attempts` is separate from `match_playback`: absence of a
 * derived row is what keeps a match a candidate, so an outcome marker cannot
 * live there without ending the retry.
 *
 * **The row is DELETED once the match parses** (`clearAttempt`). Success is
 * recorded by absence, here and in `hasDerived`, and the consequence is worth
 * stating where the next person will read it: no column added to this table can
 * describe a SUCCESSFUL acquisition. A `cluster` column here would have known
 * the cluster of every failure and of no success — which is why SPEC-0052 put
 * cluster in its own table instead.
 *
 * `status` is the run summary's vocabulary:
 * - `expired` — the CDN answered 502. **Terminal.** The file is gone forever
 *   and cannot be re-requested, so re-asking would spend calls on a certainty.
 * - `unreachable` — the CDN answered 403/418: it refuses THIS network, and the
 *   file is still there (measured 2026-08-11; see `replayStore.ts`). Terminal
 *   for the candidate pool and reversible in fact — `clearAttempt` puts the
 *   match back if our reach ever changes. Never merged with `expired`: one
 *   says a file died, the other says we cannot get to a live one.
 * - `no-salt` — neither OpenDota nor the GC would mint one. Retryable: the
 *   OpenDota queue may simply not have reached it yet.
 * - `failed` — downloaded but the parse threw. Retryable, and **the `.dem` is
 *   KEPT** so the retry costs a parse and not a 56 MB transfer (founder
 *   decision 2026-08-06, reversing SPEC-0037 §C; `summary.retained` counts it).
 *
 * Keyed by match only, like its two neighbours, for the same GDPR reason.
 */
export const replayAcquisitionAttempts = pgTable(
  "replay_acquisition_attempts",
  {
    matchId: bigint("match_id", { mode: "number" }).primaryKey(),
    /**
     * "expired" | "unreachable" | "no-salt" | "failed" — closed set, see the
     * table comment. Mirrored in code by `REPLAY_ATTEMPT_STATUSES`.
     */
    status: text("status").notNull(),
    /** Free-text detail for the operator summary; never parsed by code. */
    detail: text("detail"),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

/**
 * Which Valve CDN host served (or refused) a match's replay — SPEC-0052 §C,
 * the cluster half of ADR-0019 gate 1.
 *
 * Its own table because it is the one fact about an acquisition that must
 * OUTLIVE the acquisition: the attempts row is deleted on success and a derived
 * row has nowhere to put it, so without this the cluster of every match we
 * successfully parsed would be lost the moment it stopped mattering — which is
 * precisely the population a reach RATE needs.
 *
 * Written once per match, never updated: the cluster a match was served from is
 * a fact about that match, and a second observation of it is the same fact. It
 * is therefore a partial sample by construction — only matches acquired after
 * this table existed, and only on the path that spent a salt call — and the
 * reach report says so rather than implying a corpus-wide rate.
 */
export const replayReachObservations = pgTable("replay_reach_observations", {
  matchId: bigint("match_id", { mode: "number" }).primaryKey(),
  /** Valve replay-CDN host number, from the OpenDota salt facts. */
  cluster: integer("cluster").notNull(),
  observedAt: timestamp("observed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * When a match last answered with EMPTY playback (SPEC-0036 §c.5). Deliberately
 * NOT a row in `match_playback`: absence there is what keeps a match a retry
 * candidate, and writing a marker into it would end the retry forever.
 *
 * Load-bearing for the capacity formula, not bookkeeping: without it a daily
 * drain would re-ask the vendor about every never-parsing match every day, and
 * the `f·W` term of §d — a WEEKLY empty-retry pass — would be off by ×7.
 * Keyed by match only (one public game, no personal-data column), so the GDPR
 * manifests treat it exactly like `match_playback`.
 */
export const playbackCaptureAttempts = pgTable("playback_capture_attempts", {
  matchId: bigint("match_id", { mode: "number" }).primaryKey(),
  lastEmptyAt: timestamp("last_empty_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Who we have promised playback capture to (SPEC-0036). RIGHTS, never calls:
 * a row says an account is entitled, and the drain is the only thing that
 * spends anything. Entitled ⇔ `active_until > now()`; an expired row stays as
 * history and stops counting against capacity, and revoking is a DELETE.
 *
 * `plan`, not `tier`, on purpose: "tier" already means the data tiers 1–3 in
 * every ADR and rule file here, and `tier = "pro"` sitting next to "tier-3
 * detector" is a collision a later reader pays for.
 *
 * Until billing exists the value is an OPERATOR ASSERTION and the console is
 * the billing system (SPEC-0036 §a) — the table is shaped so a future Stripe
 * webhook writes the same row.
 */
export const captureEntitlements = pgTable("capture_entitlements", {
  steamAccountId: bigint("steam_account_id", { mode: "number" }).primaryKey(),
  /** "pro" | "team" | "comp" — closed set, validated by zod at the edge. */
  plan: text("plan").notNull(),
  activeUntil: timestamp("active_until", { withTimezone: true }).notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  /**
   * When the drain last reached this account. Null = never drained, which
   * sorts FIRST (SPEC-0036 §c.3) — a new subscriber must not queue behind
   * everyone else on their first day. Lives here rather than being derived
   * from run history because one drain run row covers many accounts, so
   * `ingest_runs` cannot answer "when was account X last drained".
   */
  lastDrainedAt: timestamp("last_drained_at", { withTimezone: true }),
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
 * Bearer-token sessions (SPEC-0001 v1b, SPEC-0012). A token is bound to one
 * steamAccountId. `verifiedAt` is set only when Steam itself asserted that
 * ownership — verification is a property of how THIS TOKEN was obtained, not
 * of the account (ADR-0010), so a token is never upgraded in place: the Steam
 * return handler always inserts a fresh row.
 *
 * Null on every row an operator opens through `POST /api/admin/sessions`,
 * and on every row that predates this column — they were minted by the public
 * endpoint that SPEC-0014 removed, and unverified is the truth about them.
 */
export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Used OpenID assertion nonces (SPEC-0012). Steam signs a `response_nonce`
 * per assertion; storing it makes a replayed callback fail on the primary key
 * instead of minting a second session from one sign-in. Rows are pruned by
 * age, not by account — they carry no personal data, only a timestamp string
 * Steam chose.
 */
export const openidNonces = pgTable(
  "openid_nonces",
  {
    nonce: text("nonce").primaryKey(),
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // The prune runs on every callback; without this it is a sequential scan on
  // an unauthenticated endpoint.
  (table) => [index("openid_nonces_seen_at_idx").on(table.seenAt)],
);

/**
 * One-time codes handing a freshly verified session to the SPA (SPEC-0012).
 *
 * The session token itself never travels in a URL: a query string reaches the
 * server log and the Referer header, and a fragment survives in browser
 * history. The redirect carries a single-use code in the fragment instead,
 * which the app exchanges over POST for the token — so what history keeps is
 * a code that is already spent.
 */
export const authHandoff = pgTable("auth_handoff", {
  code: text("code").primaryKey(),
  token: text("token").notNull(),
  steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull(),
  /** Binds the code to the browser that began the sign-in (SPEC-0012). */
  binding: text("binding").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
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
 * Corpus ingest runs (SPEC-0011). A run takes minutes to an hour, so it cannot
 * live inside a request: the endpoint inserts a row, answers 202 with its id,
 * and the run advances the row as it goes. The row is also the LOCK — the
 * partial unique index below allows exactly one `running` row across every API
 * instance, which an in-process check could not do.
 *
 * No `queued` status on purpose: the insert IS the lock, so there is no window
 * where a run exists but is not holding it.
 *
 * SPEC-0036 gave the table a second `kind`. The lock is deliberately SHARED
 * across kinds: an ingest and a capture drain contend for the same free-tier
 * quota, so two locks would defeat the point of having one.
 */
export const ingestRuns = pgTable(
  "ingest_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** "account:<steam32>" | "public" | "high-mmr" | "entitled" (drain). */
    cohort: text("cohort").notNull(),
    /**
     * "ingest" | "capture" (SPEC-0036). Defaulted rather than backfilled: every
     * row that predates the column was an ingest, which is what the default
     * says about them.
     */
    kind: text("kind").notNull().default("ingest"),
    /** Games asked for; null in account mode, which takes the whole history. */
    requested: integer("requested"),
    /** running | done | failed | stopped */
    status: text("status").notNull(),
    discovered: integer("discovered").notNull().default(0),
    alreadyCached: integer("already_cached").notNull().default(0),
    fetched: integer("fetched").notNull().default(0),
    skipped: integer("skipped").notNull().default(0),
    callsSpent: integer("calls_spent").notNull().default(0),
    /** "max-calls" | "budget" | "rate-limit" — a clean stop, not a failure. */
    stoppedEarly: text("stopped_early"),
    /**
     * Structured outcome for runs the four scalar counters cannot describe: a
     * capture drain touches many accounts, and SPEC-0036 §c.6 requires a
     * stopped run to name the per-account results AND the ordered accounts it
     * never reached. Null on ingest runs — their counters say everything.
     */
    summary: jsonb("summary"),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Advanced by the ingest's existing every-25-fetches tick; staleness = death. */
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    // Single-flight across instances: two runs would contend for the same
    // free-tier quota, which is the whole resource this protects.
    uniqueIndex("ingest_runs_single_active_idx")
      .on(table.status)
      .where(sql`${table.status} = 'running'`),
    index("ingest_runs_started_idx").on(table.startedAt),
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

/**
 * Goals the player chose for themselves (SPEC-0017).
 *
 * Append-only, like `reports` and for the same reason: a cleared goal is
 * history the progress block may still be judging games against, so it is
 * retired by stamping `cleared_at`, never deleted.
 *
 * The table holds many rows per account from day one although
 * `MAX_ACTIVE_FOCUSES` is 1. That is not speculative flexibility — the founder
 * asked for the count to become tier-dependent, and this is what keeps that a
 * change to one number rather than a migration.
 */
export const focusSelections = pgTable(
  "focus_selections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
    /** The ChosenFocus served, incl. the basis its target was read off. */
    focus: jsonb("focus").notNull(),
    chosenAt: timestamp("chosen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Null while active. Set when replaced — the row itself stays. */
    clearedAt: timestamp("cleared_at", { withTimezone: true }),
  },
  // The only read is "this account's active goals, oldest first" — oldest
  // because that is the one replacement retires.
  (table) => [
    index("focus_selections_account_idx").on(
      table.steamAccountId,
      table.clearedAt,
      table.chosenAt,
    ),
  ],
);

/**
 * Match rooms (SPEC-0073). One room per (creator, match); guests enter by the
 * unguessable token with no session, strictly read-only. Revoke is a stamp,
 * not a delete — the token 404s from that moment but the row records that the
 * room existed (GDPR erasure hard-deletes it).
 *
 * The drizzle property is `steamAccountId` (SQL column `creator_account`) on
 * purpose: the GDPR pin tests key on the property name, so this spelling puts
 * the table under the "must be in DELETED_TABLES" pin automatically.
 */
export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 256-bit base64url, same mint as session tokens. Never logged. */
    token: text("token").notNull().unique(),
    matchId: bigint("match_id", { mode: "number" }).notNull(),
    /** The creator's steam32. */
    steamAccountId: bigint("creator_account", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Null while live. Set on revoke; a revoked room never comes back. */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    // Idempotency per (account, match) among LIVE rooms: repeating POST
    // /api/rooms returns the same token; a revoked room does not block a new
    // one. Same partial-unique pattern as ingest_runs_single_active_idx.
    uniqueIndex("rooms_live_creator_match_idx")
      .on(table.steamAccountId, table.matchId)
      .where(sql`${table.revokedAt} IS NULL`),
  ],
);

/**
 * Personal reports attached to a room (SPEC-0073, the T2 opt-in). A row exists
 * only by its owner's act — creating a room attaches the creator's report,
 * joining teammates attach their own. Detach deletes the row; layers are
 * views, not copies (the report row itself lives in `reports`).
 *
 * Property `steamAccountId` (SQL column `account`) for the same GDPR-pin
 * reason as `rooms`.
 */
export const roomReports = pgTable(
  "room_reports",
  {
    roomId: uuid("room_id").notNull(),
    /** The attached report's owner — only ever written from their session. */
    steamAccountId: bigint("account", { mode: "number" }).notNull(),
    attachedAt: timestamp("attached_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.roomId, table.steamAccountId] })],
);
