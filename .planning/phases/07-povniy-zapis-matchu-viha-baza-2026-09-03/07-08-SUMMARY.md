---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 08
subsystem: ui
tags:
  [
    mitigation,
    healing,
    control-durations,
    criterion-5,
    unverified-flag,
    routing,
    react,
    react-query,
  ]

# Dependency graph
requires:
  - phase: 07-06
    provides: "GET .../mitigation, .../healing, .../effects — the three endpoints this plan wires into views"
  - phase: 07-04
    provides: "the finders and criterion-5's structural unverified fence (ControlDurationEntry.unverified, CONTROL_DURATION_UNVERIFIED, unverifiedFence.test.ts)"
  - phase: 07-02
    provides: "MATCH_VIEW_IDS/matchHref/parseHashRoute, MatchPage.tsx's view dispatch, DamageSection.tsx/MatchDamageView.tsx's two-level section+view template this plan copies three times"
provides:
  - "MitigationSection / MatchMitigationView — protection windows per hero, structurally no amount field"
  - "HealingSection / MatchHealingView — healing given/received split by regen/lifesteal, two team tables"
  - "EffectsSection / MatchEffectsView — declared-vs-actual control durations, both teams, criterion 5's visible verdict label"
  - "MATCH_VIEW_IDS at seven — scoreboard, report, timeline, damage, mitigation, healing, effects"
  - "components/dataTableHelpers.ts — optionalNumeric<Row>, extracted from ScoreboardSection.tsx/CountersSection.tsx on its third real duplication"
