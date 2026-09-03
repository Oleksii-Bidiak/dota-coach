> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0002 — Period analysis (best/worst window → habit findings)

- **Status:** implemented (approved by founder + shipped 2026-07-04; deviations
  from the draft are recorded inline as _[implemented as]_ notes)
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
  Postgres vendor cache; detect the best and worst windows; compare a
  **pre-registered factor list** between them; return a `PeriodReport` (habit
  findings + exactly one development focus); render it in the web app.
  _[implemented as:_ raw rows land in `player_match_summaries` and MatchFacts
  are mapped in-process per request — the draft's derived `player_match_facts`
  SQL table is deferred until SQL-side aggregation is actually needed
  (Simplicity First; ~500 rows map in milliseconds)._]_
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
  ingested (cache-first) → core selects the windows → the API deep-fetches the
  payload of the **window matches only** and merges the metrics the summary row
  does not carry (cs@10, kill participation) → core recomputes the factors over
  the enriched facts → `PeriodReport` returned and rendered. Window choice
  reads only win/loss order, so enriching cannot move the windows between the
  two passes. _[the two passes and their window-only scope were implicit in
  "Data & dependencies" until 2026-07-29; factor 5's amendment turns on this
  detail, so it belongs here]_
- **Output — `PeriodReport`:**
  - `windows`: best and worst, each with date range, games count, winrate,
    and a bracket when resolvable (omitted otherwise). _[implemented as:_ the
    bracket is the median **lobby-average rank** of the window's matches
    (live verification showed STRATZ has no historical per-match player
    medal — `seasonRank` is current-only), and the UI labels it "lobby avg"
    so it is never mistaken for the player's own medal._]_
  - `findings[]` (2–6): each names a factor from the pre-registered list,
    gives its value in both windows **with sample sizes**, and is phrased as a
    correlation/hypothesis ("у найкращому вікні… у найгіршому…"), never as a
    proven cause. A finding that compares against the history states the
    games that history median was computed over, next to the number
    _[added 2026-07-29 — the performance factor printed a median with no
    sample size beside it, which the statistical-hygiene rule requires]_.
  - exactly one `developmentFocus`, tied to the strongest finding and phrased
    as a checkable behaviour ("наступні 10 ігор: ≤1 смерть до 10:00"), so
    progress tracking can later verify it.
  - `dataCoverage` note when history < 60 games, windows overlap, a factor was
    dropped for missing data, or a performance metric was dropped for having
    no history to compare itself against (see factor 5).
  - `noiseGate` _[added 2026-08-03]_: the gate the report cleared —
    `{ realGap, shuffledP95, shuffles }` — surfaced so the report shows its
    comparison's denominator (statistical-hygiene rule); the web renders it
    as one transparency line next to `dataCoverage`.
- **Errors / failure modes** (SPEC-0001 envelope):
  - `NO_HISTORY` (422): fewer than 30 ranked matches — actionable message.
  - `WINDOWS_INDISTINGUISHABLE` (422): the best-vs-worst winrate gap does not
    **strictly** beat the p95 of the player's **own shuffled win/loss order** —
    honest "no stretch stands out from your own noise" guidance, never
    fabricated findings; the message quotes the player's real gap and their
    noise p95, so the refusal is verifiable. _[amended 2026-08-03:_ the
    original prose here said "not meaningfully separable (uniform winrate)",
    which never described the shipped code — the actual gate was a fixed
    15 pp gap this spec did not state. The 2026-07-29 sweep measured that gap
    meaningless: reshuffles of the founder's own win/loss order cleared it in
    99–100% of runs at every history size, with the shuffled p95 sitting
    ABOVE the real median gap — the gate admitted pure selection-bias noise
    as "best/worst stretches". Founder decision 2026-07-30, option (a): the
    null model is the player's own shuffled history, knowingly accepting the
    feature speaks much less often — a quiet report is the correct outcome,
    not a regression. Contract: 200 reshuffles (mulberry32, seed 1,
    Fisher–Yates over the win flags only), each re-scanned by the same
    rolling-sum window scan as the real pass, nearest-rank p95 over the
    UNCENSORED gap distribution, and the real gap must be strictly greater —
    ties fail (conservative). Deterministic by construction, so repeat
    analyses stay byte-identical. Estimator stability is measured in
    `periodNull.ts` (`GATE_SHUFFLES` comment): p95 moves at most one window
    quantum (5 pp) across seeds 1–5 and 200→1000 shuffles._]_
  - Vendor errors (404/429/502/503) exactly as in SPEC-0001.
- **Edge cases:** a role/hero switch mid-history surfaces as a finding itself
  (hero-pool/role factors), not as noise; win/loss streaks at the history edge
  are clipped by the minimum window size and the clipping is visible via
  sample sizes; missing per-factor data (e.g. party flag) drops the factor
  into `dataCoverage` — never guessed.

### Pre-registered factor list (changing it = spec change, same commit)

1. Hero-pool width (distinct heroes per game) + top-hero share.
2. Role stability (share of games on the primary role).
3. Session cadence: share queued <10 min after a loss, share of games
   started after midnight local time. _[corrected 2026-08-03:_ the draft also
   promised "games per session", which was never implemented —
   `sessionCadence` ships the requeue and night shares only, and no session
   definition existed anywhere in the code. Struck rather than retrofitted:
   implementing it now would silently change a shipped factor's strength
   ordering, and the session concept the draft never defined now lives in
   factor 7 with a measured gap constant. If games-per-session is ever
   wanted, it re-enters as its own pre-registered spec change._]_
4. Party vs solo share — only if the data source exposes it (verify live;
   otherwise dropped, see `dataCoverage`).
5. Performance vs the player's own history median: GPM, CS@10, deaths,
   kill participation. _[amended 2026-07-29:_ a metric joins this factor only
   when it is present on at least half of **each window and of the history
   between them**; the insight names the games its median was computed over.
   A metric that clears the window bars but not the between-games bar is
   dropped from the finding **entirely** — both window values and the history
   figure — and named in `dataCoverage` instead; a factor whose title is
   "performance vs your own median" has nothing to say about a metric with no
   median. Why: CS@10 and kill participation come from the deep payload, which
   is fetched for the **two windows only** (see "Flow"), so their "history
   median" was the median of the best and worst stretches by construction — at
   the default 200-game history, ~40 games out of 200, and the two most extreme
   ones. A per-window bar alone does not catch it: at a 60-game history the two
   windows are 40 of the 60 games, so any share-of-the-whole-history rule passes
   at exactly the sizes where the bias is largest per game. **Consequence, and
   it is the normal case rather than an edge one:** `periodService` never
   enriches a between-game, so at every `historySize` where the windows leave a
   gap — which is all of them above the 30–40 minimum — CS@10 and kill
   participation can no longer reach this factor at all, and the up-to-40 deep
   calls a cold period report spends feed no period finding (`laningDeaths` was
   never read here either). Whether that enrichment stays is a separate
   decision, tracked in BACKLOG._]_
6. Game-duration distribution (median + share of games >45 min).
7. Warm-up effect _[added 2026-08-03, catalog row 81]_: winrate of
   session-opening games vs the rest, from summary fields only (`won`,
   `startDateTime`, `durationSeconds` — never deep-payload metrics, so the
   factor-5 baseline machinery is not in play). A session opener is a game
   whose gap since the previous game ENDED reaches `SESSION_GAP_SECONDS`
   (3600 — measured on the founder's 1606 summaries: the inter-game gap
   histogram is bimodal with 714 gaps at 10–30 min and 623 above 8 h; the
   30 min–8 h valley holds 193, and the rejected 1800/14400 candidates
   respectively split hour-long pauses into "sessions" and merge multi-hour
   breaks). The history's first game is excluded — its opener status is
   unknowable, and unknown degrades to omission. Minimum split: 3 openers
   AND 3 later games per window, 10 and 10 across the history (the "half
   the window" bar cannot apply — a 20-game window held a median of 9
   openers on the founder's history with 0% of windows under 3; the bars
   guard the marathon-session shape instead); otherwise the factor drops
   into `dataCoverage`. Labels give each window's split with counts,
   `sample` is the window's opener count, the insight quotes the
   history-wide split with both sample sizes, and the focus phrases both
   directions as checkable experiments.

Statistical hygiene (per `analysis-quality` rule): windows ≥15 games (target
~20, rolling winrate); factors fixed above — no post-hoc metric fishing;
sample sizes always shown; correlate phrasing only (selection bias, regression
to the mean and matchmaking pull make causal claims dishonest). The
best/worst framing itself is gated on the player's own shuffled null (see
`WINDOWS_INDISTINGUISHABLE` above) — the self-calibrating form of the
"relative beats absolute" rule: no fixed gap constant survives here
_[amended 2026-08-03]_.

