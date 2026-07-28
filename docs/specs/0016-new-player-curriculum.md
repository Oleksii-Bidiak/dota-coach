# Spec: New-player curriculum «знання гри»

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/curriculum`, wave 2
- **Related:** `docs/SKILL-CATALOG.md` §6 and proposal 5, SPEC-0021

> **Number reserved 2026-07-28** — see the note in SPEC-0015 for why stubs
> exist. Write this from `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

The entry-barrier track (founder aim 2026-07-05): a sequenced cards/quiz
onboarding built from static game data only — no match data, no vendor calls,
and immune to the confidently-wrong problem that makes detectors expensive.
`docs/SKILL-CATALOG.md` §6 already lists ten topics, all 🟢.

## Carries the hash router as an explicit deliverable

`apps/web` has no router: `#admin` is a ternary on `window.location.hash` at
`apps/web/src/App.tsx`, with a comment explaining that one screen did not
justify a dependency. That reasoning holds for one screen and fails for four —
this spec, SPEC-0017 and SPEC-0021 all want their own. A second ternary is
fine; a third means a router was written by accident, in the same 295-line
file three worktrees are trying to share.

So this spec ships a small hash router (~20 lines, no dependency) and the two
later specs inherit it.
