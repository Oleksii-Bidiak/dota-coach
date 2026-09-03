---
description: Quality bar for analysis code — detectors, findings, period analysis. Loads when working in packages/core/src/analysis.
globs: packages/core/src/analysis/**/*.ts
---

# Analysis quality — insights are the product

Stat dashboards are free (Dotabuff/STRATZ/OpenDota). What we sell is judgment.
Every detector/finding is graded against this bar; "technically correct but
banal" is a defect (founder thesis, 2026-07: a coach that recites obvious
stats has no future).

## The insight ladder — advice never exceeds its data tier

1. **API aggregates** (GPM, KDA, CS@10) → may state deviations vs bracket.
2. **API time-series** (per-minute CS/XP, item timings, ward/death events) →
   may localize _when_ something went wrong, with timestamps.
3. **Replay-derived game state** (positions, lane states) → may identify
   decision triggers ("lane frozen against you, jungle empty"). _Reachable
   TODAY on playback-covered matches (ADR-0013: weekly capture +
   `mapStratzPlayback`; SPEC-0028/0029/0030 ship on it) — the Phase-2 parser
   widens coverage, it is no longer the precondition._
4. **Counterfactual judgment** ("you should have rotated") → only on tier-3
   data plus an explicit rule or higher-bracket comparison. Never on tier-1/2
   data alone. **The higher-bracket door is now DEAD** (`docs/DATA-VERDICTS.md`:
   the Immortal etalon holds zero positional episodes, permanently; death-shape-
   by-bracket is a logged corpse) — today rung 4 has exactly one door, an
   explicit rule refereed by game mechanics rather than population. See
   "Deductive lane" below for what that door owes.

A confidently wrong counterfactual destroys trust faster than an obvious
correct fact. When certainty is low: **downgrade the claim** (state the
observation, not the prescription) or use the decision-quiz format — silence
beats guessing (ADR-0004: findings are computed; the LLM phrases, never
authors).

## The floor — an all-observation report is a defect class (2026-07-30)

Everything else in this file says what may NOT be said. This section is the
one requirement, added when the measured consequence of restriction-only
rules arrived: ~74% of corpus reports were observation-only — the exact
"recites obvious stats" product the first paragraph calls dead — and nothing
in the process counted that as a problem.

- **The tracked metric is the coaching-rate**: the share of reports carrying
  ≥1 `kind: "coaching"` insight, printed as the headline of
  `pnpm report:candidates`. Baseline 2026-07-30: **21.2% (338/1591)** — and
  read it honestly: only 10.0% carry a §1 mechanism; the §3 remainder is a
  bracket comparison restated as an imperative. Both halves are printed, so
  quote the pair, not the flattering one. **Current floor (2026-09-03, the
  first reading since the tool was repaired — `pnpm report:candidates` could
  not complete at all between 2026-08-31 and this date, killing the Postgres
  backend on its own composed 28-column read): 26.9% (439/1633) corpus and
  74.9% (146/195) of the tier-3-covered reports**; §1 stays **165 (10.1%)**,
  byte-identical. The +7 reports over the 2026-08-25 reference (**26.5%,
  432/1,633** / 139/195) is COVERAGE, not a new source, and it was measured
  rather than assumed: 127 of the founder's 176 derived rows were re-banked
  on 2026-08-29 and 2026-09-02, and the 49 still on an older parser carry
  ZERO of the eight streams `episodeFacts` reads while all 127 carry all
  eight. The 2026-08-18 record (after
  the v3 review shipped six measurement-aimed rules): **25.9% (421/1625)**
  — +13 reports, all `episode-rule`; §1 stays 164 (10.1%). The 2026-08-16
  record (the KB batch sitting flipped nine episode rules to shipped):
  **25.1% (408/1625)** — +9 reports, all carried by the `episode-rule`
  widening. The prior record (re-measured
  2026-08-16, SPEC-0071 wave — whose only touch here was a byte-identical
  `median` extraction, so its own delta is ZERO by construction):
  **24.6% (399/1625)**; the +3 reports over the 08-15 record arrived with
  the mechanism-rate and its by-source split byte-identical, i.e. coverage
  banked between the two measurements (the 08-15 ops' second acquisition
  pass is the plausible carrier), not a source. The 2026-08-15 record
  (after SPEC-0070): **24.4% (396/1625)** — the +0.2 pp over the same
  morning's 24.2% is the FIRST movement from a new teaching source
  (`episode-rule`, ADR-0020) since the tier-3 detectors; §1 mechanism stays
  **164, 10.1%** — 23.4% came from the two
  tier-3 mechanism sources (SPEC-0028/0029); the moves since are corpus and
  playback coverage growing, not new sources. Re-run the tool before
  quoting a delta; the 21.2% baseline stays as the fixed reference point,
  never a current claim.
