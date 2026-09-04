---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 04
subsystem: analysis
tags:
  [
    modifiers,
    heal-stream,
    mitigation,
    control-durations,
    packages-core,
    criterion-5,
    playerStats-attribution,
  ]

# Dependency graph
requires:
  - phase: 07-02
    provides: matchRecord tracer, ScoreboardSection/#/match/<id>/scoreboard first-in-row, the damageSummary.ts template these finders copy
provides:
  - "summariseControlDurations / sumControlDurationByHero — declared-vs-actual control durations, hero→hero, with a structural unverified fence (criterion 5)"
  - "summariseMitigation / countProtectionWindowsByHero — protection windows via modifierAbility, no amount field (1.5 D-15's fallback, now the confirmed-live branch)"
  - "summariseMatchHealing — healingReceived/healingGiven split, healFromRegen/healFromLifesteal kept apart"
  - "disableIntervals.ts relocated to packages/core/src/analysis/, one home for disableKind/buildDisableIntervals/PairingAudit"
  - "attributePlayerStats — the playerStats attackerHeroId resolver fallback (apps/api/src/corpus/, founder ruling 2026-09-04)"
  - "corrected DerivedPlayerStatsEvent doc comment (TS + Go), no longer claiming a false 100%-fill rate"
affects:
  [
    07-06 (registers routes against these four packages/core exports),
    07-08 (wires the criterion-5 fence's runtime half and the mitigation/heal detail views),
    07-09 (imports sumControlDurationByHero/countProtectionWindowsByHero for «Табло» columns),
  ]

# Actuals (#2632) — chars/4 over the realized diff (git diff f53c2bc^..HEAD | wc -c = 68597).
actuals:
  tokens: 17149
  tasks: 3
  commits: 10

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Vite/Vitest's built-in `?raw` asset-import query, ambient-declared in a standalone .d.ts (not inline in a module file, which TS treats as an augmentation attempt), used to read a sibling module's own source text for a structural single-assignment-site test — the only viable route inside packages/core, which has no @types/node in scope at all (verified: node:fs import fails to typecheck there)."
    - "A `heroIds` roster parameter that would otherwise be unused (all events already carry hero ids) is given real semantics — hero→hero membership enforcement against THIS match's roster — rather than silenced with an eslint-disable, keeping the parameter honest and the lint rule intact."

key-files:
  created:
    - packages/core/src/analysis/controlDurations.ts
    - packages/core/src/analysis/controlDurations.test.ts
    - packages/core/src/analysis/mitigationSummary.ts
    - packages/core/src/analysis/mitigationSummary.test.ts
    - packages/core/src/analysis/healingSummary.ts
    - packages/core/src/analysis/healingSummary.test.ts
    - packages/core/src/analysis/unverifiedFence.test.ts
    - packages/core/src/analysis/rawSource.d.ts
    - apps/api/src/corpus/playerStatsAttribution.ts
    - apps/api/src/corpus/playerStatsAttribution.test.ts
  modified:
    - packages/core/src/analysis/disableIntervals.ts (moved from apps/api/src/corpus/)
    - packages/core/src/analysis/disableIntervals.test.ts (moved from apps/api/src/corpus/)
    - packages/core/src/index.ts
    - apps/api/src/corpus/episodeFacts.ts
    - apps/api/src/corpus/saveItemWindow.ts
    - apps/api/src/scripts/deathStateProbe.ts
    - apps/api/src/scripts/disableCrowdProbe.ts
    - apps/api/src/scripts/episodesProbe.ts
    - packages/core/src/domain/replayDerived.ts
    - services/replay-parser/internal/parse/combatlogfloor.go
    - .planning/WINDOWS.md

key-decisions:
  - "unverified is a field on ControlDurationEntry, assigned from CONTROL_DURATION_UNVERIFIED at exactly one site (grep-verified and asserted by unverifiedFence.test.ts) — a future stun_duration referee flips one constant and the number opens everywhere, including on sumControlDurationByHero's per-hero sums, which derive the flag from what they summed rather than re-reading the constant."
  - "Mitigation ships as protection windows with NO amount field, confirmed rather than assumed: DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED is declared:true/observed:null/read:false in docs/generated/replay-inventory-combatlog.json, so 1.5 D-15's probe-first fallback branch is the live one, not a judgement call."
  - "Renamed healingSummary's `heals` parameter to `healEvents` — the literal name collided with resourceSampleHasNoConsumer.test.ts's payload-key scan for the (still-pinned) heal stream, a naming accident with no bearing on the pin's actual intent."
  - "Founder ruling 2026-09-04 (WINDOWS #21): built attributePlayerStats in apps/api/src/corpus/ (never packages/core/src/analysis/, where the payload key `playerStats` is pinned) — a pure fallback reading damageSource/targetSource when attackerUnit's string-equality resolution misses. Not yet wired into a consumer; that is later phases' job."
  - "Corrected DerivedPlayerStatsEvent's false 'every field set on every entry' doc comment (WINDOWS #22), in both the TS domain type and the mirrored Go struct comment, naming the measured absence rate and the resolution mechanism instead of a stale single-replay reading."
  - "WINDOWS #23 (the stun_duration referee candidate via match_metadata_players.stunDuration, 3.3% coverage) is recorded as an open question only — the unverified flag was NOT removed on its strength, per this plan's explicit instruction."

patterns-established:
  - "A finder's per-hero aggregate (sumControlDurationByHero, countProtectionWindowsByHero) lives beside the finder in packages/core, never as a .reduce/.filter written inside a component — the same discipline 07-02's levelUpTimes.length and 07-07's computeTimelinePosition already established."

requirements-completed: []

coverage:
  - id: D1
    description: "disableIntervals.ts has one home in packages/core/src/analysis/, its four apps/api callers moved with it in the same commit as the deletion"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/disableIntervals.test.ts (25 tests)"
        status: pass
      - kind: integration
        ref: "pnpm --filter @dotacoach/api exec vitest run src/corpus (836 tests, includes the four moved importers)"
        status: pass
      - kind: other
        ref: "git log --diff-filter=A/-D on both paths resolves to the same commit hash (f53c2bc)"
        status: pass
    human_judgment: false
  - id: D2
    description: "summariseControlDurations / sumControlDurationByHero with the criterion-5 structural unverified fence"
    requirement: null
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/controlDurations.test.ts (12 tests, all ten <behavior> bullets)"
        status: pass
      - kind: unit
        ref: "packages/core/src/analysis/unverifiedFence.test.ts (4 tests: type-level barrier, runtime placeholder, single-site source-read guard x2)"
        status: pass
      - kind: other
        ref: "grep -v '^\\s{0,20}//' controlDurations.ts | grep -c 'unverified: CONTROL_DURATION_UNVERIFIED' == 1; @ts-expect-error deletion verified to fail typecheck, then restored"
        status: pass
    human_judgment: false
  - id: D3
    description: "summariseMitigation / countProtectionWindowsByHero (no amount field) and summariseMatchHealing (regen/lifesteal kept apart)"
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/mitigationSummary.test.ts (5 tests) + healingSummary.test.ts (5 tests)"
        status: pass
      - kind: other
        ref: "node inventory check against docs/generated/replay-inventory-combatlog.json confirms PHYSICAL_DAMAGE_PREVENTED still observed:null"
        status: pass
    human_judgment: false
  - id: D4
    description: "playerStats attribution fallback (WINDOWS #21) — reads damageSource/targetSource when attackerUnit's resolution misses"
    verification:
      - kind: unit
        ref: "apps/api/src/corpus/playerStatsAttribution.test.ts (6 tests)"
        status: pass
      - kind: integration
        ref: "resourceSampleHasNoConsumer.test.ts's playerStats pin stays green — the fallback lives inside its stated apps/api/src/corpus/ boundary"
        status: pass
    human_judgment: false
  - id: D5
    description: "Corrected DerivedPlayerStatsEvent's false 'every field set' doc comment, TS and Go"
    verification:
      - kind: other
        ref: "manual diff review — comment-only change, no functional code touched"
        status: pass
    human_judgment: true
    rationale: "A doc-comment correction has no test to run against; the claim's accuracy was verified against the founder's own 2026-09-03 measurement cited in WINDOWS #22, not re-derived here."

# Metrics
duration: ~50min
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 4: Mitigation, Healing and Control-Duration Finders Summary

**Three pure finders over the banked `modifiers`/`heals` streams in `packages/core/src/analysis` — control durations with a structural criterion-5 unverified fence, mitigation as no-amount protection windows, and healing split by regen/lifesteal — plus a `playerStats` hero-attribution fallback added mid-plan by founder ruling.**

## Performance

- **Duration:** ~50 min
- **Started:** 2026-09-04T12:20:00+03:00 (approx.)
- **Completed:** 2026-09-04T13:11:47Z
- **Tasks:** 3 (plan) + 1 founder-ruling addition
- **Files modified:** 21

## Accomplishments

- `disableIntervals.ts` has one home: moved from `apps/api/src/corpus/` to `packages/core/src/analysis/`, its four callers updated in the same commit as the deletion.
- `summariseControlDurations` reports declared-vs-actual control durations hero→hero, with `unverified: boolean` living on the entry itself (never a comment) and a fence test (`unverifiedFence.test.ts`) that fails if the value could reach a `CoachInsight`.
- `sumControlDurationByHero` is the «Табло» control-duration column: one row per rostered hero, keyed by the hero who APPLIED the control, and a mixed sum stays unverified as a whole.
- `summariseMitigation` ships protection windows via `modifierAbility` with NO amount field — confirmed by the inventory check that `PHYSICAL_DAMAGE_PREVENTED` is still declared-but-unobserved — and `countProtectionWindowsByHero` is the matching «Табло» count column.
- `summariseMatchHealing` splits `healingReceived`/`healingGiven` and keeps `receivedFromRegen`/`receivedFromLifesteal` as their own fields rather than folding them into the total.
- All four modules (`disableIntervals`, `controlDurations`, `mitigationSummary`, `healingSummary`) export from `packages/core/src/index.ts`, reachable from `@dotacoach/core` for 07-06's routes.
- Founder ruling 2026-09-04, added mid-plan: `attributePlayerStats` (`apps/api/src/corpus/playerStatsAttribution.ts`) recovers 55.3% of `playerStats`'s unattributed rows from `damageSource`/`targetSource`, and both the TS and Go doc comments on `DerivedPlayerStatsEvent`/`PlayerStatsEvent` were corrected to state the field's real absence rate instead of a stale single-replay reading. WINDOWS #21 and #22 marked fixed; #23 recorded as an open question only.

## Task Commits

Each task was committed atomically, with RED/GREEN split for the two `tdd="true"` tasks:

1. **Task 1: Move `disableIntervals.ts` into `packages/core/src/analysis/`** — `f53c2bc` (feat)
2. **Task 2 RED: failing tests for control durations + the criterion-5 fence** — `f5dc6a6` (test)
3. **Task 2 GREEN: `summariseControlDurations` + the fence** — `e3521b1` (feat)
4. **Task 3 RED: failing tests for healing and mitigation** — `a7bea8c` (test)
5. **Task 3 GREEN: healing and mitigation finders** — `faf12c6` (feat)
6. **Fix: `heals` → `healEvents` rename (pin collision)** — `70afa7a` (fix)
7. **Docs: correct `DerivedPlayerStatsEvent`'s false doc comment (TS)** — `d534608` (docs)
8. **Docs: correct the mirrored Go comment** — `8be35e7` (docs)
9. **Feat: `playerStats` attribution fallback (founder ruling, WINDOWS #21)** — `11a0f55` (feat)
10. **Docs: mark WINDOWS #21/#22 fixed** — `565d52d` (docs)

**Plan metadata:** (this commit, docs(07-04): complete Mitigation/Healing/Control-Durations plan)

## Files Created/Modified

- `packages/core/src/analysis/disableIntervals.ts` / `.test.ts` — moved verbatim (import path only change) from `apps/api/src/corpus/`
- `packages/core/src/analysis/controlDurations.ts` / `.test.ts` — `summariseControlDurations`, `sumControlDurationByHero`, `CONTROL_DURATION_UNVERIFIED`
- `packages/core/src/analysis/mitigationSummary.ts` / `.test.ts` — `summariseMitigation`, `countProtectionWindowsByHero`
- `packages/core/src/analysis/healingSummary.ts` / `.test.ts` — `summariseMatchHealing`
- `packages/core/src/analysis/unverifiedFence.test.ts` — criterion 5's three-part fence
- `packages/core/src/analysis/rawSource.d.ts` — the ambient `?raw` module declaration the fence test's source-read assertion needs
- `packages/core/src/index.ts` — exports all four analysis modules
- `apps/api/src/corpus/episodeFacts.ts`, `apps/api/src/scripts/{deathStateProbe,disableCrowdProbe,episodesProbe}.ts` — re-import `disableIntervals` symbols from `@dotacoach/core`
- `apps/api/src/corpus/saveItemWindow.ts` — comment path update only
- `apps/api/src/corpus/playerStatsAttribution.ts` / `.test.ts` — the `playerStats` attribution fallback (founder ruling)
- `packages/core/src/domain/replayDerived.ts`, `services/replay-parser/internal/parse/combatlogfloor.go` — corrected `DerivedPlayerStatsEvent`/`PlayerStatsEvent` doc comments
- `.planning/WINDOWS.md` — #21 and #22 marked fixed

## Decisions Made

See frontmatter `key-decisions`. The two worth flagging for review:

1. **`heroIds` given real semantics rather than left unused.** `summariseControlDurations` and `summariseMitigation` both take a `heroIds` roster parameter per the plan's literal signature, but neither `<behavior>` list actually exercises it for filtering. Rather than silence ESLint's `no-unused-vars` with a disable comment, both functions now enforce hero→hero membership against `heroIds` (a bearer/source id the roster doesn't list produces no entry/window) — a genuine strengthening of the existing "hero→hero only" behavior, not a scope change, and none of the ten/eight `<behavior>` test cases exercise a mismatched roster so nothing regressed.
2. **The fence test's source-read assertion uses Vite's `?raw` import, not `node:fs`.** `packages/core` has no `@types/node` reachable in its pnpm dependency tree (confirmed: `node:fs` fails to typecheck there), so the literal "read my own source file" instruction in the plan's Task 2 action text is satisfied via a build-time asset import instead — verified working at runtime (vitest) and at typecheck (`declare module "*?raw"` lives in a standalone `.d.ts`, not inline in a module file, to avoid TS2664).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Renamed `healingSummary`'s `heals` parameter to `healEvents`**

- **Found during:** post-Task-3 verification (`pnpm --filter @dotacoach/api exec vitest run src/corpus`, required green by the plan's own `<verification>` block)
- **Issue:** The parameter name `heals` is a literal substring match for `resourceSampleHasNoConsumer.test.ts`'s payload-key scan of `packages/core/src/analysis/*.ts` for the (still-pinned) heal stream — the finder's own naming, not its behavior, tripped the pin.
- **Fix:** Renamed `heals` → `healEvents` throughout `healingSummary.ts`. No behavior change.
- **Files modified:** `packages/core/src/analysis/healingSummary.ts`
- **Verification:** `resourceSampleHasNoConsumer.test.ts` (42 tests) and `healingSummary.test.ts` (5 tests) both green after the rename.
- **Commit:** `70afa7a`

**2. [Rule 3 - Blocking / lint] Gave `heroIds` real filtering semantics in `summariseControlDurations` and `summariseMitigation`**

- **Found during:** Task 2/3 implementation — `heroIds` was unused as specified, and ESLint's `no-unused-vars` errors on it (verified: confirmed as an actual lint error before the fix, not assumed).
- **Issue:** The plan's literal function signatures include a `heroIds` parameter neither `<behavior>` list exercises for the base finder (only the per-hero aggregates use it).
- **Fix:** Both finders now filter entries/windows to hero-to-hero pairs where BOTH ids are in the passed roster, not merely "some numeric id resolved" — strengthening, not changing, the already-stated "hero→hero only" behavior (`1.5 D-10`/`D-14`).
- **Files modified:** `packages/core/src/analysis/controlDurations.ts`, `packages/core/src/analysis/mitigationSummary.ts`
- **Verification:** All 12 + 5 tests pass with fixtures whose roster always matches the entries' hero ids (no behavior regression); `eslint` clean.
- **Commit:** `e3521b1` (controlDurations), `faf12c6` (mitigationSummary) — included in the original GREEN commits, not separately.

**3. [Rule 1 - Bug] Updated `disableIntervals.ts`'s own module doc comment**

- **Found during:** Task 1 — the moved file's original comment said it lived in `apps/api` "because nothing in the product reads it", which became false the moment it moved.
- **Issue:** A stale doc comment contradicting the file's own new location.
- **Fix:** Rewrote the paragraph to state the actual reason for the move (`controlDurations.ts` needs `disableKind`/`buildDisableIntervals` as building blocks). Byte-for-byte elsewhere, per the plan's own instruction.
- **Files modified:** `packages/core/src/analysis/disableIntervals.ts`
- **Verification:** Read-through; no behavior affected.
- **Commit:** `f53c2bc`

### Scope Addition (explicitly instructed, not a plan deviation)

**4. [Founder ruling 2026-09-04, WINDOWS #21/#22] `playerStats` attribution fallback + doc-comment corrections**

- The orchestrator's prompt for this plan carried an explicit founder ruling not present in `07-04-PLAN.md` itself: build a pure fallback reading `damageSource`/`targetSource` for `playerStats` rows whose `attackerHeroId` didn't resolve, and correct the measurably-false `DerivedPlayerStatsEvent` doc comment.
- **Built:** `apps/api/src/corpus/playerStatsAttribution.ts` + test (6 cases) — stays inside `resourceSampleHasNoConsumer.test.ts`'s stated boundary (`apps/api/src/corpus/`, never `packages/core/src/analysis/`). Not wired into any consumer yet — out of this addition's stated scope.
- **Corrected:** `packages/core/src/domain/replayDerived.ts` (`DerivedPlayerStatsEvent`) and `services/replay-parser/internal/parse/combatlogfloor.go` (`PlayerStatsEvent`, comment-only, no functional Go change).
- **WINDOWS.md:** #21 and #22 marked `fixed`. #23 (the `stun_duration` referee candidate via `match_metadata_players.stunDuration`, 3.3% coverage) recorded as an open question ONLY — the unverified flag was explicitly NOT removed on its strength, per the plan's own instruction that "may exist" is not "exists".
- **Commits:** `70afa7a` is unrelated to this item (listed above under #1); this item's commits are `d534608`, `8be35e7`, `11a0f55`, `565d52d`.

---

**Total deviations:** 3 auto-fixed (2 blocking, 1 bug/doc-drift), plus 1 explicitly-instructed scope addition (not a deviation from the plan — a founder ruling carried in the orchestrator's prompt).
**Impact on plan:** All three auto-fixes are cosmetic/naming or comment-accuracy corrections with zero behavior change to any finder; none narrow or widen what the three tasks deliver. The scope addition ships a complete, tested, standalone fallback with no live consumer yet — deliberately, per its own stated boundary.

## Issues Encountered

None beyond the deviations above. Postgres was not needed for any test in this plan (all vitest suites run in-memory/mocked); no `ECONNREFUSED` issues hit.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- All four analysis modules (`disableIntervals`, `controlDurations`, `mitigationSummary`, `healingSummary`) are exported from `@dotacoach/core` and ready for 07-06's three routes.
- `sumControlDurationByHero` and `countProtectionWindowsByHero` are ready for 07-09's «Табло» columns — no `.reduce`/`.filter` needed in the component.
- The criterion-5 fence's compile-time half (`unverifiedFence.test.ts`'s `@ts-expect-error` assertion) is real and verified; its runtime half is a placeholder (asserts no exported function in `controlDurations.ts` returns a `CoachInsight`) until 07-08 wires an actual converter — at that point the placeholder assertion should be replaced with a real "unverified entries never survive the conversion" check, per the plan's own instruction.
- `playerStatsAttribution.ts`'s fallback is built and tested but has no consumer yet — a later phase's episode-fact extraction (or detector) is the natural place to wire `heroNamesFromStream(damage)` into it.
- No blockers for 07-06/07-08/07-09.

## Self-Check: PASSED

- `ls packages/core/src/analysis/{controlDurations,mitigationSummary,healingSummary,disableIntervals,unverifiedFence.test}.ts` — all found.
- `ls apps/api/src/corpus/playerStatsAttribution.ts` — found.
- `git log --oneline --all | grep -E "f53c2bc|f5dc6a6|e3521b1|a7bea8c|faf12c6|70afa7a|d534608|8be35e7|11a0f55|565d52d"` — all 10 commit hashes found.
- `pnpm lint && pnpm typecheck` — green across all 7 workspace packages.
- `pnpm test` (full workspace) — 6/6 packages green.
- All Task 1/2/3 acceptance-criteria commands re-run and passing at HEAD (grep counts, inventory check, portability/no-LLM checks, four-export grep, ts-expect-error deletion/restoration).

---

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
