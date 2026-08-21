---
phase: 01
phase_name: "A Sixth Teaching Source"
project: "DotaCoach (working name — see ADR-0018)"
generated: "2026-08-21"
counts:
  decisions: 8
  lessons: 9
  patterns: 8
  surprises: 7
missing_artifacts:
  - "01-UAT.md (no UAT was run — this phase's outcomes are static and checkable, not runtime/UI behaviour; 01-VERIFICATION.md records zero human-verification items)"
---

# Phase 1 Learnings: A Sixth Teaching Source

The phase asked whether the report could teach something it structurally cannot teach today. For the chosen route — the `trade-outcome` join — the answer was a measured **no**, reached at probe price with the pre-registration provably intact. Four plans executed, three were retired unexecuted by the routing verdict.

---

## Decisions

### A "route" is a JOIN across banked signals, not one row of the `open` set

The founder amended success criterion 1 before any work began: «One route is chosen from the open set — не відкриє всього контексту гри. потрібно комплексний аналіз і навчання бази даних для максимально точних висновків». `docs/ANALYSIS-ROUTES.md`'s `open` set became the supply catalogue a join draws from, not a menu to pick one item off. The chosen join was `trade-outcome` («розмін»): a lesson that exists only when a discrete event that already cost something is joined to what it bought or failed to buy.

**Rationale:** A single banked signal answers a stat question. Only a join answers a coaching question — «what did this death buy» is not derivable from either ingredient alone.
**Source:** 01-CONTEXT.md (D-01…D-03), ROADMAP.md criterion 1, 01-01-SUMMARY.md

### The bar's primary population is the pooled mechanism read, not the subject cohort

The third spec amendment reversed an orchestrator recommendation carried from `01-01-SUMMARY.md` («measure the bar on the `account:` cohort, because only account matches reach a report»). The spec split into a **mechanism read** (pooled `account:`+`public:`, primary, all ten players) and a **coverage read** (`account:`-only, a reported statement, never a bar).

**Rationale:** The recommendation was right about shipping and wrong about the mechanism question. The `account:`-only population's own power gate returns `MDE_lift ≈ 0.45` against a `0.10` margin — nothing could ever have been detected there, independent of whether the join is real. The orchestrator stated the error in the spec's own voice and owned it; the founder accepted the correction while no signal number existed.
**Source:** docs/specs/0079-trade-outcome.md §The reversal, recorded honestly; 01-02-SUMMARY.md

### Kill rules are checked in a fixed order: (ii) coverage → (v) power → (iii) base-rate → (i) bar → (iv) control

Written into the spec before any data existed.

**Rationale:** Each later check is only worth dignifying with a verdict if every earlier one already cleared. In this phase the order paid for itself: the route closed at gate (v), two gates before the bar, so no signal number was ever produced — which is precisely what left the pre-registration provable after a verdict had been read off it.
**Source:** docs/specs/0079-trade-outcome.md; 01-03-SUMMARY.md

### SHIP or KILL is decided by the pre-registered rule; the founder confirms the reading is honest

Task 3 of Plan 03 was gated `blocking-human` and framed so the founder's job was **not** to choose an outcome but to confirm the reading follows from the rule as written. His answer: `kill`.

**Rationale:** Auto-selecting the first option would let an unattended run declare a route alive because a kill is inconvenient — the exact failure mode `.claude/rules/analysis-quality.md` exists to prevent. Three of the four prior probe waves (SPEC-0064…0067) closed by killing their route, so an inconvenient result is statistically ordinary here.
**Source:** 01-03-PLAN.md Task 3; 01-03-SUMMARY.md

### Swing two runs as its own planning round, not inside this phase

The founder resolved Plan 06's Task 3 with «приймаю твою рекомендацію» → `shape-b-own-round`.

