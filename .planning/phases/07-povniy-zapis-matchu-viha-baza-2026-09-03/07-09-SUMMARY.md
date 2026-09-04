---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 09
subsystem: ui
tags:
  [
    scoreboard,
    criterion-6,
    criterion-5,
    react-query,
    testing-library,
    accessibility,
  ]

# Dependency graph
requires:
  - phase: 07-04
    provides: "countProtectionWindowsByHero / sumControlDurationByHero — the two per-hero core aggregates this plan's columns call"
  - phase: 07-08
    provides: "MitigationSection/HealingSection/EffectsSection endpoints, MATCH_VIEW_IDS at seven, and EffectsUnverifiedLabel — criterion 5's visible verdict label this plan reuses"
provides:
  - "D-20's three summary columns on ScoreboardSection — mitigation windows, healing given, control duration — each a real anchor into its own finder view"
  - "summaryLinkColumn<Value> — the shared DataColumn factory the three columns are built from"
  - "matchRecordCriterionSix.test.tsx — a mechanical proof, per D-04 row, that the record either shows a number or names the hole where it should be"
  - "a phone-floor guard proving D-20's three new columns do not reopen the seven-view row's horizontal-scroll containment"
affects: []

# Actuals (#2632) — chars/4 over the realized diff (git diff 224422e^..ecaf5f8 | wc -c = 46489).
actuals:
  tokens: 11622
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "summaryLinkColumn<Value> — one parameterised DataColumn factory for a cell that is either `—` (the finder query has not succeeded) or a real anchor into another view, called three times in ScoreboardSection.tsx rather than copied three times."
    - "A NAMED HOLE is proven at test time, not merely asserted in prose: either a positive-control DOM check (the fixture really carries the field; the render output really omits it) or a source-text/ledger read performed inside the test itself (`webSource`/`ledgerField` helpers in matchRecordCriterionSix.test.tsx) — the same 'a blocking sentence carries a Verify command' discipline `.claude/rules/documentation.md` states, one level down at the test level."

key-files:
  created:
    - apps/web/src/match/matchRecordCriterionSix.test.tsx
  modified:
    - apps/web/src/components/ScoreboardSection.tsx
    - apps/web/src/components/ScoreboardSection.test.tsx
    - apps/web/src/components/EffectsSection.tsx
    - apps/web/src/i18n.tsx
    - apps/web/src/App.routes.test.tsx

key-decisions:
  - "EffectsSection.tsx's criterion-5 label component (`EffectsUnverifiedLabel`) was exported and reused verbatim in ScoreboardSection.tsx rather than copying its i18n keys — the durations column's verdict label is now driven by the SAME component, so criterion 5's 'removed in one place' promise is literal: there is only one component to edit, not one component plus one string-reuse convention to keep in sync by hand."
  - "The four relevant views for criterion 6's checklist are the FIRST four of MATCH_VIEW_IDS's seven — «Табло», «Звіт», «Хронологія», «Шкода» — because D-04's claims are answered by the parity record and the two general-purpose lenses (report, timeline), never by the three finder views (mitigation/healing/effects answer D-03's «і більше», a different question)."
  - "Named holes found beyond the plan's own three candidates (gold-cost-per-death, the second-curve identity, the mitigation amount), each proven absent by a real test rather than assumed from memory: the player's lane and lane opponents (laneCreepDuel.ts is computed in packages/core but read only by the coaching pipeline, never by matchRecordService.ts or any Phase 7 route), LH/DN over the early game and over the whole game (lastHitsByMinute is floor:true and unpinned in the ledger but wired into no Phase 7 response type), the hero-damage series (graphHeroDamage, likewise measured but unwired), buybacks and Devour-as-ability-casts (both still behind resourceSampleHasNoConsumer.test.ts's live pin), and inventorySnapshot (measured by the ledger, never wired to any response)."
  - "XP standing at the 10-minute mark is a hole BY DESIGN, not an oversight: STATE.md's 07-01 Task 3 Question 2 ruling (answer X, 2026-09-04) shipped the LEVEL curve in place of a literal XP series, because the only per-second XP sits behind the still-standing `resourceSamples` pin. The test asserts the level curve IS findable and that no `xp` key exists on the payload, citing the ruling and its date rather than re-deriving why there is no XP series."
  - "Gold standing at the 10-minute mark is asserted against the FIXTURE's own net-worth series (`points[10]` defined), not against a DOM node naming '10 minutes' specifically — the recharts chart itself is an SVG jsdom does not render, and the chart's own accessible-text companion (`FinalValuesList`) only ever states each hero's FINAL value. The number is genuinely on the page (a reader can see minute 10 directly on the rendered chart's x-axis in a real browser); the test proves the underlying series carries it rather than inventing a DOM assertion accessible-query testing cannot make."

