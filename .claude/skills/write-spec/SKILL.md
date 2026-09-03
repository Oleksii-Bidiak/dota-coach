---
name: write-spec
description: >-
  Write a feature spec or an Architecture Decision Record (ADR) in this repo's
  house format. Use when a feature has a CONTRACT someone must implement
  against — a data shape, an endpoint, a user-visible output — or when a
  cross-cutting, hard-to-reverse decision is made (stack, data source, auth,
  fair-play boundary). Trigger on "spec", "ADR", "design doc". NOT the entry
  point to thinking about a problem, and not required to start work.
---

# Write a spec / ADR

## First: does this need one?

A spec exists to pin a **contract** — the shape another person or another
module must implement against. If nothing outside your own change reads the
output, you do not need one; write the code and explain it in the commit.

Symptoms that you are writing the wrong document: it is longer than 120 lines;
it argues about whether something is permitted; it records what a measurement
found. The first is a process description, the second belongs in a rule, the
third belongs in `docs/generated/` as a computed artifact.

## Writing a spec

1. Start from `docs/specs/TEMPLATE.md`.
2. **Premise + Verify are mandatory and go first.** The premise is what must
   be true for the thing to work; Verify is the command that checks it today.
   A premise no command can check means this is a note — put it in the commit
   message instead.
3. **Say what it COMPUTES.** Inputs → transformation → output, concrete enough
   to implement from. "A time-expanded reachability search over 1 Hz position
   samples", not "analyse positioning".
4. **Every input names its degraded form.** Coverage is per match. "The lesson
   is not produced for this match" is a valid entry; "the direction is closed"
   is not — that is a claim about all matches and does not belong in a spec.
5. **Fill the degradation ladder.** Richest rung first, floor rung last. The
   floor is what a match with the least data still gets.
6. **Fair play in one line** — why this is post-match / custom-only.
7. Keep it lean. Link to ARCHITECTURE/ADRs instead of repeating them.

## Writing an ADR

1. Start from `docs/adr/TEMPLATE.md`; number it next in sequence.
2. Capture: context, the decision, alternatives considered, consequences (good
   and bad), status (proposed / accepted / superseded).
3. Once accepted, **don't rewrite it.** Supersede with a new ADR and update the
   old one's status line only.

## What never goes in either

- A measurement result. That is computed and lives in `docs/generated/`.
- A prohibition phrased as "do not use X". Phrase the requirement on the
  result instead (`.claude/rules/analysis-quality.md`).
- A record of a direction that did not work out. That is a commit message.

## After writing

Confirm with the founder before implementing (in Ukrainian). Then implement to
the spec and keep them in sync in the same commit.
