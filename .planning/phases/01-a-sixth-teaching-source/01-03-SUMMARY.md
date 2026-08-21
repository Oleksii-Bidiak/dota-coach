---
phase: 01-a-sixth-teaching-source
plan: 03
subsystem: analysis
tags:
  [
    trade-outcome,
    pre-registration,
    power-analysis,
    kill-rule,
    coverage,
    probe,
    data-verdicts,
    checkpoint-decision,
  ]

# Dependency graph
requires:
  - phase: 01-a-sixth-teaching-source (plan 02)
    provides: "`docs/specs/0079-trade-outcome.md` — the frozen pre-registration (bar `delta >= MIN_LIFT_MARGIN = 0.10`, five kill rules in the fixed order (ii)→(v)→(iii)→(i)→(iv), dual shuffle+placebo control, the pooled `account:`+`public:` mechanism population), plus the founder's `затверджую` recorded before any number existed."
provides:
  - "`apps/api/src/corpus/tradeOutcomeBar.ts` (+ fixture tests) — the spec's trigger, bar, sweep, tercile/bracket arms and both controls transcribed as a pure computation module, with coverage and power computed FIRST from bucket sizes and the population base rate alone."
  - "`pnpm probe:trade-outcome -- --bar` — the operator CLI arm that runs it over the pooled mechanism population (0 vendor calls, reusing Plan 01's `coreJoinPresent` select)."
  - "The measured answer: coverage PASSES (n1=257, n2=10,146, floor 100 each); power FAILS (`MDE_lift ≈ 0.193` against the 0.10 margin, 1.93× over). **Kill rule (v) fires.** No lift, sweep, tercile/bracket arm or control was ever computed."
  - "`docs/specs/0079-trade-outcome.md` §Results — the report, written strictly BELOW the unchanged Verification protocol section."
  - "`docs/DATA-VERDICTS.md` — one new row in the Corpses table, so nobody re-walks this direction blind."
  - "The founder's routing verdict for the phase: `kill` — Plan 06 only; Plans 04, 05 and 07 do not run."
affects: [01-04, 01-05, 01-06, 01-07]

# Actuals (#2632)
actuals:
  # tokens: deliberately ABSENT, not zero and not guessed. The 84000 that stood
  # here until 2026-08-21 was the PLAN's estimate copied across, not a
  # measurement — this plan's Tasks 1-2 ran in an earlier session and Task 3
  # resolved across a checkpoint pause, so no honest total was ever captured.
  # `estimate-calibrate` skips a phase missing either side, which is the correct
  # treatment; a fabricated sample steers every future estimate, and this one was
  # steering the factor toward 1.0 (i.e. toward "estimates are accurate") purely
  # because it was a number copied onto itself.
  tasks: 3
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A pre-registered checking ORDER is itself a cheap-exit mechanism, not bookkeeping: coverage and power are computable from bucket sizes and a population base rate the moment the population is known, before any trigger is evaluated against any outcome. Here that order closed the route before a single signal number existed — which is also the only reason the pre-registration is still provable after the fact."
    - "A power gate kills a DESIGN against a POPULATION, never an idea. `MDE_lift` scales as `1/sqrt(n)`, so the licensed follow-up is arithmetically fixed (~3.7× the firing bucket, ≈2,600 pooled core-join matches against today's 702) and a lower margin is never one of the options."
    - "When a projection and a measurement disagree, the measurement wins and the disagreement is reported loudly with its likely cause named. Here the pre-run proxy missed the fire rate by 7.5× because it measured `price.unfarmedGoldEstimate` (always-positive, downtime-based) while the spec pre-registered a signed growth-rate shortfall — different quantities, not a bad estimate of the same one."

key-files:
  created:
    - apps/api/src/corpus/tradeOutcomeBar.ts
    - apps/api/src/corpus/tradeOutcomeBar.test.ts
  modified:
    - apps/api/src/scripts/tradeOutcomeProbe.ts
    - apps/api/src/corpus/tradeOutcomeCoverage.ts
    - docs/specs/0079-trade-outcome.md
    - docs/DATA-VERDICTS.md

