---
phase: 1
slug: a-sixth-teaching-source
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-08-21
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Seeded from `01-RESEARCH.md` § Validation Architecture.

**Phase-specific note.** This is a **probe-first** phase, so "validated" here has two
independent meanings and both must hold:

1. **Mechanical** — the code that lands is correct (vitest, lint, typecheck).
2. **Epistemic** — the pre-registered bar was answered honestly and the control fired.
   A green test suite over a route that failed its own bar is a KILL, not a failure;
   a route that passed its bar with no control run is NOT validated, however green.

---

## Test Infrastructure

| Property               | Value                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Framework**          | vitest `^3.2.0` (existing — `packages/core`, `apps/api`)                                                                                               |
| **Config file**        | package-level `vitest run` scripts (`packages/core/package.json:12`, `apps/api/package.json:12`); root orchestrates via `pnpm test` → `turbo run test` |
| **Quick run command**  | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                                                                         |
| **Full suite command** | `pnpm test && pnpm lint`                                                                                                                               |
| **Estimated runtime**  | quick ~seconds; full suite not timed this session (A2) — time it once in Wave 0                                                                        |

⚠ `pnpm test:e2e` is a **ФІКЦІЯ** in this repo (CLAUDE.md, measured 2026-08-16): no package
defines it, so turbo runs nothing and exits green. It is not a validation signal and must
never be cited as one.

---

## Sampling Rate

- **After every task commit:** `pnpm --filter @dotacoach/core exec vitest run <touched test file>` — seconds.
- **After every plan wave:** `pnpm test && pnpm lint` (full workspace), plus one `pnpm report:candidates`
  run to confirm no **accidental** delta before the intended one lands.
- **Before `/gsd:verify-work`:** full suite green.
- **Phase gate:** full `pnpm report:candidates` re-run; coaching-rate AND mechanism-rate delta stated
  in the Done entry per Criterion 4 — **including when the delta is zero**.
- **Max feedback latency:** quick loop < 60 s. `report:candidates` runtime is unmeasured (A2) —
  measure on first run and record it here.

---

## Per-Task Verification Map

Seeded as `pending`; the planner fills Task IDs / Plan / Wave when PLAN.md files exist.

| Task ID | Plan | Wave | Requirement      | Threat Ref | Secure Behavior                                | Test Type          | Automated Command                                                                             | File Exists                                                        | Status     |
| ------- | ---- | ---- | ---------------- | ---------- | ---------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------- |
| TBD     | TBD  | 0    | SOURCE-01        | —          | N/A (operator CLI, `DATABASE_URL` trust class) | script             | `pnpm probe:trade-outcome -- --coverage` (name at planner discretion)                         | ❌ W0 — new script                                                 | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-01        | —          | N/A                                            | doc                | grep-diff of the populations table in `docs/ANALYSIS-ROUTES.md` vs its own maintenance rule 4 | N/A (doc edit)                                                     | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-02        | —          | N/A                                            | doc-review         | checklist match against `docs/specs/TEMPLATE.md` § Verification protocol                      | N/A (process gate)                                                 | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-03 (ship) | —          | N/A                                            | unit               | `pnpm --filter @dotacoach/core exec vitest run src/domain/episodeFacts.test.ts`               | ❌ W0 if a new factor needs fixtures — **confirm existence first** | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-03 (ship) | —          | N/A                                            | unit               | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                | ✅ exists — extend the `laningDeaths` describe block               | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-03 (ship) | —          | N/A                                            | integration/script | `pnpm report:candidates` (before/after)                                                       | ✅ `apps/api/src/scripts/reportCandidates.ts`                      | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-03 (kill) | —          | N/A                                            | doc                | grep-diff against the `killed` table format in `docs/ANALYSIS-ROUTES.md`                      | N/A (doc edit)                                                     | ⬜ pending |
| TBD     | TBD  | TBD  | SOURCE-03 (kill) | —          | N/A                                            | doc                | grep-diff against the row format in `docs/DATA-VERDICTS.md`                                   | N/A (doc edit)                                                     | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Epistemic Sampling Points (probe-phase specific)

The measurements that must exist for the phase's ANSWER to be trustworthy — independent of
whether any test is green. Derived from `.claude/rules/analysis-quality.md` (pre-registered
bar + control) and Criterion 1's demand that reach be measured at **today's** numbers.

