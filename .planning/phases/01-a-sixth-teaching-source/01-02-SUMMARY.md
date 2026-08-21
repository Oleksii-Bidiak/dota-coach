---
phase: 01-a-sixth-teaching-source
plan: 02
subsystem: analysis
tags:
  [
    trade-outcome,
    episode-facts,
    pre-registration,
    spec,
    adr-0020,
    power-analysis,
    lift-ratio,
    checkpoint-decision,
  ]

# Dependency graph
requires:
  - phase: 01-a-sixth-teaching-source (plan 01)
    provides: "The measured core-join intersection (702/3,170, corrected for the LAX-mode jsonb_path_exists bug) and the founder's `write-the-bar` verdict, which is this plan's precondition."
provides:
  - "`docs/specs/0079-trade-outcome.md` — the pre-registered bar (`delta >= MIN_LIFT_MARGIN = 0.10`), five ordered kill rules ((ii) coverage → (v) power → (iii) base-rate → (i) marginal-contribution → (iv) control), a dual-control design (shuffled/swapped assignment primary, placebo window secondary), and the precedence rule between `trade-outcome` and `death-attribution` — all authored before any number from this route's own data exists."
  - "A recorded architectural decision (Task 1, `checkpoint:decision`): `detector-plus-kb-rule` (Option B) — `trade-outcome` satisfies ADR-0020 §9 clause 2 via detector wiring PLUS one `EPISODE_RULES` entry, which `01-07-PLAN.md` ships on this branch."
  - "A referee substitution the spec discovered mid-amendment: the originally proposed external criterion `Y` (`radiantNetworthLeads`) was proven arithmetically downstream of the `payoff` ingredient it was meant to referee; replaced with the match-terminal `Y = (didRadiantWin === isDeathTeamRadiant)`."
  - "A split between a mechanism read (primary, pooled `account:`+`public:`, powered at `MDE_lift ≈ 0.063`) and a coverage read (a reported statement only, `account:`-only, ~277 subject deaths, never powered)."
  - "`docs/ANALYSIS-ROUTES.md`'s `trade-outcome` row flipped from `open` to `spec'd`, linking the spec, in the same commit as the spec's first version."
  - 'The founder''s approval of the spec, recorded as `затверджую`, with his non-answer to "what would make this bar impossible to fail" recorded as unanswered, not as nothing.'
affects: [01-03, 01-05, 01-07]

# Actuals (#2632)
actuals:
  tokens: 23760
  tasks: 3
  commits: 5

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A pre-registered bar is not amendable after any number from its own route exists — but IS amendable, with the reversal recorded in the spec's own voice, any number of times before then. Three amendments landed on this spec before Plan 03's first run, and `git log --oneline -- docs/specs/0079-trade-outcome.md` showing all four commits landing before Plan 03's first commit is the only evidence the pre-registration is honest."
    - "A referee (external criterion `Y`) must share no arithmetic summand with either ingredient it referees — not just no shared rows. `radiantNetworthLeads` failed this on arithmetic grounds, one level up from SPEC-0056's row-subset failure of the same principle."
    - "Kill rules are checked in a fixed order — coverage, then power, then base-rate, then marginal-contribution, then control — because each later check is only worth dignifying with a verdict if every earlier one already cleared."
    - "A mechanism question (does a join predict anything, on data nobody sees) and a shown-comparison question (what a player is told) are different questions with different population rules — pooling brackets is legitimate for the former even though `.claude/rules/analysis-quality.md` requires bracket-relative framing for the latter."

key-files:
  created:
    - docs/specs/0079-trade-outcome.md
  modified:
    - docs/ANALYSIS-ROUTES.md
    - .planning/phases/01-a-sixth-teaching-source/01-01-SUMMARY.md

