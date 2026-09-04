---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 03
subsystem: ui
tags: [react, coverage-pair, ledger, i18n, vitest, fastify]

# Dependency graph
requires:
  - phase: 07-01
    provides: "docs/generated/match-record-ledger.json — the per-field fill-rate ledger (BUILD_THRESHOLD, floor, live-computed pin) deciding BUILD-or-not for every above-parity column"
  - phase: 07-02
    provides: "the «Табло» tracer — composeMatchRecord, buildMatchRecord, ScoreboardSection.tsx, MatchScoreboardView.tsx — extended in this plan, never replaced"
provides:
  - "packages/core/src/analysis/matchRecord.ts: 15 above-parity fields on MatchRecordRow (netWorthRank + the ten-field counters family, plus farmScore/fightScore/pushScore/supportScore), all copied verbatim off DerivedMatchMetadataPlayer"
  - "packages/core/src/analysis/matchRecord.ts: matchRecordCoverage(record, stream) — D-14's ten-player coverage pair, delegating entirely to computeCoveragePair, no division, no percentage"
  - "apps/web/src/components/ScoreboardSection.tsx: optionalNumeric() — the — vs 0 render convention tested on presence (=== undefined), never truthiness — replacing the interim blank-cell branch, plus 11 new columns grouped per D-19's 'rest'"
  - "apps/web/src/components/CountersSection.tsx (new): Valve's four scores (farmScore/fightScore/pushScore/supportScore) in their own labelled block (D-18), explicitly not our judgement, never mixed into scoreboard columns"
  - "docs/generated/match-record-ledger.json: farmScore/fightScore/pushScore/supportScore corrected to floor:true (D-05/D-18 override — the Dota client shows them regardless of measured fill rate)"
  - "apps/api/src/services/matchRecordBackgroundFence.test.ts (new): D-17's two-level fence — the founder's own historical averages (avgGpmX16 et al.) structurally cannot reach the API response"
affects: [07-05, 07-07, 07-09]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
actuals:
  tokens: 12829
  tasks: 3
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "optionalNumeric(key, label, read) — a column-building helper testing `read(row) === undefined`, never truthiness, so a real 0 is never confused with an unread field; reused across every above-parity column"
    - "matchRecordCoverage delegates entirely to computeCoveragePair with population fixed at PLAYERS_PER_MATCH=10 (never record.rows.length) — the ten-player analogue of the corpus-wide coverage pair, one source of numbers shared by both renderers"
    - "A background-field fence is proved non-vacuous by temporarily introducing the leak it exists to catch, observing RED, then reverting — not merely written and assumed correct (the same discipline 07-02's structural guards used)"

key-files:
  created:
    - apps/web/src/components/CountersSection.tsx
    - apps/web/src/components/CountersSection.test.tsx
    - apps/api/src/services/matchRecordBackgroundFence.test.ts
  modified:
    - packages/core/src/analysis/matchRecord.ts
    - packages/core/src/analysis/matchRecord.test.ts
    - apps/web/src/api.ts
    - apps/web/src/components/ScoreboardSection.tsx
    - apps/web/src/components/ScoreboardSection.test.tsx
    - apps/web/src/i18n.tsx
    - apps/api/src/scripts/matchRecordLedger.ts
    - docs/generated/match-record-ledger.json
    - apps/web/src/match/MatchScoreboardView.tsx
    - apps/web/src/match/MatchScoreboardView.test.tsx
    - apps/api/src/routes/matchRecordRoutes.test.ts

