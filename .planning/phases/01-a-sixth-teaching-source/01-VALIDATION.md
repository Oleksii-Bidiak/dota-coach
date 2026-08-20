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

Filled by `plan-phase` on 2026-08-21. **The phase branches at `01-03-T3`:** rows for
plans 04 and 05 run only on SHIP, the rows for plan 06 only on KILL. At most five of the
six plans execute, so a plan whose precondition names the other verdict is `⬛ not-run`,
never `❌ red`.

| Task ID  | Plan  | Wave | Requirement          | Threat Ref                  | Secure Behavior                                                                   | Test Type     | Automated Command                                                                                                                | File Exists                                       | Status     |
| -------- | ----- | ---- | -------------------- | --------------------------- | --------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ---------- |
| 01-01-T1 | 01-01 | 1    | SOURCE-01            | T-01-01, T-01-03            | drizzle-parameterised predicates; `jsonb_exists` narrowing, one payload at a time | unit + script | `pnpm --filter @dotacoach/api exec vitest run src/corpus/tradeOutcomeCoverage.test.ts && pnpm probe:trade-outcome -- --coverage` | ❌ W0 — new module + new script                   | ⬜ pending |
| 01-01-T2 | 01-01 | 1    | SOURCE-01            | T-01-02                     | only aggregate counts keyed by `matchId` reach the committed doc                  | script + doc  | `pnpm probe:trade-outcome -- --coverage --json`                                                                                  | N/A (doc edit) + `pnpm docs:field-audit`          | ⬜ pending |
| 01-01-T3 | 01-01 | 1    | SOURCE-01            | —                           | `gate="blocking-human"` — never auto-approved                                     | checkpoint    | human-check: population supports a bar, or coverage kill (D-13)                                                                  | N/A                                               | ⬜ pending |
| 01-02-T1 | 01-02 | 2    | SOURCE-02            | —                           | `gate="blocking-human"` — architecture fork, never auto-selected                  | checkpoint    | human-check: ADR-0020 §9 episode-class reading (D-11)                                                                            | N/A                                               | ⬜ pending |
| 01-02-T2 | 01-02 | 2    | SOURCE-02            | T-01-05, T-01-06, T-01-07   | pre-registration provable from commit order; post-match-only stated in the spec   | doc           | `pnpm docs:field-audit && pnpm lint`                                                                                             | ❌ W0 — `docs/specs/0079-trade-outcome.md` is new | ⬜ pending |
| 01-02-T3 | 01-02 | 2    | SOURCE-02            | T-01-05                     | founder approval lands before any number exists                                   | checkpoint    | human-check: `approved` or `reopen`                                                                                              | N/A                                               | ⬜ pending |
| 01-03-T1 | 01-03 | 3    | SOURCE-02, SOURCE-03 | T-01-09                     | memory-safe corpus iteration; control and real run share one code path            | unit          | `pnpm --filter @dotacoach/api exec vitest run src/corpus/tradeOutcomeBar.test.ts`                                                | ❌ W0 — new module                                | ⬜ pending |
| 01-03-T2 | 01-03 | 3    | SOURCE-03            | T-01-08, T-01-10            | pre-registered spec text byte-identical to its Plan 02 commit                     | doc           | `pnpm docs:field-audit && pnpm lint`                                                                                             | N/A (doc edit)                                    | ⬜ pending |
| 01-03-T3 | 01-03 | 3    | SOURCE-03            | T-01-11                     | `gate="blocking-human"` — a kill can never be auto-declined                       | checkpoint    | human-check: `ship` or `kill`, decided by the pre-registered rule                                                                | N/A                                               | ⬜ pending |
| 01-04-T1 | 01-04 | 4    | SOURCE-03 (ship)     | T-01-12                     | `EPISODE_FACTS_VERSION` bump makes the recompute a visible re-bank                | typecheck     | `pnpm --filter @dotacoach/core exec tsc --noEmit`                                                                                | ✅ `packages/core/src/domain/episodeFacts.ts`     | ⬜ pending |
| 01-04-T2 | 01-04 | 4    | SOURCE-03 (ship)     | — (prohibition, not STRIDE) | absence stays a claim — never a fabricated zero                                   | unit          | `pnpm --filter @dotacoach/api exec vitest run src/corpus/episodeFacts.test.ts`                                                   | ✅ `apps/api/src/corpus/episodeFacts.test.ts`     | ⬜ pending |
| 01-04-T3 | 01-04 | 4    | SOURCE-03 (ship)     | T-01-13, T-01-14            | GDPR manifest coverage VERIFIED by a named test, not inherited                    | unit + script | `pnpm --filter @dotacoach/api exec vitest run src/corpus/episodeFacts.test.ts && pnpm probe:episodes -- --coverage`              | ✅ exists                                         | ⬜ pending |
| 01-05-T1 | 01-05 | 5    | SOURCE-03 (ship)     | T-01-16, T-01-17            | union/mirror drift goes red; gate proven to have teeth                            | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/lessons/tradeOutcome.test.ts src/analysis/lessonGate.test.ts`        | ❌ W0 — `tradeOutcome.test.ts` is new             | ⬜ pending |
| 01-05-T2 | 01-05 | 5    | SOURCE-03 (ship)     | T-01-17, T-01-19            | «урок або мовчання» — no prescription without a mechanism                         | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                                                   | ✅ extend the `laningDeaths` describe block       | ⬜ pending |
| 01-05-T3 | 01-05 | 5    | SOURCE-03 (ship)     | T-01-20                     | every threshold and `kind` reclassification named in the Done entry               | integration   | `pnpm test && pnpm lint` (plus `pnpm report:candidates` before/after)                                                            | ✅ `apps/api/src/scripts/reportCandidates.ts`     | ⬜ pending |
| 01-06-T1 | 01-06 | 4    | SOURCE-03 (kill)     | T-01-21                     | no `killed` row deleted; transferable rule stated apart from the numbers          | doc           | `pnpm docs:field-audit && pnpm lint`                                                                                             | N/A (doc edit)                                    | ⬜ pending |
| 01-06-T2 | 01-06 | 4    | SOURCE-03 (kill)     | T-01-22, T-01-23            | both locales change together; a fall is reported with its reason                  | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                                                   | ✅ exists                                         | ⬜ pending |
| 01-06-T3 | 01-06 | 4    | SOURCE-03 (kill)     | T-01-SC                     | `gate="blocking-human"` — a parser project is never auto-absorbed into a probe    | checkpoint    | human-check: `shape-a-now` or `shape-b-own-round` (D-07, D-17, D-18)                                                             | N/A                                               | ⬜ pending |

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

- [ ] `apps/api/src/scripts/tradeOutcomeProbe.ts` + `apps/api/src/corpus/tradeOutcomeCoverage.ts`
      (+ `.test.ts`) — the intersection/coverage probe, split I/O half and pure half. Does not exist.
      Model on `replayReach.ts` (one-row-per-match keyed table), `damageEnumProbe.ts` (memory-safe
      single-pass iteration), `phaseLinkageProbe.ts` (reading raw-but-cached fields the zod mapper drops).
      Registered as `probe:trade-outcome` in BOTH `apps/api/package.json` and root `package.json`.
      Plan 01, Task 1.
- [ ] `apps/api/src/corpus/tradeOutcomeBar.ts` (+ `.test.ts`) — the pure trigger/bar/sweep/control
      computation behind the `--bar` flag. Does not exist. Plan 03, Task 1.
- [ ] `packages/core/src/analysis/lessons/tradeOutcome.ts` (+ `.test.ts`) — the lesson-producing
      function. Does not exist; only needed on the SHIP branch. Plan 05, Task 1.
- [x] ~~Confirm whether `packages/core/src/domain/episodeFacts.test.ts` exists~~ — **RESOLVED at plan
      time, 2026-08-21, by `ls packages/core/src/domain/`**: it does NOT exist, and it is not needed.
      `packages/core/src/domain/episodeFacts.ts` is types-only by its own top-of-file doc comment
      ("Types only, no extraction"), so there is nothing there to unit-test. The factor's fixtures go
      in `apps/api/src/corpus/episodeFacts.test.ts`, which DOES exist, and the detector's go in
      `packages/core/src/analysis/detectors.test.ts`, which also exists.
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
