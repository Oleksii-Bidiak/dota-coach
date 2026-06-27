---
name: write-spec
description: >-
  Write a feature spec or an Architecture Decision Record (ADR) in this repo's
  house format. Use BEFORE implementing any non-trivial feature, and whenever a
  cross-cutting or hard-to-reverse decision is made (stack, data source, auth,
  fair-play boundary). Trigger on "spec", "ADR", "design doc", "let's plan this
  feature", or when starting work that has no spec yet — docs lead, code follows.
---

# Write a spec / ADR

Documentation is the single source of truth here (see the documentation rule).
This skill keeps specs and ADRs consistent so they stay trustworthy.

## Decide which artifact
- **Spec** (`docs/specs/<feature>.md`) — describes a *feature's* behaviour and
  contract. The acceptance criteria for the code and tests.
- **ADR** (`docs/adr/NNNN-<slug>.md`) — records a *decision* and its rationale
  (the road not taken matters). Append-only; supersede rather than edit.

## Writing a spec
1. Start from `docs/specs/TEMPLATE.md`. Fill every section; if a section
   doesn't apply, write "N/A — because…".
2. **Behaviour first, implementation last.** Describe what the user/ caller sees,
   the contract (inputs, outputs, errors), and edge cases — before any "how".
3. **Make it testable.** Acceptance criteria must be checkable; tests will assert
   them. Vague criteria ("works well") are not allowed.
4. **Respect the fair-play invariant.** State explicitly that the feature is
   post-match / custom-only and gains no live edge.
5. Keep it lean — a spec is a contract, not an essay. Link to ARCHITECTURE/ADRs
   instead of repeating them.

## Writing an ADR
1. Start from `docs/adr/TEMPLATE.md`; number it next in sequence.
2. Capture: context, the decision, the alternatives considered, consequences
   (good and bad), and status (proposed/accepted/superseded).
3. Once accepted, **don't rewrite it**. If the decision changes, write a new ADR
   that supersedes it and update the old one's status line only.

## After writing
- Confirm the spec/ADR with the founder before implementing (Think Before
  Coding). Then implement to the spec, and keep them in sync in the same commit.
