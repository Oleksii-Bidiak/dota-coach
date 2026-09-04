---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 05
subsystem: ui
tags: [recharts, react, coverage, i18n, vitest, fastify, economy]

# Dependency graph
requires:
  - phase: 07-01
    provides: "STATE.md rulings: D-11 amended to LEVEL (not XP), the gold-lost pin retired, the ledger's pin column computed live"
  - phase: 07-03
    provides: "the «Табло» tracer's ScoreboardSection.tsx/MatchScoreboardView.tsx/matchRecordService.ts, extended here — never replaced"
provides:
  - "recharts@^3.10.1, the workspace's first (and only) charting library, into apps/web/package.json dependencies"
  - "packages/core/src/analysis/matchRecord.ts: toMinuteIndex (the phase's one seconds-to-minute function) and composeEconomyCurves (net worth copied verbatim, D-11's LEVEL curve as a named step function over levelUpTimes)"
  - "apps/api/src/services/matchRecordService.ts: curves/deaths/purchases on the existing /record payload — matchMetadataPlayers/heroDeaths/itemPurchases/goldLostSteps read through one widened getStreams call, gold cost attached via pairGoldLostSteps/goldLostBy"
  - "apps/web/src/components/EconomyCurveSection.tsx (new): ten net-worth lines + ten LEVEL lines (viewer highlighted via stroke=var(--color-accent)/var(--color-dim)), an accessible final-value summary per curve, and an accessible death/purchase marker list"
  - "apps/web/src/match/MatchScoreboardView.tsx: the economy tab shell — a state of the view, never a new address"
affects: [07-07, 07-09]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
actuals:
  tokens: 18277
  tasks: 3
  commits: 6

# Tech tracking
tech-stack:
  added: [recharts]
  patterns:
    - "toMinuteIndex(clockSeconds) — the ONE seconds-to-minute function for the whole phase, shared by both curves' x-axis and every death/purchase marker; a component never divides clockSeconds itself"
    - "A chart's accessible text equivalent renders as PLAIN markup beside the SVG, never derived from it — tests query the plain markup (getByRole/getByText), never SVG internals, which also sidesteps recharts' jsdom limitations (ResizeObserver/getBoundingClientRect) entirely"
    - "stroke reads var(--color-accent)/var(--color-dim) directly off packages/ui/src/theme.css's own custom properties — no hex literal, no getComputedStyle call, both themes re-colour for free"
    - "A tab is a state of a VIEW (useState + hidden attribute on always-mounted panels), never a new address — routing.ts/MATCH_VIEW_IDS untouched"

key-files:
  created:
    - apps/web/src/components/EconomyCurveSection.tsx
    - apps/web/src/components/EconomyCurveSection.test.tsx
  modified:
    - apps/web/package.json
    - pnpm-lock.yaml
    - packages/core/src/analysis/matchRecord.ts
    - packages/core/src/analysis/matchRecord.test.ts
    - apps/api/src/services/matchRecordService.ts
    - apps/api/src/routes/matchRecordRoutes.test.ts
    - apps/web/src/api.ts
    - apps/web/src/match/MatchScoreboardView.tsx
    - apps/web/src/match/MatchScoreboardView.test.tsx
    - apps/web/src/i18n.tsx