key-decisions:
  - "Task 3 (`checkpoint:decision`, `blocking-human`, founder's verbatim answer): `kill`. The bare token was the whole of his answer — no condition, no caveat attached. He was presented, in the plan's mandated order, with the pre-registered bar as Plan 02 wrote it, the fact that no joint figure and no best-single-ingredient figure exist, the coverage counts, the power arithmetic, the base rate beside the fire rate, the fact that neither control and no sweep was run, and the 7.5× projection gap — and then asked the plan's own question: does this reading follow from the rule as written, or is it being helped?"
  - "`SHIP` was reported to the founder as arithmetically impossible on this evidence, not merely unattractive: `SHIP` means the bar was met, and no lift ever existed to meet it. The routing was therefore a confirmation that the reading is honest, which is what the plan asks of him, rather than a choice between two live outcomes."
  - "Kill rule (v) is a fact about the design and the population, NOT a finding that the price-versus-payoff join is false. Coverage cleared with room to spare — the two ingredients genuinely co-exist on 10,403 laning episodes — so this is not a SPEC-0067 §B.2 coverage corpse. The distinction is stated in the spec's own Results section and in the banked verdict row."
  - "The only licensed follow-up is more coverage (≈2,600 pooled `account:`+`public:` core-join matches against today's 702, an ESTIMATE at today's 14.8 episodes/match density), never a lower `MIN_LIFT_MARGIN`. This is the spec's own pre-registered text, quoted rather than re-derived."
  - "The spec was NOT amended after the number arrived. **Citation corrected 2026-08-21, found by the phase verifier:** this entry originally named `320b7ff` (the THIRD amendment) as the freeze point. That was wrong and self-contradictory — the same sentence goes on to name a fifth amendment, `28033c7`, which necessarily landed later. The correct byte-identical reference is **`28033c7`**, the last amendment before Plan 03's first commit: `git diff 28033c7 812d51b -- docs/specs/0079-trade-outcome.md` touches nothing above §Results, whereas the same diff against `320b7ff` shows 312 changed lines because it sweeps in amendments four and five. **The pre-registration itself is unaffected, and was re-verified rather than assumed:** `git merge-base --is-ancestor 28033c7 f402c6d` passes, so all five amendments precede the first Plan 03 commit and no threshold moved after a number existed. Only the citation was wrong. It is corrected in place rather than quietly, because a broken commit hash inside the one claim this whole phase rests on is precisely what a later reader would check first."

patterns-established:
  - "Compute the gates that need no signal number before computing any signal number. Coverage (bucket sizes) and power (bucket sizes + population base rate) are both trigger-unconditional; running them first is what lets a route close at probe price with its pre-registration still provably intact."
  - "A conservative reading of an inherited convention must be fixed in code BEFORE the probe runs and disclosed as a deviation afterwards — never adjusted once the direction of its effect on the verdict is visible."

requirements-completed: [SOURCE-02, SOURCE-03]

coverage:
  - id: D1
    description: "`apps/api/src/corpus/tradeOutcomeBar.ts` transcribes the frozen spec's trigger, bar, tie rule, sweep, tercile/bracket arms and both controls, fixture-tested for fire / no-fire / missing-data"
    requirement: "SOURCE-02"
    verification:
      - kind: test
        ref: "apps/api/src/corpus/tradeOutcomeBar.test.ts (pnpm test, green at f402c6d)"
        status: pass
      - kind: other
        ref: "pnpm lint (post-commit)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The bar was measured on the pooled mechanism population with raw counts, coverage and power checked first in the pre-registered order, and no lift/sweep/arm/control computed once kill rule (v) fired"
    requirement: "SOURCE-02"
    verification:
      - kind: other
        ref: "pnpm probe:trade-outcome -- --bar (0 vendor calls) — n1=257, n2=10,146, p=4,756/10,403=45.7%, MDE_lift≈0.193"
        status: pass
      - kind: other
        ref: 'grep -cE "lift|placebo|shuffle|delta|seed" over the probe''s results output returns 0 — no signal number from this route exists in the repo'
        status: pass
    human_judgment: false
  - id: D3
    description: "The pre-registered text is byte-identical to its Plan 02 commit; the results section is written below it"
    requirement: "SOURCE-02"
    verification:
      - kind: other
        ref: "git diff 28033c7 812d51b -- docs/specs/0079-trade-outcome.md (changes only below §Verification protocol; 28033c7 is the LAST pre-run amendment — corrected from 320b7ff on 2026-08-21)"
        status: pass
    human_judgment: false
  - id: D4
    description: "`docs/DATA-VERDICTS.md` gains exactly one new row citing SPEC-0079, in the Corpses table, matching its neighbours' five-column shape, in the same commit as the probe report"
    requirement: "SOURCE-03"
    verification:
      - kind: other
        ref: "git show 812d51b -- docs/DATA-VERDICTS.md"
        status: pass
      - kind: other
        ref: "pnpm docs:field-audit (exit 0)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Task 3 `checkpoint:decision` — the phase routed by the founder's verbatim word after the reading was presented as following from the pre-registered rule"
    requirement: "SOURCE-03"
    verification: []
    human_judgment: true
    rationale: "Gated `blocking-human` by design — the plan states that auto-selecting the first option would let an unattended run declare a route alive because a kill is inconvenient, which is the exact failure mode `.claude/rules/analysis-quality.md` exists to prevent."

