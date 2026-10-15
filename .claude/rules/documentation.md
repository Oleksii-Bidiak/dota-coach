# Documentation — few contracts, no journals

Rewritten 2026-10-15 at the reset. Before it, the repo held ~145k lines of
planning and docs against ~25k lines of core logic, and half of all commits
were `docs`. Prose was being produced instead of product.

## What exists, and its one home

| fact                                                | home                                           | cap            |
| --------------------------------------------------- | ---------------------------------------------- | -------------- |
| What the product is, for whom, how we know it works | `docs/PRODUCT.md`                              | ~120 lines     |
| What the coach does and why                         | `docs/COACH.md`                                | ~160 lines     |
| System shape                                        | `docs/ARCHITECTURE.md`                         | ~120 lines     |
| Hard-to-reverse decisions                           | `docs/adr/` (append-only)                      | ~80 lines each |
| Committed phases                                    | `.planning/ROADMAP.md`                         | 100 lines      |
| Where we are now                                    | `.planning/STATE.md` (overwritten)             | 40 lines       |
| Unphased work                                       | `docs/BACKLOG.md` (done = deleted)             | 80 lines       |
| Operator procedures                                 | `docs/RUNBOOK.md` (uk)                         | —              |
| Measurements, inventories, coverage                 | `docs/generated/`, computed by a named command | —              |

Caps are bounds, not targets. A file over its cap is a defect to fix, not a
reason to split it into two files.

## Rules

- **No phase journals.** No CONTEXT / RESEARCH / PLAN / SUMMARY files per
  phase. A decision goes in the commit message; a contract change goes in its
  contract in the same commit.
- **Measurements are generated, never hand-written.** If you are about to type
  a table of results, write the script that prints it.
- **Old text is deleted, not archived.** Git keeps history (tag
  `pre-reset-2026-10-15` holds everything before the reset). Nothing deleted
  is cited to justify or refuse work.
- **A spec is written only when someone must implement against a contract**
  (a data shape, an endpoint, a user-visible output) — `docs/specs/TEMPLATE.md`.
  It is not the entry point to thinking.
- **A sentence that blocks work carries the command that re-checks it**, or it
  does not block.
- Prose plus tables. One fact, one home; link, don't repeat. Code examples
  must compile.
