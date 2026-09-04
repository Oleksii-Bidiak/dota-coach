---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 07
subsystem: ui
tags: [itemisation, timeline, react, fastify, vitest, i18n]

# Dependency graph
requires:
  - phase: 07-03
    provides: "the «Табло» tracer's ScoreboardSection.tsx/MatchScoreboardView.tsx/matchRecordService.ts, extended here — never replaced"
  - phase: 07-05
    provides: "the tab shell inside «Табло» (economy tab), the curve/marker conventions this plan mirrors, and the four-key getStreams list (matchMetadataPlayers, heroDeaths, itemPurchases, goldLostSteps) this plan reuses without widening"
provides:
  - "packages/core/src/analysis/itemisationTimeline.ts: composeItemisationTimeline (ten rows on one shared axis, roster pre-seeded, purchases joined by buyerHeroId, metadata joined by the same ordinal sideIndex convention matchRecord.ts uses) and computeTimelinePosition (the ONE named pure function turning a second into a fraction of the shared axis)"
  - "apps/api/src/services/matchRecordService.ts: itemisation (ItemisationTimelineResponse) on MatchRecordResult — display names attached per purchase at the service edge, no new stream, no fourth endpoint"
  - "apps/web/src/components/ItemisationTimelineSection.tsx (new): the third tab inside «Табло» — ten rows sharing one horizontal axis, Radiant above Dire, focusable accessible purchase markers, a thinner level-up track, and a plain-markup skill-build summary"
  - "apps/web/src/match/MatchScoreboardView.tsx: the tab shell widened from two tabs to three — a state of the view, never a new address"
affects: [07-08]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
actuals:
  tokens: 13500
  tasks: 3
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "computeTimelinePosition(clockSeconds, axis) — the ONE place a second becomes a fraction of the shared axis; every purchase marker, level-up mark and axis tick calls it, never a hand-inlined division"
    - "A shared axis is a SINGLE top-level object on the timeline, never one per row — pinned by a behaviour test with two rows of deliberately different purchase spans rather than by reading the source"
    - "Display names attach at the SERVICE edge for a new field (itemisation), unlike the economy tab's markers (07-05), which stay raw keys and prettify client-side — two different, deliberate answers to where naming belongs, both cited in their own doc comments"
    - "A chart's/timeline's decorative visual layer pairs with a plain-markup accessible summary (SkillBuildSummary) — the same split EconomyCurveSection.tsx established for its recharts lines"

key-files:
  created:
    - packages/core/src/analysis/itemisationTimeline.ts
    - packages/core/src/analysis/itemisationTimeline.test.ts
    - apps/web/src/components/ItemisationTimelineSection.tsx
    - apps/web/src/components/ItemisationTimelineSection.test.tsx
  modified:
    - packages/core/src/index.ts
    - apps/api/src/services/matchRecordService.ts
    - apps/api/src/routes/matchRecordRoutes.test.ts
    - apps/web/src/api.ts
    - apps/web/src/match/MatchScoreboardView.tsx
    - apps/web/src/match/MatchScoreboardView.test.tsx
    - apps/web/src/i18n.tsx

key-decisions:
  - "The getStreams key list stays the FOUR keys 07-05 already established (matchMetadataPlayers, heroDeaths, itemPurchases, goldLostSteps), not the plan's own illustrative THREE-key text — itemPurchases and matchMetadataPlayers were already being read, so this plan needed no widening at all; the existing route test's four-key assertion was left untouched rather than narrowed to match the plan's stale illustration."
  - "Display names for items are attached at the API SERVICE edge (matchRecordService.ts's prettifyItemKey, displayNameForKey with the same mechanical fallback EconomyCurveSection.tsx uses client-side for the economy tab's raw item keys) — a deliberate, plan-instructed difference from 07-05's markers, which stay raw keys and prettify in the component. Two different answers to the same question, both now documented in their own doc comments so a future reader does not read one as a bug against the other."
  - "itemisation is OPTIONAL on the web's MatchRecordResponse client mirror only (matching 07-05's precedent for curves/deaths/purchases) — the server always populates it, but making it optional client-side avoids widening every pre-existing web test fixture that constructs a MatchRecordResponse without it."
  - "The axis header's tick marks and the skill-build summary's level labels are DECORATIVE/accessible-text-only (aria-hidden ticks, a plain <ul> summary) rather than individually focusable — only PURCHASES needed to be focusable per the plan's own accessibility instruction; level-ups ride the same computeTimelinePosition call but their accessible content lives in a separate plain-markup list, the same chart-plus-summary split 07-05 established."
  - "abilityUpgrades ids render as raw numbers in the skill-build summary (no ability-id-to-name resolver exists anywhere in this codebase today) — an honest 'ability #N' rather than a fabricated name, the same house rule DamageSection.tsx's unnamed damage-type column already follows."

