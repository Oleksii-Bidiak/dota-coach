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

## Non-goals / future
What we deliberately defer.
