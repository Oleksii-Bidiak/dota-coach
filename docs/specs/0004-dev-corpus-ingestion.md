# Spec: 0004 — Dev-corpus ingestion (fill the DB during development)

- **Status:** approved (founder, 2026-07-07) — ready to implement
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

5. **Id discovery per cohort** (⚠ verify-first — do NOT implement from
   memory, probe with ≤5 calls each and record in
   `packages/dota-client/docs/query-patterns.md`):
   - `--account`: existing STRATZ history paging (SPEC-0002, 100/page) →
     match ids → full `match(id)` payloads.
   - `--public`: candidate source OpenDota `GET /publicMatches` (returns
     recent public match ids + `avg_rank_tier`, free) — verify fields,
     then bucket ids by bracket so batches are spread, not one-bracket.
     Match payloads still come from STRATZ `match(id)` (one client, one
     mapping path).
   - `--high-mmr`: candidate sources OpenDota `GET /proMatches` or STRATZ
     leaderboard players' histories — verify both, pick the cheaper per
     100 matches; label cohort `high-mmr`.
6. **Budget etiquette:** default `--max-calls` leaves ≥500 calls of daily
   headroom for interactive use; the run refuses to start (clear message,
   no calls) if the estimate exceeds what's left.

### Failure modes

- Vendor 429/5xx → existing typed retry/backoff in dota-client; repeated
  failure on one id → skip, count, continue.
- Unparsed/too-short match payload → store anyway (raw cache is not
  analysis; detectors decide later what's usable).
- DB down → fail fast before any vendor call is spent.

## Acceptance criteria (testable)

- [ ] Re-running an ingest whose matches are all cached performs **0**
      vendor calls (integration test with the in-memory budget + fake
      fetch, same pattern as `periodRoutes.test.ts`).
- [ ] Ingesting N uncached matches performs ≤ N + ceil(N/100) + K calls
      (payload + id-paging + bounded discovery overhead K documented in the
      script) — asserted with a call-counting fake.
- [ ] `BudgetExhaustedError` mid-run → clean stop, resume summary printed,
      already-stored matches persist; the next run continues without
      re-fetching them.
- [ ] `--dry-run` performs 0 vendor calls and prints an estimate.
- [ ] Every stored match has ≥1 `corpus_labels` row; `corpus:stats` reports
      per-cohort counts matching the DB.
- [ ] Calls are strictly sequential (fake fetch asserts no overlap).
- [ ] Id-discovery endpoints/fields are live-verified and recorded in
      `query-patterns.md` before the implementation lands (≤5 probe calls
      per source).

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
  (reused). Drizzle migration required.
- Docs same-commit: this spec's criteria ticked, `query-patterns.md`
  entries, CLAUDE.md command list (`corpus:ingest`, `corpus:stats`).

## Non-goals / future

Scheduled nightly ingestion; corpus-wide derived stats tables (only when a
concrete detector needs SQL-side aggregation); replay (.dem) collection;
purging/retention policy (matches are small jsonb rows; revisit at GBs).
