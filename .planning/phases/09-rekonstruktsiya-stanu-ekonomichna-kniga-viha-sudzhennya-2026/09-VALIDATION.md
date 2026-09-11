---
phase: 9
slug: rekonstruktsiya-stanu-ekonomichna-kniga-viha-sudzhennya-2026
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-09-11
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Seeded from `09-RESEARCH.md` § Validation Architecture.

---

## Test Infrastructure

| Property               | Value                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Framework**          | vitest (`packages/core`, `apps/api`, `apps/web`); Go `testing` (`services/replay-parser`)                                                                |
| **Config file**        | `apps/api/vitest.config.ts`, `apps/web/vitest.config.ts`; `packages/core` runs `vitest run` with no separate root config                                 |
| **Quick run command**  | `pnpm --filter @dotacoach/core test` · `pnpm --filter @dotacoach/api test`                                                                               |
| **Full suite command** | `pnpm lint && pnpm test` (root, turbo across all packages)                                                                                               |
| **Go suite command**   | `MSYS_NO_PATHCONV=1 docker run --rm -v <abs>/services/replay-parser:/src -w /src golang:1.26 go test ./...` — the container is required, see traps below |
| **Estimated runtime**  | ~90 s for the full JS suite at the current green baseline (core 1 376, api 1 437, web 490)                                                               |

---

## Sampling Rate

- **After every task commit:** package-scoped `vitest run` on the touched package(s)
- **After every plan wave:** `pnpm lint && pnpm test` at the root; the Go suite via the container fallback if any `services/replay-parser` file changed
- **Before `/gsd:verify-work`:** full suite green, PLUS the D-04 measurement (row size, parse time) re-run and its numbers stated — `.claude/rules/documentation.md` requires a blocking sentence to carry the command that re-checks it
- **Max feedback latency:** ~20 s for a package-scoped run

---

## Per-Task Verification Map

Seeded from the research's requirement→test map. Task IDs are filled in by the
planner; the requirement column is the binding half.

| Requirement                   | Behavior                                                                                       | Test Type   | Automated Command                                                                                            | File Exists                            | Status     |
| ----------------------------- | ---------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ---------- |
| C-1                           | Per-second state JOIN degrades on D-09's three causes (dead / between deltas / never observed) | unit        | `pnpm --filter @dotacoach/core test src/analysis/`                                                           | ❌ Wave 0 (new module, new tests)      | ⬜ pending |
| C-2                           | Gold-ledger sources sum to `m_iTotalEarnedGold` per player — the exact identity                | unit        | `pnpm --filter @dotacoach/core test src/domain/`                                                             | ❌ Wave 0                              | ⬜ pending |
| C-2                           | `m_iLastHitCount` / `m_iDenyCount` match «Табло»'s `lastHits` / `denies`                       | unit        | `pnpm --filter @dotacoach/core test src/analysis/matchRecord.test.ts`                                        | ✅ (existing, extended)                | ⬜ pending |
| C-2 (cross-language contract) | New `contract.json` fields carry Go + TS parity                                                | unit        | Go suite (container) AND `pnpm --filter @dotacoach/api test` on the parser-contract test                     | ✅ (existing, extended)                | ⬜ pending |
| C-3                           | The gold sentence on `8978267656`, windowed, all ten players                                   | integration | a new route test reusing `matchWindow.ts`'s clip; spot-check via `pnpm replay:streams -- --match 8978267656` | ❌ Wave 0                              | ⬜ pending |
| C-4                           | `—` vs `0` on D-15's terms — a never-observed source never renders as zero                     | unit        | `pnpm --filter @dotacoach/core test src/analysis/`                                                           | ❌ Wave 0                              | ⬜ pending |
| D-07                          | The rewritten pin still catches a BLIND read under condition+fallback semantics                | unit        | `pnpm --filter @dotacoach/api test src/corpus/resourceSampleHasNoConsumer.test.ts`                           | ✅ (existing file, rewritten in place) | ⬜ pending |
| D-11                          | `m_vecDataTeam` slot seating holds on `8978267656`, not only on `8916184747`                   | measurement | `pnpm probe:gold-lost` scoped to the exemplar match                                                          | ✅ (existing probe)                    | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] A test file for the state function in `packages/core/src/analysis/` — covers C-1 and C-4
- [ ] A test file for the gold ledger in `packages/core/src/domain/` — covers C-2, on `goldLostAlignment.ts`'s sibling-test precedent (grep for it before writing; the research believes it exists but did not read it)
- [ ] A route-level test for criterion 3's sentence — follow the existing match-route fixture pattern rather than standing up Postgres
- [ ] Framework install: **none** — vitest and Go testing are already present

---

## Manual-Only Verifications

| Behavior                                              | Requirement | Why Manual                                                                                                       | Test Instructions                                                                   |
| ----------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| The D-04 measurement — banked row size and parse time | D-04        | It is a MEASUREMENT, not an assertion: it reports a number that decides scope, and a threshold would prejudge it | `pnpm replay:reparse-local -- --census-only` on one match; record bytes and seconds |
| The `.dem` count on disk                              | D-05        | The number is an input to scoping, not a behaviour under test                                                    | `pnpm replay:reparse-local -- --dry-run` — prints the file count, no DB, no parsing |

**Explicitly NOT a manual verification:** any look at a screen. The founder's
2026-09-11 ruling puts UI/UX checks outside every gate in this repository, and
this phase has no visible surface of its own to check.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or a Wave 0 dependency
- [ ] Sampling continuity: no 3 consecutive tasks without an automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30 s on the package-scoped runs
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
