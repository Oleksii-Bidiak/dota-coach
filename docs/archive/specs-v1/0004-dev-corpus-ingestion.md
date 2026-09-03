> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0004 — Dev-corpus ingestion (fill the DB during development)

- **Status:** implemented — cohort (a) 2026-07-14, cohorts (b)/(c) 2026-07-27
- **Owner:** founder
- **Related:** ADR-0006 (raw-first Postgres cache), ADR-0007 (daily call
  budget), SPEC-0002 (history paging machinery this reuses), SPEC-0005
  (consumes the corpus for threshold tuning), BACKLOG P0 "Dev-corpus
  ingestion"

## Problem / why

Detector thresholds, benchmark density and eval material must come from real
data **before** anyone external sees a report (founder decision 2026-07-05:
dogfood until the quality gate passes). Matches are immutable and quota is
the only cost, so the cheapest moment to collect is now, in the background,
sequentially, under the existing budget. Approved cohorts: (a) the founder's
full ranked history, (b) public-match batches across brackets, (c) high-MMR
matches as the "how stronger players play it" etalon.

_[phased 2026-07-12 per ADR-0008: dogfood-until-gate now applies to coaching
insights, not to showing the product. Cohort (a) stays P0 — it feeds 0005
threshold tuning and golden-set growth; cohorts (b) and (c) are deferred to
P1, post-beta-start. The CLI contract below is unchanged; the `--public` and
`--high-mmr` modes just land later.]_

## Scope

- **In:** an operator CLI (`pnpm corpus:ingest`, lives in `apps/api`
  scripts — NOT a public endpoint), three cohort modes, provenance labels,
  resumability, budget integration, a `corpus:stats` summary command.
  _[addendum 2026-07-28, SPEC-0011: the ingest also gained a non-public
  endpoint behind the `OPERATOR_TOKEN` secret, single-flight, and unable to
  raise the per-run call ceiling. The rule above said NOT PUBLIC and that is
  still true — it is not being bent. The CLI stays and remains the fallback
  for when the deploy is down.]_
- **Out:** any user-facing feature; scheduled/automatic runs; derived
  feature tables (analysis reads raw jsonb, per ADR-0006); OpenDota parsed
  time-series requests (P2 item); per-minute rate limiter (ADR-0007
  deferred trigger — revisit if ingest ever contends with live traffic).

## Behaviour (the contract)

### CLI

```
pnpm corpus:ingest -- --account <steam32>          # cohort: founder|acquaintance history
pnpm corpus:ingest -- --public --count <N>         # cohort: public, spread across brackets
pnpm corpus:ingest -- --high-mmr --count <N>       # cohort: etalon
  [--max-calls <M>]   # hard stop for this run (defaults to remaining daily budget − 500 safety floor)
  [--dry-run]         # print the plan (ids source, estimated calls) and exit
pnpm corpus:stats     # per-cohort counts, per-day call usage, last run status
```

_[2026-07-27 — `--public` and `--high-mmr` now run. `--public` splits `--count`
evenly across four rank bands (Herald+Guardian, Crusader+Archon,
Legend+Ancient, Divine) so the corpus is never one-bracket; `--high-mmr`
reads the Immortal ladder. Both accept `--dry-run` and stop cleanly on the
run ceiling, the daily budget, or OpenDota's shared per-minute limit (a new
`stoppedEarly: "rate-limit"`), because a free tier refusing a call is an
expected condition, not a crash.]_

_[originally implemented as: `--public` / `--high-mmr` parse but exit with a
"P1, id discovery not live-verified yet" message rather than silently doing nothing.
The default `--max-calls` is `min(remaining daily budget − 500, 1500)` and the
run paces itself at ~1 call/1.5s (founder call 2026-07-14): STRATZ enforces
per-minute/hour limits on top of the daily quota, we have not verified them,
and a 7 500-call unpaced run would walk straight into them. An explicit
`--max-calls` still overrides the 1 500 ceiling — but not the 500-call
interactive floor of rule 6: it is trimmed to what's left of the day's budget,
out loud. Nothing is lost — runs are resumable, so a long history is collected
across a few runs.]_

### Rules

1. **Sequential, always.** One vendor request in flight; every call goes
   through the ADR-0007 budget (new counter keys allowed: `stratz`,
   `opendota`). Never burst-parallel a shared free API.
2. **Resumable / idempotent.** A match already in `matches` is never
   re-fetched (0 calls); re-running the same command continues where it
   stopped. `BudgetExhaustedError` or `--max-calls` reached → clean stop
   with a printed resume summary (cohort, done/remaining), non-zero exit
   only on real errors.
3. **Raw-first.** Store the exact vendor payload as jsonb; zod-validate at
   the dota-client edge; a payload that fails validation is skipped and
   counted in the run summary (never partially stored, numbers never
   patched up).
