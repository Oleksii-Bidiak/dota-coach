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
  **Plan 01 Task 2 measures it and records it in `01-BASELINE.md`**; copy the figure here once it
  exists. Plan 05 Task 3 and Plan 06 Task 2 each record their own run's runtime beside it, so the
  figure has more than one sample before anyone relies on it.

---

## Per-Task Verification Map

Filled by `plan-phase` on 2026-08-21, revised the same day after the plan-checker pass.
**The phase branches at THREE points, not one**, and a row gated by a branch that did not
fire is `⬛ not-run`, never `❌ red`:

| Branch point | Decided by                                | Consequence                                                                                     |
| ------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `01-01-T4`   | `write-the-bar` / `coverage-kill`         | On `coverage-kill`, plans 02, 03, 04, 05 and 07 never run and Plan 06 follows Plan 01 directly. |
| `01-02-T1`   | `detector-only` / `detector-plus-kb-rule` | On `detector-plus-kb-rule`, Plan 07 runs after Plan 05 — on the SHIP branch only.               |
| `01-03-T3`   | `ship` / `kill`                           | On `ship`, plans 04 and 05 run (plus 07 if Option B); on `kill`, plan 06 runs alone.            |

How many plans execute, by path: coverage kill **2** (01, 06); bar kill **4** (01–03, 06);
ship with Option A **5** (01–05); ship with Option B **6** (01–05, 07). Never all seven.

Each branch is resolved by a bare token written on its own line in the deciding plan's
SUMMARY — `coverage-kill`, `detector-plus-kb-rule`, `ship` and so on — so a gate greps a
string rather than interpreting prose. Plans 06 and 07 each carry a § Branch entry gate
decision table because their entry condition reads two artifacts, not one.