key-decisions:
  - "Task 1 (`checkpoint:decision`, founder's verbatim answer): `detector-plus-kb-rule`. No condition or caveat attached — the bare token was the whole of his answer."
  - 'Task 3 (`checkpoint:decision`, founder''s verbatim answer): `затверджую`. Asked directly what would make the bar impossible to fail, he did not answer the question — he approved without naming anything. Recorded as unanswered, not as "nothing".'
  - "Fatal 1 (adversarial verification, pre-approval): the originally proposed referee `Y = radiantNetworthLeads` was refuted by this repo's own measured comment (`packages/core/src/domain/match.ts:144-148`) proving it a second view of the same `networthPerMinute` series the `payoff` ingredient reads — the two agree bit for bit on 1,792/1,793 matches. `delta` would have been decided by an accounting identity before the probe ran. No clean windowed replacement existed (`towerDeaths` independent but only 32.2% pre-600s coverage; `didRadiantWin` independent but coarse), so the windowed `Y`/`K` pair was retired and `Y` became the match-terminal `(didRadiantWin === isDeathTeamRadiant)`."
  - "Fatal 2 (adversarial verification, pre-approval): neither original control had a numeric pass condition — the sweep reported fire rate (the shape that let SPEC-0053's triggers pass their own sweep and still die on hero-match), and the placebo compared fire rates (the shape invisible to SPEC-0065's 1.28×-real-vs-1.30×-placebo kill). Both controls were rewritten to compare `delta`, not fire rate, with a numeric threshold (shuffle: `delta(shuffled) <= 0.80 * delta(real)`; placebo: `delta(placebo) < MIN_LIFT_MARGIN`). The bar sweep also gained duration and hero-adjacent (coarse-role) arms — the arms that actually killed SPEC-0053's trigger ③."
  - "Units error found and fixed: `MIN_LIFT_MARGIN` is a difference of dimensionless lift ratios; the original justification compared it to a percentage-point noise band and concluded 'close to double' — backwards. At the then-primary population's 47.8% base rate, `0.20` lift converts to 9.6 pp, BELOW a ±13.9 pp 95% noise half-width, not above it. Re-derived from an effect worth teaching (~5 pp) to `MIN_LIFT_MARGIN = 0.10`, and a power gate (kill rule (v)) was added ahead of the marginal-contribution check, ordered (ii) coverage → (v) power → (iii) base-rate → (i) bar → (iv) control. Lowering the margin to fit an achievable MDE is explicitly forbidden in the spec's own text."
  - "Orchestrator recommendation reversed, with the founder's acceptance (2026-08-21, no signal number existed at the time): `01-01-SUMMARY.md` recommended reading the bar on the `account:` cohort because only `account:` matches reach a report. Right about shipping, wrong as the primary population for the mechanism question — that population's own power gate returns `MDE_lift ≈ 0.45` against the `0.10` margin (~159 matches, ~277 qualifying deaths), meaning nothing could ever have been detected there regardless of whether the join is real. The spec now reads two populations: a pooled `account:`+`public:` mechanism read (primary, `MDE_lift ≈ 0.063`, powered) and an `account:`-only coverage read (a reported statement, sign-only consistency check, never a bar)."
  - "The generalisation assumption is now explicitly load-bearing and explicitly untested: the mechanism is measured mostly on players who are not the report's subject. The spec states the assumption (a trade's price-versus-payoff relationship is a property of the game, not the individual), names the coverage read's ~277 subject deaths as the sign-only check on it, and states plainly that disagreement in sign is grounds to reopen the spec before Plan 05 implements anything."
  - 'Pre-registration integrity verified mechanically, not just asserted: `grep -cE "lift|placebo|shuffle|delta|seed" apps/api/src/scripts/tradeOutcomeProbe.ts` returns 0 — no signal number from this route exists anywhere in the repo. Every one of the three amendments landed before Plan 03''s first run; commit order (`62926d4` → `e48f863` → `02513d6` → `320b7ff`, all preceding any Plan 03 commit) is the evidence.'