key-decisions:
  - "Task 1's checkpoint (recharts package-legitimacy, gate=blocking-human) was answered by the founder BEFORE this execution — «Підтверджую», 2026-09-04, at npmjs.com/package/recharts. Recorded here as the resolution rather than re-asked; installed with `pnpm --filter @dotacoach/web add recharts` at ^3.10.1."
  - "D-11's second curve is LEVEL per the founder's own STATE.md ruling (07-01 Task 3, Question 2, 2026-09-04) — derived from levelUpTimes as a step function bucketed by toMinuteIndex, never XP. Asserted in both locales that the label never contains the token XP."
  - "Gold cost per death is a bare number (RETIRED branch — the founder's own ruling on the gold-lost pin, 07-01 Task 3, Question 1, 2026-09-04): goldLostSteps is read and paired via packages/core's pre-registered pairGoldLostSteps/goldLostBy (SPEC-0067 §A.1), attached to the matching death, never a comparison or an average."
  - "Deliberate deviation from the plan's illustrative getStreams key COUNT: the text names three keys (matchMetadataPlayers, heroDeaths, itemPurchases); this plan's ACTUAL founder-ruled branch (gold-lost pin retired) needs a fourth (goldLostSteps) to compute the bare gold cost the SAME ruling instructs the plan to render. Still exactly-named, never the composed payload — the route test asserts the real four-key list rather than the plan's three-key illustration."
  - "curves/deaths/purchases are OPTIONAL on apps/web/src/api.ts's client-side MatchRecordResponse mirror only — the server always sends them — specifically to avoid widening the four PRE-EXISTING web test files (ScoreboardSection/CountersSection/MatchScoreboardView/App.routes) that already construct MatchRecordResponse fixtures without these fields. A narrower, more surgical change than touching all four."
  - "The chart's accessible text equivalent is NOT a fallback for a broken recharts render in jsdom — it is the primary thing tests assert against, by design, because recharts' ResponsiveContainer never renders real chart content in jsdom without mocking ResizeObserver/getBoundingClientRect (verified via Context7 docs before writing any test): the ResponsiveContainerContext returns null at 0x0 dimensions and the chart's children never mount at all. No mock was added; the plain-markup summary makes the mock unnecessary for correctness."
  - 'The tab shell was built with local <button>/<div role="tab(list|panel)"> markup rather than extending packages/ui''s existing Tabs.tsx, because Tabs.tsx has no aria-controls/tabpanel wiring and the plan''s own files_modified list never named packages/ui — extending a shared primitive for one caller''s stricter a11y need was out of this plan''s surgical scope.'

patterns-established:
  - "toMinuteIndex — the phase's one place a second becomes a minute; Task 3's markers and 07-07's itemisation timeline should reuse it rather than re-deriving"
  - "A recharts chart is always paired with a plain-markup accessible summary, tested independently of the SVG"

requirements-completed: []