patterns-established:
  - "computeTimelinePosition — reusable by any future component needing a position on a shared axis; never re-derive the fraction by hand"
  - "Service-edge naming vs component-edge naming are both legitimate, and the choice is a plan/task decision recorded in the code, not a house-wide rule"

requirements-completed: []

coverage:
  - id: D1
    description: "composeItemisationTimeline (ten rows on one shared axis, roster pre-seeded, pre-horn purchases un-clamped, purchases ascending, levelUps/abilityUpgrades verbatim-or-undefined) and computeTimelinePosition (0/1/0.5 at bounds and midpoint, row-independent, negative on pre-horn, 0 on a degenerate axis) — all ten <behavior> cases plus the axis-shape fence, in packages/core"
    requirement: null
    verification:
      - kind: unit
        ref: "packages/core/src/analysis/itemisationTimeline.test.ts (11 tests across 3 describe blocks)"
        status: pass
    human_judgment: false
  - id: D2
    description: "itemisation on the /record payload — display names attached at the service edge, no new stream, no fourth endpoint, roster-floor rows with empty purchases when itemPurchases is absent"
    requirement: null
    verification:
      - kind: unit
        ref: "apps/api/src/routes/matchRecordRoutes.test.ts (12 tests, including 2 new itemisation-specific tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "ItemisationTimelineSection.tsx as the third tab in «Табло» — all ten hero names as row labels, the shared-axis property pinned by behaviour (two rows, different spans, same fraction at the same second), accessible focusable purchase markers naming the item and its exact clock, a pre-horn purchase positioned differently from a 0s purchase, three keyboard-reachable tabs each revealing its own panel, no change to MATCH_VIEW_IDS or the hash"
    requirement: null
    verification:
      - kind: unit
        ref: "apps/web/src/components/ItemisationTimelineSection.test.tsx (6 tests)"
        status: pass
      - kind: unit
        ref: "apps/web/src/match/MatchScoreboardView.test.tsx (9 tests, tab shell widened to three tabs)"
        status: pass
      - kind: unit
        ref: "apps/web/src/routing.test.ts, src/App.routes.test.tsx, src/designTokens.test.ts, src/i18n.test.tsx (57 tests, unchanged guards still green)"
        status: pass
    human_judgment: false

# Metrics
duration: ~25 min
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 7: D-09's itemisation timeline — one shared axis, one row per player

