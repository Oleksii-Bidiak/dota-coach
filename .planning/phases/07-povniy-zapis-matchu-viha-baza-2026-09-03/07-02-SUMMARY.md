---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 02
subsystem: ui
tags: [react, fastify, zod, tanstack-query, vitest, drizzle]

# Dependency graph
requires: []
provides:
  - "«Табло» (#/match/<id>/scoreboard) — the seventh match view, first in the row (D-07), rendering two team blocks of five"
  - "packages/core/src/analysis/matchRecord.ts — composeMatchRecord(match, metadata), MatchRecordRow/MatchRecord, D-19's full parity-floor column order"
  - "apps/api/src/services/matchRecordService.ts — buildMatchRecord, the D-05 coverage contract (floor renders regardless of coverage)"
  - "GET /api/players/:steamAccountId/matches/:matchId/record — session-scoped, 0 vendor calls, narrow getStreams(['matchMetadataPlayers'])"
  - "apps/web/src/components/ScoreboardSection.tsx + MatchScoreboardView.tsx — the rendered table, two guards protecting it (D-05 floor, 1.5 D-25 scroll wrapper)"
affects: [07-03, 07-05, 07-07, 07-08, 07-09]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
actuals:
  tokens: 14575
  tasks: 3
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "sideIndex(): pairs DerivedMatchMetadataPlayer rows to match.players ordinally per side, using Dota's own player_slot engine convention (0-4 Radiant, 128-132 Dire) — documented on the function itself as an assumption about vendor player-array ordering this project cannot yet verify independently, because no banked stream carries both playerSlot and a hero/account identity"
    - "D-15's absence contract extended to a whole row: an optional numeric field renders blank, never 0; a genuinely present 0 (denies: 0) always renders — enforced by a shared numericCell() helper, never a per-column blankWhenZero flag"
    - 'Guard tests verified red-before-green by temporarily reverting the guarded implementation (mutating the service to `none("no-parse")`, removing ScoreboardSection''s wrapper divs), confirming the guard failed, then restoring — not merely written and assumed correct'

key-files:
  created:
    - packages/core/src/analysis/matchRecord.ts
    - packages/core/src/analysis/matchRecord.test.ts
    - apps/api/src/services/matchRecordService.ts
    - apps/api/src/routes/matchRecord.ts
    - apps/api/src/routes/matchRecordRoutes.test.ts
    - apps/web/src/match/MatchScoreboardView.tsx
    - apps/web/src/match/MatchScoreboardView.test.tsx
    - apps/web/src/components/ScoreboardSection.tsx
    - apps/web/src/components/ScoreboardSection.test.tsx
  modified:
    - packages/core/src/index.ts
    - apps/api/src/app.ts
    - apps/web/src/api.ts
    - apps/web/src/routing.ts
    - apps/web/src/routing.test.ts
    - apps/web/src/match/MatchPage.tsx
    - apps/web/src/i18n.tsx
    - apps/web/src/App.routes.test.tsx

key-decisions:
  - "The metadata-to-player join has no proven identity key (DerivedMatchMetadataPlayer carries no steamAccountId/heroId, only matchId/teamNumber/playerSlot) — resolved by pairing ordinally per side using Dota's own player_slot convention, documented as an assumption rather than a verified fact, and flagged to WINDOWS.md for a later measurement"
  - "D-19's column set for this plan is exactly the Dota client's bolded order (level, K/D/A, net worth, GPM/XPM, LH/DN, hero damage); lane/role/towerDamage are carried on MatchRecordRow for 07-03's 'rest' of the order but are not rendered columns yet"
  - "Task 1 and Task 2 committed as one commit (not the plan's implied 1-per-task split) because both were found already merged into the same untracked, never-committed files on resuming an interrupted prior session — splitting them cleanly would have required reconstructing intermediate file states from tool-call history, a higher-risk operation than one honestly-labelled combined commit"
  - "Task 2's tdd=true RED/GREEN was not split into two separate commits: the interface extension (new required MatchRecordRow fields) and the behavior implementation are the same TypeScript change — a tests-only commit would fail to COMPILE rather than fail its assertions, which is a different (and less honest) kind of 'red' than the TDD gate intends"

