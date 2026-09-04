---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
reviewed: 2026-09-04T00:00:00Z
depth: standard
files_reviewed: 77
files_reviewed_list:
  - apps/api/package.json
  - apps/api/src/app.ts
  - apps/api/src/corpus/episodeFacts.ts
  - apps/api/src/corpus/playerStatsAttribution.test.ts
  - apps/api/src/corpus/playerStatsAttribution.ts
  - apps/api/src/corpus/readDerivedPlayback.test.ts
  - apps/api/src/corpus/readDerivedPlayback.ts
  - apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts
  - apps/api/src/corpus/saveItemWindow.ts
  - apps/api/src/routes/effects.ts
  - apps/api/src/routes/effectsRoutes.test.ts
  - apps/api/src/routes/healing.ts
  - apps/api/src/routes/healingRoutes.test.ts
  - apps/api/src/routes/matchRecord.ts
  - apps/api/src/routes/matchRecordRoutes.test.ts
  - apps/api/src/routes/mitigation.ts
  - apps/api/src/routes/mitigationRoutes.test.ts
  - apps/api/src/scripts/deathStateProbe.ts
  - apps/api/src/scripts/disableCrowdProbe.ts
  - apps/api/src/scripts/episodesProbe.ts
  - apps/api/src/scripts/matchRecordLedger.test.ts
  - apps/api/src/scripts/matchRecordLedger.ts
  - apps/api/src/services/effectsService.ts
  - apps/api/src/services/healingService.ts
  - apps/api/src/services/matchRecordBackgroundFence.test.ts
  - apps/api/src/services/matchRecordService.ts
  - apps/api/src/services/mitigationService.ts
  - apps/web/package.json
  - apps/web/src/App.routes.test.tsx
  - apps/web/src/api.ts
  - apps/web/src/components/CountersSection.test.tsx
  - apps/web/src/components/CountersSection.tsx
  - apps/web/src/components/EconomyCurveSection.test.tsx
  - apps/web/src/components/EconomyCurveSection.tsx
  - apps/web/src/components/EffectsSection.test.tsx
  - apps/web/src/components/EffectsSection.tsx
  - apps/web/src/components/HealingSection.test.tsx
  - apps/web/src/components/HealingSection.tsx
  - apps/web/src/components/ItemisationTimelineSection.test.tsx
  - apps/web/src/components/ItemisationTimelineSection.tsx
  - apps/web/src/components/MitigationSection.test.tsx
  - apps/web/src/components/MitigationSection.tsx
  - apps/web/src/components/ScoreboardSection.test.tsx
  - apps/web/src/components/ScoreboardSection.tsx
  - apps/web/src/components/dataTableHelpers.ts
  - apps/web/src/i18n.tsx
  - apps/web/src/match/MatchEffectsView.test.tsx
  - apps/web/src/match/MatchEffectsView.tsx
  - apps/web/src/match/MatchHealingView.test.tsx
  - apps/web/src/match/MatchHealingView.tsx
  - apps/web/src/match/MatchMitigationView.test.tsx
  - apps/web/src/match/MatchMitigationView.tsx
  - apps/web/src/match/MatchPage.tsx
  - apps/web/src/match/MatchScoreboardView.test.tsx
  - apps/web/src/match/MatchScoreboardView.tsx
  - apps/web/src/match/matchRecordCriterionSix.test.tsx
  - apps/web/src/routing.test.ts
  - apps/web/src/routing.ts
  - package.json
  - packages/core/src/analysis/controlDurations.test.ts
  - packages/core/src/analysis/controlDurations.ts
  - packages/core/src/analysis/disableIntervals.test.ts
  - packages/core/src/analysis/disableIntervals.ts
  - packages/core/src/analysis/healingSummary.test.ts
  - packages/core/src/analysis/healingSummary.ts
  - packages/core/src/analysis/itemisationTimeline.test.ts
  - packages/core/src/analysis/itemisationTimeline.ts
  - packages/core/src/analysis/matchRecord.test.ts
  - packages/core/src/analysis/matchRecord.ts
  - packages/core/src/analysis/mitigationSummary.test.ts
  - packages/core/src/analysis/mitigationSummary.ts
  - packages/core/src/analysis/rawSource.d.ts
  - packages/core/src/analysis/unverifiedFence.test.ts
  - packages/core/src/domain/replayDerived.ts
  - packages/core/src/index.ts
  - services/replay-parser/internal/parse/combatlogfloor.go