**Ten players' purchases and skill builds read down one shared time axis via a single named `computeTimelinePosition` function, arriving on the existing `/record` payload with no new stream and rendering as the third tab of «Табло».**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-09-04T14:44:00Z (approx.)
- **Completed:** 2026-09-04T15:06:04+03:00
- **Tasks:** 3 completed
- **Files modified:** 7 modified, 4 created (11 total, matching the plan's own stated file count)

## Accomplishments

- **Task 1 — `composeItemisationTimeline`/`computeTimelinePosition` in `packages/core`.** Ten roster rows pre-seeded from `match.players` (the same floor pattern `composeMatchRecord`/`summariseMatchDamage` already use), purchases joined by `buyerHeroId` (a direct join the stream already carries), metadata joined by the same ordinal `sideIndex` assumption `matchRecord.ts` documents. The single top-level `axis` spans every purchase's `clockSeconds` verbatim — a pre-horn buy at `-35` widens the lower bound rather than being clamped — and falls back to the match's own duration when nobody bought anything, never `0..0`. `computeTimelinePosition` guards the degenerate one-event axis by returning `0` instead of dividing by zero. All ten `<behavior>` cases (six composer, four position-function) are individual passing tests, plus an eleventh pinning that `TimelineRow` carries no `axis`/`fromSeconds`/`toSeconds` key of its own.
- **Task 2 — the timeline on the `/record` payload.** `buildMatchRecord` composes `itemisation` from the SAME `matchMetadataPlayers`/`itemPurchases` reads it already does for `rows`/`curves`/markers — no fifth stream, no new endpoint, `getStreams` unchanged at the four keys 07-05 established. Each purchase gets an `itemName` attached at the service edge (`displayNameForKey` with the same mechanical fallback `EconomyCurveSection.tsx` uses client-side), so core's own `TimelinePurchase` stays free of naming (ADR-0011). `itemisation` is required on the server's `MatchRecordResult` (the floor is uncuttable, same as `rows`) and optional only on the web's client mirror, matching 07-05's precedent so pre-existing fixtures need no edit.
- **Task 3 — `ItemisationTimelineSection`, the third tab.** Ten rows (Radiant above Dire) share one horizontal axis; every purchase is a real focusable `<button>` whose accessible name carries both the item's display name and its exact clock (`formatMatchClock`, never a hand-rolled division); a pre-horn purchase renders at a genuinely different position from a 0s purchase. Level-up marks ride a thinner track on the same axis via the same `computeTimelinePosition` call; their accessible content lives in a separate plain-markup `SkillBuildSummary`, the same chart-plus-summary split `EconomyCurveSection.tsx` established. The shared-axis property is pinned by BEHAVIOUR: a fixture with two rows of deliberately different purchase spans (60s/120s vs 60s/1800s) asserts their shared 60s purchase renders at the identical `style.left` fraction. `MatchScoreboardView.tsx` gains its third tab — a state of the view, never a new address; `routing.ts`/`MATCH_VIEW_IDS` untouched.

## Task Commits

Each task was committed atomically:

1. **Task 1: `composeItemisationTimeline` — ten rows on one shared axis** — `7ca9d95` (feat)
2. **Task 2: itemisation timeline on the /record payload, named at the edge** — `2e67e91` (feat)
3. **Task 3: ItemisationTimelineSection — the shared-axis tab in «Табло»** — `c89646f` (feat)

**Plan metadata:** (this commit, immediately following) — `docs(07-07): complete D-09's itemisation timeline plan`

## Files Created/Modified

- `packages/core/src/analysis/itemisationTimeline.ts` — `TimelinePurchase`, `TimelineRow`, `ItemisationTimeline`, `composeItemisationTimeline`, `computeTimelinePosition` (new exports)
- `packages/core/src/analysis/itemisationTimeline.test.ts` — 11 tests
- `packages/core/src/index.ts` — barrel export for the new module
- `apps/api/src/services/matchRecordService.ts` — `itemisation` on `MatchRecordResult`; `ItemisationPurchaseResponse`/`ItemisationTimelineResponseRow`/`ItemisationTimelineResponse`; `prettifyItemKey`/`withDisplayNames` helpers
- `apps/api/src/routes/matchRecordRoutes.test.ts` — 2 new itemisation-specific tests (floor with absent `itemPurchases`; display name attached alongside Valve's key)
- `apps/web/src/api.ts` — `ItemisationPurchaseResponse`/`ItemisationTimelineRow`/`ItemisationTimelineResponse` mirrors; `itemisation` added as an OPTIONAL field on `MatchRecordResponse`
- `apps/web/src/components/ItemisationTimelineSection.tsx` (new) — the shared-axis timeline component
- `apps/web/src/components/ItemisationTimelineSection.test.tsx` (new) — 6 tests
- `apps/web/src/match/MatchScoreboardView.tsx` — the third tab (`itemisation`), state only, no address change
- `apps/web/src/match/MatchScoreboardView.test.tsx` — tab-shell tests widened from two tabs to three
- `apps/web/src/i18n.tsx` — 7 new `UiStrings` keys (en + uk): the tab label, the view lead, the axis group label, the purchase-marker label builder, the skill-build heading, and the level-up line builder

## Decisions Made

See `key-decisions` in the frontmatter. In prose: this plan's acceptance-criteria text illustrates a THREE-key `getStreams` call, but 07-05 had already widened that same call to FOUR keys for a founder-ruled reason (the gold-lost pin's retirement needs `goldLostSteps`) — since `itemPurchases` and `matchMetadataPlayers` were already among those four, this plan needed to add nothing, so the existing four-key route-test assertion was left exactly as 07-05 shipped it rather than narrowed to match the plan's now-stale illustration. Separately, display names for items are attached at the API service edge for THIS field (unlike 07-05's economy markers, which stay raw keys and prettify client-side) — a deliberate, plan-instructed difference between two features that both touch item keys, now documented in both files' own doc comments so neither reads as a bug against the other.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 — stale acceptance-criteria text, not a code bug] `getStreams` key-count text describes three keys; the shipped (and correctly tested) list is four**