patterns-established:
  - "A DataColumn whose value is either a dash or a link into another view is built once, parameterised by (lookup map, view id, view label, format, link-label builder) — `summaryLinkColumn<Value>` in ScoreboardSection.tsx — rather than duplicated per column."

requirements-completed: []

coverage:
  - id: D1
    description: "D-20's three summary columns on ScoreboardSection (mitigation windows via countProtectionWindowsByHero, healing given via the response's own field, control duration via sumControlDurationByHero with criterion 5's reused verdict label), each a real anchor into its own finder view, each degrading independently on a failed query"
    verification:
      - kind: unit
        ref: "apps/web/src/components/ScoreboardSection.test.tsx (D-20 describe block, 6 tests: linking accessible names, 0-vs-empty-cell for mitigation and duration, the failed-mitigation-query degradation, the mixed-sum verdict label present/absent)"
        status: pass
      - kind: integration
        ref: "apps/web/src/App.routes.test.tsx ('the seven-view row' describe block — new test asserting the three columns render inside the existing overflow-x-auto container)"
        status: pass
      - kind: other
        ref: "grep -c countProtectionWindowsByHero / sumControlDurationByHero >= 1 each (3 and 4 respectively); grep -cE \"(windows|entries)\\.(filter|reduce)\\(\" apps/web/src/components/ScoreboardSection.tsx == 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "matchRecordCriterionSix.test.tsx — one describe block per D-04 claim (five, including the counterfactual fifth), every row asserted as findable or as a named hole with its reason and re-check command"
    verification:
      - kind: unit
        ref: "apps/web/src/match/matchRecordCriterionSix.test.tsx (19 tests across 5 claim describe blocks plus one bonus describe block for the mitigation-amount hole)"
        status: pass
    human_judgment: true
    rationale: "This test proves the record's MECHANICAL completeness against D-04's four claims — every number is either rendered or a named, re-checkable hole. Criterion 6 itself is discharged only by the founder opening match 8978267656 and judging whether that record is complete ENOUGH to check a coaching claim against — a judgement call this test makes possible but cannot make on his behalf. Not marked resolved in ROADMAP.md for that reason."

# Metrics
duration: ~30 min
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 9: D-20's Summary Columns and Criterion 6's Coverage Checklist Summary

**Three linking summary columns on «Табло» (mitigation windows, healing given, control duration, each backed by a named `@dotacoach/core` aggregate) plus a 19-test mechanical checklist proving every number the founder's four claims about match `8978267656` need is either on the page or a named, re-checkable hole.**

## Performance

- **Duration:** ~30 min (approx.)
- **Started:** 2026-09-04T12:45:00Z (approx., immediately after 07-08's 12:42:00Z completion)
- **Completed:** 2026-09-04T13:14:30Z
- **Tasks:** 2
- **Files modified:** 6 (1 created, 5 modified)

## Accomplishments

- **D-20's three summary columns.** `ScoreboardSection.tsx` gains `mitigationWindows` (a COUNT via `countProtectionWindowsByHero`, never an amount — mitigation has none), `healingGiven` (the response's own `healingGiven`, no second aggregate — `summariseMatchHealing` already aggregates per hero), and `controlDuration` (a sum via `sumControlDurationByHero`, carrying criterion 5's visible verdict label). Each cell is a real `<a>` into the matching finder view (`matchHref(matchId, "mitigation" | "healing" | "effects")`), with an accessible name naming both the hero and the destination view. Each of the three underlying queries is independent: a failed one renders `—` in that ONE column only, leaving the rest of the scoreboard untouched.
- **Criterion 5's label, reused rather than duplicated.** `EffectsUnverifiedLabel` was exported from `EffectsSection.tsx` (07-08's own component) and imported directly into `ScoreboardSection.tsx`, rendered once below both team tables when ANY summed duration row is `unverified`. The durations column itself carries no second copy of the label's strings — criterion 5's "removed in ONE place" promise now means literally one component.
- **Criterion 6's checklist.** `matchRecordCriterionSix.test.tsx` renders `MatchScoreboardView`, `MatchDamageView` and `MatchTimelineView` (the first four of `MATCH_VIEW_IDS`'s seven — «Табло», «Звіт», «Хронологія», «Шкода» — the ones D-04's claims actually touch) against one shared fixture for match `8978267656`, and asserts, per claim, that every number is either findable by accessible query or a NAMED HOLE proven absent at test time (a positive-control DOM check, or a source-text/ledger read run inside the test) with its reason and a re-check command in a comment.
- **The phone floor survives the row doubling, verified again.** `App.routes.test.tsx` gains one more test in the existing "seven-view row" describe block: the three new columns render, and «Табло»'s wide table still has its `overflow-x-auto` ancestor.
- **Full accounting of D-04's numbers** (see "Criterion 6 Accounting" below) — present and hole, each with why.