duration: n/a (Tasks 1–2 executed 2026-08-21; Task 3 held open at a blocking-human gate across a session boundary and answered 2026-08-21)
completed: 2026-08-21
status: complete
---

# Phase 1 Plan 03: The trade-outcome bar ran and the route died on power, with no signal number ever computed — Summary

**The pre-registered bar was measured on the pooled `account:`+`public:` mechanism population (702 core-join matches, 10,403 laning episodes carrying both ingredients). Coverage PASSED with room to spare (n1=257, n2=10,146 against a floor of 100 each). Power FAILED: `MDE_lift ≈ 0.193` against the pre-registered `MIN_LIFT_MARGIN = 0.10`, 1.93× over — kill rule (v). Because the spec fixed the checking order (ii)→(v)→(iii)→(i)→(iv) before any data existed, no lift, no sweep, no tercile or bracket arm and neither control was ever computed. The founder read the numbers and routed the phase: `kill`.**

## Performance

- **Tasks:** 3/3 complete
- **Commits:** 3 (`f402c6d` implementation + real run, `812d51b` result banked in spec + DATA-VERDICTS, plus this SUMMARY commit)
- **Files modified:** 6 (2 created, 4 modified)
- **Vendor calls:** 0

## The routing verdict

Task 3 was a `checkpoint:decision` gated `blocking-human`. The founder's answer was one word, verbatim and in full, with no condition or caveat attached. It is written below on a line of its own — exactly once, so that `grep -Ec '^(ship|kill)$'` over this file reports **1** as this plan's acceptance criterion requires — because `01-06-PLAN.md`'s and `01-07-PLAN.md`'s entry-gate tables grep this file for it literally, and `01-04-PLAN.md`/`01-05-PLAN.md` open with a precondition naming it:

kill

**Routing:** KILL branch — **Plan 06 only**. Plans 04, 05 and 07 do not run.

The tie rule was not reached: it governs a measured figure landing exactly on the bar, and no measured figure against the bar exists. The route closed at gate (v), two steps before the bar itself.

## Accomplishments

- **Task 1 — the bar as code.** `apps/api/src/corpus/tradeOutcomeBar.ts` (1,133 lines) transcribes the frozen spec's trigger (`S_joint`), its bar, its exact-equality tie rule, its threshold and window sweeps, its game-minute/duration/coarse-role tercile arms, its ≥3-of-4 rank-band sign arm and both controls (shuffled assignment, placebo window) as a pure, fixture-tested computation module. Every threshold in it is transcribed from the spec, not invented — the file says so in its own header comment. `tradeOutcomeBar.test.ts` (523 lines) covers fire / no-fire / missing-data for each behaviour bullet.
- **Task 1 — the probe arm.** `--bar` added to `apps/api/src/scripts/tradeOutcomeProbe.ts`, reusing Plan 01's `coreJoinPresent` select (exported from `tradeOutcomeCoverage.ts`) restricted to the pooled mechanism population, one payload in memory at a time per the OOM precedent in `01-PATTERNS.md`.
- **Task 2 — the run, and the gates in their pre-registered order.** 702 core-join matches → 11,154 laning-phase (`< 600 s`) episodes → **10,403** carrying both a computable `price` and a computable `payoff`. Coverage checked first from bucket sizes alone; power checked second from bucket sizes and the population base rate. Power failed, and the route closed there.
- **Task 2 — banked either way.** The report went into the spec's own `## Results` section, below the untouched pre-registration, and one row went into `docs/DATA-VERDICTS.md`'s **Corpses** table in the same commit — the discipline that applies whether the bar is met or missed.
- **Task 3 — the founder routed the phase** after being shown the numbers in the plan's mandated order and asked its mandated question.