coverage:
  - id: D1
    description: "recharts installed (checkpoint answered), the workspace's only charting library, verified by script across all other packages"
    verification:
      - kind: unit
        ref: "node -e verify recharts in dependencies (Task 1's own automated verify commands, re-run in this SUMMARY's Self-Check)"
        status: pass
    human_judgment: false
  - id: D2
    description: "composeEconomyCurves + toMinuteIndex: net worth copied verbatim (D-10), LEVEL curve as a named step function (D-11 amended), ten rows always (D-12), no smoothed/recomputed axis anywhere"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/matchRecord.test.ts (toMinuteIndex + composeEconomyCurves describe blocks, 7 new tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "EconomyCurveSection.tsx: ten net-worth + ten level lines, viewer highlighted, accessible final-value summary naming all ten heroes, LEVEL label never containing XP in either locale"
    verification:
      - kind: unit
        ref: "apps/web/src/components/EconomyCurveSection.test.tsx (8 tests: hero names, dash-vs-value, LEVEL-never-XP in both locales, loading/error)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Death and purchase markers with minuteIndex set at the service edge (never recomputed in the component), gold cost as a bare number on the retired branch, the tab shell inside «Табло» reachable by keyboard and not a new address"
    verification:
      - kind: unit
        ref: "apps/api/src/routes/matchRecordRoutes.test.ts (4-key getStreams assertion, minuteIndex/goldLost route tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/components/EconomyCurveSection.test.tsx (marker minute/clock behaviour tests, 2 tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/match/MatchScoreboardView.test.tsx (tab shell describe block, 3 tests: two tabs + keyboard, panel visibility, no address change)"
        status: pass
    human_judgment: false

# Metrics
duration: ~40 min
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 5: D-13's economy tab — net worth and LEVEL curves, death/purchase markers, recharts

**Ten net-worth lines and ten LEVEL lines (never XP) render from banked data in a new economy tab inside «Табло», carrying death markers (with a bare gold cost, since the founder's ruling retired that pin) and purchase markers on one shared minute axis computed by a single named function.**

## Performance

- **Duration:** ~40 min
- **Tasks:** 3 completed
- **Files modified:** 10 modified, 2 created

## Accomplishments

- **Task 1 — recharts installed.** The checkpoint (package-legitimacy, `gate="blocking-human"`) was answered by the founder before this execution: «Підтверджую», 2026-09-04, checked against `npmjs.com/package/recharts`. Installed with `pnpm --filter @dotacoach/web add recharts` at `^3.10.1`, into `dependencies` (ships in the bundle). Verified by script: no second charting library exists anywhere in the workspace, and `pnpm install --frozen-lockfile` succeeds.
- **Task 2 — the two curves.** `composeEconomyCurves` (`packages/core/src/analysis/matchRecord.ts`) copies `graphNetWorth` verbatim (D-10, zero computation) and derives D-11's amended second curve — LEVEL, not XP — from `levelUpTimes` as a named step function bucketed by the new `toMinuteIndex` export. `EconomyCurveSection.tsx` renders both as recharts `LineChart`s (ten lines each, the viewer's own line highlighted via `stroke="var(--color-accent)"` against the other nine's `var(--color-dim)`) plus a plain-markup accessible summary of each hero's final value — the thing tests actually assert against, since recharts renders no real chart content in jsdom without a `ResizeObserver`/`getBoundingClientRect` mock (verified via Context7 before writing a single test, and no such mock was added — the summary makes it unnecessary).
- **Task 3 — markers and the tab shell.** `matchRecordService.ts` widens its narrow `getStreams` call to four named columns (`matchMetadataPlayers`, `heroDeaths`, `itemPurchases`, `goldLostSteps` — a deliberate widening past the plan's own three-key illustration, because the founder's ruling on the SAME question requires reading `goldLostSteps` to render the bare gold cost that same ruling licenses). Every death/purchase marker carries `minuteIndex`, computed once via `toMinuteIndex` at the service edge — the component never recomputes it, proven by a fixture pinning two markers to the same `minuteIndex` with different `clockSeconds`. Gold cost per death comes from `packages/core`'s pre-registered `pairGoldLostSteps`/`goldLostBy` (SPEC-0067 §A.1), rendered as a bare number, no comparison (D-17). `MatchScoreboardView.tsx` adds the tab shell — «Рахунок» and «Економіка», both panels always mounted with `hidden` toggled so switching tabs never re-fetches the shared query, and `routing.ts`/`MATCH_VIEW_IDS` is completely untouched (D-13's «a tab is a state of the view, not a new address»).

## Task Commits

Each task was committed atomically (Task 2 followed the RED/GREEN TDD cycle its `tdd="true"` frontmatter required):

1. **Task 1: recharts, the workspace's first charting library** — `65fd007` (feat)
2. **Task 2 (RED): failing tests for toMinuteIndex/composeEconomyCurves** — `f3631bc` (test)
3. **Task 2 (GREEN): toMinuteIndex + composeEconomyCurves implemented** — `ef06e4a` (feat)
4. **Task 2 (web wiring): curves in the payload + EconomyCurveSection.tsx** — `2006220` (feat)
5. **Task 3: death/purchase markers + the economy tab shell** — `12508a3` (feat)

**Plan metadata:** (this commit, immediately following) — `docs(07-05): complete D-13's economy tab plan`

_Note: five commits above Task 1's, because Task 2's `tdd="true"` frontmatter required a genuine RED-then-GREEN pair for the core-level behaviour (`toMinuteIndex`/`composeEconomyCurves`) before the web wiring landed as its own commit — see "TDD Gate Compliance" below._

## Files Created/Modified

- `apps/web/package.json`, `pnpm-lock.yaml` — recharts `^3.10.1` added to `dependencies`
- `packages/core/src/analysis/matchRecord.ts` — `toMinuteIndex`, `HeroSeries`, `EconomyCurves`, `composeEconomyCurves` (new exports)
- `packages/core/src/analysis/matchRecord.test.ts` — 7 new tests across two `describe` blocks
- `apps/api/src/services/matchRecordService.ts` — `curves`/`deaths`/`purchases` on `MatchRecordResult`; widened `getStreams`; `deathMarkersWithGoldCost`/`purchaseMarkers` helpers
- `apps/api/src/routes/matchRecordRoutes.test.ts` — the four-key `getStreams` assertion (replacing the one-key assertion Tasks 1-3 of 07-02 shipped), 2 new marker/gold-cost tests
- `apps/web/src/api.ts` — `HeroSeries`, `EconomyCurves`, `EconomyDeathMarker`, `EconomyPurchaseMarker` mirrors; `curves`/`deaths`/`purchases` added as OPTIONAL fields on `MatchRecordResponse`
- `apps/web/src/components/EconomyCurveSection.tsx` (new) — the two recharts `LineChart`s, `FinalValuesList`, `MarkerList`
- `apps/web/src/components/EconomyCurveSection.test.tsx` (new) — 8 tests
- `apps/web/src/match/MatchScoreboardView.tsx` — the tab shell (`useId`/`useState`, `role="tab(list|panel)"`, `aria-selected`/`aria-controls`)
- `apps/web/src/match/MatchScoreboardView.test.tsx` — 3 new tab-behaviour tests
- `apps/web/src/i18n.tsx` — 13 new `UiStrings` keys (en + uk): economy view lead, both curve labels, the final-value summary label, the tab labels, the marker-list label and its two line-builder functions

## Decisions Made

See `key-decisions` in the frontmatter. In prose: two founder rulings this plan was told to implement exactly once each (D-11's LEVEL curve, the gold-lost pin's retirement) interact at the `getStreams` key list — the plan's own illustrative text names three keys, but the SAME ruling that licenses a bare gold cost also requires reading a fourth stream to compute it, so the real, tested key list is four, not three. This is recorded as a deviation rather than silently matched to the plan's prose, because a route test asserting the wrong count would either fail honestly (the safe outcome, which is what happened first) or — worse — silently under-request the stream the ruling requires. The `curves`/`deaths`/`purchases` fields were made optional on the WEB client's own `MatchRecordResponse` mirror (not on the server's `MatchRecordResult`, which the server always populates) specifically to avoid a wide, low-value edit across four pre-existing test files that construct fixtures of that type without these new fields — a narrower footprint for the same correctness.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 4-adjacent, but resolved as a necessary consequence rather than an architectural change] `getStreams` widened to FOUR named keys, not the plan's illustrative three**