patterns-established:
  - "A referee/criterion for a lift-ratio bar must be checked for shared ARITHMETIC with its ingredients, not merely shared rows — the SPEC-0056 'referee is not a subset' lesson generalized one level up."
  - "A control needs a numeric pass condition stated on the same comparator the bar itself uses (here, `delta`), never a prose fire-rate comparison — fire-rate-only controls have twice let a construction artefact through in this codebase's own history (SPEC-0053's sweep, an earlier draft of this spec's own placebo)."

requirements-completed: [SOURCE-02]

coverage:
  - id: D1
    description: "docs/specs/0079-trade-outcome.md exists with a pre-registered bar (lift-ratio comparator, exact-equality tie rule, minimum separation derived from Plan 01's denominator), a rounding/display contract, a base-rate check, a committed bar sweep, five ordered kill rules, and a dual control (shuffle + placebo) each with a numeric pass condition"
    requirement: "SOURCE-02"
    verification:
      - kind: other
        ref: "pnpm docs:field-audit (exit 0, post-commit)"
        status: pass
      - kind: other
        ref: "pnpm lint (post-commit)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Task 1 checkpoint:decision — episode-class reading (ADR-0020 §9 clause 2) resolved to detector-plus-kb-rule (Option B), recorded verbatim in the spec and in this SUMMARY's bare token"
    verification: []
    human_judgment: true
    rationale: "A `checkpoint:decision` gated `blocking-human` by design — the choice between Option A/B is an architecture fork with a documentation consequence the plan explicitly forbids auto-selecting."
  - id: D3
    description: "Task 3 checkpoint:decision — founder approval of the spec's bar, kill rule, control and precedence rule before any probe number exists, with his non-answer to the impossible-to-fail question recorded as unanswered"
    verification: []
    human_judgment: true
    rationale: "Gated `blocking-human` by design — auto-approving a pre-registered bar nobody read would make requirement SOURCE-02 a formality, per the plan's own stated reasoning."
  - id: D4
    description: "docs/ANALYSIS-ROUTES.md's trade-outcome row flipped from open to spec'd, linking the spec, in the spec's own first commit"
    verification:
      - kind: other
        ref: "git show 62926d4 -- docs/ANALYSIS-ROUTES.md"
        status: pass
    human_judgment: false