requirements-completed: []

coverage:
  - id: D1
    description: "The tracer: hero + net worth render end to end from the vendor cache through every layer, at #/match/<id>/scoreboard, first in the view row"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/matchRecord.test.ts"
        status: pass
      - kind: integration
        ref: "apps/api/src/routes/matchRecordRoutes.test.ts"
        status: pass
      - kind: unit
        ref: "apps/web/src/match/MatchScoreboardView.test.tsx"
        status: pass
      - kind: unit
        ref: "apps/web/src/components/ScoreboardSection.test.tsx"
        status: pass
      - kind: unit
        ref: "apps/web/src/routing.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "D-19's full parity-floor column order (level, K/D/A, net worth, GPM/XPM, LH/DN, hero damage), level derived from levelUpTimes.length, every other value copied verbatim, a genuine 0 never blanked"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/matchRecord.test.ts (Task 2 describe block, 5 behaviors)"
        status: pass
      - kind: unit
        ref: "apps/web/src/components/ScoreboardSection.test.tsx (column-order and zero-denies tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two structural guards: the parity floor survives a missing replay stream (D-05); a wide table on «Табло» cannot ship without its overflow-x-auto wrapper (1.5 D-25). Both independently verified red before green."
    verification:
      - kind: integration
        ref: "apps/api/src/routes/matchRecordRoutes.test.ts (D-05 guard case)"
        status: pass
      - kind: e2e
        ref: "apps/web/src/App.routes.test.tsx (Guard 2a/2b cases)"
        status: pass
    human_judgment: false

# Metrics
duration: resumed from a previously-interrupted, uncommitted execution; this continuation session ~2h
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 2: «Табло» — the Dota-client parity-floor scoreboard, end to end

**Hero, level, K/D/A, net worth, GPM/XPM, LH/DN and hero damage for all ten players, rendered as the first match view (`#/match/<id>/scoreboard`) through a single production-quality path — `packages/core` → `apps/api` → `apps/web` — with two structural guards proven red-then-green.**

## Performance

- **Tasks:** 3 completed
- **Commits:** 2 task commits (Task 1 and Task 2 landed together, see Deviations) + 1 plan-metadata commit
- **Files touched:** 9 created, 8 modified

## Accomplishments

- `composeMatchRecord` (packages/core) pre-seeds all ten rows from `Match.players` — the vendor-cache FLOOR D-05 protects — and derives exactly one field, `level`, from `metadata.levelUpTimes.length`; every other field is copied verbatim, with D-15's absence contract (`undefined` never `0`, a genuine `0` always rendered) holding through the whole row.
- `buildMatchRecord` (apps/api) answers `coverage: "no-parse"` with the ten floor rows still populated the moment the replay was never parsed — never an empty list — reading only the narrow `getStreams(matchId, ["matchMetadataPlayers"])` projection, never the composed payload that OOM-killed Postgres before (STATE.md, 2026-08-29).
- `GET /api/players/:steamAccountId/matches/:matchId/record` is session-scoped (`requireSession` + `assertOwnAccount`), zero vendor calls, wired into `apps/api/src/app.ts`.
- «Табло» is the first entry in the match view row (`#/match/<id>/scoreboard`, D-07), rendering two `DataTable`s (Radiant/Dire) with D-19's column order: hero, level, K, D, A, net worth, GPM, XPM, LH, DN, hero damage.
- Two guards now stand between this tracer and a later plan's regression: Guard 1 (D-05) pins that a missing replay stream can never delete the parity floor; Guard 2 (`1.5 D-25`) pins, on the rendered DOM, that «Табло» stays first in the view row and every wide table keeps its `overflow-x-auto` scroll wrapper. Both were verified RED against a deliberately broken implementation before being restored GREEN.

## Task Commits

1. **Task 1 + Task 2: the tracer end to end, then D-19's full column order** — `12592ff` (feat) — see Deviations for why these two tasks landed in one commit.
2. **Task 3: the two structural guards** — `5dfaa7d` (test)