- **Found during:** Task 3, writing the gold-cost branch per the plan's own instruction ("if the ruling retired the pin: read goldLostSteps through the same widened getStreams call")
- **Issue:** The plan's prose names exactly `["matchMetadataPlayers", "heroDeaths", "itemPurchases"]` in one paragraph and its own acceptance criteria say "asserts getStreams was called with exactly the three named keys" — but the SAME plan's gold-cost paragraph, two sentences later, requires reading `goldLostSteps` on the RETIRED branch (which is the founder's own ruling this plan must follow), and there is no other narrow door to that stream.
- **Fix:** Widened to four keys (`matchMetadataPlayers`, `heroDeaths`, `itemPurchases`, `goldLostSteps`), matching the plan's own gold-cost instruction over its illustrative key-count example. The route test asserts the real four-key list.
- **Files modified:** `apps/api/src/services/matchRecordService.ts`, `apps/api/src/routes/matchRecordRoutes.test.ts`
- **Verification:** `pnpm --filter @dotacoach/api exec vitest run src/routes/matchRecordRoutes.test.ts` (10/10, including the new key-count assertion and two new marker/gold-cost tests)
- **Committed in:** `12508a3` (Task 3 commit)

**2. [Rule 1 — test bug in the test author's own fixture, found before it ever failed] Hero-id-to-name fixture mismatch in `EconomyCurveSection.test.tsx`**

- **Found during:** Task 2, first test run — a fixture copied the `HERO_NAMES` array from a SIBLING test file (`MatchScoreboardView.test.tsx`), which fabricates its own `row.heroName` strings (Lich/Lion for ids 9/10) rather than reading `@dotacoach/core`'s real `heroName()` lookup. `EconomyCurveSection.tsx` calls the REAL `heroName()` (curves carry no name field), so the sibling file's ids 9/10 (real names: Mirana/Morphling) never matched.
- **Fix:** Generated `HERO_NAMES` from `heroName(i + 1)` directly, so the fixture and the component under test share one source of truth.
- **Files modified:** `apps/web/src/components/EconomyCurveSection.test.tsx`
- **Verification:** `pnpm --filter @dotacoach/web exec vitest run src/components/EconomyCurveSection.test.tsx` (8/8 pass)
- **Committed in:** `2006220` (Task 2 commit)

**3. [Rule 1 — accessible-role assumption corrected before it shipped] `<dl>` needed an explicit `role="group"` for reliable `getByRole` querying**

- **Found during:** Task 2, writing the FinalValuesList test — `getByRole("group", { name })` initially targeted the implicit role HTML-AAM assigns `<dl>`, which is not consistently exposed the same way across accessibility-tree implementations.
- **Fix:** Added an explicit `role="group"` to the `<dl>` so the accessible name is unambiguous and testable without depending on an implicit mapping.
- **Files modified:** `apps/web/src/components/EconomyCurveSection.tsx`
- **Verification:** Same test suite, 8/8 pass.
- **Committed in:** `2006220` (Task 2 commit)

---

**Total deviations:** 3 (1 a necessary consequence of following the plan's own founder-ruling instruction over its illustrative example, 2 auto-fixed test-authoring bugs caught before they ever reached a failing assertion in the wild).
**Impact:** No scope creep — all three are corrections needed for the plan's own stated behaviour to hold, none invent new functionality.

## TDD Gate Compliance

Task 2 carried `tdd="true"`. Gate sequence verified in git log:

1. **RED** — `f3631bc test(07-05): add failing tests for the economy curves` — 7 new tests, confirmed failing (`composeEconomyCurves is not a function`) before any implementation existed.
2. **GREEN** — `ef06e4a feat(07-05): implement toMinuteIndex and composeEconomyCurves` — all 27 tests in `matchRecord.test.ts` passing immediately after.
3. **REFACTOR** — none needed; the implementation stood as written.

The subsequent web-wiring commit (`2006220`) and Task 3's commit (`12508a3`) are `type="auto"` work extending the already-green core function — both still followed a write-tests-then-verify-pass discipline (per the plan's own `<acceptance_criteria>` HARD GATE), just without a second formal RED commit, since the `<behavior>` block's own scope was the core function this RED/GREEN pair already covers.

## Issues Encountered

None beyond the three deviations documented above, all resolved within their originating task.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

«Табло» now carries D-13 in full: the economy tab, both curves, both marker types, all on one shared minute axis via `toMinuteIndex` — the phase's one seconds-to-minute function, which 07-07's itemisation timeline should reuse rather than re-deriving. `EconomyCurves`/`HeroSeries` and the "chart + plain-markup accessible summary" pattern are established and ready to extend.

No blockers.

---

## Self-Check: PASSED

- All created files confirmed present on disk: `apps/web/src/components/EconomyCurveSection.tsx`, `apps/web/src/components/EconomyCurveSection.test.tsx`.
- All six task/RED/GREEN commit hashes (`65fd007`, `f3631bc`, `ef06e4a`, `2006220`, `12508a3`) confirmed present in `git log --oneline --all`.
- Plan-level `<verification>` commands re-run and green:
  - `pnpm lint && pnpm typecheck` (12/12 turbo tasks)
  - `pnpm --filter @dotacoach/core exec vitest run src/analysis` (39 files, 849 tests)
  - `pnpm --filter @dotacoach/api exec vitest run src/routes src/corpus src/services` (81 files, 1157 tests)
  - `pnpm --filter @dotacoach/web exec vitest run src/components src/match src/routing.test.ts src/App.routes.test.tsx src/designTokens.test.ts src/i18n.test.tsx` (26 files, 239 tests)
  - `pnpm install --frozen-lockfile` succeeds
- Full `pnpm test` across all 6 packages: 6/6 tasks green (api 112 files/1418 tests, core 59/1042, web 36/306, ui 21/111, eval 4/32, dota-client cached).
- `grep -n "resourceSamples" apps/web/src/components/EconomyCurveSection.tsx packages/core/src/analysis/matchRecord.ts apps/api/src/services/matchRecordService.ts` returns nothing (exit 1) — the pin's payload key never appears in these three files, per the acceptance criterion's own instruction.
- `pnpm --filter @dotacoach/api exec vitest run src/corpus/resourceSampleHasNoConsumer.test.ts` — 52/52 pass, the pin still standing untouched.
- `node -e` verify script confirms `recharts` in `apps/web/package.json` `dependencies` and no second charting library across `apps/api`/`packages/core`/`packages/ui`/`packages/dota-client`.

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