- **The `mechanism-rate` is the second printed number, added 2026-08-11 to
  give the parked deploy a gate the work can move.** Its numerator is a
  report carrying ≥1 `kind: "coaching"` insight whose `lesson.source` is
  anything other than `bracket-comparison` — the one source this file
  already calls «a bracket comparison restated as an imperative». The
  classification is structural: `LessonSource` is a closed union, so the
  number cannot be bought by moving a threshold, only by adding a teaching
  source. Baseline 2026-08-11: **13.7% of the corpus (222/1621)** and
  **50.3% of the tier-3-covered reports (92/183)**, by source
  `matchup-knowledge 150, explicit-rule 77, death-attribution 14`.
  **Current (2026-09-03): 16.5% (270/1633)** corpus and **71.8% (140/195)**
  covered, by source `matchup-knowledge 150, episode-rule 97, explicit-rule
82, death-attribution 15`. The move over the 2026-08-25 reference (15.8%,
  258/1,633 / 65.6%, 128/195) is **+12 reports carried by `episode-rule`
  alone** — 78 → 97, with the other three source counts byte-identical. It
  is coverage, not a sixth source: the closed union gained no member, and
  the two figures differ (+19 rules, +12 reports) because one report can
  carry two sources. The 2026-08-18 record
  (after the v3 review): **15.4% (251/1625)** corpus and
  **64.7% (121/187)** covered — **the Phase C clause-1 gate (60%) was
  CROSSED for the first time** (+8.0 pp in one review), by source
  `matchup-knowledge 150, explicit-rule 79, episode-rule 74,
death-attribution 14`; explicit-rule 80 → 79 is the 7-insight cap
  displacing one insight in favour of an episode-rule one, not a removal.
  The 2026-08-16 record (after the KB batch sitting): **14.5% (236/1625)**
  corpus and **56.7% (106/187)** covered — the largest single move of the
  covered figure until the v3 review beat it (+4.8 pp), by source
  `matchup-knowledge 150,
explicit-rule 80, episode-rule 31, death-attribution 14`. The 2026-08-15
  record (after SPEC-0070): **14.0% (227/1625)** corpus and **51.9%
  (97/187)** covered, by source `matchup-knowledge 150, explicit-rule 80,
death-attribution 14, episode-rule 5` — the first NEW member of the
  closed union since it was defined. Quote the
  pair; the covered figure alone is the flattering half, and the corpus
  figure alone is mostly a statement about five years of expired replays.
  **Nothing was reclassified to produce it** — the coaching-rate and §1 above
  are unchanged and stay the fixed reference points. _[Re-measured
  2026-08-16 (SPEC-0071 wave): every mechanism figure byte-identical —
  14.0% (227/1625), 51.9% (97/187), same by-source; §1 stays 164 (10.1%).]_
- **§1 and §3 are each ONE insight id** (`laning.deaths`, `macro.deaths`),
  which is why neither can serve as a gate on work that fires elsewhere: an
  item detector emits `items.*` and could not move §1 however good it was.
  Found 2026-08-11 while pricing the Phase C trigger against §1, and written
  here because the same trap is available to any future gate.
- A report with zero coaching insights is a **product defect to log, not an
  error to hide** — and not a defect of any single detector: each detector's
  silence stays individually correct (see "Урок або мовчання"). The defect
  is that the product has too few mechanism sources, which is a backlog
  fact, not a threshold fact.
