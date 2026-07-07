# Spec: 0006 — Progress tracking (persisted reports + stat deltas)

- **Status:** approved (founder, 2026-07-07) — ready to implement
- **Owner:** founder
- **Related:** SPEC-0003 (structured `GameFocus` this consumes), SPEC-0002
  (history/window machinery + statistical hygiene), ADR-0006 (Postgres),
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
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

- Rows are **immutable**: re-requesting a report for the same match returns
  the stored row (cache semantics, 0 LLM calls); an explicit `regenerate`
  flag inserts a NEW row (both kept — history of what the user actually
  saw). Latest row wins for display.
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

- **Verdict rules (hygiene):** `insufficient-data` when
  `gamesConsidered < 5` — the UI says "зіграй ще X ігор", never an early
  verdict. `holding` when `gamesHit / gamesConsidered ≥ 0.6`. Thresholds
  are constants in core, covered by tests.
- The NEXT generated match report embeds the latest `FocusProgress` as a
  "минулий фокус" block (observation kind — recognition/status, not new
  advice), so the loop is visible exactly where the user already is.

### Stat deltas (founder's ask)

- Core pure function `computeStatDeltas(history, metricIds)`: for each
  tracked metric (v1: `deaths`, `csAtTen`, `killParticipation` — the
  metrics detectors already compute from stored data), compare the last
  **N = 10** ranked games vs the **10 before them** (windows too short →
  metric omitted, never padded).
- Output per metric: `{ metricId, recentMedian, priorMedian, delta, sampleRecent, samplePrior }`.
- **Phrasing rules (rubric-checked):** sample sizes always shown ("останні
  10 vs попередні 10"); direction language only — "став помирати менше:
  медіана 7 → 5" — no causal claims ("завдяки фокусу" is banned; if a focus
  existed in the window the UI may show both facts side by side and let the
  user connect them); regression-to-mean caution applies (SPEC-0002 rules).
- Surfaces in the web progress block and MAY be referenced by the narrative
  only via computed findings (ADR-0004 unchanged).

### Errors / edge cases

- No persisted report / no structured focus yet → progress endpoint returns
  an explicit `NO_FOCUS` state (web shows "згенеруй перший звіт").
- Zero games after the focus report → `insufficient-data`, 0 vendor calls
  beyond the normal history top-up.
- Player switched heroes/roles wholesale in the window → deltas still
  computed (they're per-player, not per-hero) but the block carries a
  data-coverage note ("інший пул героїв — порівняння шумніше").
- Focus metric not derivable from summaries (future metric ids) →
  `insufficient-data` with a coverage note, never a fabricated value.

## Acceptance criteria (testable)

- [ ] Requesting a report twice for the same match performs 0 LLM calls the
      second time and returns byte-identical `report` jsonb; `regenerate`
      inserts a second row and both remain readable.
- [ ] Session A cannot read session B's reports (403; extends the existing
      auth describe block).
- [ ] `computeFocusProgress`: fixtures for holding (4/6 games ≤5 deaths →
      "holding", median correct), not-holding, and 4-game
      `insufficient-data`; deterministic across runs.
- [ ] `computeStatDeltas`: 20-game fixture → correct medians/deltas with
      sample sizes; 12-game fixture → prior window short ⇒ metric omitted.
- [ ] Rubric/regex test: progress texts contain sample-size phrasing and no
      causal connectives ("завдяки", "бо", "because").
- [ ] The next report after a focused one contains the "минулий фокус"
      observation block referencing the stored focus (integration test
      through the API with the in-memory DB fallback).
- [ ] Drizzle migration adds `reports`; `pnpm db:backup` captures it (smoke:
      backup file contains the table).
- [ ] Docs same-commit: SPEC-0001 report contract note (persistence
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