findings:
  critical: 0
  warning: 1
  info: 0
  total: 1
status: issues_found
---

# Phase 07: Code Review Report

**Reviewed:** 2026-09-04
**Depth:** standard
**Files Reviewed:** 77
**Status:** issues_found

## Summary

This phase relocates three finders (mitigation windows, healing, control
durations) into their own routes/services/views, adds the «Табло» match-record
floor (services, routes, `packages/core` composers), an economy-curve tab, an
itemisation timeline, and a measurement ledger script. The four `packages/core`
finders (`controlDurations.ts`, `disableIntervals.ts`, `healingSummary.ts`,
`mitigationSummary.ts`) and `matchRecord.ts`/`itemisationTimeline.ts` were
traced line by line: the `undefined`-vs-`0` absence contract holds throughout,
`CONTROL_DURATION_UNVERIFIED` has exactly one assignment site (enforced by
`unverifiedFence.test.ts`, which also proves no converter to `CoachInsight`
exists), roster pre-seeding is consistent across all four finders, and the
pinned-stream gate (`resourceSampleHasNoConsumer.test.ts`) is not bypassed by
any of the three new services, the four new routes, or `matchRecordLedger.ts`
(which reads the pinned streams legitimately from `apps/api/src/scripts/`, the
zone the pin's own doc comment exempts). Type boundaries between
`packages/core`'s domain types, each service's response type, and `api.ts`'s
client-side mirror were checked field-by-field and match. No component
computes a number in the render path that criterion 3 reserves for a named
pure function; `computeTimelinePosition` and `toMinuteIndex` are the only
places a second becomes a screen position. D-17's history fence
(`avgGpmX16`/etc. never reaching the API) is verified by a real source-scan
test, and the SUMMARY-recorded anti-vacuity check (a deliberately-spreading
implementation observed red before restoration) gives it real teeth.

One finding: a batch of new tests in `App.routes.test.tsx` assert on CSS class
membership (`classList.contains("overflow-x-auto")`, `nav.className`) to prove
a layout guarantee, which is the DOM-structure pattern this repo's own testing
convention (`.claude/rules/frontend.md`) rules out for exactly the reason
stated there — it blocks moving the component into `packages/ui` and proves
nothing about keyboard/screen-reader reachability.

## Warnings

### WR-01: New route-level tests assert on CSS class membership instead of accessible queries

**File:** `apps/web/src/App.routes.test.tsx:527-534, 538-549, 570-573, 601-610`
**Issue:** Four new assertions introduced by this phase walk the DOM parent
chain checking `ancestor.classList.contains("overflow-x-auto")` (lines
530, 544, 605) or read `nav.className` directly (line 573) to prove the D-25
"wide tables scroll inside their own wrapper" layout guarantee. Per
`.claude/rules/frontend.md`'s testing section: "Assert through accessible
queries only … Never by CSS class, `data-testid`, or DOM structure. This is
not purity: it is what lets a component move into `packages/ui` … without
touching a single assertion." These four assertions do exactly what the rule
forbids, and unlike most of this phase's other new tests (which are
scrupulously role/label-based, including in the same file), they will break on
any class-name refactor or Tailwind-token migration even when the actual
layout behaviour is unchanged, and they cannot detect a scroll-wrapper regression
implemented via a different mechanism (e.g. a CSS container query) that still
achieves the same accessible behaviour.
**Fix:** Assert the same guarantee through a behavioural/computed-style check
instead of a literal class name, e.g. read `getComputedStyle(ancestor).overflowX`
for `"auto"`/`"scroll"` while walking the same parent chain, or expose the
scroll boundary via an ARIA-visible attribute (e.g. `role="group"` with a
naming convention) that a `getByRole` query can address directly:

```ts
function nearestHorizontalScrollAncestor(
  node: HTMLElement,
): HTMLElement | null {
  let ancestor: HTMLElement | null = node.parentElement;
  while (ancestor !== null) {
    if (getComputedStyle(ancestor).overflowX === "auto") return ancestor;
    ancestor = ancestor.parentElement;
  }
  return null;
}
```

This keeps the assertion tied to the actual CSS property the layout guarantee
depends on rather than to today's Tailwind utility-class spelling.

---

_Reviewed: 2026-09-04_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