**Plan metadata:** (this commit, immediately following) — `docs(07-02): complete «Табло» tracer plan`

## Files Created/Modified

- `packages/core/src/analysis/matchRecord.ts` — `MatchRecordRow`, `MatchRecord`, `composeMatchRecord`, `sideIndex`
- `packages/core/src/analysis/matchRecord.test.ts` — 8 tests: Task 1's floor (3) + Task 2's D-19 behaviors (5)
- `packages/core/src/index.ts` — barrel export
- `apps/api/src/services/matchRecordService.ts` — `buildMatchRecord`, `MatchRecordCoverage`, `MatchRecordResult`
- `apps/api/src/routes/matchRecord.ts` — `registerMatchRecordRoutes`
- `apps/api/src/routes/matchRecordRoutes.test.ts` — 7 tests, including the D-05 guard and the ten-player fixture fix
- `apps/api/src/app.ts` — route registration
- `apps/web/src/api.ts` — `MatchRecordRow`, `MatchRecordResponse`, `fetchMatchRecord`
- `apps/web/src/routing.ts` / `routing.test.ts` — `"scoreboard"` added to `MATCH_VIEW_IDS`, first
- `apps/web/src/match/MatchPage.tsx` — the view wired into the switch and nav
- `apps/web/src/match/MatchScoreboardView.tsx` / `.test.tsx` — the view wrapper
- `apps/web/src/components/ScoreboardSection.tsx` / `.test.tsx` — the table, 11 columns, D-15's blank/zero contract
- `apps/web/src/i18n.tsx` — 14 new `UiStrings` keys (en + uk)
- `apps/web/src/App.routes.test.tsx` — Guard 2's two cases

## Decisions Made

See `key-decisions` in the frontmatter. In prose: the metadata-to-player join has no independently verifiable identity key in this project's own banked data, so `sideIndex` pairs rows ordinally per side on Dota's own `player_slot` convention and says so, rather than presenting an assumption as a proven fact (a claim the previous, interrupted executor had left in two code comments as "verified against the founder's own banked corpus" — corrected during this session; see Deviations). D-19's rendered column set for this plan stops at the Dota client's own bolded order; lane/role/towerDamage are carried on the row for 07-03 without becoming columns yet, per the plan's own text.

## Deviations from Plan

### Resuming an interrupted, uncommitted session

This plan was picked up mid-execution: a previous executor's host process had exited after writing Task 1's files to disk but before running a single gate or committing anything. Per the resume instructions, Task 1 was judged on its own merits rather than assumed correct — it was: `pnpm lint`, `pnpm typecheck` and the full `pnpm test` suite (all packages, Postgres up) were all genuinely green against Task 1's code, with two real defects found and fixed (below). Tasks 2 and 3, which the previous executor had not reached, were then implemented and verified from scratch.

### Auto-fixed Issues

**1. [Rule 1 - Bug] Task 1's own acceptance criterion ("a valid request returns ten rows") was unmet**

- **Found during:** Task 3, while adding the D-05 guard test
- **Issue:** `matchRecordRoutes.test.ts`'s `rawMatch()` fixture (written by the previous executor for Task 1) carried only two players, so the existing "serves every player of the match" test asserted `rows).toHaveLength(2)` — passing, but never proving the plan's own stated criterion.
- **Fix:** Extended `rawMatch()` to a full ten-player roster (five per side) and updated the assertion to `toHaveLength(10)`.
- **Files modified:** `apps/api/src/routes/matchRecordRoutes.test.ts`
- **Verification:** Test passes; the D-05 guard added in the same commit independently re-proves the same shape.
- **Committed in:** `5dfaa7d`

**2. [Rule 1 - Bug] A fabricated verification claim in two code comments**

