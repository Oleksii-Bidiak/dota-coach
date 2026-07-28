# Spec: Tier-2 detectors on OpenDota data (P2 item 4b) — WITHDRAWN

- **Status:** **withdrawn 2026-07-28, never written** — see ADR-0012
- **Owner:** was worktree `wt/tier2`, wave 2
- **Related:** ADR-0012, SPEC-0015 (withdrawn with it), SPEC-0024 / SPEC-0025

## Why

This spec had no data source. It was to carry item timings, farm flatline
windows and ward-timing quality on OpenDota's parsed payload, and that payload
is not served to us (ADR-0012).

The tier-2 ambition is not withdrawn — only this route to it. What replaced it:

- **SPEC-0024** — farm flatline and lane-opponent CS difference, from
  `stats.lastHitsPerMinute`, which turned out to be a real per-minute series we
  have cached for every match all along.
- **SPEC-0025** — ward timing and sentries, from `stats.wards`, whose
  timestamps the mapper currently discards.
- **SPEC-0019** — rotation facts, from the death events of all ten players.

What genuinely does not survive: item timings, starting buy, TP/smoke
discipline, teamfight cohesion and `lane_efficiency_pct` have no STRATZ
equivalent that anyone has confirmed. Whether one exists is the open question
`pnpm --filter @dotacoach/dota-client probe:stratz-stats` answers; if it does
not, those rows belong to the replay parser (ADR-0013), not to a vendor.

Do not mark those catalog rows 🟢 on the strength of this withdrawal. They are
blocked; only their blocker changed.