key-decisions:
  - "Ledger verdict — every above-parity field BUILT, none CUT: all 11 counter/ranking fields measured 22/23 matches (95.65%), clearing BUILD_THRESHOLD=0.50 with room to spare; netWorthRank additionally carries floor:true. See 'Ledger verdict, by name' below for the full table."
  - "D-18/D-05 correction: farmScore/fightScore/pushScore/supportScore corrected from floor:false to floor:true in the ledger (matchRecordLedger.ts RAW_SPECS, regenerated docs/generated/match-record-ledger.json) — the Dota client's own post-match screen shows these regardless of their measured fill rate, so D-05's parity floor governs them independent of the threshold they already clear."
  - "matchRecordCoverage's banked and bankedAny deliberately coincide (single source, matchMetadataPlayers, on this match) — CoveragePair's four-key shape is kept whole rather than collapsed, matching DamageSection.tsx's own precedent where the same coincidence holds."
  - "apps/web/src/api.ts's MatchRecordRow.role tightened from `string` to the core Role union (Rule 1 fix) — a pre-existing type looseness from 07-02, surfaced only now because ScoreboardSection.tsx is the first web call site to pass its own MatchRecordRow[] into a core function (matchRecordCoverage) expecting the core MatchRecordRow shape."

patterns-established:
  - "optionalNumeric(): the per-column dash-vs-zero render helper, now the ONE way every numeric scoreboard column renders (retrofits level/networth/heroDamage/etc onto the same helper the plan's own above-parity columns introduce)"
  - "A background-data fence is proven non-vacuous by temporarily reproducing the leak, observing RED on both the source-substring AND the response-level check, then reverting — recorded in this SUMMARY per Task 3's own requirement"

requirements-completed: []

