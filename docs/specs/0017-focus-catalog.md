# Spec: Focus catalog / user-selectable focuses

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/focus`, wave 3
- **Related:** SPEC-0003 (lesson-or-silence gate), SPEC-0006 (focus progress),
  SPEC-0016 (inherits its hash router)

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

Founder idea 2026-07-20 (quiz walkthrough): offer a set of focuses per
position/playstyle that the user picks from, instead of only the single
detector-derived focus. Possibly subscription-tiered.

## The line this must not cross

«Мовчання краще за вигадану ціль» stays intact. An offered focus is a
**user-chosen goal**, not a detector claim — the distinction has to be visible
in the type, not just in the copy, or the next reader will wire a chosen focus
into a place that promises evidence.

Worktree note: owns a NEW `packages/core/src/i18n/focuses.ts` rather than
editing `i18n/detectors.ts`, which is what makes it safe to run beside the
whole-game item in the same wave.
