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

| Field               | Wanted by                                     |
| ------------------- | --------------------------------------------- |
| `killEvents.isGank` | whole-game rotation facts v1 (SPEC-0019)      |
| `campsStacked`      | camp-stacking detector (SKILL-CATALOG row 51) |
| `buybackCount`      | buyback-discipline detector (row 96)          |
| `stunDuration`      | ability-usage detector (row 52)               |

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
