> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0006 — Progress tracking (persisted reports + stat deltas)

- **Status:** implemented 2026-07-13 (`9023182` core, `7e59554` api, `c36bd8d`
  web + docs) — deviations recorded inline as _[implemented as: …]_
- **Owner:** founder
- **Related:** SPEC-0003 (structured `GameFocus` this consumes), SPEC-0002
  (history/window machinery + statistical hygiene), ADR-0006 (Postgres),
  SPEC-0005 §4 (cross-match death patterns — a second cross-match block
  served by this spec's progress endpoint, see below),
  BACKLOG P0 "Persist reports" + P1 "Progress tracking (Phase 1 slice 4)"

## Problem / why

Coaching without follow-up doesn't change behaviour. The loop closes when
the service can say: "2 тижні тому фокус був ≤5 смертей — в останніх 6 іграх
тримаєш 4.2". Founder addition (2026-07-05): the same stored history should
power **stat deltas** — "в останніх N матчах ти став помирати менше на
стільки-то" — the cheapest honest evidence that the product works, and the
retention hook.

Prerequisite folded in: reports must be **persisted** (LLM narratives are
non-deterministic → a generated report is user data; regeneration must not
silently change what the user saw).

## Scope

- **In:** `reports` table + persistence semantics; focus follow-through
  computation; stat-delta computation; "минулий фокус" block in the next
  report; a progress view block in web.
- **Out:** streaks/gamification, notifications/e-mail, multi-focus history
  UI beyond the latest focus, MMR claims of any kind, coach-side dashboards.

## Behaviour (the contract)

### Persistence

```ts
// apps/api/src/db/schema.ts
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  steamAccountId: bigint("steam_account_id", { mode: "number" }).notNull(),
  matchId: bigint("match_id", { mode: "number" }).notNull(),
  report: jsonb("report").notNull(), // the exact Report served, incl. narrativeSource
  // [amended 2026-08-02 by ADR-0011/SPEC-0031: rows written since then hold
  // the STRUCTURED shape (numbers, ids, render refs, frozen LLM prose) and
  // render at serve time; «what the user saw» narrows to the numbers, ids
  // and LLM prose — template WORDING is catalog-current by design]
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

- Rows are **immutable**: re-requesting a report for the same match returns
  the stored row (cache semantics, 0 LLM calls); an explicit `regenerate`
  flag inserts a NEW row (both kept — history of what the user actually
  saw). Latest row wins for display. _[noted 2026-08-03: the route response
  became the envelope `{ report, stored, storyAttached? }` so a client can
  tell a re-view from the SPEC-0018 late-story drop — the invariant here is
  untouched; the envelope only says out loud which branch served._]_
- Data routes stay session-scoped (SPEC-0001 v1b): a session reads only its
  own account's reports.
- `pnpm db:backup` becomes part of the founder's routine once real reports
  exist (already available; scheduling is a non-goal here).

### Focus follow-through

- Input: the account's **latest** persisted report with a structured
  `focus` (`{ metricId, comparator, target, insightId }`, SPEC-0003) + all
  stored ranked matches of that account **after** that report's match
  (`playerMatchSummaries`; ingest tops up via the existing SPEC-0002 path —
  budgeted, sequential, cache-first).
  _[implemented as: "latest" = the report about the most recent MATCH that
  carried a focus (ties → newest row), not the most recently generated one —
  "games since" must mean games played after the match we judged, or a report
  pulled up for an old match would count games the user played before ever
  seeing the advice. On the report path only reports about EARLIER matches
  count.]_
  _[implemented as: the focus metrics the detectors actually emit —
  `laningDeaths`, `csAtTen`, `killParticipation` — do NOT exist on a summary
  row; only `deaths` and `gpm` do. Taken literally this spec would leave the
  most common focus (laning deaths — the WK case's own) permanently
  `insufficient-data`. Founder decision 2026-07-13: the games a focus is judged
  on are deep-fetched (cache-first, sequential, budgeted, capped at 20 games
  and skipped entirely when the metric is already on the summary row), so every
  focus in the vocabulary is trackable. `MatchFacts` gains `laningDeaths`.
  Stat deltas stay free: they run on whatever is already stored, and a metric
  without data is omitted.]_
- Output (core pure function `computeFocusProgress`):

```ts
export interface FocusProgress {
  focus: GameFocus;
  gamesConsidered: number; // matches after the focus report
  gamesHit: number; // matches where comparator vs target held
  /** median of the focus metric in those games, e.g. 4.2 deaths */
  medianValue: number;
  verdict: "holding" | "not-holding" | "insufficient-data";
}
```

_[implemented as: `medianValue?: number` and an added `dataCoverage?: string`.
A metric with no data has no median, and emitting `0` would be a fabricated
value — the field is absent instead, with the reason in `dataCoverage` (the
spec's own edge cases already demand that note). `gamesConsidered` counts the
games after the focus report **that carry the focus metric**: a game with no
data can neither hit nor miss, and counting it as a miss would invent a
failure. The games left out are named in `dataCoverage`.]_

- **Verdict rules (hygiene):** `insufficient-data` when
  `gamesConsidered < 5` — the UI says "зіграй ще X ігор", never an early
  verdict. `holding` when `gamesHit / gamesConsidered ≥ 0.6`. Thresholds
  are constants in core, covered by tests.
- The NEXT generated match report embeds the latest `FocusProgress` as a
  "минулий фокус" block (observation kind — recognition/status, not new
  advice), so the loop is visible exactly where the user already is.
  _[implemented as: a top-level `Report.focusProgress?: FocusProgress` field,
  NOT an entry in `Report.insights` (founder decision 2026-07-13). An insight
  is contractually a grounded statement about THIS match with timestamps; a
  cross-match status block is not one, and putting it in `insights` would also
  eat a slot in the 4–7 range, enter the LLM prompt, and have to clear the
  groundedness gate with numbers from other matches. The web renders it as its
  own card, above the insights.]_

### Stat deltas (founder's ask)

- Core pure function `computeStatDeltas(history, metricIds)`: for each
  tracked metric (v1: `deaths`, `csAtTen`, `killParticipation` — the
  metrics detectors already compute from stored data), compare the last
  **N = 15** ranked games vs the **15 before them** (windows too short →
  metric omitted, never padded).
  _[amended 2026-07-29: N was 10 and should not have been. `.claude/rules/`
  `analysis-quality.md` mandates ≥15 games for a cross-match comparison, and
  this is one — the neighbouring `DEATH_PATTERN_MIN_GAMES = 10` is allowed to
  be lower only because it compares nothing between windows and carries a
  written carve-out saying so; stat deltas had no such carve-out and no
  argument for one. Two full windows need 30 games, which fit inside the 40
  `PROGRESS_HISTORY_GAMES` already pages, so the correction costs zero vendor
  calls. What it costs instead is silence: an account with 20–29 stored ranked
  games now gets no deltas where it used to get a comparison built on 10 games
  a side. That is the intended trade. Both halves are pinned by tests — the
  ≥15 rule in core, and `PROGRESS_HISTORY_GAMES >= DELTA_WINDOW * 2` in the
  API, so raising N past 20 fails loudly instead of silently never computing.]_
- Output per metric: `{ metricId, recentMedian, priorMedian, delta, sampleRecent, samplePrior }`.
- **Phrasing rules (rubric-checked):** sample sizes always shown ("останні
  15 vs попередні 15"); direction language only — "став помирати менше:
  медіана 7 → 5" — no causal claims ("завдяки фокусу" is banned; if a focus
  existed in the window the UI may show both facts side by side and let the
  user connect them); regression-to-mean caution applies (SPEC-0002 rules).
- Surfaces in the web progress block and MAY be referenced by the narrative
  only via computed findings (ADR-0004 unchanged).

### Errors / edge cases

- No persisted report / no structured focus yet → progress endpoint returns
  an explicit `NO_FOCUS` state (web shows "згенеруй перший звіт").
  _[implemented as: `GET /api/players/:steamAccountId/progress` → 200 with
  `ProgressReport.focusState: "no-focus" | "tracking"` (a 4xx would be wrong —
  the request is fine, and the stat deltas still ship without a focus). Costs
  zero vendor calls beyond the one-page history top-up when no focus exists.]_
- Zero games after the focus report → `insufficient-data`, 0 vendor calls
  beyond the normal history top-up.
- Player switched heroes/roles wholesale in the window → deltas still
  computed (they're per-player, not per-hero) but the block carries a
  data-coverage note ("інший пул героїв — порівняння шумніше").
- Focus metric not derivable from summaries (future metric ids) →
  `insufficient-data` with a coverage note, never a fabricated value.

## Acceptance criteria (testable)

- [x] Requesting a report twice for the same match performs 0 LLM calls the
      second time and returns byte-identical `report` jsonb _[amended 2026-08-02: for structured rows the identical thing is the stored STRUCTURE; the rendered strings are rebuilt per serve — ADR-0011]_; `regenerate`
      inserts a second row and both remain readable.
      (`progressRoutes.test.ts` — "serves the stored report on a repeat
      request", "regenerate inserts a NEW row")
- [x] Session A cannot read session B's reports (403; extends the existing
      auth describe block).
- [x] `computeFocusProgress`: fixtures for holding (4/6 games ≤5 deaths →
      "holding", median correct), not-holding, and 4-game
      `insufficient-data`; deterministic across runs. (Plus: games missing
      the metric are left out, not counted as misses; an underivable metric
      returns `insufficient-data`, never a value.)
- [x] `computeStatDeltas`: a `DELTA_WINDOW * 2`-game fixture → correct
      medians/deltas with sample sizes; a `DELTA_WINDOW + 2`-game fixture →
      prior window short ⇒ metric omitted. _[amended 2026-07-29: this read
      "20-game" and "12-game", the literal sizes when `DELTA_WINDOW` was 10.
      Stated against the constant now, the way `progress.test.ts` generates
      them, so the next change to N does not silently falsify this line.]_
- [x] Rubric/regex test: progress texts contain sample-size phrasing and no
      causal connectives ("завдяки", "бо", "because") — `findCausalConnective`
      in core, matched on whole words so "бо" never fires inside "боротьба".
- [x] The next report after a focused one contains the "минулий фокус"
      observation block referencing the stored focus (integration test
      through the API with the in-memory DB fallback) — end-to-end: a report
      sets a `laningDeaths` focus, six games follow, the next report carries
      `focusProgress` 6/6 "holding".
- [x] Drizzle migration adds `reports`; `pnpm db:backup` captures it (smoke:
      backup file contains the table) — `0003_gigantic_wendell_vaughn.sql`,
      verified against the dev DB 2026-07-13.
- [x] Docs same-commit: SPEC-0001 report contract note (persistence
      semantics), this spec's criteria ticked, BACKLOG lines moved to Done.

## Fair-play check

Post-match only: stored analyses of finished matches and cross-match
statistics. Progress feedback is between-games education; nothing surfaces
during a live match. No memory/automation/file-mod/GSI.

## Data & dependencies

- DB: new `reports` table; existing `playerMatchSummaries`, `sessions`.
- Core: `GameFocus` (SPEC-0003), `computeFocusProgress`,
  `computeStatDeltas` — pure, unit-tested, no I/O (core-portability rule).
- API: report route gains persistence + `regenerate`; new/extended progress
  endpoint under the same bearer auth; zod at the boundary; integration
  tests per api rule.
- No new vendor fields; history top-up reuses SPEC-0002 ingest (budgeted).

## Non-goals / future

Per-hero/per-role progress splits; charts beyond the basic block (recharts
only, when it earns its place); focus streaks/badges; coach-configurable
thresholds; deleting/exporting user data (needed before public beta — GDPR
hygiene; tracked separately).
_[deletion resolved 2026-07-28 by SPEC-0010: operator-run erasure with a
transactional manifest; the self-service endpoint waits on Steam OpenID per
ADR-0009. EXPORT is still open — a different right and a different shape.]_