**Rationale:** Swing two (level investment) has an entire Go parser-extension project standing in front of its probe. Absorbing that into a "probe" step breaks the cheapness a probe-first wave depends on. The stronger reason was the founder's own standing instruction: Shape A would have spent the second and final swing (D-07's ceiling is hard at two) _before_ the roadmap re-read he had already ordered.
**Source:** 01-06-SUMMARY.md Task 3; ROADMAP.md criterion 3 (amended)

### `laning.deaths` withdraws its causal claim rather than being retitled a third time

The title went from «Early deaths left the lane playing without you» to «Multiple deaths in the laning phase», and the uncalibrated `laningDeaths <= 1` focus was deleted outright.

**Rationale:** D-08, following the `items.tp-discipline` precedent — a wrong claim withdrawn is worth more than a stat retained. The bare count cannot separate a deliberate trade from a mistake, and the route that would have told them apart is now a banked corpse. The focus additionally violated the category-3 threshold obligation: `target: 1` stated no fire rate and no rejected value.
**Source:** 01-06-SUMMARY.md Task 2; packages/core/src/analysis/detectors.ts

### Three SHIP-branch plans get terminal `superseded` dispositions rather than being left incomplete

01-04, 01-05 and 01-07 never executed and each received a SUMMARY marked `status: superseded`.

**Rationale:** Requirement SOURCE-03 is tagged on all three. The shared-ID gate cannot resolve a requirement while a tagged plan carries no terminal disposition, so three never-running plans would have pinned SOURCE-03 at `Pending` permanently — with the phase's actual question already answered and banked. SOURCE-03's own text is satisfied by the kill branch, which names the `killed` row as the second of two legal outcomes.
**Source:** 01-04-SUMMARY.md, 01-05-SUMMARY.md, 01-07-SUMMARY.md

### The roadmap is amended, the already-executed criteria are not

Criterion 3's superseded clause is **struck through in place** with the founder's ruling recorded beside it; Phase 1.1 is inserted; Phase 5's criterion 2 gains a note.

**Rationale:** A success criterion that silently changes after the work is done is indistinguishable from one that was never met. Same principle that forbids editing a frozen spec.
**Source:** ROADMAP.md (commit `acac4d9`)

---

## Lessons

### A power gate kills a DESIGN against a POPULATION — never an idea

`MDE_lift ≈ 0.193` against a `0.10` margin, on a population whose coverage passed comfortably (n1=257, n2=10,146). The two ingredients genuinely co-exist on 10,403 laning episodes; what failed was the comparison's resolving power at those bucket sizes.

**Context:** This is not a SPEC-0067 §B.2 coverage corpse and must not be filed as one. `MDE_lift` scales as `1/√n`, so the licensed follow-up is arithmetically fixed — ≈3.7× today's firing bucket, roughly 2,600 pooled core-join matches against today's 702 — and a lower margin is never one of the options.
**Source:** docs/specs/0079-trade-outcome.md §Results; 01-03-SUMMARY.md

### A projection built on a proxy is not a weak measurement of the same thing — it is a measurement of something else

The pre-run projection expected an 18.5% fire rate (`MDE_lift ≈ 0.063`, a projected PASS). Measured: **2.5%** — 7.5× smaller.

**Context:** The proxy used `price.unfarmedGoldEstimate` (always-positive, downtime-based) while the spec pre-registered a **signed** growth-rate shortfall read against the same-minute median. A minute whose median sits at or below zero gates its own "high" bucket shut entirely. Different quantities, not a bad estimate of one quantity.
**Source:** docs/specs/0079-trade-outcome.md §The projection was wrong, and loudly; 01-03-SUMMARY.md

### A referee must share no ARITHMETIC with what it referees, not merely no rows

The originally proposed external criterion `Y = radiantNetworthLeads` was refuted before approval by this repo's own measured comment: it is a second view of the same `networthPerMinute` series the `payoff` ingredient reads, agreeing bit-for-bit on 1,792 of 1,793 matches. `delta` would have been decided by an accounting identity before the probe ran.