- Any wave that touches `packages/core/src/analysis` re-runs
  `pnpm report:candidates` and states the coaching-rate delta in its Done
  entry.
- **The only admissible ways to raise the floor are new teaching sources or
  higher data tiers** (ROADMAP, 2026-07-18) — never loosened thresholds,
  never reclassified observations. A rising floor bought by a weaker gate is
  the founding defect wearing a metric as a disguise.
- The separate-line rule for question-format teaching (founder decision,
  2026-07-30, written for the SPEC-0021 freeze-frames): a question the
  player answers is honest low-certainty coaching, but blending the formats
  would let the number rise without a single new mechanism. The frames and
  their line died with SPEC-0072; the RULE outlives them and applies to any
  successor format the tool ever counts.

## Detector rules

- **Falsifiable definition first.** Every detector states its trigger
  condition (thresholds, required fields) in code and ships with fixture
  tests for fire / no-fire / missing-data cases.
- **Pre-registered bar + control before any new source ships (rule since
  2026-08-15; practice since SPEC-0053).** A new teaching source, detector or
  data-derived claim writes its bar AND its kill rule into the spec before
  any number exists, and runs at least one control matched to the claim's
  failure shape (placebo window, shuffled/swapped assignment,
  cooldown-against-datafeed, bar sweep + duration + hero match). The
  protocol section is in `docs/specs/TEMPLATE.md`; the reusable controls and
  every measured verdict are indexed in `docs/DATA-VERDICTS.md` — check it
  BEFORE proposing anything on a field it lists. Four consecutive
  probe-first waves (SPEC-0064…0067) closed on their own bars for the price
  of a probe each; that is this rule working, and the reason it is now a
  rule rather than a habit.
- **A kill names what it leaves open (founder ruling, 2026-09-03, after an
  audit of thirteen closed specs).** (а) A kill on a POPULATION bar — lift,
  reach, an absolute floor — does NOT kill the deductive per-episode form of
  the same idea, which becomes a `candidate` row automatically: a claim
  refereed by game mechanics is true or false about ONE episode and never
  needed the population that just failed (see «Deductive lane» below). (б) A
  loud dissenting cell in a per-leg split is not filed as «not a finding» — it
  becomes a NEW `candidate` row in `docs/ANALYSIS-ROUTES.md` carrying its own
  pre-registered bar, and the four this ruling was written from are SPEC-0066's
  `30:00+` bucket at **−10.2 pp** (the sign flipped against the other two
  phases), SPEC-0065's crusader bracket at **1.43× (n 41/55)**, SPEC-0081's
  **23 of 23** Tinker slots carrying the wrong array length, and SPEC-0064's
  source that is **97.1%** accurate where it speaks while reaching **9.9%**.
  (в) The word «permanently» is BANNED from a kill record: SPEC-0043 refused a
  rung with it twice (§A.4 rung 2, and again under Non-goals) and its own next
  measurement found the sentence underneath it false — the combat log carries
  ~700 `DOTA_COMBATLOG_ITEM` entries per match, so the refusal had been about
  our collector, not about the data. The spec TEMPLATE makes both halves —
  «Leaves open» and «Re-test trigger» — required sub-items of the
  pre-registered kill rule.
- **Conservative triggers.** Fire only when the state is unambiguous;
  missing data ⇒ the detector stays silent and the gap is reported via the
  data-coverage note. Numbers are never fabricated.
- **Evidence carries numbers and timestamps** from the actual match; a
  finding a player can't verify against their own game is a bug.
- **No banal filler.** If the advice reduces to "farm better / ward more /
  play safer" without a concrete number, time window, or trigger, the
  detector is not done. (Automated: `BANNED_GENERIC_PHRASES` +
  `OBSERVATION_ADVICE_BLACKLIST` in `packages/core`, enforced by the
  groundedness gate and `eval/hardChecks.ts`.)
