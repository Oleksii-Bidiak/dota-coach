# Spec: Farm flatline + lane-opponent CS difference

- **Status:** allocated — not yet written
- **Owner:** wave 2, detector-catalog owner for that wave
- **Related:** ADR-0012 (why this exists instead of an OpenDota integration),
  SPEC-0009 (minute-bucket benchmarks), `.claude/rules/analysis-quality.md`

> **Number reserved 2026-07-28** — see SPEC-0016's note for why stubs exist.

## Problem / why

`stats.lastHitsPerMinute` is a real per-minute CS series and has been cached for
every match since day one — the STRATZ equivalent of the `lh_t` that P2 planned
to buy from OpenDota. Two detectors read **two** values out of roughly fifty:
`lastHitsAtTen` at minute 10, and `lastHitsByMinute[comparisonMinute]` at one
single later minute.

Two findings fall out of the rest of the series at zero vendor cost:

1. **Farm flatline** — the window where CS stopped accruing («фарм став
   12:00–16:00»), benchmarkable because the per-minute `cs` benchmark is
   already cached in the `benchmarks` table.
2. **Lane-opponent CS difference** — every player's series is already mapped
   onto `PlayerPerformance`; only the report player's is read. Comparing
   against the actual lane opponent is a stronger laning signal than a bracket
   average, and `assignedLane` in `lessons/deathAttribution.ts` already derives
   who that is.

## Constraints to carry into the contract

- **Tier-2 means localization, not prescription.** A flatline window states
  _when_, with numbers. Why it happened needs replay state; «урок або мовчання»
  applies, so without a mechanism this is an observation, not coaching.
- The series covers **whole minutes only** and reconciles exactly with
  `numLastHits` for 75 of 120 frozen-case players (119 of 120 are `sum <=
total`). The existing reconciliation guard omits rather than estimates —
  a flatline detector must not mistake the truncated final minute for a stall.
- Fire rate must be **measured over the corpus offline before shipping**, the
  way SPEC-0009 measured farm at 0% → 29.6%. A detector without a measured fire
  rate is not done.
