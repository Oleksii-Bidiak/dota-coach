# Spec: Decision freeze-frames

- **Status:** allocated — not yet written
- **Owner:** wave 6
- **Related:** ADR-0004, `docs/SKILL-CATALOG.md` proposal 3, SPEC-0016 (card /
  quiz shell), SPEC-0019 (rotation facts as stems)

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

Freeze-frames from the user's own matches: the honest format when detector
certainty is low — ask the player what they would do, rather than assert what
they should have done.

## Naming

Renamed from "decision quizzes" on 2026-07-28. `docs/QUIZZES.md` already exists
in this repo and means something else entirely — the acceptance log for
`implement-spec` handoff walkthroughs. A product feature sharing that word
would cost a session of confusion for every future reader.

## The stronger argument than "Phase 2"

`docs/SKILL-CATALOG.md` proposal 3 positions freeze-frames as the honest
fallback for 🔴 rows _before_ the replay parser exists — i.e. the thing that
makes the whole replay-tier of the catalog shippable early. That is a better
reason to build it than its position in the roadmap.
