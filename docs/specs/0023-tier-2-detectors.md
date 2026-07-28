# Spec: Tier-2 detectors on OpenDota data (P2 item 4b)

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/tier2`, wave 2
- **Related:** SPEC-0015 (the source this is blocked by),
  `.claude/rules/analysis-quality.md` (the insight ladder),
  `docs/SKILL-CATALOG.md` (every 🟡 row)

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

Item timings vs bracket, farm flatline windows, ward-timing quality — the
tier-2 detectors that `lh_t`, `purchase_log`, `obs_log`, `teamfights` and
`lane_efficiency_pct` unlock.

This is also what the deleted "skill catalog detectors" umbrella actually
meant. `docs/SKILL-CATALOG.md` proposal 2 says the 🟡 cluster unlocks **in one
batch, not as N tasks** — which is why the umbrella line was never actionable
and this one is.

## Ladder constraint

Tier-2 data localizes _when_ something went wrong, with timestamps. It does not
license counterfactuals — "you should have rotated" needs tier-3 replay state
plus an explicit rule or a higher-bracket comparison. Every detector here ships
with fixture tests for fire / no-fire / missing-data, and stays silent rather
than guessing when a field is absent.

Worktree note: owns `packages/core/src/analysis/detectors.ts` and
`i18n/detectors.ts` for its wave — no other track may add a detector alongside
it.