**Context:** One level up from SPEC-0056's row-subset version of the same failure. No clean windowed replacement existed and the amendment said so rather than inventing one — `towerDeaths` is independent but only 32.2% covered pre-600s; `didRadiantWin` is universal but coarse. The windowed pair was retired and `Y` became match-terminal.
**Source:** 01-02-SUMMARY.md (Fatal 1); packages/core/src/domain/match.ts:144-148

### A control that compares FIRE RATES cannot catch how this codebase's routes actually die

Both original controls lacked a numeric pass condition and compared the wrong quantity.

**Context:** The sweep reported fire rate — the exact shape that let SPEC-0053's triggers pass their own sweep and still die on hero-match. The placebo compared fire rates — the shape invisible to SPEC-0065's kill (real lift 1.28× against a placebo of 1.30×). Both were rewritten to compare `delta` with numeric thresholds, and the sweep gained the duration and coarse-role arms that actually killed SPEC-0053's trigger ③.
**Source:** 01-02-SUMMARY.md (Fatal 2)

### A margin stated in lift ratios cannot be justified against a noise band stated in percentage points

The original `MIN_LIFT_MARGIN = 0.20` was defended as "close to double" the noise band — backwards. At a 47.8% base rate, 0.20 lift converts to 9.6 pp, _below_ a ±13.9 pp 95% half-width.

**Context:** Re-derived from an effect worth teaching (~5 pp) to `MIN_LIFT_MARGIN = 0.10`, and a power gate was added ahead of the bar as kill rule (v). Conversion to keep: `Δ percentage points = margin × base rate`.
**Source:** 01-02-SUMMARY.md; docs/specs/0079-trade-outcome.md §The power gate

### PostgreSQL LAX mode reads a JSON `null` as PRESENT

`jsonb_path_exists('{"nw":null}','$.nw[0]')` → **TRUE** on PostgreSQL 17.10; `[]` and a missing key → FALSE. STRATZ writes `null`, not `[]`, on shallow-fetched matches.

**Context:** This inflated the first coverage table by 1.5× and **inverted the answer to a pre-registered research question** — it reported the economic series as unbounded by STRATZ's deep parse when it is a strict subset (1979 ⊂ 1980). Fixed and republished before the founder saw the number. The cure is `apps/api/src/corpus/jsonbArrayPresence.ts`; the code review confirmed the buggy shape was not reintroduced anywhere.
**Source:** 01-01-SUMMARY.md; 01-REVIEW.md

### Deleting an i18n catalog key breaks already-persisted reports, and only a real-corpus test catches it

Removing `laningDeathsFocus` threw `renderRef: unknown detector catalog key` while re-rendering real stored reports.

**Context:** ADR-0011 renders a persisted report's `textRef` through the CURRENT catalog at display time — there is no fallback, so a deleted key throws rather than degrades. The key was restored and marked LEGACY/render-only. Found by `accountExport.corpus.test.ts` against the real corpus, not by any unit test.
**Source:** 01-06-SUMMARY.md Deviation 3

### Withdrawing a claim ripples into fixtures that were built around it as their exercising metric

Two test suites broke, and one of them concealed a pre-existing bug.

**Context:** `progressRoutes.test.ts`'s entire focus-follow-through suite used `laningDeaths`'s bare-count focus as its exercising metric. Its `FOCUS_MATCH_ID` payload had an unrelated latent defect — `deathTimes` (5 entries) never reconciled with `deaths` (9) — which happened to disqualify `macro.deaths` from firing, leaving `laningDeaths` the only insight offering a focus. Removing one focus exposed the other bug.
**Source:** 01-06-SUMMARY.md Deviations 1–2

### A commit hash cited as proof must be re-derived, not remembered

`01-03-SUMMARY.md` named `320b7ff` (the third amendment) as the spec's freeze point while the same entry went on to cite a fifth amendment that necessarily landed later. The correct reference is `28033c7`.

