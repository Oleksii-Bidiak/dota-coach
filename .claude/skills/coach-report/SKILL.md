---
name: coach-report
description: >-
  Generate a structured, post-match Dota 2 coaching report from a parsed match.
  Use this whenever the task involves turning match/replay data into player
  feedback, a coaching summary, laning/farming/fight analysis, "what should I
  improve", a next-game focus, or any per-match review output — even if the user
  doesn't say the word "report". Post-match only (see fair-play invariant).
---

# Coach Report

Turns a parsed match (from `packages/dota-client`, returning `core` domain types)
into a coaching report a player can act on. Keep it specific, kind, and tied to
evidence from the match — never generic advice.

## Inputs
- A `Match` + the target `PlayerPerformance` (core types).
- The player's bracket (for benchmarking) and role.

## Output shape
Produce a `CoachInsight[]` plus a short narrative. Strict schema and field
meanings: `references/report-schema.md` — read it before generating.

## Method
1. **Phase split.** Laning (0–10), mid (10–25), late (25+). Evaluate each phase
   separately; don't average the game into one blurry score.
2. **Benchmark, don't moralise.** Compare GPM/XPM/last-hits/deaths to the
   player's *bracket and role*, not to pros. Lead with the 2–3 biggest deltas.
3. **Evidence per insight.** Every insight cites a concrete moment or number
   ("died 3× to the same gank between 6:00–9:00; no ward in the river").
4. **One next-game focus.** End with a single, measurable thing to try next game
   (e.g. "buy + place 2 wards before the 8:00 power rune"). Not a list of ten.
5. **Tone.** Direct and encouraging. Name what went well first, then the gap.

## Hard constraints
- Post-match only. Never frame output as live, in-match guidance.
- Don't invent numbers. If a metric isn't in the data, say so or omit it.
- Keep raw vendor JSON out of context — operate on mapped core types.