## Acceptance criteria (testable)

- [x] Given ≥60 cached ranked matches, when analysis runs, then both windows
      have ≥15 games, findings number 2–6, each finding carries both windows'
      values and sample sizes, and exactly one `developmentFocus` is returned.
      _(verified: `packages/core/src/analysis/period.test.ts`)_
- [x] Finding ids are a subset of the pre-registered factor list — a test
      enumerates allowed ids and fails on anything new. (anti-fishing pin)
      _(verified: "only uses factors from the pre-registered list")_
- [x] Given a uniform-winrate fixture, the API responds 422
      `WINDOWS_INDISTINGUISHABLE`; no findings are fabricated.
      _(verified: `apps/api/src/routes/periodRoutes.test.ts`)_
- [x] A history whose gap clears the old fixed 15 pp floor but not the p95 of
      its own shuffled null answers 422 — the old gate's false positive,
      mutation-checked: a revert to the fixed-gap gate fails this test.
      _(added 2026-08-03 — verified: core "refuses a gap the player's own
      shuffled history produces")_
- [x] An admitted report carries `noiseGate` with `realGap > shuffledP95`,
      and the determinism criterion holds through the seeded shuffles: repeat
      analysis of identical input is byte-identical.
      _(added 2026-08-03 — verified: core "admits a report only past its own
      noise" + "is deterministic for identical input")_
- [x] Given a fixture missing a factor's data (no party flag), that factor is
      absent from findings and named in `dataCoverage`. (stripped-fixture test)
      _(verified: core "degraded data" suite)_
- [x] A performance metric present **only inside the two windows** is absent
      from the performance finding altogether — no window values, no history
      median — and is named in `dataCoverage`; the same metric present across
      the history does appear, and its insight quotes the median over the whole
      history rather than over the windows; when the two windows cover the whole
      history it is kept, because then the windows are the history.
      _(added 2026-07-29 — verified: core "the performance baseline is history,
      not the windows" suite. Mutation-checked case by case: the drop case is
      the one that fails on a straight revert of the fix; the two keep cases
      fail when the rule over-blocks, which is the opposite defect and needs
      its own guard.)_
- [x] Repeat analysis of an already-ingested player performs **zero** vendor
      calls; ingest pages ≤ ceil(historySize/100) summary calls plus deep
      fetches only for matches inside the two windows.
      _(verified: api integration tests with a counting fake client; live
      smoke 2026-07-04: first run 42 calls / 14s, repeat 0 calls / 0.1s)_
- [x] Facts stay rebuildable from the raw jsonb cache alone — the DB stays
      fully recoverable. _(holds by construction: MatchFacts are mapped
      in-process from `player_match_summaries` rows on every request; there
      is no derived table to drift)_
- [x] Fair-play wording assertion (same regex family as SPEC-0001) passes on
      the period-report text; no live/in-match framing.
      _(verified: core fair-play test)_
- [x] Window/factor/selection logic is pure `packages/core` code with unit
      tests; API adds integration tests for the endpoint.
      _(verified: 17 core tests + 12 api tests)_

## Fair-play check

Post-match history only: finished ranked matches of the requesting player.
No live data, no overlays, no in-match consumption — the output drives
between-match habit change. Green zone.

## Data & dependencies

- **STRATZ (primary):** `player.matches` paged summaries (take ≤100/call +
  `skip` — live-verified 2026-07-04); existing match payload query for deep
  fetches inside windows; per-match `rank` (lobby average) as the bracket
  proxy. Default-token quota envelope: 20/s · 250/min · 2000/h · 10000/day.
  _[implemented as:_ quota protection is a **hard daily budget**
  (`STRATZ_DAILY_CALL_BUDGET`, default 8000, counted per UTC day in
  `vendor_call_counters`, retries included; exhaustion → 429 `QUOTA_BUDGET`)
  plus strictly sequential ingest/enrichment fetches. A per-minute limiter
  with interactive-priority queueing is deferred until background ingest
  actually competes with interactive traffic._]_
- **OpenDota (verified probe 2026-06-18, `../dota-analytics/docs/opendota_probe.md`):**
  fallback and Phase-2 time-series source (`lh_t`, `gold_t`/`xp_t`,
  `teamfights`, `purchase_log`, `obs_log`, `lane_efficiency_pct`); parsed-only
  fields need `POST /request/{match_id}` + polling — deferred past this slice.
- **DB:** new `player_match_summaries` table — one raw jsonb row per
  (player, match), immutable, first write wins (ADR-0006 spirit); MatchFacts
  are mapped from these rows in-process per request. The draft's derived
  `player_match_facts` typed table is **deferred**: ~500 rows map in
  milliseconds, and a derived table would only earn its keep once SQL-side
  aggregation across many players is needed. Plus `vendor_call_counters`
  for the daily call budget.
- **Core types:** `MatchFacts`, `PeriodWindow`, `PeriodFinding`,
  `PeriodReport`.
- **API:** `POST /api/period-reports`
  `{ steamAccountId, historySize?, refresh?, timezoneOffsetMinutes? }` →
  `{ report: PeriodReport }`; reuses SPEC-0001 error envelope and deps
  injection. `refresh` forces a re-page of the history (a larger
  `historySize` alone never tops up a usable cache — that guarantee is what
  keeps repeats at zero vendor calls); the timezone offset feeds the
  night-games split.

## Non-goals / future

Scheduled auto-ingest and freshness jobs; tilt/mental framing beyond cadence
facts; time-series and replay-based detectors (Phase 2); team-level periods
(Phase 3); progress tracking UI over `developmentFocus` (next slice, builds on
this output).