**Context:** Caught by the phase verifier, not by the author. `git diff 28033c7 812d51b` touches nothing above §Results; the same diff against `320b7ff` shows 312 changed lines. The pre-registration itself was unaffected — `git merge-base --is-ancestor 28033c7 f402c6d` passes — so only the citation was wrong. It was corrected in place with the correction labelled.
**Source:** 01-VERIFICATION.md; 01-03-SUMMARY.md (corrected)

---

## Patterns

### Compute the gates that need no signal number, first

Coverage (bucket sizes) and power (bucket sizes plus a population base rate) are both trigger-unconditional — computable the moment the population is known, before any trigger is evaluated against any outcome.

**When to use:** Every pre-registered probe. It is what lets a route close at probe price with its pre-registration still provable, and it is why `grep -cE "lift|placebo|shuffle|delta|seed"` over this route's results returns zero.
**Source:** docs/specs/0079-trade-outcome.md; 01-03-SUMMARY.md

### Amend a pre-registration freely BEFORE the first number, never after — and let commit order be the proof

Five amendments landed on SPEC-0079 before Plan 03's first commit. `git log --oneline -- <spec>` against the first implementation commit is the whole evidence.

**When to use:** Any pre-registered artifact. Corollary for structure: write the results section strictly _below_ the protocol section so a single `git diff` can demonstrate nothing above it moved.
**Source:** docs/specs/0079-trade-outcome.md; 01-02-SUMMARY.md; 01-VERIFICATION.md

### Adversarially verify a contract before approval, not after execution

An adversarial pass before Plan 02's approval returned do-not-approve with two independently-confirmed fatals, plus a units error and a population reversal.

**When to use:** Before any pre-registered bar is approved. Four defects were caught for the price of a review, none costing a probe run: a referee made of its own defendants, two controls blind to how their nearest neighbours died, an inverted price fallback and a mis-resolved sweep point.
**Source:** 01-02-SUMMARY.md

### Order the executor to read the whole contract before the first line of code

**When to use:** Every executor dispatch on a contract-heavy plan. In this phase it is the instruction credited with catching all four pre-approval defects above.
**Source:** 01-02-SUMMARY.md; carried into every dispatch prompt this phase

### Strike a superseded figure or clause in place, with a one-clause reason

Applied to `ANALYSIS-ROUTES.md`'s superseded percentages and to ROADMAP criterion 3.

**When to use:** Whenever a number or criterion is replaced. A reader following git blame sees both values and why one replaced the other; a silently overwritten criterion is indistinguishable from one that was never met.
**Source:** 01-01-SUMMARY.md patterns-established; ROADMAP.md

### A branch plan retired by a routing decision needs a terminal disposition, not silence

**When to use:** Any phase with mutually exclusive branches. `execute-phase` skips on `has_summary`, and `status: halted` does not exempt a plan — only `status: blocked`, which GSD never writes. So a SUMMARY on a **non-terminal** halt retires a branch permanently and silently, while the ABSENCE of one on a **terminal** halt pins any shared requirement at `Pending` forever. Both directions are traps; the plan's own gate table must say which rows write a SUMMARY.
**Source:** 01-06-PLAN.md § Branch entry gate; 01-04/05/07-SUMMARY.md

### State a mechanical count's caveat in both homes, or it drifts

`has_summary: true` makes a retired plan count as complete to any tool reading file existence — Phase 1 reads 7/7 while four plans executed.

**When to use:** Whenever a tool-computed count and the honest count diverge. Each retired SUMMARY names the split AND the ROADMAP footnote names it; a caveat living on one side only decays into a wrong number.
**Source:** 01-04/05/07-SUMMARY.md; ROADMAP.md progress-table footnote

### A route that is a JOIN gets its own sub-table in `ANALYSIS-ROUTES.md`

Composite/join routes are tracked separately from single-store `open` rows.

