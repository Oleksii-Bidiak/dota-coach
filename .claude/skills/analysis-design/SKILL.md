---
name: analysis-design
description: >-
  Design a COMPUTATION over reconstructed game state — a metric, a referee or
  a coach tool that hands the AI coach checkable evidence. Use when the task is
  "build a finder / metric / tool", "how would the coach check whether he could
  have survived / farmed more / been in the right place", or when a coaching
  question needs a number that is not already banked. Trigger before writing
  analysis code.
---

# Designing an analysis

The product's job is «що можна було б зробити і які були б наслідки». Since
ADR-0031 the **model** makes that judgement (`docs/COACH.md`); this skill
designs what it stands on. A computation here returns numbers with ids and
ticks — a metric, or a **referee** that answers the checkable half of a
counterfactual (could he reach it, was the gold there, was it off cooldown).
It never decides whether anything is worth saying.

## Start from the substrate, not the field

Every analysis here is a function over **reconstructed game state**: for each
integer second of match clock, where every hero was, what they had, what was
off cooldown, what was alive on the map. The banked streams (`positions`,
`resourceSamples`, `itemStates`, `damage`, `creepDeaths`, `modifiers`, …) are
the raw material; the first step of any design is stating which slice of state
you need at which cadence.

Do not start from "field X exists, what can we do with it". That is how this
repo produced 58 single-field probes and one teaching source.

## Four shapes that fit this data

**1. Feasibility / reachability search** — «чи був вихід».
Build a time-expanded graph: node = (map cell, second), edge = an action the
hero could actually take (walk at their measured movement speed, blink, force
staff, TP with its channel). Overlay a threat field from enemy positions, their
range, and the disables actually applied. Ask: did a path exist from t−N to t
that ends alive? A BFS/Dijkstra answer is true or false about ONE episode and
needs no population. Pre-compute what fraction of episodes have an out — if
almost all do, the question describes the game, not a decision, and you need a
sharper predicate rather than a bigger sample.

**2. Planning / routing under time windows** — «чи міг я нафармити більше».
Camps respawn on a fixed boundary, waves arrive on a fixed period, both read
from the datafeed with their patch stamp — never hardcoded here. The hero's own
clear speed is measured from THIS match's `creepDeaths`, not assumed. Danger is
a field over the map from enemy last-known positions and their decay. The
question "what was the most gold reachable in this window at this risk" is an
orienteering problem with time windows: non-convex, messy constraints, no exact
solver worth the effort. Beam search or a GA is honest here. Report the gap
between the computed route and the actual one, in gold, with the route.

**3. Field / control models** — «хто взяв простір».
Compute a scalar field over the map per second (presence, threat, vision
implied by observed engagements) and integrate it per team over time. Answers
who took space, who gave it, and whether a support was where their core needed
them. Reads positions only, so it degrades gracefully.

**4. Sequence and pattern mining** — «що він робить щоразу».
Over the player's OWN action stream across matches: recurring orderings, an
item always bought before another, a TP always used after a fight resolves.
Cross-match, but never cross-player comparison of the founder to himself —
his ruling, 2026-09-03.

## Validating a computed counterfactual

Statistical power is the wrong instrument for a mechanics claim. Use instead:

- **Feasibility enumeration.** A human reads the evidence blind and names an
  out; every named out is then checked against banked data or the datafeed
  (owned? off cooldown? did the disable pierce it? was there a gap in the
  lock?). The measure is how many real outs the algorithm missed.
- **Discrimination.** A referee must give different answers on the matched
  case where the out WAS available. One that answers the same on both is
  describing the situation, not the decision.
- **A known case.** Run it on an episode whose answer you already know before
  you trust it on one you don't.

## Constants, honestly

Anything the game defines — cooldowns, mana costs, camp timers, cast ranges,
movement speeds — comes from `data/mechanics-snapshot.json` with its patch
recorded, or is measured from the match itself. Never a literal in the
analysis. When the datafeed and the replay disagree, that is a finding about
the datafeed, not permission to pick whichever is convenient.

## Degradation is part of the design

Write the ladder before the code: what does this produce with full data, with
positions only, with nothing but the vendor scoreboard? The floor rung is what
most matches will actually get. An analysis with no floor rung ships nothing.

## Where it lives

Pure functions in `packages/core/src/analysis` — no Node, no DOM, no network,
deterministic, unit-tested. If it needs I/O it is in the wrong package: put the
interface in `core` and the adapter in `apps/api`. A computation reaches the
product by becoming a dossier section or a coach tool (`docs/ARCHITECTURE.md`
§ Coach); one that lives only in a script under `apps/api/src/scripts` will
run once and never reach anyone.