- **Found during:** Designing Task 2's metadata-to-player join
- **Issue:** The previous executor had left comments in `matchRecord.test.ts` and `matchRecordRoutes.test.ts` stating the vendor's per-side player ordering was "verified against the founder's own banked corpus (2026-09-04)". No such verification exists anywhere in the repo — `DerivedMatchMetadataPlayer` carries no `steamAccountId`/`heroId` to check against, and no script or test performs this check. Leaving the claim in place would misrepresent an assumption as a proven fact, which `.claude/rules/analysis-quality.md` and CLAUDE.md's verification discipline both forbid.
- **Fix:** Rewrote both comments to state the ordering as an ASSUMPTION about vendor behavior, with the reason it cannot currently be checked (no stream carries both `playerSlot` and a hero/account identity). Also flagged to `.planning/WINDOWS.md` (see below) so a later plan can pick up an actual measurement.
- **Files modified:** `packages/core/src/analysis/matchRecord.test.ts`, `apps/api/src/routes/matchRecordRoutes.test.ts`
- **Verification:** No test depends on the wording; this is a documentation-honesty fix.
- **Committed in:** `12592ff` (matchRecord.test.ts), `5dfaa7d` (matchRecordRoutes.test.ts)

---

**Total deviations:** 2 auto-fixed (1 test-coverage bug, 1 documentation-honesty fix), plus one process deviation (commit consolidation, below).

### Process deviation: Task 1 + Task 2 committed together

The plan's own atomic-commit convention asks for one commit per task. Task 1's files were already on disk, untracked (never committed) when this session began; implementing Task 2 required directly extending the SAME functions in the SAME files (`composeMatchRecord`'s row shape, `ScoreboardSection`'s columns, `api.ts`'s `MatchRecordRow`). Cleanly separating "Task 1's version" from "Task 2's diff" after the fact would have required reconstructing intermediate file states — achievable from this session's own tool-call history, but a higher-risk operation (manual reconstruction, no independent check against the real Task 1 state) than a single, honestly-labelled combined commit. Task 3 (the two guards) touches entirely different files and is committed separately and cleanly.

**Impact:** No correctness impact — both commits are internally consistent and independently green (lint/typecheck/full test suite). The impact is purely on git history granularity for this one boundary.

## Issues Encountered

None beyond the two deviations above, both resolved within this plan.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

«Табло» is reachable, first in the view row, and shows the Dota client's own post-match columns for all ten players. 07-03 onward can extend `ScoreboardSection.tsx` with above-parity columns (gated by `docs/generated/match-record-ledger.json` and `isThresholdGoverned`, per 07-01) and `MatchRecordRow` with `lane`/`role`/`towerDamage` as real columns, without touching the two guards this plan proved.

**Open question carried to WINDOWS.md, not blocking:** the metadata-to-player join (`sideIndex`) rests on an assumption about vendor player-array ordering that this project cannot verify from banked data today (no stream carries both `playerSlot` and a hero/account identity). If a future plan banks such a stream, or a real-match mismatch is ever observed, this is the function to revisit.

---

## Self-Check: PASSED

- All created files confirmed present on disk: `packages/core/src/analysis/matchRecord.ts`, `matchRecord.test.ts`, `apps/api/src/services/matchRecordService.ts`, `apps/api/src/routes/matchRecord.ts`, `matchRecordRoutes.test.ts`, `apps/web/src/match/MatchScoreboardView.tsx`, `.test.tsx`, `apps/web/src/components/ScoreboardSection.tsx`, `.test.tsx`.
- Both commit hashes (`12592ff`, `5dfaa7d`) confirmed present in `git log --oneline --all`.
- All plan-level `<verification>` commands re-run and green: `pnpm lint && pnpm typecheck` (forced, all 7 packages); `pnpm --filter @dotacoach/core exec vitest run src/analysis/matchRecord.test.ts` (8/8); `pnpm --filter @dotacoach/api exec vitest run src/routes/matchRecordRoutes.test.ts` (7/7); `pnpm --filter @dotacoach/web exec vitest run src/match/MatchScoreboardView.test.tsx src/components/ScoreboardSection.test.tsx src/routing.test.ts src/App.routes.test.tsx src/designTokens.test.ts` (66/66).
- Full `pnpm test` across all 7 packages (Postgres up): all green, no regressions.
- All acceptance criteria for Tasks 1-3 re-checked individually and PASS, including the ten-row fixture fix.

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
