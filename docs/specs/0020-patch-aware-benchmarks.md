# Spec: Patch-aware benchmarks & content

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/patch`, wave 4
- **Related:** ADR-0005 (benchmark sourcing), ADR-0006 (cache staleness),
  SPEC-0009 (role-aware minute buckets), `docs/SKILL-CATALOG.md` proposal 6

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

A patch dimension on benchmarks and matchup tables, plus a per-pool patch
digest. The catalog calls this a platform property rather than a feature: a
benchmark that silently spans a balance patch compares a player against a game
that no longer exists.

## Starting conditions

- Benchmark shape lives in `packages/core/src/analysis/benchmark.ts`; the cache
  key and 7-day staleness window are in `apps/api/src/services/reportService.ts`.
- Owns migration **idx 10** and `apps/api/src/scripts/warmBenchmarks.ts`.
- Sequenced after P2 item 11 because that item edits
  `apps/api/src/corpus/run.ts`, which `warmBenchmarks.ts` consumes, and after
  the matchup-card batch if a `patch` field lands on `MatchupCard`.
- Rollout follows `docs/RUNBOOK.md` §4a — a benchmark change is not done until
  the cache is dropped and re-warmed.
