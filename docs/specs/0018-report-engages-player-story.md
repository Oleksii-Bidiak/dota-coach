# Spec: Report engages the player's story

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/story`, wave 4
- **Related:** ADR-0004 (what counts as valid advice), SPEC-0007 (locale),
  `eval/cases/README.md` (`playerStory` as hypothesis, not ground truth)

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

With `playerStory` in the judge context, the judge systematically penalizes
reports that ignore the player's own hypothesis — 3 of 4 score drops in the
first judged run. The pipeline never sees a story today. The founder's original
motivation for the whole product is this exact gap: «не розумію, чому гра
йде/не йде».

## Split it, cheap half first

1. **Cheap half:** the story becomes report/judge CONTEXT and the narrative
   acknowledges the hypothesis without adopting it. This alone closes the
   measured judge penalty.
2. **Expensive half:** detectors that confirm or refute the player's claims
   with numbers.

## The trap that needs its own paragraph before any code

`allowedNumberTokens` (`packages/core/src/llm/groundedness.ts:220-237`) derives
its number whitelist from insight text. If a player writes «мене вбили 8 разів
через пінг», the token `8` must **not** enter that set. Otherwise the
groundedness gate — the thing that exists to stop invention — starts licensing
the narrator to assert a user's guess as a finding. The gate would still pass;
that is what makes it dangerous rather than merely wrong.
