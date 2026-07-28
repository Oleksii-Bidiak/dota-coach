# Spec: OpenDota parsed-match source (P2 item 4a)

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/opendota`, wave 1
- **Related:** ADR-0006 (caching), ADR-0007 (call budget), ADR-0012 (second
  vendor), SPEC-0023 (the detectors this unblocks)

> **Number reserved 2026-07-28.** This repo has no spec index and no number
> allocator, so two parallel worktrees would both compute "next is 0015",
> create files with different slugs, and git would merge them **with no
> conflict at all** — leaving two SPEC-0015s and every cross-reference
> ambiguous. Reserving numbers as committed stubs is the fix. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

The SOURCE half of the old "OpenDota time-series" item: client, request +
polling flow (`POST /request/{id}`), its own cache table, and a per-vendor
call budget. Detectors are deliberately out of scope — they are SPEC-0023.

## Known starting conditions (verified 2026-07-28)

- The OpenDota client has exactly one endpoint (`/publicMatches`) and **no API
  key plumbing at all**; `DotaClientConfig` carries only `stratzApiToken`.
- It is not on `ReportDeps` — it exists only in `apps/api/src/corpus/run.ts`.
- `apps/api/src/budget/callBudget.ts` closes over **one scalar cap** shared by
  every vendor. OpenDota calls are already counted under the vendor key
  `"opendota"` but capped by the STRATZ number. Fixing that is this spec's job
  and is why P2 item 11 (the per-minute limiter) is sequenced after it.
- A new table means the erasure/export manifests must move with it —
  `accountDeletionDb.test.ts` enumerates the live schema and fails otherwise.
- This worktree owns migration **idx 9**.