- **Found during:** Task 2, re-reading the plan's own acceptance criteria against the CURRENT `matchRecordService.ts` (already widened by 07-05)
- **Issue:** The plan's prose and one acceptance criterion say "asserts `getStreams` was called with exactly `[matchMetadataPlayers, heroDeaths, itemPurchases]`" — but 07-05 already shipped a FOURTH key, `goldLostSteps`, for a founder-ruled reason unrelated to this plan (the gold-lost pin's retirement). This plan's own point — "no new stream" — is best honoured by leaving the real, already-tested four-key list untouched, not by pretending the plan's illustrative three-key text is still current.
- **Fix:** No code change; the existing four-key route test (from 07-05) was left in place, and the two new itemisation-specific route tests added here assert against that same real list. Recorded in `.planning/WINDOWS.md` (entry #24, `kind: deviation`) so the stale plan text is visible without re-deriving it from a diff.
- **Files modified:** None beyond what Task 2 already changed for real reasons.
- **Verification:** `pnpm --filter @dotacoach/api exec vitest run src/routes/matchRecordRoutes.test.ts` (12/12, including the pre-existing four-key assertion).
- **Committed in:** `2e67e91` (Task 2 commit)

---

**Total deviations:** 1 (a documentation-only correction — no behaviour changed, no scope added).
**Impact on plan:** None. The shipped code already satisfied the plan's actual intent ("no new stream"); only the plan's own illustrative text was stale.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

«Табло» now carries D-09 in full: the itemisation timeline, on one shared axis, as the third tab — alongside D-07's floor scoreboard and D-13's economy tab. Every input D-04's fifth claim ("was Radiance right / which build") would need is now on the page: the purchase timeline with exact seconds, `inventorySnapshot`/`itemStates` remain untouched by this plan (still pinned), and the skill build (level-up times plus ability upgrade ids) renders as an accessible summary. Phase 9+ ("Судження") inherits `computeTimelinePosition` and the `ItemisationTimeline` shape as a ready-made input surface — this plan does not answer the counterfactual itself, by design (D-04).

07-08 (the three finders' own addressable views) depends on this plan and on 07-06; both are now summarized and ready.

No blockers.

---

## Self-Check: PASSED

- All created files confirmed present on disk:
  - `packages/core/src/analysis/itemisationTimeline.ts`
  - `packages/core/src/analysis/itemisationTimeline.test.ts`
  - `apps/web/src/components/ItemisationTimelineSection.tsx`
  - `apps/web/src/components/ItemisationTimelineSection.test.tsx`
- All three task commit hashes (`7ca9d95`, `2e67e91`, `c89646f`) confirmed present in `git log --oneline --all`.
- Plan-level `<verification>` commands re-run and green:
  - `pnpm lint && pnpm typecheck` — 12/12 turbo tasks (fully cached on the final run)
  - `pnpm --filter @dotacoach/core exec vitest run src/analysis` — 40 files, 860 tests
  - `pnpm --filter @dotacoach/api exec vitest run src/routes src/services` — 35 files, 312 tests
  - `pnpm --filter @dotacoach/web exec vitest run src/components src/match src/routing.test.ts src/App.routes.test.tsx src/designTokens.test.ts src/i18n.test.tsx` — 27 files, 246 tests
  - Full `pnpm test` across all 6 packages — 6/6 tasks green (api 112 files/1420 tests, eval 4/32; web/core/ui/dota-client cached green from the same commit tree)
- Acceptance-criteria greps re-run and passing:
  - `grep -c "export function computeTimelinePosition" packages/core/src/analysis/itemisationTimeline.ts` → `1`
  - `node -e` portability check (no `node:`, `process.`, `document.`, `window.`) → `pure`
  - `grep -c "export . from \"./analysis/itemisationTimeline\";" packages/core/src/index.ts` → `1`
  - `grep -c "computeTimelinePosition" apps/web/src/components/ItemisationTimelineSection.tsx` → `7`
- `pnpm --filter @dotacoach/api exec vitest run src/corpus/resourceSampleHasNoConsumer.test.ts` — pin untouched (this plan never imports `readDerivedItemStates`/`itemStates`).

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