duration: n/a (spans multiple sub-agent runs across one working session, per this plan's own checkpoint-heavy shape)
completed: 2026-08-21
status: complete
---

# Phase 1 Plan 02: Trade-outcome spec pre-registered, twice-refuted and twice-corrected, then approved — Summary

**`docs/specs/0079-trade-outcome.md` pre-registers a lift-ratio bar (`delta >= 0.10`), five ordered kill rules and a dual shuffle+placebo control for the sixth teaching source — written, then caught failing on its own referee and its own controls by an adversarial verification pass, corrected three times (a arithmetically-compromised referee replaced, two control fire-rate comparisons replaced with numeric `delta` thresholds, a units error in the margin fixed, and the bar's population split into a powered mechanism read and an unpowered coverage read) — before the founder approved it unconditionally as `затверджую`.**

## Performance

- **Tasks:** 3/3 complete
- **Commits:** 5 (4 spanning Tasks 1–3 — one original spec, three amendments — plus this task's SUMMARY commit)
- **Files modified:** 3 (`docs/specs/0079-trade-outcome.md` created; `docs/ANALYSIS-ROUTES.md` and `01-01-SUMMARY.md` corrected)

## Accomplishments

- **Task 1 decided the ADR-0020 §9 episode-class fork.** The founder answered `detector-plus-kb-rule` (Option B) — bare token, no condition. `trade-outcome` will satisfy the clause through detector wiring on `laningDeaths` PLUS one `EPISODE_RULES` entry, which `01-07-PLAN.md` (wave 6, `depends_on: [01-05]`) ships. `docs/adr/0020-episodes-are-the-reports-center.md` is untouched, correctly — the appended-note path belongs to the unchosen Option A.
- **Task 2 wrote the spec once, then amended it three times before Task 3's approval** — every amendment landing before Plan 03's first run, so `git log --oneline -- docs/specs/0079-trade-outcome.md` is itself the proof of pre-registration integrity:
  - `62926d4` — original pre-registration.
  - `e48f863` — first amendment, responding to an adversarial verification pass that returned do-not-approve with two independently-confirmed fatals (see below), plus six lesser fixes.
  - `02513d6` — second amendment: a units error in `MIN_LIFT_MARGIN` fixed, a power gate added ahead of the marginal-contribution bar, kill-rule ordering fixed to (ii)→(v)→(iii)→(i)→(iv).
  - `320b7ff` — third amendment: the bar's primary population split from a single `account:`-only read (underpowered, `MDE_lift ≈ 0.45`) into a pooled mechanism read (primary, powered, `MDE_lift ≈ 0.063`) and a subject-only coverage read (a reported statement, never a bar).
- **Task 3 obtained founder approval.** He was walked through the bar, the kill rule, the control and the precedence rule, and asked directly what would make the bar impossible to fail. He did not answer that question — he approved without naming anything. His answer was `затверджую` and nothing else.

## Task Commits

1. **Task 1: Decide the ADR-0020 §9 episode-class reading** — `checkpoint:decision`, no code/doc commit (decision recorded, written into the spec by Task 2).
2. **Task 2: Write `docs/specs/0079-trade-outcome.md`**
   - `62926d4` docs(01-02): pre-register the trade-outcome bar, kill rule and control
   - `e48f863` docs(01-02): amend trade-outcome pre-registration before Plan 03's first run
   - `02513d6` docs(01): second amendment to trade-outcome — power gate before the bar, margin units fixed
   - `320b7ff` docs(01): third amendment to trade-outcome — separate mechanism from coverage
3. **Task 3: Founder approves the spec** — this commit (SUMMARY.md only; no code or spec text changed; the spec is frozen as of `320b7ff`).

**Plan metadata:** this commit (docs: complete plan)

_Note: this plan carried no TDD tasks — it is a pure documentation/decision plan. The multiple commits under Task 2 are pre-registration amendments, not a RED/GREEN/REFACTOR cycle; all four land before any Plan 03 commit, which is the property that matters here._

## Files Created/Modified

- `docs/specs/0079-trade-outcome.md` — the pre-registered spec: bar, kill rules, controls, precedence rule, episode-class reading, fair-play check.
- `docs/ANALYSIS-ROUTES.md` — `trade-outcome` row flipped `open` → `spec'd`, linked to the spec (same commit as the spec's first version, `62926d4`).
- `.planning/phases/01-a-sixth-teaching-source/01-01-SUMMARY.md` — one stale percentage corrected (83.6%/941-1,126 → 77.2%/542-702) during the third amendment, to keep the orchestrator-recommendation figure consistent with the LAX-mode-fix-corrected numbers it was always meant to cite.

## What the founder approved, and what he was told about it

### 1. The spec was amended three times before approval

An adversarial verification pass, run before Task 3, returned **do-not-approve with two fatals**. The orchestrator independently confirmed both against the codebase before any correction was made.

### 2. Fatal one — the referee was made of the ingredients

The spec originally asserted `Y` (`radiantNetworthLeads`) was "external to both ingredients." This is refuted by this repo's own measured comment at `packages/core/src/domain/match.ts:144-148`: the per-player `networthPerMinute` series "is a SECOND view of the same number … the two agree bit for bit on 1,792 of 1,793 matches." `Y = Σ_allies nw − Σ_enemies nw`; `payoff` fires on a positive summand of `Y` and the `price` fallback is a negative one — `delta` would have been decided by an accounting identity before the probe ran. **No clean windowed replacement existed**, and the amendment said so rather than inventing one: `towerDeaths` is arithmetically independent but only 32.2% of matches see any tower fall before 600 s (median first tower 664 s); `didRadiantWin` is universal and independent but coarse. The windowed `Y`/`K` pair was retired together; `Y` is now the match-terminal `(didRadiantWin === isDeathTeamRadiant)`.

### 3. Fatal two — neither control could have caught the way its two nearest neighbours died

The sweep originally reported fire rate, not `delta` — the exact shape that let SPEC-0053's triggers pass their own sweep (LIFT went negative at every swept bar: ①−6.9…−30.3 pp, ②−6.2…−10.5 pp, ③−1.3…+0.3…−4.4 pp — SPEC-0053 died on a sweep of the LIFT, not the fire rate). The placebo originally compared fire rates, not lifts — the exact shape invisible to SPEC-0065's kill (real lift 1.28× against a placebo of 1.30×, invisible in a bare fire rate). Neither control had a numeric pass condition, and the duration/hero-adjacent arms that actually killed SPEC-0053's trigger ③ were absent. All fixed in `e48f863`: the sweep now recomputes `delta` at every swept value (not only the fire rate), and gained game-minute-tercile, duration-tercile and coarse-role arms; the shuffle control now requires `delta(shuffled) <= 0.80 * delta(real)`; the placebo now requires `delta(placebo) < MIN_LIFT_MARGIN`.

### 4. A units error that made the bar unfalsifiable in the wrong direction

`MIN_LIFT_MARGIN` is a difference of dimensionless lift ratios; the original justification compared it to a noise band stated in percentage points and concluded it was "close to double" — backwards. At the then-primary population's 47.8% base rate, `0.20` lift converts to 9.6 pp, which is BELOW a ±13.9 pp 95% noise half-width, not above it — a marginal pass at that bar would have been indistinguishable from noise, the exact shape that killed SPEC-0065. The margin was re-derived from an effect worth teaching (≈5 pp incremental win-rate contribution) → `MIN_LIFT_MARGIN = 0.10`, and a **power gate became kill rule (v)**, with the full kill-rule order fixed to (ii) coverage → (v) power → (iii) base-rate → (i) marginal-contribution → (iv) control. Lowering the margin to fit an achievable MDE is explicitly forbidden in the spec's own text.

### 5. An orchestrator recommendation was reversed, with the founder's acceptance

`01-01-SUMMARY.md` recommended measuring the bar on the `account:` cohort "because only account matches reach a report." Right about **shipping**, wrong as the primary read for the **mechanism**: that population is ~277 qualifying deaths, and its own power gate returns `MDE_lift ≈ 0.45` against a `0.10` margin — nothing could ever have been detected there, independent of whether the join is real. The third amendment split the two reads:

- **Mechanism read (primary):** pooled `account:`+`public:`, all ten players, ~11,919 projected deaths, `MDE_lift ≈ 0.063` — powered.
- **Coverage read:** subject-only on `account:`, 159 matches / ~277 deaths — **a reported statement, never a bar**.

Pooling brackets for this design question is justified in the spec on the distinction between a mechanism question (does the join predict anything, on data nobody sees) and a shown-comparison number (which must stay bracket-relative per `.claude/rules/analysis-quality.md`) — and is bound by a ≥3-of-4 public-rank-band sign arm (kill rule (i) condition 7), because pooling can hide a bracket inversion this repo has already caught twice (SPEC-0057's growing tail, the killed bracket-inverted knowledge-base rule). Per-band `MDE_lift ≈ 0.14`, so the arm asks for sign only, not magnitude. **The founder accepted this correction on 2026-08-21, and no signal number existed at the time of the change** — the reversal is recorded in the spec's own voice as such, distinguishing it from a spec that silently moved its goalposts.

### 6. The generalisation assumption is now load-bearing and untested

The mechanism is measured mostly on players who are not the report's subject. The spec states the assumption plainly — that a trade's price-versus-payoff relationship is a property of the game, not of the individual player experiencing it — names the coverage read's ~277 subject deaths as a **sign-only** consistency check on it (never powered for the margin), and states that disagreement in sign is grounds to reopen the spec before Plan 05 implements anything, not grounds to average the two reads away.

### 7. Pre-registration integrity, with its proof

`grep -cE "lift|placebo|shuffle|delta|seed" apps/api/src/scripts/tradeOutcomeProbe.ts` returns **0** — no signal number from this route exists anywhere in the repo. Every amendment landed before Plan 03's first run, and the commit order (`62926d4` → `e48f863` → `02513d6` → `320b7ff`, all preceding any Plan 03 commit) is the evidence.

### 8. What Plan 03 must do first

Run coverage (kill rule (ii)) and power (kill rule (v)) as a standalone step that computes **no lift**. If either gate fires, the route closes without a signal number ever being produced. The 18.5% fire rate driving the power projection (`n1 ≈ 2,205`, `n2 ≈ 9,714` at the mechanism population) is a **PROXY** — measured on `price.unfarmedGoldEstimate`, all ten players, the 185-match episode-bearing set — not a measurement of `S_joint`. Plan 03 computes the real one and it rules.

## Plan's own outputs (in addition to the spec)

- `docs/ANALYSIS-ROUTES.md`'s `trade-outcome` row flipped from `open` to `spec'd`, linked to the spec, in the spec's own first commit (`62926d4`) — per that file's maintenance rule 1.
- The spec leaves an empty, explicitly marked `## Rule id` section below §Verification protocol (`0079:1158-1168`) for Plan 07 to fill once its `EPISODE_RULES` entry ships — a marker, not a guess, per the same discipline this codebase applies to replay fields it has not measured.

## Task 1's bare token

`01-07-PLAN.md`'s § Branch entry gate matches the following string literally, on its own line:

detector-plus-kb-rule

## Decisions Made

See `key-decisions` in the frontmatter above for the full list. In brief: Task 1 = `detector-plus-kb-rule` (Option B, verbatim, unconditioned); Task 3 = `затверджую` (verbatim, unconditioned — his non-answer to "what would make this bar impossible to fail" is recorded as unanswered, not as nothing); two fatals found and fixed by adversarial verification before approval (a compromised referee, two controls without numeric pass conditions); a units error in the margin found and fixed; an orchestrator recommendation reversed with the founder's acceptance, no signal number existing at the time.

## Deviations from Plan

None in the Rule 1-3 auto-fix sense — this plan produced no application code, so there was nothing to bug-fix, add missing functionality to, or unblock. The three spec amendments documented above are the plan's own designed mechanism (Task 3's `<action>` explicitly anticipates "if he can name something, the bar is not a bar and Task 2 is reopened before any probe runs") applied pre-emptively by an adversarial verification pass rather than by the founder's own question — a stronger outcome than the plan's minimum bar, not a deviation from it.

## Issues Encountered

None beyond the two fatals and the units error documented above, all resolved before Task 3's approval and all recorded in the spec's own amendment history rather than hidden.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- **Plan 03 is cleared to run.** `docs/specs/0079-trade-outcome.md` is committed, approved, and frozen — no threshold in it may be edited after Plan 03's probe produces its first number.
- **Plan 03's first action must be the standalone coverage+power step** (no lift computed) — if either kill rule (ii) or (v) fires, the route closes there.
- **Plan 07 runs on this branch** (Option B chosen) — wave 6, `depends_on: [01-05]` — and fills the spec's empty `## Rule id` marker once its `EPISODE_RULES` entry ships.
- **Plan 05's `laningDeaths` implementation is licensed only if Plan 03 returns PASS** — every acceptance-criteria checkbox in the spec's §Acceptance criteria is explicitly gated "Licensed only on PASS," including the traded-death exclusion presented as a correctness fix.
- 0 vendor calls were made in this plan; the probe (`apps/api/src/scripts/tradeOutcomeProbe.ts`) exists from Plan 01 but computes no lift, placebo, shuffle, delta, or seed — confirmed by grep, above.

---

_Phase: 01-a-sixth-teaching-source_
_Completed: 2026-08-21_