## Task Commits

Each task was committed atomically:

1. **Task 1: D-20's three summary columns, each a link into its own finder view** — `7c5d9b0` (feat)
2. **Task 2: Criterion 6 — the coverage checklist for match 8978267656** — `ecaf5f8` (test)

**Plan metadata:** (this commit, docs(07-09): complete plan)

## Files Created/Modified

- `apps/web/src/components/ScoreboardSection.tsx` — `summaryLinkColumn<Value>`, three new queries (`mitigationQuery`/`healingQuery`/`effectsQuery`), three `useMemo` lookups, three appended columns, the reused verdict label
- `apps/web/src/components/ScoreboardSection.test.tsx` — updated header-order test (3 new headers), new D-20 describe block (6 tests)
- `apps/web/src/components/EffectsSection.tsx` — `EffectsUnverifiedLabel` exported (no behavior change)
- `apps/web/src/i18n.tsx` — 4 new `UiStrings` keys (both locales): `scoreboardMitigationWindows`, `scoreboardHealingGiven`, `scoreboardControlDuration`, `scoreboardSummaryLinkLabel`
- `apps/web/src/App.routes.test.tsx` — one new test in the seven-view-row describe block
- `apps/web/src/match/matchRecordCriterionSix.test.tsx` (new) — the criterion-6 checklist, 19 tests

## Decisions Made

See `key-decisions` in the frontmatter. The two most worth flagging for review: (1) the four relevant views for criterion 6 are the first four of `MATCH_VIEW_IDS` — a deliberate reading of the plan's own "four relevant views" phrase against the seven now shipped, since mitigation/healing/effects answer a different question (D-03) than D-04's claims do; (2) several named holes surfaced during this plan's own investigation that were not in the plan's three-item "as of planning" candidate list — each is proven absent by a real check (grep, ledger read, or a DOM positive control), not assumed.

## Deviations from Plan

None — plan executed as written. The additional named holes found during Task 2's investigation are exactly what the plan's own action text asked for ("Where a number is genuinely not on the page, the test says so explicitly rather than being quietly omitted... the candidates are [...] as of planning" — explicitly flagging that the three-item list was not necessarily exhaustive), not a deviation from it.

## Criterion 6 Accounting — D-04's numbers, present vs. hole

**Present (findable on the page today):**

| number                                                  | where                                                                                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| net-worth curve, all ten lines                          | «Табло» → Економіка tab, `EconomyCurveSection`                                                                                                         |
| gold standing at the 10-minute mark                     | same net-worth series (the chart itself is an SVG a real browser renders per-minute; proven here against the underlying series rather than a DOM node) |
| netWorthRank                                            | «Табло»'s own scoreboard column                                                                                                                        |
| damage exchanged between heroes (aggregate, whole game) | «Шкода» (`DamageSection`) — NOT the per-second `graphHeroDamage` series, which is a hole below                                                         |
| every death, as a marker with its time                  | «Табло» → Економіка tab, the death/purchase marker list                                                                                                |
| gold cost per death                                     | same marker list, a bare number (STATE.md 07-01 Task 3 Question 1 = A, the gold-lost pin retired)                                                      |
| the killer                                              | «Хронологія», conditional on a death-tagged insight (`DEATH_INSIGHT_IDS`) standing at the same clock as a report episode                               |
| camps stacked                                           | «Табло»'s own scoreboard column                                                                                                                        |
| farmScore                                               | «Табло»'s Valve-scores block (`CountersSection`)                                                                                                       |
| the purchase timeline, exact seconds                    | «Табло» → Предмети tab, `ItemisationTimelineSection`                                                                                                   |
| abilityUpgrades                                         | same tab, the skill-build summary                                                                                                                      |
| levelUpTimes                                            | same tab (level-up seconds), and independently as the LEVEL economy curve                                                                              |

**Named holes (genuinely not on the page, with the reason and the re-check):**