| #   | What is sampled                                                                                                                          | Why it is a validation point                                                                                                                                                                  | Recorded where                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| E1  | **Intersection reach** — which banked signals co-exist on the same match, counted today                                                  | Criterion 1. `ANALYSIS-ROUTES.md` figures are stamped 2026-08-08…08-15 and are explicitly not maintained as current; a join with no shared population has no route regardless of code quality | probe artifact + `ANALYSIS-ROUTES.md` |
| E2  | **Denominator honesty** — the population the rate is over, and what was excluded (pre-stream rows, unparsed matches, uncovered brackets) | Pitfall 3 in RESEARCH.md; `replay:reach` exists because summing per-run summaries double-counted                                                                                              | probe artifact                        |
| E3  | **The pre-registered bar**, written before any number exists                                                                             | Criterion 2; `docs/specs/TEMPLATE.md`                                                                                                                                                         | `docs/specs/00NN-*.md`                |
| E4  | **The control fired**, matched to the claim's failure shape (placebo / shuffle / swap / base-rate)                                       | Criterion 2 + Pitfall 4 (base-rate trap, D-06). SPEC-0065 died on exactly this: lift 1.28× vs placebo 1.30×                                                                                   | spec § Verification protocol          |
| E5  | **Bar sweep** — the rate the rejected threshold would have produced                                                                      | `.claude/rules/analysis-quality.md` category-3 obligation: a threshold whose comment cannot say that is a guess wearing a number                                                              | spec + code comment                   |
| E6  | **Floor delta with its by-source split**, both halves quoted                                                                             | Criterion 4 + the rule to quote the pair, not the flattering half                                                                                                                             | Done entry                            |
| E7  | **No-laundering check** — the delta did not come from a loosened threshold or a reclassified observation                                 | Criterion 5 — the one criterion a passing test suite cannot evidence                                                                                                                          | Done entry + code review              |

**Kill-branch validation.** If the bar is not met, E1–E5 are still required: a kill is only a
result if it is _evidenced_. The `killed` row in `ANALYSIS-ROUTES.md` and the verdict row in
`docs/DATA-VERDICTS.md` land in the same commit, and the next candidate is named.

---

## Wave 0 Requirements

- [ ] `apps/api/src/scripts/<tradeOutcomeProbe>.ts` — the intersection/coverage probe. Does not exist.
      Model on `replayReach.ts` (one-row-per-match keyed table), `damageEnumProbe.ts` (memory-safe
      single-pass iteration), `phaseLinkageProbe.ts` (reading raw-but-cached fields the zod mapper drops).
- [ ] Confirm whether `packages/core/src/domain/episodeFacts.test.ts` exists before assuming a new
      fixture file is needed — **not confirmed either way in research**; verify, do not guess.
- [ ] `docs/specs/00NN-trade-outcome.md` per `docs/specs/TEMPLATE.md`. This IS requirement SOURCE-02,
      not incidental scaffolding, and it must be written **before any number exists**.
- [ ] Time `pnpm report:candidates` once and record the runtime here (A2 — unmeasured).
- [ ] Record the **pre-change baseline** of coaching-rate and mechanism-rate (corpus + covered, by source)
      so Criterion 4's delta has a fixed reference.

---

## Manual-Only Verifications

| Behavior                                                                                                                 | Requirement                 | Why Manual                                                                              | Test Instructions                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Spec carries a pre-registered bar, an explicit kill rule, and ≥1 matched control — all authored before any number exists | SOURCE-02                   | Ordering-in-time cannot be asserted by a test; only commit order and review evidence it | Confirm the spec commit precedes the probe-result commit in `git log`; check against `docs/specs/TEMPLATE.md` § Verification protocol |
| Neither rate moved because a threshold was loosened or an observation reclassified                                       | Criterion 5                 | Requires reading the diff intent, not its output                                        | `code-reviewer` subagent + diff review of every threshold and every `kind:` / `lesson.source` assignment touched                      |
| `ANALYSIS-ROUTES.md` / `DATA-VERDICTS.md` rows match the files' own established formats                                  | SOURCE-01, SOURCE-03 (kill) | Prose/table convention, not schema                                                      | grep-diff against neighbouring rows in the same table                                                                                 |
| Fair-play boundary unchanged                                                                                             | invariant                   | Judgement call on data use, not a runtime assertion                                     | `fair-play-reviewer` subagent — post-match only; no live or real-time-inferred surface                                                |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or a Wave 0 dependency
- [ ] Sampling continuity: no 3 consecutive tasks without an automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60 s on the quick loop; `report:candidates` runtime measured and recorded
- [ ] E1–E7 all recorded (epistemic sampling — probe-phase specific)
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
