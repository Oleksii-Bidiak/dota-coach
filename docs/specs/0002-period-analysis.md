# Spec: 0002 — Period analysis (best/worst window → habit findings)

- **Status:** draft — for founder review
- **Owner:** founder
- **Related:** ROADMAP Phase 1 (slices 2 & 4); SPEC-0001 (report pipeline);
  ADR-0004 (grounding), ADR-0005 (bracket benchmarks), ADR-0006 (Postgres
  cache); rule `.claude/rules/analysis-quality.md` (insight ladder +
  statistical hygiene)

## Problem / why

A single-match report states facts the player often already senses ("died
twice pre-10"). The development direction lives **across** matches: comparing
the player's best stretch against their worst and surfacing what actually
differed turns obvious per-match facts into habit-level findings ("you died
≥2 times pre-10:00 in 7 of 10 games of your worst window, on different
heroes — that's a habit, not variance"). This is the product thesis: coach
decisions and habits, not stat recitation.

Honesty constraint baked in: public APIs expose **no per-match MMR**, so
"climb"/"slump" are defined by rolling winrate and medal (seasonRank) changes,
and named as such — never as MMR deltas.

## Scope

- **In:** ingest a player's ranked-match history (summaries) into the existing
  Postgres vendor cache plus a derived `player_match_facts` table; detect the
  best and worst windows; compare a **pre-registered factor list** between
  them; return a `PeriodReport` (habit findings + exactly one development
  focus); render it in the web app.
- **Out:** per-match MMR claims; tilt/mental-health framing (cadence facts
  only, no clinical language); scheduled/automatic re-ingest (manual refresh
  in this slice); per-minute time-series detectors (Phase 2); team/multi-player
  comparison; progress-tracking UI over the focus (Phase 1 slice 4 builds on
  this spec's output).

## Behaviour (the contract)

- **Inputs:** `steamAccountId` (Steam32; the web form also accepts Steam64 and
  profile-URL forms and converts — Steam32 = Steam64 − 76561197960265728),
  optional `historySize` (default 200, max 500 most recent ranked matches).
- **Flow:** user requests period analysis → API ensures history summaries are
  ingested (cache-first) → core selects windows and computes factor deltas →
  `PeriodReport` returned and rendered.
- **Output — `PeriodReport`:**
  - `windows`: best and worst, each with date range, games count, winrate,
    and medal at the window edges when resolvable (omitted otherwise).
  - `findings[]` (2–6): each names a factor from the pre-registered list,
    gives its value in both windows **with sample sizes**, and is phrased as a
    correlation/hypothesis ("у найкращому вікні… у найгіршому…"), never as a
    proven cause.
  - exactly one `developmentFocus`, tied to the strongest finding and phrased
    as a checkable behaviour ("наступні 10 ігор: ≤1 смерть до 10:00"), so
    progress tracking can later verify it.
  - `dataCoverage` note when history < 60 games, windows overlap, or a factor
    was dropped for missing data.
- **Errors / failure modes** (SPEC-0001 envelope):
  - `NO_HISTORY` (422): fewer than 30 ranked matches — actionable message.
  - `WINDOWS_INDISTINGUISHABLE` (422): best and worst windows not meaningfully
    separable (uniform winrate) — honest "no signal yet" guidance, never
    fabricated findings.
  - Vendor errors (404/429/502/503) exactly as in SPEC-0001.
- **Edge cases:** a role/hero switch mid-history surfaces as a finding itself
  (hero-pool/role factors), not as noise; win/loss streaks at the history edge
  are clipped by the minimum window size and the clipping is visible via
  sample sizes; missing per-factor data (e.g. party flag) drops the factor
  into `dataCoverage` — never guessed.

### Pre-registered factor list (changing it = spec change, same commit)

1. Hero-pool width (distinct heroes per game) + top-hero share.
2. Role stability (share of games on the primary role).
3. Session cadence: games per session, share queued <10 min after a loss,
   share of games started after midnight local time.
4. Party vs solo share — only if the data source exposes it (verify live;
   otherwise dropped, see `dataCoverage`).
5. Performance vs the player's own history median: GPM, CS@10, deaths,
   kill participation.
6. Game-duration distribution (median + share of games >45 min).

Statistical hygiene (per `analysis-quality` rule): windows ≥15 games (target
~20, rolling winrate); factors fixed above — no post-hoc metric fishing;
sample sizes always shown; correlate phrasing only (selection bias, regression
to the mean and matchmaking pull make causal claims dishonest).

## Acceptance criteria (testable)

- [ ] Given ≥60 cached ranked matches, when analysis runs, then both windows
      have ≥15 games, findings number 2–6, each finding carries both windows'
      values and sample sizes, and exactly one `developmentFocus` is returned.
      (unit tests on window selection + selection logic)
- [ ] Finding ids are a subset of the pre-registered factor list — a test
      enumerates allowed ids and fails on anything new. (anti-fishing pin)
- [ ] Given a uniform-winrate fixture, the API responds 422
      `WINDOWS_INDISTINGUISHABLE`; no findings are fabricated. (integration test)
- [ ] Given a fixture missing a factor's data (no party flag), that factor is
      absent from findings and named in `dataCoverage`. (stripped-fixture test)
- [ ] Repeat analysis of an already-ingested player performs **zero** vendor
      calls (integration test with a counting fake client); first ingest of a
      500-match history performs ≤ ceil(500/100) summary calls plus deep
      fetches only for matches inside the two windows.
- [ ] `player_match_facts` is rebuildable from the raw jsonb cache alone
      (rebuild test) — the DB stays fully recoverable.
- [ ] Fair-play wording assertion (same regex family as SPEC-0001) passes on
      the period-report text; no live/in-match framing.
- [ ] Window/factor/selection logic is pure `packages/core` code with unit
      tests; API adds integration tests for the endpoint.

## Fair-play check

Post-match history only: finished ranked matches of the requesting player.
No live data, no overlays, no in-match consumption — the output drives
between-match habit change. Green zone.

## Data & dependencies

- **STRATZ (primary):** `player.matches` paged summaries (~100/call — verify
  live); existing match payload query for deep fetches inside windows; medal
  via per-match seasonRank if available (verify live; degrade to winrate-only
  windows). Default-token quota envelope: 20/s · 250/min · 2000/h · 10000/day;
  a client-side limiter (~150/min) keeps bulk ingest under the per-minute cap
  and interactive requests take priority over ingest.
- **OpenDota (verified probe 2026-06-18, `../dota-analytics/docs/opendota_probe.md`):**
  fallback and Phase-2 time-series source (`lh_t`, `gold_t`/`xp_t`,
  `teamfights`, `purchase_log`, `obs_log`, `lane_efficiency_pct`); parsed-only
  fields need `POST /request/{match_id}` + polling — deferred past this slice.
- **DB:** new `player_match_facts` table, one row per player-match (steam
  account id, match id, hero id, role, won, started_at, duration, gpm,
  cs@10, deaths, kill participation, party flag?, medal?), extracted from the
  cached jsonb at ingest; exists so window/factor analysis is a SQL/pure-fn
  pass over typed columns instead of re-parsing jsonb. Derived data only —
  raw jsonb cache stays the source of truth (ADR-0006).
- **Core types:** `MatchFacts`, `PeriodWindow`, `PeriodFinding`,
  `PeriodReport`.
- **API:** `POST /api/period-reports` `{ steamAccountId, historySize? }` →
  `PeriodReport`; reuses SPEC-0001 error envelope and deps injection.

## Non-goals / future

Scheduled auto-ingest and freshness jobs; tilt/mental framing beyond cadence
facts; time-series and replay-based detectors (Phase 2); team-level periods
(Phase 3); progress tracking UI over `developmentFocus` (next slice, builds on
this output).