| number                                            | reason                                                                                                                                                                              | re-check                                                                                                                       |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| the player's lane                                 | carried on `MatchRecordRow` but no scoreboard column renders it                                                                                                                     | `grep -n "row.lane" apps/web/src/components/ScoreboardSection.tsx`                                                             |
| the lane opponents                                | `laneCreepDuel.ts` computes the duel in `packages/core`, but only the coaching pipeline (`analyze.ts`/`detectors.ts`) reads it — never `matchRecordService.ts` or any Phase 7 route | `grep -rln "laneCreepDuel" apps/api/src apps/web/src/components apps/web/src/match` (only `packages/core` files should appear) |
| LH/DN over the early game and over the whole game | `lastHitsByMinute` is `floor: true` and unpinned in the ledger — buildable — but no Phase 7 response type carries it                                                                | `grep -rn "lastHitsByMinute" apps/web/src apps/api/src/services/matchRecordService.ts`                                         |
| XP standing at the 10-minute mark                 | by design — STATE.md 07-01 Task 3 Question 2 = X (2026-09-04) shipped LEVEL instead, because the only per-second XP sits behind the still-standing `resourceSamples` pin            | `.planning/STATE.md`'s own D-11 entry                                                                                          |
| the hero-damage series (`graphHeroDamage`)        | measured by the ledger, never wired to any Phase 7 response                                                                                                                         | `grep -rn "graphHeroDamage" apps/web/src`                                                                                      |
| buybacks                                          | still pinned                                                                                                                                                                        | `ls apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts`                                                                   |
| Devour as ability casts (`abilityCasts`)          | still pinned by the same test                                                                                                                                                       | `docs/generated/match-record-ledger.json`'s own `pin` column                                                                   |
| `inventorySnapshot`                               | measured by the ledger, never wired to any Phase 7 response                                                                                                                         | `grep -rn "inventorySnapshot" apps/web/src`                                                                                    |
| the mitigation AMOUNT                             | `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` appears in no replay (unchanged since 07-04)                                                                                             | the re-check command in `mitigationSummary.ts`'s own module comment                                                            |

**One caveat the founder needs alongside this checklist, not hidden:** the richest parity source, `matchMetadataPlayers`, is banked by only the newest parser — present on 39 of 1,185 parsed matches (3.3%), 23 of the founder's own. Match `8978267656` DOES carry it, so his own judgement session runs on one of his best-covered matches, not a typical one.

## Issues Encountered

None. No database access was needed for any test in this plan (all vitest suites run against mocked `fetch*` functions).

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

**Phase 7 is now 9/9 plans executed.** Criterion 6 is NOT marked resolved here — deliberately: the plan's own instruction is that this is a checklist for the founder to use, not a verdict this agent may render on his behalf. He needs to open match `8978267656` across «Табло», «Звіт», «Хронологія» and «Шкода», with the accounting table above in hand, and judge whether the record is complete enough to check a coaching claim against. A NO redirects Phase 9 rather than being absorbed as a detail (ROADMAP's own wording).

All five other ROADMAP success criteria for Phase 7 are discharged by the shipped code across 07-01 through 07-09 (criterion 1: the three finders in `packages/core`, no LLM; criterion 2: the itemisation timeline and per-minute economy render for all ten; criterion 3: every number traces to a banked row or a named pure function, this plan's own two summary-column aggregates included; criterion 4: coverage as a pair, never a percentage; criterion 5: the visible verdict label, structurally fenced).

No blockers for Phase 8, beyond the founder's own criterion-6 session.

## Self-Check: PASSED

- `ls apps/web/src/match/matchRecordCriterionSix.test.tsx` — found.
- `git log --oneline --all | grep -E "7c5d9b0|ecaf5f8"` — both commit hashes found.
- `pnpm lint && pnpm typecheck` — green across all 7 workspace packages.
- `pnpm test` (full turbo run, all 6 test-bearing packages) — green: `@dotacoach/web` 44 files/372 tests, `@dotacoach/core` 40 files/860 tests (`src/analysis`), `@dotacoach/api` 112 files/1420 tests (`src/`).
- All Task 1/2 acceptance-criteria commands re-run and passing at HEAD: the three grep gates (`countProtectionWindowsByHero` x3, `sumControlDurationByHero` x4, the negative `(windows|entries)\.(filter|reduce)\(` gate at 0), `ScoreboardSection.test.tsx` (17 tests), `EffectsSection.test.tsx`/`unverifiedFence.test.ts` unaffected, `App.routes.test.tsx` (31 tests), `matchRecordCriterionSix.test.tsx` (19 tests), `designTokens.test.ts`/`i18n.test.tsx` green.

---

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