4. **Provenance.** New table, `matches` stays untouched:

```ts
// apps/api/src/db/schema.ts
export const corpusLabels = pgTable(
  "corpus_labels",
  {
    matchId: bigint("match_id", { mode: "number" }).notNull(),
    cohort: text("cohort").notNull(), // "account:<id>" | "public:<bracketBasicPair>" | "high-mmr"
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.cohort] })],
);
```

_[implemented as: rule 3's zod validation happens by mapping the payload with
`mapStratzMatch` before it is cached — that is the dota-client edge in
practice; a payload that fails is skipped and counted, never stored. Rule 2's
"already in `matches` is never re-fetched" needs a bulk existence check, so
`VendorCache` gained `hasMatches(ids)`: pulling thousands of jsonb payloads
just to learn there is nothing to do would make a re-run free in calls but
expensive in I/O. A cached match still gets its `corpus_labels` row (0 calls) —
otherwise a match collected earlier by a report would sit in the corpus without
provenance.]_

5. **Id discovery per cohort** (⚠ verify-first — do NOT implement from
   memory, probe with ≤5 calls each and record in
   `.claude/skills/stratz-graphql/references/query-patterns.md`):
   - `--account`: existing STRATZ history paging (SPEC-0002, 100/page) →
     match ids → full `match(id)` payloads.
   - `--public`: candidate source OpenDota `GET /publicMatches` (returns
     recent public match ids + `avg_rank_tier`, free) — verify fields,
     then bucket ids by bracket so batches are spread, not one-bracket.
     Match payloads still come from STRATZ `match(id)` (one client, one
     mapping path).
     _[verified 2026-07-27 (6 calls). `min_rank`/`max_rank` filter exactly.
     Two findings changed the design: (1) called bare the feed returns
     matches minutes old — only ~3% ranked, 11% still running — so paging
     backwards is mandatory; (2) paging back 100 rows at a time covers
     minutes of wall-clock, not hours, so the run JUMPS the cursor
     (`INITIAL_ID_BACKOFF`, doubling until it lands on matches older than
     3h) instead of walking there. Rows are then kept only when ranked
     (`lobby_type === 7`), not Turbo (`game_mode !== 23`), finished, and
     old enough for STRATZ to have parsed them — the first live run spent
     3 of 20 STRATZ calls on NOT_FOUND before that last filter existed.]_
   - `--high-mmr`: candidate sources OpenDota `GET /proMatches` or STRATZ
     leaderboard players' histories — verify both, pick the cheaper per
     100 matches; label cohort `high-mmr`.
     _[verified 2026-07-27: BOTH OpenDota candidates are wrong for this
     cohort. `/publicMatches` cannot deliver Immortal at all —
     `min_rank=80` and `85` both return `avg_rank_tier: 75` (Divine 5), the
     value is clamped, not filtered — and `/proMatches` returns tournament
     games, a different game from a solo pub. STRATZ has no
     bracket-filtered match feed either (`matches(ids:)` is a bulk lookup).
     So cohort (c) uses the STRATZ Immortal ladder:
     `leaderboard.season(request: { leaderBoardDivision })` → ~10 player
     ids per call (no paging on that request) → each player's ranked
     history at 100/page. ~2 calls for the first 100 ids, 1 per 100 after.
     Ladder membership is NOT trusted: every candidate match is kept only
     when its own lobby average is Immortal (`rank >= 80` via
     `bracketFromRankTier`), because a top-ladder player also queues with
     lower-calibrated teammates. The top OpenDota band ships honestly
     labelled `public:DIVINE` rather than borrowing the "high-mmr" name.]_
6. **Budget etiquette:** default `--max-calls` leaves ≥500 calls of daily
   headroom for interactive use; the run refuses to start (clear message,
   no calls) if the estimate exceeds what's left.

### Failure modes

- Vendor 429/5xx → existing typed retry/backoff in dota-client; repeated
  failure on one id → skip, count, continue.