- **Урок або мовчання (founder gate, 2026-07-05).** A _prescription_ ("do X
  next time") must carry its mechanism: **why** it happened (death
  attribution, matchup knowledge, higher-bracket comparison) and **what
  exactly to learn or change**. A detector that only knows THAT something
  happened reports the fact with numbers — or stays silent. "Died 3 times
  before 10:00 → die less" is the canonical defect. Facts/stats remain the
  base layer: necessary, never sufficient. (Typed since SPEC-0003:
  `kind: "coaching" | "observation"` + `Lesson`, enforced by
  `validateReportLessonGate` in `packages/core`.)
- **IMP is gone from the report entirely** (SPEC-0051, 2026-08-12, ADR-0019
  gate 5). It was context-blind to in-game role swaps and team decisions, so
  this file had already barred it from being the message, the evidence, or a
  strength — which left the product holding a vendor dependency for a number
  nothing was allowed to use. The detector, the domain field and BOTH
  selecting queries are removed; nothing replaced the headline.
  **The `causal-imp` groundedness gate stays** as the backstop against a
  narrative that mentions IMP anyway, and it is the general lesson worth
  keeping: prohibiting a misuse is weaker than removing its input (measured
  2026-07-27 — half the narratives ignored an explicit prompt rule, which is
  why withholding, not instructing, is how `narratableInsights` still handles
  match context).
  **What its removal measured** (the part to remember): reports carrying only
  two insights went from 109 to 195 of the 1410-report corpus, because IMP was
  supplying BULK on games where the product has little to say. That number is
  a defect logged in BACKLOG, not a threshold to tune — the coaching-rate did
  not move (24.0% before and after).

## Deductive lane — mechanics as the referee, not population (2026-08-21)

A teaching source may be refereed by GAME MECHANICS — Valve's own datafeed
(`data/mechanics-snapshot.json`) or a demo-lobby protocol under
`docs/protocols/` — instead of by a population correlation. A mechanics claim
is true or false about ONE episode; it does not need recurrence to be said.
Written now because it already ships and moved the floor: **18 of 18 shipped
`EPISODE_RULES` carry `verifiedBy: "datafeed"`, zero carry
`verifiedBy: "etalon-corpus"`** — the first new `LessonSource` since the union
was defined, and it took covered mechanism-rate 51.9% → 64.7%, crossing the
Phase C 60% gate. Meanwhile `docs/ANALYSIS-ROUTES.md`'s `killed` table holds
ten measured directions and not one says "this coaching question wasn't worth
answering" — every kill names a broken CONTROL, BAR or REFEREE. Sharpest case:
the census-join route's own control reproduced its run to the unit (100.0%,
SPEC-0055 §B) — the INSTRUMENT was wrong, not the idea, which shipped anyway
through a different instrument (`damageSource`, SPEC-0058). A statistical dead
end is sometimes a wrong-instrument question, not a wrong topic.

**This is an ADDITIONAL admissible lane, never an exemption.** Everything else
here — the pre-registered bar, the required control, "урок або мовчання", the
floor metric, relative-beats-absolute, the three threshold categories — stays
exactly as written and applies in full. "Deductive" changes WHAT referees the
claim, not whether it must be refereed:

1. **The input still needs a corpus-scale verdict before use.** A deduction is
   only as sound as the field it reads, and this repo has been burned twice
   reading a field as the thing its name suggested (`value` on a death entry
   is not gold, 1.1% agreement; `is_target_hero` false on a purchase whose
   target IS the buyer). `packages/core/src/domain/replayDerived.ts:238`
   carries the live instance of this warning, on `damage.value`.
   `m_fCooldown`/`m_flCooldownLength` are the next one waiting: present on 344
   of 348 ability+item classes, with names that read exactly like the answer
   — whether the value is remaining-time, absolute-ready-time or
   last-started must be refereed against a known case (the datafeed already
   pins BKB at 95 s) BEFORE it enters a spec.
