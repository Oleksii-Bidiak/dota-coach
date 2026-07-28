# Spec: STRATZ match query v2 + one corpus refetch

- **Status:** allocated — not yet written
- **Owner:** `develop`, wave 4 — no worktree may be live during the refetch
- **Related:** ADR-0006 (immutable match cache), ADR-0007 (call budget),
  SPEC-0019 (v1 wants `isGank`), `docs/RUNBOOK.md` §4a (rollout precedent)

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

Adding one per-player field to `MATCH_FOR_REPORT_QUERY` leaves every one of
~1500 cached `matches` rows incomplete. Paying that per feature means paying it
three times, so this spec is the single batch where every wanted field lands at
once and the refetch runs exactly once.

## Wishlist (append here before writing a feature spec that needs a field)

| Field                                      | Wanted by                     | Does it exist?                                                            |
| ------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------- |
| `killEvents.isGank`                        | rotation facts v1 (SPEC-0019) | schema-confirmed 2026-07-13; never in a payload we hold                   |
| `deathEvents.{assist,positionX,positionY}` | richer death attribution      | confirmed 9/9 on the WK case; we select only `time`+`attacker` on purpose |
| `campsStacked`                             | camp-stacking detector        | **unverified as a per-player field**                                      |
| `buybackCount`                             | buyback-discipline detector   | **unverified anywhere**                                                   |
| `stunDuration`                             | ability-usage detector        | **unverified anywhere**                                                   |

⚠️ **Correction to this spec's own first draft (2026-07-28).** It listed the
bottom three as if they were known to exist on the match player. They are not.
The only thing ever verified is `campsStacked` **on the `heroStats` aggregate
row** — a different type, feeding benchmarks, not a per-match per-player value.
`docs/SKILL-CATALOG.md` said "(field live-verified)" and meant the aggregate;
this spec read it as the player field. `buybackCount` and `stunDuration` have no
probe behind them at all.

**This spec cannot be written until `pnpm --filter @dotacoach/dota-client
probe:stratz-stats` reports what `MatchPlayerType` and `MatchPlayerStatsType`
actually contain.** Half the wishlist may not exist. The other half may be far
smaller than what is on offer — the same introspection is the only thing that
can say whether STRATZ carries item timings or a gold/XP series, which would
turn this from a small addition into the spec that replaces what OpenDota was
supposed to provide (ADR-0012).

## The tension this spec has to resolve, not paper over

`eval/cases/README.md` says **"Never delete or re-fetch"** the frozen case
payloads, because comparability across runs depends on them. But a new detector
that reads a new field will stay silent on all 12 frozen cases, so the golden
set cannot see it.

Both honest options are open; the spec must pick one **explicitly**:

1. Re-freeze the 12 cases and amend that rule in the same commit, accepting
   that judged scores before the re-freeze are not comparable (there is
   precedent for exactly this wording — the SPEC-0009 benchmark re-freeze).
2. Ship the detectors and state plainly in the spec that they are not covered
   by the golden set, and why.

What is not acceptable is re-freezing quietly and leaving the rule standing.