affects:
  [
    07-09 (reads the three finders' aggregates for «Табло»'s summary columns and criterion 6's checklist),
  ]

# Actuals (#2632) — chars/4 over the realized diff (git diff e3e2dc4^..6755279 | wc -c = 80823).
actuals:
  tokens: 20206
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Section-level aria-label and view-level aria-label are DELIBERATELY DIFFERENT strings for the same finder (mitigationHeading vs regionMitigationView, and the healing/effects counterparts) — the same two-landmark nesting DamageSection.tsx/MatchDamageView.tsx already uses (damageHeading vs regionDamageView). Reusing one string for both would make the outer view section and the inner data section indistinguishable to `findByRole('region', {name})` the moment the inner one actually renders content."
    - "A section that hides on loading/error (DamageSection.tsx's own documented gap) is the template these three sections copy literally, rather than ScoreboardSection.tsx's newer real-loading-state pattern — because ScoreboardSection/CountersSection share ONE query key and only one of them may own the loading UI, while each of these three sections is the sole content of its own view and the plan's own read_first names DamageSection.tsx as the template to copy."

key-files:
  created:
    - apps/web/src/components/dataTableHelpers.ts
    - apps/web/src/components/MitigationSection.tsx
    - apps/web/src/components/MitigationSection.test.tsx
    - apps/web/src/components/HealingSection.tsx
    - apps/web/src/components/HealingSection.test.tsx
    - apps/web/src/components/EffectsSection.tsx
    - apps/web/src/components/EffectsSection.test.tsx
    - apps/web/src/match/MatchMitigationView.tsx
    - apps/web/src/match/MatchMitigationView.test.tsx
    - apps/web/src/match/MatchHealingView.tsx
    - apps/web/src/match/MatchHealingView.test.tsx
    - apps/web/src/match/MatchEffectsView.tsx
    - apps/web/src/match/MatchEffectsView.test.tsx
  modified:
    - apps/web/src/api.ts (MatchMitigationResponse/MatchHealingResponse/MatchEffectsResponse + three fetchers)
    - apps/web/src/components/ScoreboardSection.tsx (local optionalNumeric replaced with the shared import)
    - apps/web/src/components/CountersSection.tsx (same)
    - apps/web/src/i18n.tsx (24 new keys for the three sections/views + criterion-5 label)
    - apps/web/src/routing.ts (MATCH_VIEW_IDS to seven, comment history struck not erased)
    - apps/web/src/routing.test.ts (four/keeps-out cases rewritten to seven/now-shipped)
    - apps/web/src/match/MatchPage.tsx (three views appended, three MatchView branches)
    - apps/web/src/App.routes.test.tsx (widened three-view integration test to five; new seven-view-row guard block)

key-decisions:
  - "The criterion-5 verdict label quotes 01.5-07's measured figure (stun_duration 4/140, 2.9%, against the >=90% bar, 2026-09-02) — not 07-04's later WINDOWS note about match_metadata_players.stunDuration's 3.3% CANDIDATE-REFEREE COVERAGE, which measures the new field's presence rate, not its agreement with the modifier-derived total, and was explicitly recorded as unmeasured for that purpose. Using 3.3% here would misrepresent a fill-rate as a verdict."
  - "optionalNumeric<Row> extracted to components/dataTableHelpers.ts on its third real duplication (ScoreboardSection.tsx, CountersSection.tsx, now EffectsSection.tsx's optional declared/actual/purged seconds) — the plan's own action text names this exact threshold, so ScoreboardSection.tsx/CountersSection.tsx were edited even though the plan's files_modified list didn't name them; both files' behavior is unchanged, only the helper's location moved."
  - "EffectsSection resolves sourceHeroId/bearerHeroId to display names client-side via heroName() (@dotacoach/core) rather than expecting the server to attach them — effectsService.ts (07-06) deliberately does not enrich entries with hero names (its own doc comment), and the same pure lookup the server itself uses is already exported for client use."
  - "MitigationSection/EffectsSection each carry their own 'empty' i18n string (mitigationEmpty/effectsEmpty), distinct from the coverage-failure string — unlike DamageSection.tsx, which reuses one string for both because an attack-free match does not exist. A parsed match with genuinely zero protection windows or zero control durations is a plausible, honest outcome for these two finders, so conflating it with 'no stream was banked' would misdescribe a successful read as a failed one."
  - "No ten-player coverage-pair numeric line was added to Mitigation/Effects (unlike Damage/Scoreboard's own D-14/D-21 pattern) — neither MatchMitigationResult nor MatchEffectsResult exposes an events-style denominator field, and inventing one was out of this plan's stated scope (D-14's ten-player pair is 07-03's contract, not this plan's)."

patterns-established:
  - "A DataTable column whose value may be genuinely absent (never a real zero) is built with dataTableHelpers.ts's shared optionalNumeric<Row>, parameterised per-caller by an optional `format` function for non-integer units (EffectsSection's seconds) rather than assuming .toLocaleString() everywhere."

requirements-completed: []

coverage:
  - id: D1
    description: "Three sections (MitigationSection, HealingSection, EffectsSection) render 07-06's three finders — protection windows with no amount column, healing split by regen/lifesteal in two team tables, control durations both teams — each exercising loading/error/success through accessible queries only"
    verification:
      - kind: unit
        ref: "apps/web/src/components/MitigationSection.test.tsx (6 tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/components/HealingSection.test.tsx (6 tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/components/EffectsSection.test.tsx (10 tests, excluding the criterion-5-specific 4 counted under D2)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Criterion 5's visible verdict label — driven by the response's unverified field (never hardcoded), quoting the measured stun_duration figure (4/140, 2.9%) against its >=90% bar, and a web-side fence test asserting the label's text never reaches ReportView's rendered output"
    verification:
      - kind: unit
        ref: "apps/web/src/components/EffectsSection.test.tsx (criterion 5's visible verdict label describe block, 3 tests + the web-side fence describe block, 1 test)"
        status: pass
      - kind: unit
        ref: "pnpm --filter @dotacoach/core exec vitest run src/analysis/unverifiedFence.test.ts (4 tests, unchanged and still passing — 07-04's core fence untouched)"
        status: pass
    human_judgment: false
  - id: D3
    description: "MATCH_VIEW_IDS grows to seven, three view wrappers (MatchMitigationView/MatchHealingView/MatchEffectsView) ship, and routing.test.ts's two pinning cases are rewritten to their honest inverse rather than deleted"
    verification:
      - kind: unit
        ref: "apps/web/src/routing.test.ts (26 tests, incl. the rewritten 'ships the Phase-1.9 finder views' case)"
        status: pass
      - kind: unit
        ref: "apps/web/src/match/MatchMitigationView.test.tsx, MatchHealingView.test.tsx, MatchEffectsView.test.tsx (2 tests each, 6 total)"
        status: pass
      - kind: integration
        ref: "apps/web/src/App.routes.test.tsx — 'serves each of the views at its own address' widened to five views"
        status: pass
    human_judgment: false
  - id: D4
    description: "The seven-view row still wraps or scrolls, the page body never scrolls sideways, and every wide table on the three new views has an overflow-x-auto ancestor"
    verification:
      - kind: integration
        ref: "apps/web/src/App.routes.test.tsx — 'the seven-view row (Phase 7, 07-08 — the phone floor survives the row doubling)' describe block (5 tests: order+flex-wrap, no doubled overflow ancestor, three parametrised wide-table-wrap checks)"
        status: pass
    human_judgment: true
    rationale: "jsdom has no real layout engine, so these are structural/class-presence checks (flex-wrap present, no second overflow-x-auto ancestor between a table and the page body) — not a visual confirmation that the row genuinely looks acceptable on a narrow viewport. 1.5 D-25's own floor and REPORT-05's accepted gap already acknowledge this limit; a human should still eyeball a phone-width screenshot before treating the mobile floor as verified for real."

# Metrics
duration: ~40min
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 8: Three Finder Views and Criterion 5's Visible Verdict Label Summary

**MitigationSection/HealingSection/EffectsSection render 07-06's three endpoints at seven addressable views, with criterion 5's unverified-duration label (4/140, 2.9%, against a ≥90% bar) driven entirely by the response's own flag and fenced from ever reaching a report component.**

## Performance

- **Duration:** ~40 min
- **Started:** 2026-09-04 (approx.)
- **Completed:** 2026-09-04T12:42:00Z
- **Tasks:** 2
- **Files modified:** 21 (13 created, 8 modified)

## Accomplishments

- `MitigationSection.tsx` — protection windows per hero (ability, from, to), structurally no amount field, with a named hole (on `DamageTypePlaceholder`'s shape) explaining that `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` appears in no replay.
- `HealingSection.tsx` — two `DataTable`s (Radiant/Dire), healing given/received per hero with regen and lifesteal in their own columns, an unattributed-healing block mirroring `DamageSection.tsx`'s own precedent.
- `EffectsSection.tsx` — hero-to-hero control durations for both teams, declared/actual/purged side by side, hero names resolved client-side via `heroName()`. Criterion 5's visible verdict label ships here: present or absent based on the payload's `unverified` field, quoting `01.5-07`'s measured `stun_duration` agreement (4/140, 2.9%) against its ≥90% bar, dated 2026-09-02.
- A web-side fence test (`EffectsSection.test.tsx`) asserts the verdict label's own text never appears in `ReportView`'s rendered output — the web-side mirror of `unverifiedFence.test.ts`'s core-side guarantee.
- `MATCH_VIEW_IDS` grows to seven (`scoreboard, report, timeline, damage, mitigation, healing, effects`); three new view wrappers (`MatchMitigationView`, `MatchHealingView`, `MatchEffectsView`) dispatch from `MatchPage.tsx`.
- `routing.test.ts`'s "keeps the Phase-1.9 views out until they have content" case is rewritten to its honest inverse (each id now present, round-trips through `matchHref`/`parseHashRoute`) rather than deleted — the history is struck, not erased, in both `routing.ts`'s own comment and the test's.
- `App.routes.test.tsx` gains a seven-view guard: nav order starting with «Табло», the row's own `flex-wrap` class, no ancestor beyond a table's own `overflow-x-auto` wrapper introducing a second horizontal scroll, and each of the three new views' wide table wrapped in its own scroll container.
- `optionalNumeric<Row>` extracted to `components/dataTableHelpers.ts` on its third real duplication (`ScoreboardSection.tsx`, `CountersSection.tsx`, now `EffectsSection.tsx`'s optional seconds columns) per the plan's own rule-of-three instruction.

## Task Commits

Each task was committed atomically:

1. **Task 1: Three sections, three fetchers, and criterion 5's visible verdict label** — `e3e2dc4` (feat)
2. **Task 2: Seven view ids, three view wrappers, and the honest rewrite of the pinning tests** — `6755279` (feat)

**Plan metadata:** (this commit, docs(07-08): complete plan)

## Files Created/Modified

- `apps/web/src/components/dataTableHelpers.ts` — `optionalNumeric<Row>`
- `apps/web/src/components/MitigationSection.tsx` / `.test.tsx` — `MitigationSection`, `MitigationSectionBody`
- `apps/web/src/components/HealingSection.tsx` / `.test.tsx` — `HealingSection`, `HealingSectionBody`
- `apps/web/src/components/EffectsSection.tsx` / `.test.tsx` — `EffectsSection`, `EffectsSectionBody`, criterion 5's label
- `apps/web/src/match/MatchMitigationView.tsx` / `.test.tsx`
- `apps/web/src/match/MatchHealingView.tsx` / `.test.tsx`
- `apps/web/src/match/MatchEffectsView.tsx` / `.test.tsx`
- `apps/web/src/api.ts` — `MatchMitigationResponse`, `MatchHealingResponse`, `MatchEffectsResponse`, `fetchMatchMitigation`, `fetchMatchHealing`, `fetchMatchEffects`
- `apps/web/src/components/ScoreboardSection.tsx`, `CountersSection.tsx` — local `optionalNumeric` replaced with the shared import
- `apps/web/src/i18n.tsx` — 24 new keys (both locales)
- `apps/web/src/routing.ts` — `MATCH_VIEW_IDS` at seven
- `apps/web/src/routing.test.ts` — the two pinning cases updated honestly
- `apps/web/src/match/MatchPage.tsx` — three views, three `MatchView` branches
- `apps/web/src/App.routes.test.tsx` — widened integration test + new seven-view-row guard block

## Decisions Made

See frontmatter `key-decisions`. The one most worth flagging for review: the criterion-5 label quotes `01.5-07`'s 2.9%-vs-90% referee-agreement figure, not the different, later, explicitly-unmeasured 3.3% field-presence figure the plan's own text flagged as a possible alternate source — using the second would have quietly swapped a real verdict for a coverage statistic that answers a different question.

## Deviations from Plan

### Scope Note (explicitly instructed, not a plan deviation)

**1. `optionalNumeric` extraction touched `ScoreboardSection.tsx` and `CountersSection.tsx`, which were not in the plan's `files_modified` list**

- The plan's own Task 1 action text instructs: "Absence renders `—` through 07-03's `optionalNumeric` convention; extract that helper to a shared module if all four sections now need it (this is the third real use...)". `EffectsSection`'s optional `declaredSeconds`/`actualSeconds`/`purgedSeconds` columns are that third use (`MitigationSection`/`HealingSection` have no optional numeric fields, so only `EffectsSection` needed it).
- Extracted `optionalNumeric<Row>` to `apps/web/src/components/dataTableHelpers.ts`, generic over `Row` and taking an optional `format` parameter (default `.toLocaleString()`; `EffectsSection` passes a seconds formatter). `ScoreboardSection.tsx`/`CountersSection.tsx` now import it instead of each carrying its own copy — behavior unchanged, verified by their own existing passing test suites (`ScoreboardSection.test.tsx`, `CountersSection.test.tsx`).
- This is a plan-directed action, not an unplanned discovery, so it is recorded here as a scope note rather than a Rule 1–4 deviation.

---

**Total deviations:** 0 auto-fixed. One explicitly-instructed scope note (not a deviation — the plan's own action text named this exact extraction).
**Impact on plan:** No behavior change to either edited file; the helper's location moved, nothing about what it renders did.

## Issues Encountered

None. Postgres was not needed for any test in this plan — all vitest suites run against mocked `fetch*` functions; no `ECONNREFUSED` issues hit.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- All three finder views are live at `#/match/<id>/{mitigation,healing,effects}` and reachable from the nav.
- Criterion 5 is discharged: the unverified flag is visible on screen, driven by the payload, and remains structurally fenced from becoming a coaching claim (07-04's core fence + this plan's web-side fence).
- `sumControlDurationByHero`/`countProtectionWindowsByHero` (07-04) are ready for 07-09's «Табло» summary columns — 07-09 reads these aggregates and the endpoints this plan already wires, adding nothing this plan needs.
- No blockers for 07-09.

## Self-Check: PASSED

- `ls apps/web/src/components/{MitigationSection,HealingSection,EffectsSection,dataTableHelpers}.ts apps/web/src/components/{MitigationSection,HealingSection,EffectsSection}.test.tsx` — all found (dataTableHelpers.ts has no test file — a pure, fully-typed generic factory with no branching, exercised transitively by the three components/tests that call it).
- `ls apps/web/src/match/{MatchMitigationView,MatchHealingView,MatchEffectsView}.tsx apps/web/src/match/{MatchMitigationView,MatchHealingView,MatchEffectsView}.test.tsx` — all found.
- `git log --oneline --all | grep -E "e3e2dc4|6755279"` — both commit hashes found.
- `pnpm lint && pnpm typecheck` — green across all 7 workspace packages.
- `pnpm test` (full workspace, all 6 test-bearing packages) — green: `@dotacoach/web` 346/346, `@dotacoach/core` 860+/860+ (`src/analysis` alone), `@dotacoach/api` 1420/1420.
- All Task 1/2 acceptance-criteria commands re-run and passing at HEAD: the three section test files (22 tests), `unverifiedFence.test.ts` (4 tests, untouched), `designTokens.test.ts`/`i18n.test.tsx` (6 tests), `routing.test.ts` (26 tests), the three view test files (6 tests), `App.routes.test.tsx` (30 tests, widened).

---

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