2. **The bar moves from "lift vs margin" to "fire rate vs base rate".** A
   deductive verdict that fires on most episodes describes the game, not a
   decision — disable presence is 69.7% at 5 s / 75.4% ACTIVE, and three
   attempts died on that ceiling (`docs/ANALYSIS-ROUTES.md`: "the next idea
   for this stream must not be a fourth way to ask 'were you disabled'").
   Every deductive claim pre-registers the fire rate that would make it a
   base rate, and dies on that FIRST, before anyone asks if it is right.
3. **The control becomes a feasibility enumeration.** "There was no out" is
   checked by a human reading the evidence BLIND and naming an out, then
   checking every named out against banked data or the datafeed (item owned?
   off cooldown? did the disable pierce it? a gap in the lock?). The kill rule
   is a pre-registered count of missed outs. `docs/specs/TEMPLATE.md` already
   licenses "a cooldown/feasibility check against Valve's datafeed" — this is
   that check, generalised past one item.
4. **Discrimination replaces statistical power.** The claim must stay SILENT
   on the matched case where the out WAS available — the deductive analogue
   of a placebo window, unrun in this repo so far.

The 2026-08-15 hybrid decision that opened this lane lives in
`packages/core/src/analysis/lessons/episodeRules.ts:59-78` — read it there for
the full ladder (`draft` → `founderReviewed` → `shipped`); its one-line
consequence: mechanics-basis rules never claim "higher brackets do this less",
statistical-basis rules must still clear the etalon bar, and only `shipped`
fires on either path.

## Relative beats absolute — the patch-resilience rule

**Prefer a comparison to a threshold. Not because it is more accurate, but
because it does not rot** (founder goal, 2026-07-29; recorded in ADR-0014).

Every number we show is a comparison against the player's own bracket _right
now_, or against their own history. When a patch moves the game, both sides of
such a comparison move together and the verdict stays true with nobody editing
anything. That is why the analysis engine survives patches by construction —
and it is a property to defend on every review, not an accident to rely on.

Each hardcoded number spends some of that resilience. Three categories, and
they carry different obligations:

1. **A comparison** (bracket average, the player's own median, the lane
   opponent). Preferred, always. No obligation — it self-normalises.
2. **A game constant** — a fact about Dota, e.g. `OBSERVER_LIFETIME_SECONDS`
   (ward duration) or `LANING_END_SECONDS`. Legitimate, but it is content
   wearing the clothes of logic: a number Valve can move in any patch, which
   nothing in our code would notice. It must name the patch it was checked on,
   the way a matchup card's `sourceNote` does. (Curriculum cards go further and
   ban patch-volatile numbers from user-facing text outright — SPEC-0016 §D —
   because prose cannot be re-derived from data the way a constant can.)
3. **A calibrated threshold** — our judgement about when something is worth
   saying, e.g. `MIN_DARK_SECONDS`, the flatline shares, `MIN_LANE_CS_GAP`.
   Allowed only when **derived from the corpus and shown to be**: the comment
   states the fire rate it produces and the rate the rejected value produced.
   `MIN_DARK_SECONDS = 180` is the standard to copy — _"fires on 7.4% of the
   support games that have ward data, where 120 s would fire on 17.1%"_. A
   threshold whose comment cannot say that is a guess wearing a number.

**A fallback ladder is category 3 in disguise** and the easiest place to smuggle
one in: `CS_AT_TEN` in `detectors.ts` states absolute "good farm" values that
fire whenever the bracket benchmark is missing. Fallbacks are how absolutes
re-enter a codebase that thinks it eliminated them, so hold them to the same
bar as the primary path.

When adding a detector: if the trigger can be phrased as "vs their bracket" or
"vs their own past", phrase it that way even when a constant would be simpler.
If it genuinely cannot, say which of the three categories it is and satisfy
that category's obligation in the same commit.

## Cross-match / period analysis (statistical hygiene)

- Windows ≥15 games; always surface sample sizes next to any comparison.
- Factors are **pre-registered in the spec** (SPEC-0002). Adding a factor is
  a spec change in the same commit — no post-hoc metric fishing.
- Phrase cross-window differences as **correlates/hypotheses**, never causes:
  selection bias (extreme windows exist in pure noise), regression to the
  mean, and matchmaking pull to 50% all fake causal stories.
- No per-match MMR exists in public APIs: windows are winrate/medal-based and
  must be named as such.