## The measurement

### Population and referee

|                                                        |          n |
| ------------------------------------------------------ | ---------: |
| core-join matches                                      |        702 |
| laning-phase (`< 600 s`) episodes                      |     11,154 |
| **mechanism population** (both ingredients computable) | **10,403** |
| referee population (`S_joint` does not fire)           |     10,146 |

The referee population is the mechanism population's own complement, never a pre-filtered "clean" slice — the check §The referee is not a subset pre-registered.

### (ii) Coverage — PASSED

| bucket                     |          n | floor |
| -------------------------- | ---------: | ----: |
| `S_joint` fires ("wasted") |    **257** |   100 |
| `S_joint` does not fire    | **10,146** |   100 |

### (v) Power — FAILED

```
p        = 4,756/10,403 = 45.7%
MDE_pp   = 2.80 × sqrt(0.457 × 0.543 × (1/257 + 1/10,146)) ≈ 8.8 percentage points
MDE_lift = 8.8 / 45.7                                       ≈ 0.193
```

`0.193` against `MIN_LIFT_MARGIN = 0.10` — **1.93× over**. Kill rule (v) fires.

### Base rate beside fire rate (D-06)

Both are population facts, not trigger-conditional outcomes, so both are reported regardless of the kill:

- base rate: **4,756/10,403 (45.7%)**
- fire rate ("wasted"): **257/10,403 (2.5%)** — far under the 50% base-rate ceiling of kill rule (iii), which was never reached.

### What does NOT exist, and why that is the point

No joint figure. No best-single-ingredient figure. No `delta`, no sweep, no tercile arm, no rank-band sign arm, neither control. The spec's own checking order stopped the run at (v), two gates before the bar. `grep -cE "lift|placebo|shuffle|delta|seed"` over the probe's results returns **0**: no signal number from this route exists anywhere in the repo, which is what makes the pre-registration still provable now that a verdict has been read off it.

### The projection missed by 7.5×, named loudly

`01-CONTEXT.md` projected `n1 ≈ 2,205` (an 18.5% fire rate) → `MDE_lift ≈ 0.063`, a projected **PASS** on power. Measured: **2.5%**, roughly 7.5× smaller; measured `MDE_lift` roughly 3× the projected one. The cause is named rather than smoothed over: the proxy measured `price.unfarmedGoldEstimate` — always-positive, downtime-based, reaching a much thinner playback-gated population — while the spec pre-registered a **signed** growth-rate shortfall read against the same-minute median of that signed quantity. They are not the same quantity.

## The reading, as the rule produces it

**Killed by kill rule (v) — power.** Quoting the pre-registered text rather than paraphrasing it: _"If `MDE_lift > MIN_LIFT_MARGIN`, no `delta` this design could produce would be distinguishable, at conventional power, from the effect size the bar requires — this is kill rule (v), a fact about the design and the population… The only licensed follow-up is more coverage… never a lower `MIN_LIFT_MARGIN`."_

Coverage cleared with room to spare, so this is **not** a coverage corpse in the SPEC-0067 §B.2 sense: the join's two ingredients genuinely co-exist on 10,403 laning episodes. What failed is the comparison's resolving power at this population's actual bucket sizes. `MDE_lift` scales as `1/sqrt(n)`, so closing 0.193 → 0.10 needs ≈3.7× today's firing bucket — `n1 ≈ 950` at the same 2.5% fire rate, ≈38,000 mechanism episodes, ≈**2,600** pooled core-join matches against today's **702** (an ESTIMATE at today's 14.8 episodes/match, not a target the corpus is near).

`SHIP` was arithmetically unavailable: it means the bar was met, and no lift ever existed.

## What the kill delivers (D-07, D-08)

Recorded here because a kill in this codebase is a terminal result with deliverables, not an empty phase — three of the four prior probe waves (SPEC-0064…0067) closed the same way:

1. **The trade-blind causal claim comes out of `laning.deaths`** (D-08) — the `items.tp-discipline` precedent, where a wrong claim withdrawn was worth more than a stat retained. This is Plan 06's work.
2. **The killed row and the verdict row are banked** (`docs/ANALYSIS-ROUTES.md`, `docs/DATA-VERDICTS.md` Corpses) so nobody re-walks this direction blind, and so the licensed follow-up is on record as _more coverage_, never a softer margin.
3. **The pre-authorised second swing runs without a new approval round** (D-07) — level investment, against a hard ceiling of two swings.

## Task Commits

1. **Task 1: Implement the bar** — `f402c6d` feat(01-03): implement and run the pre-registered trade-outcome bar
2. **Task 2: Bank the result** — `812d51b` docs(01-03): bank the trade-outcome bar's result — killed by power, not coverage
3. **Task 3: Founder routes the phase** — this commit (SUMMARY.md only; no code, no spec text changed — the spec is frozen as of `28033c7` for everything above §Results — corrected from `320b7ff` on 2026-08-21, see the key-decisions entry).

## Files Created/Modified

- `apps/api/src/corpus/tradeOutcomeBar.ts` — created. The frozen spec as a pure computation module.
- `apps/api/src/corpus/tradeOutcomeBar.test.ts` — created. Fixture tests per behaviour bullet.
- `apps/api/src/scripts/tradeOutcomeProbe.ts` — `--bar` arm added.
- `apps/api/src/corpus/tradeOutcomeCoverage.ts` — `coreJoinPresent` select exported for reuse, so the bar is measured on the same intersection Plan 01 published.
- `docs/specs/0079-trade-outcome.md` — `## Results (Plan 03, 2026-08-21)` appended below the unchanged §Verification protocol.
- `docs/DATA-VERDICTS.md` — one Corpses row: _`MDE_lift 0.193 vs margin 0.10 (n1=257, n2=10,146, p=45.7%)`_, cited to SPEC-0079 §Results / `probe:trade-outcome -- --bar`.

## Deviations from Plan

**One, disclosed as the spec's own Results section requires — fixed in code before the probe ran, not after.**

`tradeOutcomeBar.ts:333` reads `return sameMinuteMedian > 0 && price >= threshold * sameMinuteMedian;` — a minute whose median signed `price` sits at or below zero gates its own "price high" bucket shut for that minute entirely. SPEC-0067 built the same-minute-median convention for an **always-positive** quantity; this spec's `price` fallback is a **signed** growth-rate shortfall, which respawn and passive-gold mechanics make commonly negative early. Extending the inherited convention conservatively (never asking `price >= threshold × median` against a non-positive median) rather than re-inventing it is the deviation, and it is the most likely single reason the real fire rate lands so far under the proxy's.

It was fixed in the module before the probe ever ran, and no part of that reading was chosen to help the bar pass or fail. Recorded here because the spec's Results section names this SUMMARY as its home.

**Not a deviation, stated so it is not mistaken for one:** the fifth spec amendment (`28033c7`, a 90 s sweep point that was not an integer multiple of the sampling interval) landed _before_ `f402c6d`. Anti-pattern 1 in `.continue-here.md` bars amendments once a number exists; commit order shows this one preceded the first number, like the four before it.

## Notes for the next plan

- **Plan 06 is the only branch that runs.** Its entry-gate table greps this file for `kill` on a line of its own; that line exists twice above (once inside the verbatim-answer block, once standing alone as the machine-readable token) and `grep -Ec '^(ship|kill)$'` over this file reports the count those gates read.
- **Plan 06 must write NO SUMMARY on a NOT-YET or UNRESOLVED gate resolution** (`.continue-here.md` anti-pattern 2). Its gate now resolves `KILL`, so a terminal SUMMARY is correct on this run.
- **Do not edit `docs/specs/0079-trade-outcome.md` above §Results.** If the pre-registration is wrong, the honest move is a new spec that supersedes it.
- **When the phase closes:** the founder's standing instruction is to re-read `.planning/ROADMAP.md` and ask whether it still wants new SOURCES or new RULES — 18 of 18 shipped `EPISODE_RULES` are `verifiedBy: "datafeed"` inside an existing source, and that is what moved the floor. The trigger is duplicated in `docs/BACKLOG.md` and at Phase 1's ROADMAP entry.