| Task ID  | Plan  | Wave | Requirement                 | Threat Ref                  | Secure Behavior                                                                                                        | Test Type     | Automated Command                                                                                                                          | File Exists                                       | Status     |
| -------- | ----- | ---- | --------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | ---------- |
| 01-01-T1 | 01-01 | 1    | SOURCE-01                   | T-01-01, T-01-03            | drizzle-parameterised predicates; `jsonb_exists` narrowing, one payload at a time                                      | unit + script | `pnpm --filter @dotacoach/api exec vitest run src/corpus/tradeOutcomeCoverage.test.ts && pnpm probe:trade-outcome -- --coverage`           | ❌ W0 — new module + new script                   | ⬜ pending |
| 01-01-T2 | 01-01 | 1    | SOURCE-01                   | T-01-02                     | the delta's «before» is MEASURED, at a recorded sha, not inherited from a rule file                                    | script + doc  | `pnpm report:candidates`                                                                                                                   | ❌ W0 — `01-BASELINE.md` is new                   | ⬜ pending |
| 01-01-T3 | 01-01 | 1    | SOURCE-01                   | T-01-02                     | only aggregate counts keyed by `matchId` reach the committed doc                                                       | script + doc  | `pnpm probe:trade-outcome -- --coverage --json`                                                                                            | N/A (doc edit) + `pnpm docs:field-audit`          | ⬜ pending |
| 01-01-T4 | 01-01 | 1    | SOURCE-01                   | —                           | `gate="blocking-human"` — never auto-approved; verdict token greppable                                                 | checkpoint    | human-check: population supports a bar, or coverage kill (D-13)                                                                            | N/A                                               | ⬜ pending |
| 01-02-T1 | 01-02 | 2    | SOURCE-02                   | —                           | `gate="blocking-human"` — architecture fork, never auto-selected                                                       | checkpoint    | human-check: ADR-0020 §9 episode-class reading (D-11)                                                                                      | N/A                                               | ⬜ pending |
| 01-02-T2 | 01-02 | 2    | SOURCE-02                   | T-01-05, T-01-06, T-01-07   | pre-registration provable from commit order; post-match-only stated in the spec                                        | doc           | `pnpm docs:field-audit && pnpm lint`                                                                                                       | ❌ W0 — `docs/specs/0079-trade-outcome.md` is new | ⬜ pending |
| 01-02-T3 | 01-02 | 2    | SOURCE-02                   | T-01-05                     | founder approval lands before any number exists                                                                        | checkpoint    | human-check: `approved` or `reopen`                                                                                                        | N/A                                               | ⬜ pending |
| 01-03-T1 | 01-03 | 3    | SOURCE-02, SOURCE-03        | T-01-09                     | memory-safe corpus iteration; control and real run share one code path                                                 | unit          | `pnpm --filter @dotacoach/api exec vitest run src/corpus/tradeOutcomeBar.test.ts`                                                          | ❌ W0 — new module                                | ⬜ pending |
| 01-03-T2 | 01-03 | 3    | SOURCE-03                   | T-01-08, T-01-10            | pre-registered spec text byte-identical to its Plan 02 commit                                                          | doc           | `pnpm docs:field-audit && pnpm lint`                                                                                                       | N/A (doc edit)                                    | ⬜ pending |
| 01-03-T3 | 01-03 | 3    | SOURCE-03                   | T-01-11                     | `gate="blocking-human"` — a kill can never be auto-declined                                                            | checkpoint    | human-check: `ship` or `kill`, decided by the pre-registered rule                                                                          | N/A                                               | ⬜ pending |
| 01-04-T1 | 01-04 | 4    | SOURCE-03 (ship)            | T-01-12                     | `EPISODE_FACTS_VERSION` bump makes the recompute a visible re-bank                                                     | typecheck     | `pnpm --filter @dotacoach/core exec tsc --noEmit`                                                                                          | ✅ `packages/core/src/domain/episodeFacts.ts`     | ⬜ pending |
| 01-04-T2 | 01-04 | 4    | SOURCE-03 (ship)            | — (prohibition, not STRIDE) | absence stays a claim — never a fabricated zero                                                                        | unit          | `pnpm --filter @dotacoach/api exec vitest run src/corpus/episodeFacts.test.ts`                                                             | ✅ `apps/api/src/corpus/episodeFacts.test.ts`     | ⬜ pending |
| 01-04-T3 | 01-04 | 4    | SOURCE-03 (ship)            | T-01-13, T-01-14            | GDPR manifest coverage VERIFIED by a named test, not inherited                                                         | unit + script | `pnpm --filter @dotacoach/api exec vitest run src/corpus/episodeFacts.test.ts && pnpm probe:episodes -- --coverage`                        | ✅ exists                                         | ⬜ pending |
| 01-05-T1 | 01-05 | 5    | SOURCE-03 (ship)            | T-01-16, T-01-17            | union/mirror drift goes red; gate proven to have teeth                                                                 | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/lessons/tradeOutcome.test.ts src/analysis/lessonGate.test.ts`                  | ❌ W0 — `tradeOutcome.test.ts` is new             | ⬜ pending |
| 01-05-T2 | 01-05 | 5    | SOURCE-03 (ship)            | T-01-17, T-01-19            | «урок або мовчання» — no prescription without a mechanism                                                              | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                                                             | ✅ extend the `laningDeaths` describe block       | ⬜ pending |
| 01-05-T3 | 01-05 | 5    | SOURCE-03 (ship)            | T-01-20                     | every threshold and `kind` reclassification named in the Done entry                                                    | integration   | `pnpm test && pnpm lint` (plus `pnpm report:candidates` before/after)                                                                      | ✅ `apps/api/src/scripts/reportCandidates.ts`     | ⬜ pending |
| 01-06-T1 | 01-06 | 4    | SOURCE-02, SOURCE-03 (kill) | T-01-21                     | no `killed` row deleted; transferable rule apart from the numbers; on KILL-COVERAGE no spec is authored after the fact | doc           | `pnpm docs:field-audit && pnpm lint`                                                                                                       | N/A (doc edit)                                    | ⬜ pending |
| 01-06-T2 | 01-06 | 4    | SOURCE-03 (kill)            | T-01-22, T-01-23            | both locales change together; a fall is reported with its reason                                                       | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                                                             | ✅ exists                                         | ⬜ pending |
| 01-06-T3 | 01-06 | 4    | SOURCE-03 (kill)            | T-01-SC                     | `gate="blocking-human"` — a parser project is never auto-absorbed into a probe                                         | checkpoint    | human-check: `shape-a-now` or `shape-b-own-round` (D-07, D-17, D-18)                                                                       | N/A                                               | ⬜ pending |
| 01-07-T1 | 01-07 | 6    | SOURCE-03 (ship, Option B)  | T-01-25, T-01-26            | a condition on an ABSENT payoff factor FAILS; the vocabulary stays closed and data-only                                | unit          | `pnpm --filter @dotacoach/core exec vitest run src/analysis/lessons/episodeRules.test.ts src/analysis/lessons/episode-rules/rules.test.ts` | ✅ both test files exist                          | ⬜ pending |
| 01-07-T2 | 01-07 | 6    | SOURCE-03 (ship, Option B)  | T-01-27                     | the rule is authored INERT (`status: "draft"`) and measured before any decision about it                               | unit + script | `pnpm --filter @dotacoach/core exec vitest run src/analysis/lessons/episode-rules/rules.test.ts && pnpm probe:episode-rules -- --list`     | ✅ `episode-rules/index.ts` exists                | ⬜ pending |
| 01-07-T3 | 01-07 | 6    | SOURCE-03 (ship, Option B)  | T-01-27, T-01-28            | `gate="blocking-human"` — no user-facing coaching text ships unread; `founderReviewed` is the gate                     | checkpoint    | human-check: `ship-the-rule` / `reword` / `fall-back-to-option-a`                                                                          | N/A                                               | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Epistemic Sampling Points (probe-phase specific)

The measurements that must exist for the phase's ANSWER to be trustworthy — independent of
whether any test is green. Derived from `.claude/rules/analysis-quality.md` (pre-registered
bar + control) and Criterion 1's demand that reach be measured at **today's** numbers.

| #   | What is sampled                                                                                                                          | Why it is a validation point                                                                                                                                                                      | Recorded where                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| E1  | **Intersection reach** — which banked signals co-exist on the same match, counted today                                                  | Criterion 1. `ANALYSIS-ROUTES.md` figures are stamped 2026-08-08…08-15 and are explicitly not maintained as current; a join with no shared population has no route regardless of code quality     | probe artifact + `ANALYSIS-ROUTES.md`        |
| E2  | **Denominator honesty** — the population the rate is over, and what was excluded (pre-stream rows, unparsed matches, uncovered brackets) | Pitfall 3 in RESEARCH.md; `replay:reach` exists because summing per-run summaries double-counted                                                                                                  | probe artifact                               |
| E3  | **The pre-registered bar**, written before any number exists                                                                             | Criterion 2; `docs/specs/TEMPLATE.md`                                                                                                                                                             | `docs/specs/00NN-*.md`                       |
| E4  | **The control fired**, matched to the claim's failure shape (placebo / shuffle / swap / base-rate)                                       | Criterion 2 + Pitfall 4 (base-rate trap, D-06). SPEC-0065 died on exactly this: lift 1.28× vs placebo 1.30×                                                                                       | spec § Verification protocol                 |
| E5  | **Bar sweep** — the rate the rejected threshold would have produced                                                                      | `.claude/rules/analysis-quality.md` category-3 obligation: a threshold whose comment cannot say that is a guess wearing a number                                                                  | spec + code comment                          |
| E6  | **Floor delta with its by-source split**, both halves quoted                                                                             | Criterion 4 + the rule to quote the pair, not the flattering half                                                                                                                                 | Done entry, subtracted from `01-BASELINE.md` |
| E7  | **No-laundering check** — the delta did not come from a loosened threshold, a reclassified observation, or Plan 04’s episode re-bank     | Criterion 5 — the one criterion a passing test suite cannot evidence. The re-bank is the non-obvious third cause: it moves `episode-rule` counts, which the by-source split isolates              | Done entry + code review                     |
| E0  | **The pre-change baseline itself**, measured at a recorded commit sha before any analysis code changed                                   | E6 and E7 are both undefined without it. Added after the checker pass found that nothing captured a «before» — the phase’s central honesty claim would otherwise rest on a number nobody recorded | `01-BASELINE.md` (Plan 01, Task 2)           |

**Kill-branch validation, and it differs by kill flavour.**

- **KILL-BAR** (the bar ran and was missed, or the control reproduced the effect): E0–E5 are all
  still required. A kill is only a result if it is _evidenced_.
- **KILL-COVERAGE** (Plan 01 Task 4 ended the phase because the intersection could not support a
  comparison): only E0, E1 and E2 exist, and that is correct rather than a gap. E3, E4 and E5 are
  the bar, the control and the sweep — none was ever written, because D-13 forbids stating a bar
  for a population that does not exist. Plan 06 Task 1 banks that as SOURCE-02's explicit
  disposition. **Do not treat their absence as an unmet validation point, and do not author a spec
  retroactively to fill them** — a spec written after the numbers is not a pre-registration, and
  producing one here would forge exactly the evidence Criterion 2 exists to create.

On either flavour the `killed` row in `ANALYSIS-ROUTES.md` and the verdict row in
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
- [ ] `.planning/phases/01-a-sixth-teaching-source/01-BASELINE.md` — the **pre-change baseline** of
      coaching-rate and mechanism-rate (corpus + covered, by source, raw counts), plus the commit sha it
      was measured at and the `pnpm report:candidates` wall-clock runtime, which closes A2. Does not
      exist. It is the ONE named artifact Plan 05 Task 3 and Plan 06 Task 2 cite in their preconditions,
      so the delta has exactly one «before» and neither plan can substitute a figure quoted in
      `.claude/rules/analysis-quality.md` — that file fixes 21.2% as a permanent reference point and
      requires the tool be re-run before any delta is quoted. **Plan 01, Task 2.**
- [ ] `packages/core/src/analysis/lessons/episodeRules.ts` payoff conditions + one `EPISODE_RULES` entry
      — Option B only, and neither needs a NEW file: `episodeRules.test.ts`,
      `episode-rules/index.ts` and `episode-rules/rules.test.ts` all exist and are extended in place.
      Runs only when `01-02-SUMMARY.md` records `detector-plus-kb-rule` AND `01-03-SUMMARY.md` records
      `ship`. **Plan 07, Tasks 1 and 2.**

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
- [ ] E0 and E1–E7 all recorded (epistemic sampling — probe-phase specific). E0 is the pre-change
      baseline and it is the only one with an ordering constraint: it must be captured BEFORE E6's
      delta and before any analysis code changes, or E6 and E7 have no reference to be measured against
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
