---
name: draft-trainer
description: >-
  Build and reason about the hero-draft trainer: pick/ban exercises, counter and
  synergy scoring, role coverage, and post-draft feedback. Use whenever the task
  involves drafting practice, pick/ban logic, hero matchup or synergy scoring,
  composition analysis, or a "what should I have picked" trainer. Education and
  practice only — never delivered into a live drafting phase (fair-play).
---

# Draft Trainer

A between-matches trainer that teaches drafting: the user drafts against
scenarios, then gets scored feedback. This is pedagogy, not a live draft assistant.

## Modes
1. **Scenario pick/ban.** Given enemy picks + your role, the user picks; the
   trainer scores the choice and shows better options with reasons.
2. **Spot-the-mistake.** Replay a real draft up to a point; user predicts the
   next good pick/ban.
3. **Composition audit.** User assembles 5 heroes; trainer flags missing pieces
   (initiation, save, lockdown, waveclear, lategame, frontline).

## Scoring inputs (MVP from STRATZ/OpenDota)
- Bracket-specific matchup win rates (counters).
- Pair/synergy win rates.
- Role coverage and composition traits (initiation, control, sustain, push,
  scaling). Lean on aggregate stats; don't overfit to global meta vs the user's
  bracket.

## Output
- A `DraftFeedback` (core type): score 0–100, the 2–3 strongest alternative
  picks with one-line rationale each, and one composition gap to address.

## Hard constraints
- **Never** runs during a live ranked draft or feeds suggestions into a real
  game. Trainer scenarios and post-match review only.
- Explain the *why* (it's a teaching tool), not just a number.
- Bracket-aware: a pick that's great in Immortal can be wrong in Archon.
