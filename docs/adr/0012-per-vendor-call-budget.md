# 0012. A second vendor, and a per-vendor call budget

- **Status:** allocated — not yet written
- **Date:** reserved 2026-07-28
- **Deciders:** Oleksii

> **Number reserved 2026-07-28** — see the note in ADR-0011 for why stubs
> exist. Write this from `docs/adr/TEMPLATE.md` when wave 1 opens.

## Context (the shape of the problem, so the stub is not empty)

ADR-0007 established a hard daily budget because free vendor tiers roll into
paid ones silently. It assumed one vendor. Both adapters in
`apps/api/src/budget/callBudget.ts` close over a **single scalar** cap, and both
call sites pass `STRATZ_DAILY_CALL_BUDGET` — so the OpenDota calls already
being counted under the vendor key `"opendota"` are capped by the STRATZ
number. The keying is per-vendor; only the limit is not.

Bringing OpenDota in as a real request-serving source (SPEC-0015) is what
forces the question, so the decision belongs with that work.

## Two consequences to carry into the text

1. **Sequencing.** P2's per-minute rate limiter rewrites the same module's
   signature and injects at the same two wiring points (`server.ts`,
   `corpus/run.ts`). Doing it before this ADR means writing that signature
   twice. This ADR gets amended by that work rather than superseded.
2. **Parallel worktrees break the global count.** Each worktree needs its own
   database (the test suites truncate shared tables), and the budget counters
   live in the database — so two trees each believe they hold the full daily
   allowance while the vendor sees the sum. The P2 wave schedule keeps
   live-call items in separate waves for this reason; if that ever stops being
   true, the counter needs a home outside the per-tree database.