**When to use:** Whenever a route draws on more than one store — its reach is an intersection, and an intersection cannot be read off either parent row.
**Source:** 01-01-SUMMARY.md patterns-established

---

## Surprises

### The measured fire rate missed its projection by 7.5×

Projected 18.5% (a projected PASS on power); measured 2.5%.

**Impact:** Turned a projected pass into kill rule (v). The gap is a fact about the proxy, not about the join — and it is exactly the failure the plan had warned this route had already been burned by once.
**Source:** docs/specs/0079-trade-outcome.md §The projection was wrong, and loudly

### The proposed referee was arithmetically made of the ingredients it was meant to referee

`radiantNetworthLeads` agrees bit-for-bit with the summed `networthPerMinute` series on 1,792 of 1,793 matches.

**Impact:** Had it survived to the probe, `delta` would have been decided by an accounting identity and the route would have "passed" its bar meaninglessly. Caught pre-approval, at zero probe cost.
**Source:** 01-02-SUMMARY.md (Fatal 1)

### The population that seemed obviously right was the one nothing could ever be detected on

The `account:` cohort — the only matches that reach a report — carries `MDE_lift ≈ 0.45` against a `0.10` margin.

**Impact:** Reversed the bar's primary population mid-spec. The power problem the second amendment found was created by the **unit of analysis**, not by the route.
**Source:** docs/specs/0079-trade-outcome.md §The reversal, recorded honestly

### Removing a wrong claim moved the floor by exactly zero

Coaching-rate 428/1,633 and 139/195; mechanism-rate 258/1,633 and 128/195; §1 165 (10.1%) — byte-identical before and after, reproduced independently by the verifier.

**Impact:** Zero is the correct result and is reported as such: the withdrawn claim lived in title copy and a focus, and both metrics classify strictly on `kind` and `lesson.source`, which nothing touched. A correctness win with no metric movement is still a win.
**Source:** 01-06-SUMMARY.md; 01-BASELINE.md; 01-VERIFICATION.md

### `phase-plan-index` discards a plan's declared `wave:` and recomputes it from `depends_on`

Plan 06 declares `wave: 4` and was dispatched in wave **2** because it depends on `01-01`.

**Impact:** `--wave 3` is refused while 01-06 sits incomplete in wave 2, and the plan is offered early, resolves NOT YET and must halt writing nothing. The plan's own gate table had to carry this or the KILL branch would have been silently retired.
**Source:** 01-06-PLAN.md; .continue-here.md anti-pattern 2

### A latent fixture bug was invisible until the thing masking it was removed

`FOCUS_MATCH_ID`'s `deathTimes` (5) never reconciled with `deaths` (9), disqualifying `macro.deaths` from firing — which nobody noticed while `laningDeaths` was still offering a focus.

**Impact:** Four tests failed at once when the focus was withdrawn. Removing a feature is a legitimate way to discover what was propping up a fixture.
**Source:** 01-06-SUMMARY.md Deviation 2

### The phase's own success criterion asked for the wrong lever, and the evidence was already in the repo

Criterion 3 wanted a sixth `LessonSource` member. The post-close re-read found that no gate in the roadmap requires one — ADR-0020 §9's Phase C clause asks for an episode-class source reaching readers, which `episode-rule` has satisfied since 2026-08-15 — and that **18 of 18** shipped `EPISODE_RULES` carry `verifiedBy: "datafeed"` while **zero** carry `"etalon-corpus"`, because the etalon validation leg is a logged corpse.

**Impact:** Produced Phase 1.1 and the roadmap amendment. The real ceiling turned out to be the closed `EpisodeRuleConditions` vocabulary — thirteen knobs, every one describing what HAPPENED and none describing what was AVAILABLE — with the parser reading 5 of ~250 hero keys while every needed field sits unread in the dump.
**Source:** ROADMAP.md Phase 1.1 (commit `acac4d9`); docs/BACKLOG.md head row 13
