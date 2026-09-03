# Spec: <feature name>

- **Status:** draft | approved | implemented
- **Owner:** <name>
- **Related:** ADRs, other specs, ROADMAP phase

## Problem / why

What user problem this solves. Tie to a real user need, not a feature wish.

## Scope

- In scope: …
- Out of scope: …

## Behaviour (the contract)

Describe what the caller/user observes. Be precise.

- Inputs: …
- Outputs: …
- Errors / failure modes: …
- Edge cases: …

## Acceptance criteria (testable)

- [ ] Given … when … then …
- [ ] …
      Each criterion must be checkable by a test or a script.

## Fair-play check

State explicitly: post-match / custom-only, no live in-match advantage, no
memory/automation/file-mod. If real-time GSI is involved, justify why it's
capture-for-later, not a live edge.

## Data & dependencies

APIs (STRATZ/OpenDota fields), core types, DB tables touched.
Before naming a field, check `docs/DATA-VERDICTS.md` — a corpse row there
means the idea needs new evidence of the kind its record names, not a fresh
guess about the same field.

## Verification protocol (required for any new insight source / detector)

Procedure, not heroism — this section made SPEC-0053/0055/0065/0066 die at
probe price instead of shipping a plausible falsehood. A spec that proposes a
new teaching source, detector, or data-derived claim states, BEFORE any
number exists:

- [ ] **The bar and the kill rule, pre-registered** — the threshold that must
      be cleared and the outcome that closes the direction, written into this
      spec before the probe runs. A kill rule written after the numbers is
      not a kill rule. **It has two REQUIRED halves, and the next two items
      are those halves, not optional extras** (founder ruling, 2026-09-03).
- [ ] **Leaves open — REQUIRED half of the kill rule.** The kill names the
      TUPLE it kills (claim, instrument, population, window, bar) and then
      lists, explicitly, what stays ALIVE: the field, the mechanic, the
      deductive per-episode form of the same idea, and any other subset of the
      population. A kill with no survivors listed reads as a kill of the topic,
      and the `killed` table has never once said a coaching question was not
      worth answering — every kill there names a broken CONTROL, BAR or REFEREE
      (`.claude/rules/analysis-quality.md` § Deductive lane). Sharpest case:
      SPEC-0055's own control reproduced its run to the unit, and the idea
      shipped anyway through a different instrument (SPEC-0058).
- [ ] **Re-test trigger — REQUIRED half of the kill rule.** The event that
      automatically returns the route to `candidate` in
      `docs/ANALYSIS-ROUTES.md`: a new stream, a second bracket band on disk, a
      new instrument. Written before the probe runs, so reopening is a named
      condition being met rather than someone happening to remember.
- [ ] **At least one control** matched to the claim's failure shape:
      a **placebo** (same computation, shifted/random target — SPEC-0065's
      window) for «we localised something»; a **shuffled/swapped assignment**
      (SPEC-0055/0067) for a join or seating; a **cooldown/feasibility check
      against Valve's datafeed** (SPEC-0049) for «owned X and did not use
      it»; a **bar sweep + duration + hero match** (SPEC-0053) for a trigger
      over a composition. The reusable list lives in `docs/DATA-VERDICTS.md`
      §Controls.
- [ ] **The referee is not a subset** of the population under test
      (SPEC-0056's lesson) — a «cleaner» subpopulation that excludes exactly
      what breaks the claim proves nothing.
- [ ] **The verdict lands in `docs/DATA-VERDICTS.md`** (and, for a route, in
      `docs/ANALYSIS-ROUTES.md`) in the same commit as the probe report —
      pass or fail.

## Non-goals / future

What we deliberately defer.