coverage:
  - id: D1
    description: "The — vs 0 convention: optionalNumeric() tests presence, not truthiness, on all scoreboard columns; the eleven above-parity counter/ranking columns render on «Табло», grouped per D-19"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/matchRecord.test.ts (07-03 Task 1 describe blocks, 7 tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/components/ScoreboardSection.test.tsx (07-03 Task 1 describe block, 4 tests, plus the retrofitted networth dash test)"
        status: pass
    human_judgment: false
  - id: D2
    description: "matchRecordCoverage — D-14's ten-player coverage pair, no division, exactly four keys, rendered as t.scoreboardCoveragePairLine on «Табло»"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/matchRecord.test.ts (matchRecordCoverage describe block, 4 tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/match/MatchScoreboardView.test.tsx (coverage-pair test: digit 10 present, % absent)"
        status: pass
    human_judgment: false
  - id: D3
    description: "CountersSection.tsx — Valve's four scores (farmScore/fightScore/pushScore/supportScore) in their own labelled block, naming Valve and the undocumented formula, never mixed into the scoreboard"
    verification:
      - kind: unit
        ref: "apps/web/src/components/CountersSection.test.tsx (3 tests: labels + note, dash/zero convention, loading gate)"
        status: pass
      - kind: unit
        ref: "apps/web/src/match/MatchScoreboardView.test.tsx (mounts CountersSection as the view's third table)"
        status: pass
    human_judgment: false
  - id: D4
    description: "D-17's fence — the player's own historical averages (avgGpmX16 et al.) are banked but structurally cannot reach matchRecordService.ts, matchRecord.ts, or the API response; proven non-vacuous against a deliberately-spreading implementation"
    verification:
      - kind: unit
        ref: "apps/api/src/services/matchRecordBackgroundFence.test.ts (21 tests: 10 fields x 2 files + anti-vacuity check)"
        status: pass
      - kind: integration
        ref: "apps/api/src/routes/matchRecordRoutes.test.ts (D-17 fence route test: avgGpmX16=640 fixture, response contains neither '640' nor 'avgGpm')"
        status: pass
    human_judgment: false

# Metrics
duration: ~55min
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 3: «Табло» above the parity floor — the — vs 0 convention, above-parity counters, Valve's scores, and the D-17 fence

**Eleven counter/ranking columns and Valve's four scores now render on «Табло», every one licensed by the 07-01 ledger, with a dash-vs-zero render convention that tests presence rather than truthiness and a two-level fence proving the founder's own game history never reaches the API.**

## Performance

- **Duration:** ~55 min
- **Tasks:** 3 completed
- **Files modified:** 11 modified, 3 created

## Accomplishments

- `optionalNumeric()` (ScoreboardSection.tsx) replaces the interim blank-cell branch: `read(row) === undefined` renders `—`, a real `0` renders `0`, tested on presence never truthiness — the single defect this helper exists to prevent, per its own doc comment and the `grep -n "blankWhenZero"` gate.
- Eleven above-parity fields (`netWorthRank`, `campsStacked`, `observerWardsPlaced`, `sentryWardsPlaced`, `wardsDewarded`, `couriersKilled`, `supportGoldSpent`, `rampages`, `tripleKills`, `aegisSnatched`, `rapiersPurchased`) now render as scoreboard columns, all copied verbatim off `DerivedMatchMetadataPlayer` through `composeMatchRecord`, grouped per D-19's "rest": the ranking column, the support counters, the farm counter, the rare-event counters.
- `matchRecordCoverage` (packages/core) answers D-14's ten-player coverage pair — `population` fixed at 10, never derived from row count — delegating entirely to `computeCoveragePair`; rendered on «Табло» via `t.scoreboardCoveragePairLine`, the same one-source-two-renderers split `damageCoveragePairLine` already established.
- `CountersSection.tsx` (new) renders Valve's four scores (`farmScore`/`fightScore`/`pushScore`/`supportScore`) in their own labelled block below the scoreboard — an undocumented formula, shown because the Dota client shows it, explicitly not our judgement (D-18).
- `docs/generated/match-record-ledger.json` corrected: the four Valve scores now carry `floor: true`, matching D-05's own argument that the parity floor governs them independent of their (already-clearing) measured fill rate.
- D-17's fence: a source-substring check across `matchRecordService.ts`/`matchRecord.ts` plus a response-level check both prove the ten background fields (`avgGpmX16` et al.) can never reach a signed-in player's own record — both proven non-vacuous by observing RED against a deliberately-spreading implementation before being restored GREEN.

## Ledger verdict, by name (all BUILT, none CUT)

Every above-parity field this plan renders cleared `docs/generated/match-record-ledger.json`'s `BUILD_THRESHOLD = 0.50` (07-01), measured against the founder's own 1,667-match cohort:

| field               | pair (matchesWithField / matchesRead) | floor                          | verdict           |
| ------------------- | ------------------------------------- | ------------------------------ | ----------------- |
| netWorthRank        | 22/23 (95.65%)                        | true (already)                 | BUILT (floor)     |
| campsStacked        | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| observerWardsPlaced | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| sentryWardsPlaced   | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| wardsDewarded       | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| couriersKilled      | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| supportGoldSpent    | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| rampages            | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| tripleKills         | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| aegisSnatched       | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| rapiersPurchased    | 22/23 (95.65%)                        | false                          | BUILT (threshold) |
| farmScore           | 22/23 (95.65%)                        | **true (corrected this plan)** | BUILT (floor)     |
| fightScore          | 22/23 (95.65%)                        | **true (corrected this plan)** | BUILT (floor)     |
| pushScore           | 22/23 (95.65%)                        | **true (corrected this plan)** | BUILT (floor)     |
| supportScore        | 22/23 (95.65%)                        | **true (corrected this plan)** | BUILT (floor)     |

**CUT: none.** Every field this plan's must_haves and the ledger jointly license was above the 0.50 bar with room to spare (95.65% vs the 50% floor) — no permanently-dead column was created, and no field was silently dropped.

## Task Commits

Each task was committed atomically:

1. **Task 1: The — vs 0 convention, and the ledger's above-parity columns** — `f91364f` (feat)
2. **Task 2: Valve's four scores in their own block, and the ten-player coverage pair** — `ba6167a` (feat)
3. **Task 3: D-17's fence — the founder's own history never leaves the API** — `e793017` (test)

**Plan metadata:** (this commit, immediately following) — `docs(07-03): complete «Табло» above the parity floor plan`

## Files Created/Modified

- `packages/core/src/analysis/matchRecord.ts` — 15 new optional fields on `MatchRecordRow`, `composeMatchRecord` extended to read them verbatim, `matchRecordCoverage` (new)
- `packages/core/src/analysis/matchRecord.test.ts` — 26 new tests across Task 1/2 describe blocks (dash-vs-zero convention, verbatim copy, coverage pair)
- `apps/web/src/api.ts` — the same 15 fields mirrored on the web `MatchRecordRow`; `role` tightened from `string` to the core `Role` union (deviation, below)
- `apps/web/src/components/ScoreboardSection.tsx` — `optionalNumeric()` helper, 11 new columns, the D-14 coverage-pair line rendered above the two side tables
- `apps/web/src/components/ScoreboardSection.test.tsx` — dash-vs-zero tests, extended header-order assertion
- `apps/web/src/components/CountersSection.tsx` (new) — Valve's four scores block
- `apps/web/src/components/CountersSection.test.tsx` (new) — labels/note, dash-vs-zero, loading-gate tests
- `apps/web/src/i18n.tsx` — 18 new `UiStrings` keys (en + uk): 11 column labels, the coverage-pair line, the Valve-scores heading/note/4 labels
- `apps/api/src/scripts/matchRecordLedger.ts` — `farmScore`/`fightScore`/`pushScore`/`supportScore` corrected to `floor: true`
- `docs/generated/match-record-ledger.json` — regenerated against the founder's live cohort with the corrected floor flags
- `apps/web/src/match/MatchScoreboardView.tsx` — mounts `CountersSection` below `ScoreboardSection`
- `apps/web/src/match/MatchScoreboardView.test.tsx` — updated table-count assertions (2 → 3), new coverage-pair-line test
- `apps/api/src/services/matchRecordBackgroundFence.test.ts` (new) — the D-17 source-substring fence, 21 tests
- `apps/api/src/routes/matchRecordRoutes.test.ts` — the D-17 response-level fence test

## Decisions Made

See `key-decisions` in the frontmatter. In prose: the ledger's own numbers decided every BUILD/CUT question this plan needed — nothing was cut, because every above-parity field this phase's earlier plans identified as candidates measured well above the 0.50 bar on the founder's own cohort. The one genuine correction was D-18/D-05's interaction: Valve's four scores had been left `floor: false` in 07-01's ledger even though the founder's own D-05 ruling (the Dota client's own screen governs the floor unconditionally) applies to them just as much as to `kills`/`deaths`/etc — corrected in the same commit that builds their render, with the reason recorded rather than silently changed. The `role` type fix was a genuine pre-existing looseness (`string` where the domain type is a five-value union) that only became visible once a web component needed to hand its own row objects to a `packages/core` function expecting the stricter type — fixed rather than worked around with a cast, because the wider type was the actual defect.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `apps/web/src/api.ts`'s `MatchRecordRow.role` was typed `string`, looser than core's `Role` union**

- **Found during:** Task 2, `pnpm typecheck` after wiring `matchRecordCoverage({ rows: query.data.rows }, ...)` into `ScoreboardSection.tsx`
- **Issue:** `apps/web/src/api.ts` declared `role?: string` on its own `MatchRecordRow` mirror (introduced in 07-02), while `packages/core`'s `MatchRecordRow.role` is `PlayerPerformance["role"]` — a `"pos1" | "pos2" | "pos3" | "pos4" | "pos5"` union. Nothing had called a core function with the web-side row shape before, so the mismatch was latent until this task's first cross-package call.
- **Fix:** Imported `Role` from `@dotacoach/core` and retyped `MatchRecordRow.role?: Role` in `apps/web/src/api.ts` — tightening the mirror to match the actual domain type, rather than loosening `matchRecordCoverage`'s signature or casting at the call site.
- **Files modified:** `apps/web/src/api.ts`
- **Verification:** `pnpm --filter @dotacoach/web exec tsc --noEmit` clean; full `pnpm lint` (12/12 tasks) green afterward.
- **Committed in:** `ba6167a` (Task 2 commit)

**2. [D-18/D-05 ledger correction, not a plan deviation but recorded per the task's own text] `farmScore`/`fightScore`/`pushScore`/`supportScore` corrected from `floor: false` to `floor: true`**

- **Found during:** Task 2, per the plan's own instruction ("mark them `floor: true` in the ledger if 07-01 did not, and record the correction")
- **Issue:** 07-01's ledger measured these four fields as ordinary `matchMetadataPlayers` rows (`floor: false`), even though D-05's parity floor (the Dota client's own screen) applies to them unconditionally per D-18.
- **Fix:** `matchRecordLedger.ts`'s `RAW_SPECS` updated; `pnpm record:ledger -- --account 1088267496` re-run against the live cohort (Postgres up), regenerating `docs/generated/match-record-ledger.json` with only the four `floor` flags and the timestamp changed — verified via `git diff`.
- **Files modified:** `apps/api/src/scripts/matchRecordLedger.ts`, `docs/generated/match-record-ledger.json`
- **Verification:** `matchRecordLedger.test.ts` (15/15) still green; ledger diff confirmed scoped to exactly the four `floor` flags.
- **Committed in:** `ba6167a` (Task 2 commit)

---

**Total deviations:** 2 (1 auto-fixed bug, 1 ledger correction explicitly instructed by the plan's own text).
**Impact:** Both necessary for correctness. No scope creep — the `role` fix is a narrower, more correct type; the ledger correction only changes a metadata flag on fields this plan already builds regardless of it.

## Anti-vacuity verification (Task 3, recorded per its own acceptance criterion)

Both D-17 fence assertions were run against a deliberately-spreading implementation before being finalized:

1. A temporary line was added to `composeMatchRecord` (core): `avgGpmX16: (meta as unknown as { avgGpmX16?: number })?.avgGpmX16`.
2. Re-running `matchRecordBackgroundFence.test.ts` + `matchRecordRoutes.test.ts`: **2 of 29 tests went RED** — the core-file source-substring check for `avgGpmX16` (`matchRecord.ts` now literally contained the string), and the route-level response test (the actual value `640` now reached the serialised JSON via `matchRecordService.ts`'s existing `{...row, heroName}` spread).
3. **Instructive negative result, recorded because it demonstrates exactly why the plan requires the second check:** the source-substring check on `matchRecordService.ts` alone **stayed GREEN** throughout — the string `"avgGpmX16"` never appears in that file's own source, even though the field WAS reaching every response through the object spread. A source-substring check on the service file alone would have missed this leak entirely.
4. The temporary line was reverted (`git diff packages/core/src/analysis/matchRecord.ts` empty against the Task 2 commit); both suites re-run and confirmed 29/29 GREEN.

## Issues Encountered

None beyond the two deviations documented above, both resolved within their originating task.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

«Табло» now carries the full above-parity record the 07-01 ledger licenses: the eleven counter/ranking columns, Valve's four scores in their own block, the ten-player coverage pair, and a proven dash-vs-zero convention. 07-05 (the economy curve tab), 07-07 (the itemisation timeline) and 07-09 (D-20's three finder-summary columns) can now extend `MatchRecordRow`/`ScoreboardSection.tsx` further without re-deriving the render convention or the coverage-pair computation — both are established patterns with passing tests to copy.

No blockers.

---

## Self-Check: PASSED

- All created files confirmed present on disk: `apps/web/src/components/CountersSection.tsx`, `CountersSection.test.tsx`, `apps/api/src/services/matchRecordBackgroundFence.test.ts`.
- All three task commit hashes (`f91364f`, `ba6167a`, `e793017`) confirmed present in `git log --oneline --all`.
- Plan-level `<verification>` commands re-run and green: `pnpm lint && pnpm typecheck` (12/12 tasks); `pnpm --filter @dotacoach/core exec vitest run src/analysis` (34 files, 791 tests); `pnpm --filter @dotacoach/api exec vitest run src/services/matchRecordBackgroundFence.test.ts src/routes/matchRecordRoutes.test.ts` (29 tests); `pnpm --filter @dotacoach/web exec vitest run src/components src/match src/i18n.test.tsx src/designTokens.test.ts src/App.routes.test.tsx` (24 files, 202 tests).
- Full `pnpm test` across all 6 packages: 6/6 tasks green (api 109 files/1400 tests, eval 4/32, core/web/ui/dota-client all passing per the targeted runs above).
- `grep -n "blankWhenZero" apps/web/src/components/ScoreboardSection.tsx` returns nothing.
- `grep -v '^\s\{0,20\}//' packages/core/src/analysis/matchRecord.ts | grep -cE "toFixed|toPrecision"` returns `0`.
- `git diff --name-only` for Task 3's commit does not include `.claude/rules/analysis-quality.md`.

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