- Unparsed/too-short match payload → store anyway (raw cache is not
  analysis; detectors decide later what's usable). _[implemented as: this holds
  for a **thin** payload (a short match, no per-minute series) — it is stored,
  and detectors stay silent on it later. It does NOT hold for a payload that
  fails the zod schema: rule 3 wins, and it is skipped and counted. The two
  bullets only look contradictory — "missing fields" and "wrong shape" are
  different failures, and only the second means we don't understand the data.]_
- DB down → fail fast before any vendor call is spent.

## Acceptance criteria (testable)

- [x] Re-running an ingest whose matches are all cached performs **0**
      vendor calls (integration test with the in-memory budget + fake
      fetch, same pattern as `periodRoutes.test.ts`).
      _[implemented as: 0 **match** calls. History paging still runs — the
      player has probably played since, and an ingest that can't see new games
      is useless. Asserted exactly: on the test fixture the only new call is
      `history:0`. Steady-state cost, stated plainly: paging always restarts at
      `skip=0` and walks the whole history, so a re-run against an N-game
      history costs ceil(N/100) calls before it fetches anything new (16 calls
      at the founder's 1 535 games). Cheap enough to leave alone; if it ever
      isn't, stop paging at the first page that comes back fully cached.]_
- [x] Ingesting N uncached matches performs ≤ N + ceil(N/100) + K calls
      (payload + id-paging + bounded discovery overhead K documented in the
      script) — asserted with a call-counting fake. _[K = 0 for cohort (a):
      the ids come from the history pages themselves, so there is no separate
      discovery step. Test: 120 matches → exactly 122 calls.]_
- [x] `BudgetExhaustedError` mid-run → clean stop, resume summary printed,
      already-stored matches persist; the next run continues without
      re-fetching them. _[same clean stop for the run's own `--max-calls`
      ceiling (`MaxCallsReachedError`); both asserted, including the resume
      run. Any other error still throws — a stop must never hide a bug.]_
- [x] `--dry-run` performs 0 vendor calls and prints an estimate.
      _[implemented as: the plan is read from the CACHED history summaries,
      because for cohort (a) id discovery IS a vendor call — a literal
      "page the history, then don't fetch" dry run would cost calls and break
      this very criterion. On a cold cache the estimate is therefore "0 known
      games"; run it after any earlier ingest/period analysis to see a real
      plan.]_
- [x] Every stored match has ≥1 `corpus_labels` row; `corpus:stats` reports
      per-cohort counts matching the DB.
- [x] Calls are strictly sequential (fake fetch asserts no overlap).
      _[the fake awaits a real timer between call entry and exit — otherwise
      "no overlap" would hold by construction and prove nothing.]_
- [x] Id-discovery endpoints/fields are live-verified and recorded in
      `query-patterns.md` before the implementation lands (≤5 probe calls
      per source). _[cohort (a) needs no new probe: it reuses
      `PLAYER_MATCH_HISTORY_QUERY` + `match(id)`, both live-verified
      2026-07-04 and already recorded. Cohorts (b)/(c) probed 2026-07-27 —
      6 OpenDota calls (free tier, no key) and 5 STRATZ introspection calls
      plus 1 live leaderboard call; all findings, including the two that
      changed the design, recorded in `query-patterns.md`. (Rule 5's
      `query-patterns.md` path was wrong — no `packages/dota-client/docs/`
      exists — and is corrected in place above.)]_
- [x] Cohorts (b)/(c) verified end-to-end against the live vendors
      (2026-07-27), then collected at scale: 500 public (496 stored, 4
      unavailable upstream = 0.8%) and 300 high-mmr (300 stored, 0 skipped).
      Bracket verification over the stored payloads: `high-mmr` is
      `rank 80-80` on all 300 rows — the per-match Immortal check works —
      while the public bands sit where their names claim (Herald+Guardian
      avg 21, Crusader+Archon 38, Legend+Ancient 55, Divine 75). All 821
      new payloads carry `deathEvents`, so the corpus is usable by the §1/§4
      attribution logic, not just by aggregate counts.

## Fair-play check

Post-match public data only, collected for offline analysis and benchmark
tuning. No live matches, no per-player targeting beyond consented/owned
accounts (founder's own history; public matches are anonymous aggregates by
bracket). No memory/automation/file-mod/GSI.

## Data & dependencies

- STRATZ: existing `PLAYER_MATCH_HISTORY_QUERY` + `match(id)`; possibly
  leaderboard (verify). OpenDota: `/publicMatches`, `/proMatches` (verify;
  REST client addition to `packages/dota-client`, server-side only, own
  budget key `opendota`, free tier 50k/mo · 60/min).
- DB: `matches` (reused), `corpus_labels` (new), `vendor_call_counters`
  (reused). Drizzle migration required. _[implemented as: no "runs" table.
  `corpus:stats`'s "last run status" is derived — newest `added_at` per cohort
  plus the per-day rows already in `vendor_call_counters`. Reading the daily
  counter needs a read on the budget port (`used` / `usage`), which it did not
  have; both are report-only and don't touch `consume`.]_
- Docs same-commit: this spec's criteria ticked, `query-patterns.md`
  entries, CLAUDE.md command list (`corpus:ingest`, `corpus:stats`).

## Non-goals / future

Scheduled nightly ingestion; corpus-wide derived stats tables (only when a
concrete detector needs SQL-side aggregation); replay (.dem) collection;
purging/retention policy (matches are small jsonb rows; revisit at GBs).
