# Spec: trade-outcome — a death joined to what it bought or failed to buy

- **Status:** draft — the pre-registration itself; no probe has run and no
  number from this route's own data exists anywhere below. This spec is the
  deliverable of requirement **SOURCE-02** and Success Criterion 2 of Phase 1
  "A Sixth Teaching Source". Its integrity is provable only from commit
  order: this commit lands before the Plan 03 probe, and `git log` on this
  file's path shows that order.
- **Owner:** founder
- **Related:**
  - `01-CONTEXT.md` (D-01…D-18, the phase's own decisions) and
    `01-01-SUMMARY.md` (the measured intersection this bar is written
    against) — both under
    `.planning/phases/01-a-sixth-teaching-source/`.
  - `docs/ANALYSIS-ROUTES.md` — `trade-outcome` row, Composite / join routes.
  - `docs/adr/0020-episodes-are-the-reports-center.md` §9 — the episode-class
    gate clause this source must satisfy.
  - `docs/specs/0068-death-episodes-v1.md` — `EpisodeFacts`, the combination
    frame this spec's new factor attaches to.
  - `docs/specs/0069-knowledge-base-v1.md` — the `EPISODE_RULES` /
    `fireEpisodeRules` pipeline.
  - `docs/specs/0067-died-with-full-pocket.md` — the `price` half already
    banked, and the coverage-kill shape this spec's kill rule (ii) copies.
  - `docs/specs/0065-phase-linkage.md` — the placebo-window control and its
    lift methodology, reused below.
  - `docs/specs/0055-ownership-census-exclusion.md` — the shuffled-assignment
    control, reused below.
  - `docs/specs/0056-damage-type-enum-decode.md` — the referee-is-not-a-
    subset lesson.
  - `docs/DATA-VERDICTS.md` — §Controls, checked before either control below
    was chosen.
  - `.claude/rules/analysis-quality.md` — the insight ladder, the
    pre-registered-bar-and-control rule, «урок або мовчання», the
    calibrated-threshold obligation.
  - `docs/PRODUCT.md` §1 — the founder's own bar for what is worth paying
    for: a measured verdict the consensus disagrees with.

## Problem / why

All five members of `LessonSource` (`death-attribution`, `matchup-knowledge`,
`bracket-comparison`, `explicit-rule`, `episode-rule`) are single-signal. A
fact without its consequence is a stat; the consequence is the mechanism
(D-02). Today's report structurally cannot make the claim «this cost X and it
bought Y» — or «this cost X and it bought nothing» — because nothing in the
codebase joins a discrete cost to what it bought.

The sharpest instance is `laningDeaths`
(`packages/core/src/analysis/detectors.ts:226-301`), whose trigger is
`times.filter(t => phaseOf(t) === "laning")` with severity keyed on count
alone (`>= 3 ? "major" : "minor"`) and a focus of `laningDeaths <= 1`. It has
**zero inputs about consequence**. The founder's own critique, verbatim
(D-03): «хіба справедливий цей висновок? він би був справедливий, якщо я
помилився і намагаючись щось зробити просто так віддався, тоді так». His
worked example: playing position 4, he traded himself deliberately to secure
farm for the position 3. Today's report reads that as three early deaths and
prescribes dying less — the exact opposite of what happened. The
`laningDeaths <= 1` focus is actively harmful for a support: it teaches a
support not to trade.

This spec exists to make the route falsifiable before a single number from
it is measured — a pre-registered bar, an explicit kill rule, and at least
one control matched to the claim's failure shape, all authored in this
commit. Three of the four prior probe-first waves (SPEC-0064, 0065, 0066)
closed by killing their own route, and each could only do so honestly because
the rule that killed it was written down first.

## Scope

- **In scope:** the contract for a new `payoff` factor on `EpisodeFacts`
  (what the death's price bought, or failed to buy), the sixth
  `LessonSource` member `trade-outcome`, the bar/kill-rule/control this
  route's probe (Plan 03) and implementation (Plan 05) must satisfy, the
  precedence rule between `trade-outcome` and `death-attribution`, and the
  episode-class reading this source satisfies under ADR-0020 §9.
- **Out of scope (this spec only pre-registers; it does not measure or
  implement):** running the probe (Plan 03), writing the `EpisodeFacts.payoff`
  extraction and the `trade-outcome` union member (Plan 05), the knowledge-
  base rule that consumes `payoff` (Plan 07, on this Option-B branch — see
  §Episode-class reading below). No code under `packages/core` or `apps/api`
  changes in this plan. **0 vendor calls** — every field this spec names is
  already cached or already banked; nothing here requests a new one.

## Behaviour (the contract)

### The claim shape (D-02)

A fact without its consequence is a stat; the consequence is the mechanism.
`trade-outcome`'s lesson exists **only** when a discrete event that already
cost something (a death) is joined to what it bought or failed to buy. The
join has two halves:

- **`price`** — what the death cost. Already partially banked:
  `EpisodeFacts.price.goldLost` / `unfarmedGoldEstimate`
  (`packages/core/src/domain/episodeFacts.ts:149-165`, SPEC-0067's
  `m_iGoldLostToDeath` extraction) when `goldLostSteps` is present for that
  match. `goldLostSteps` reaches **28 of 3,170 matches (0.9%)** today
  (`01-01-SUMMARY.md`'s corrected table) — far too thin to carry the join
  alone, so `price` must also be computable from the vendor's own
  `stats.networthPerMinute` series (present on **1,979/3,170, 62.5%**) as a
  fallback: the drop in the victim's own per-minute net-worth growth rate
  across the death, over a window swept in the same pass that sweeps
  `PAYOFF_WINDOW_SECONDS` below. This fallback is itself a category-3
  calibrated threshold (`.claude/rules/analysis-quality.md`) and inherits
  that category's obligation — the probe reports the fire rate it produces
  and the rate the rejected window would have produced, same as
  `PAYOFF_WINDOW_SECONDS`.
- **`payoff`** — what the death bought (or failed to buy). Not banked
  anywhere today; this is the new factor D-09 requires. Computed from two
  already-cached vendor fields — `stats.killEvents` (did an ally on the
  victim's team secure a kill within the window following the death) and
  `stats.networthPerMinute` (did an ally's per-minute net-worth growth
  accelerate in the window following the death, relative to the equal-length
  window preceding it). Both fields are already selected by the existing
  match query and already sit in the Postgres cache (`matches.raw`) —
  reading them costs no new vendor call, only a mapping change at the zod
  boundary (currently dropped, per the `trade-outcome` row in
  `docs/ANALYSIS-ROUTES.md`).

### The first consumer and its acceptance test (D-03)

`laningDeaths` is the first consumer. The acceptance test is the founder's
own fairness test, verbatim: a `trade-outcome` verdict must be able to
separate a **deliberate** trade (the pos-4 example: died on purpose to buy
the pos-3 farm) from a **mistake** (a death that bought nothing). If the join
cannot make that separation, it changes nothing and this spec has no reason
to exist — which is exactly D-04's bar, stated operationally below.

### What the lesson says, and when it stays silent («урок або мовчання»)

Two episode outcomes, and a third that is silence:

1. **Traded** — `price` is high (the sweep below) AND `payoff` fires (an ally
   secured a kill, or an ally's networth growth accelerated, inside the
   window). The death is **excluded** from `laningDeaths`'s severity count —
   this is the direct fix for the founder's example. If rendered as its own
   insight at all, it is `kind: "observation"` (a fact stated with numbers,
   no prescription — the trade being correct is confirmation, not a lesson to
   change anything): «Смерть на MM:SS коштувала X золота, але за наступні
   {PAYOFF_WINDOW_SECONDS} с [союзник] здобув кілл / прискорив фарм на Δ
   золота/хв — розмін окупився.»
2. **Wasted** — `price` is high AND `payoff` does not fire (no ally kill, no
   ally acceleration, inside the window). This is the case that can carry
   `kind: "coaching"`, source `trade-outcome`: «Смерть на MM:SS коштувала X
   золота (Y хв простою), і жоден союзник не отримав відчутної вигоди за
   наступні {PAYOFF_WINDOW_SECONDS} с.» The action carries the number/window/
   trigger SPEC-0003 rule 2 requires: «наступного разу, коли ціна смерті ≥
   {PRICE_THRESHOLD}× медіани твого брекету на цій хвилині і жоден союзник не
   встигає скористатись відкритим вікном за {PAYOFF_WINDOW_SECONDS} с —
   відступай, а не приймай цей бій.» The mechanism is the trigger itself: a
   death this expensive with this measured absence of return is, by
   definition, a death without a return — the same class of fact SPEC-0067
   §C would have rendered as an observation, upgraded to coaching here
   because the join adds the WHY (nothing came of it) that price alone
   cannot state.
3. **Silent** — `price` is absent (no `goldLostSteps` step paired AND the
   `networthPerMinute` fallback could not compute, e.g. the series is missing
   for that match) OR `payoff` is absent (no `killEvents`/`networthPerMinute`
   data for any ally in the window). `EpisodeFacts.payoff` is then absent for
   that episode — never fabricated — and `laningDeaths` falls back to its
   **current** trade-blind logic for that specific death, unchanged. Missing
   data never manufactures a verdict, in either direction.

### Precedence: `trade-outcome` vs `death-attribution`

The research left this open (01-CONTEXT `code_context`, "Integration
Points"). Decided here, before the probe runs, because it changes what "the
join must beat its own best single ingredient" is measured against:

**`trade-outcome` and `death-attribution` do not compete for the same
death — they compose in sequence, and `trade-outcome` runs first.**

1. `laningDeaths` computes the laning-phase death list as it does today
   (`player.deathTimes` filtered by `phaseOf`), then **removes any death
   `EpisodeFacts.payoff` marks "traded"** before counting or setting
   severity. This is the mechanical fix for the founder's example: a
   deliberately traded death no longer counts toward "played without you".
2. For the **remaining** deaths (wasted, or unclassified because `payoff`
   was absent), the existing `ctx.attributedDeaths`-based
   `deathAttributionLesson` logic (see `deathAttribution.ts` lines 252-321
   in `packages/core/src/analysis/lessons/`) runs **unchanged** — it still
   explains WHY an unexplained death happened (a rotation, or a matchup
   card), which is a different mechanism than "was this death a trade".
3. **Where a single death could carry both a `trade-outcome` "wasted" lesson
   and a `death-attribution` lesson** (e.g. a rotation kill that also cost
   more than it bought), `trade-outcome`'s lesson **wins** for that specific
   death — it is the more specific and more direct explanation of the
   PRICE/PAYOFF shape that just fired, and rendering both would double-count
   one death across two `LessonSource` members. `death-attribution` remains
   authoritative for every death `trade-outcome` stays silent on.

This makes `trade-outcome` a per-death filter that runs first (removing
traded deaths from the count) and a per-death override on what remains
(taking precedence over `death-attribution` only when it actually fires);
`death-attribution` is never suppressed — it is only pre-empted on the one
death where a sharper, more specific mechanism was just measured.

### Episode-class reading (ADR-0020 §9, D-11) — Task 1's decision, recorded verbatim

**The founder's verbatim answer to Task 1's checkpoint:** `detector-plus-kb-rule`
(Option B). No condition or caveat was attached; the token is the whole of
his answer, recorded per `01-02-SUMMARY.md`.

**What this means for this section, and its provenance.** The choice above is
the founder's; the reasoning that follows is the orchestrator's own input
that preceded his ruling, **not his words** — recorded here with that
attribution held apart, per the plan's own instruction. The orchestrator's
input, for the record: the cost of being wrong is asymmetric — if
detector-only later turned out not to satisfy ADR-0020 §9 clause 2, Phase
5's GATE-01 would find the clause unmet after the phase had already closed,
which is the most expensive point to discover it; a knowledge-base rule with
no population to fire on is a bounded, pre-planned failure (`01-07-PLAN.md`
Task 3 names a fall-back), while an ambiguous ADR reading at the
external-contact gate is not bounded at all.

**Under Option B, this source satisfies ADR-0020 §9 clause 2 through BOTH
halves the clause names, literally:**

1. **"An episode verdict on measured tier-3 factors"** — the `payoff` factor
   (this spec, new) plus the existing `price` factor
   (`EpisodeFacts.price`, SPEC-0067/0068 lineage) are both measured,
   independently-optional factors on `EpisodeFacts`, in the same combination
   frame every other episode factor already uses. `laningDeaths` (a plain
   `Detector`, per D-10) is the first consumer and reads them directly — this
   is the detector half.
2. **"Plus a knowledge-base rule"** — one `EPISODE_RULES` entry (the literal
   `fireEpisodeRules`/`EpisodeRule` pipeline, in `episodeRules.ts` under
   `packages/core/src/analysis/lessons/`) consuming the same `payoff`
   factor, extending the closed `EpisodeRuleConditions` vocabulary to it.
   This is `01-07-PLAN.md`'s job (wave 6, `depends_on: [01-05]`), which runs
   on this branch because Option B was chosen.

**Rule id:** _(intentionally empty — a marker, not a guess. `01-07-PLAN.md`
fills this line with the shipped rule's `id` once it ships. A section that
already named an id nobody authored would be the invented-field defect in
prose form, applied to a rule instead of a replay field.)_

`docs/adr/0020-episodes-are-the-reports-center.md` is **not** amended by this
plan — the appended-note path is Option A's, and Option A was not chosen.

## Acceptance criteria (testable)

- [ ] `EpisodeFacts` gains a `payoff` factor (Plan 05) whose presence/absence
      follows the same independently-optional contract every other factor
      keeps — `partial` derives from it, never drifts from it.
- [ ] `LessonSource` gains `trade-outcome` as its sixth member, with
      `LESSON_SOURCES`'s runtime mirror updated in the same change (Plan 05).
- [ ] `laningDeaths` excludes "traded" deaths from its severity count and
      composes with `death-attribution` per the precedence rule above (Plan
      05); a fixture test exists for: (a) a traded death excluded from
      count, (b) a wasted death carrying `kind: "coaching"`, source
      `trade-outcome`, (c) a death where both sources could apply and
      `trade-outcome` wins, (d) missing `payoff` data falling back to
      today's behavior unchanged.
- [ ] One `EPISODE_RULES` entry consumes `payoff` (Plan 07, Option-B branch
      only), authored against the closed `EpisodeRuleConditions` vocabulary
      this spec extends.
- [ ] The bar, kill rule and control below are run by Plan 03 exactly as
      written here — no threshold in this spec is edited after Plan 03's
      probe produces its first number.
- [ ] The verdict (pass, coverage-kill, base-rate-kill, or bar-fail) is
      written into `docs/DATA-VERDICTS.md` and `docs/ANALYSIS-ROUTES.md` in
      the same commit as the probe report, pass or fail.

## Fair-play check

**Post-match only, and every ingredient is read from finished, banked
matches.** `price` reads `goldLostSteps` (a finished `.dem`'s own entity
state) or the cached `networthPerMinute` series of a completed match;
`payoff` reads `killEvents`/`networthPerMinute` of the same finished match.
Nothing here is fetched during a match, nothing consumes GSI, no game memory
is read, no process is injected, no input is automated, no game file is
touched. The probe (Plan 03) is an **operator CLI**, never a route — the
same discipline every prior probe in this phase keeps
(`apps/api/src/scripts/*.ts` behind `pnpm probe:*`, never an endpoint).

**No live or real-time-inferred form of this lesson is in scope, in any
branch, permanently.** The join reaches death events, kill events and
per-player net-worth series — none of it is vision/fog data, but the same
rule that governs the fog fields applies by the same logic: a version of
"this death bought something" delivered DURING a match would tell a player
something about the game's state they could not get by playing, which is
exactly the boundary `.claude/rules/fair-play.md` draws. Every reading of
`trade-outcome` in this spec, in `01-05-PLAN.md`, and in `01-07-PLAN.md` is
a finished-match report feature. The founder's own test applies cleanly:
any player can load their own replay after the game and see exactly what a
death cost and what happened in the seconds after it — nothing here reaches
past what Valve's own client already shows a player who goes looking.

## Data & dependencies

| field                            | store                                            | already cached / banked?                                                                 | new vendor call? |
| -------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------- | ---------------- |
| `stats.killEvents`               | STRATZ `matches.raw` (**cache**/**deep**)        | yes — 1,979/3,170 (62.5%), dropped at the zod boundary today (`docs/ANALYSIS-ROUTES.md`) | no               |
| `stats.networthPerMinute`        | STRATZ `matches.raw` (**cache**/**deep**)        | yes — 1,979/3,170 (62.5%), same boundary                                                 | no               |
| `goldLostSteps` (our own stream) | `match_replay_derived` (**derived**/**forward**) | yes — 28/3,170 (0.9%), SPEC-0067                                                         | no               |
| `match_episode_facts` row        | `match_episode_facts` (**derived**)              | yes — 1,126/3,170 present (SPEC-0068)                                                    | no               |

No replay (`.dem`) field is newly named by this spec — `payoff` is computed
entirely from already-cached STRATZ vendor fields, not a new Source 2
extraction, so it carries no `m_*`/`DOTA_COMBATLOG_*` claim for
`pnpm docs:field-audit` to check. The one replay field this spec cites,
`m_iGoldLostToDeath`, is already verified (SPEC-0067, 99.2%) and already
present in `docs/generated/replay-schema.json`.

**Core modules this spec's implementation (Plan 05) will touch:**
`packages/core/src/domain/episodeFacts.ts` (new `EpisodePayoffFactor`),
`packages/core/src/domain/report.ts:29-47` (`LessonSource` + mirror),
`packages/core/src/analysis/lessonGate.ts:100` (`validateReportLessonGate`
reads the mirror, needs no code change but must be re-run against the new
member), `packages/core/src/analysis/detectors.ts:222-301` (`laningDeaths`),
`packages/core/src/analysis/lessons/episodeRules.ts` (`EpisodeRuleConditions`
extension, Plan 07). **DB:** `match_episode_facts.episode_version` bumps
(SPEC-0068's re-bank contract) when Plan 05 lands; the GDPR export/delete
manifests must learn the new `payoff` column in the same wave (D-09's own
reversibility note).

## Verification protocol (required for any new insight source / detector)

### The bar and the kill rule, pre-registered

**The bar (D-04): the join must beat its own best single ingredient.**
Precisely, on the intersection population Plan 01 measured — the core join
of 702/3,170 (22.1%) corpus-wide, and **160/1,633 (9.8%) on the `account:`
cohort separately**, per the orchestrator's recommendation carried into this
spec (`01-01-SUMMARY.md`; 83.6% of the 702-match core population is public
games with no subject player, and `reportCandidates.ts:331` resolves the
subject as `steamAccountId === account`, so only `account:`-cohort matches
ever reach an actual report):

- **The single-ingredient candidates**, each computed independently on the
  same intersection: `S_price` (a "high-price" trigger on `price` alone —
  the SPEC-0067-shaped observation with no consequence attached), `S_payoff`
  (a "payoff-present" trigger on `payoff` alone — whether an ally benefited,
  with no cost attached).
- **The joint signal `S_joint`**: the price × payoff join this spec
  describes — "wasted" (price high, payoff absent) vs "traded" (price high,
  payoff present).
- **The external criterion `Y`**: whether the team's net-worth lead
  (`radiantNetworthLeads`, viewer-signed via `findNetworthSwing`'s existing
  convention — a field this codebase already trusts, and whose CENSUS
  survived SPEC-0065's kill even though that spec's own "flip window"
  direction did not) trends **up** over the `K` minutes following the death
  relative to the `K` minutes preceding it. `Y` is external to both
  ingredients: it is a TEAM-aggregate minute-indexed field, distinct from
  the per-player `killEvents`/`networthPerMinute` `payoff` reads.
- **The separation statistic**: a lift ratio, the same shape SPEC-0053,
  SPEC-0065 and SPEC-0066 already use and the codebase already trusts —
  `lift(trigger) = rate(Y | trigger fires) / rate(Y | population)`, computed
  once for each of `S_price`, `S_payoff`, `S_joint`.
- **The comparator, stated as a symbol.** The margin is called `delta`
  below (rendered `Δ` in prose); its definition and pass condition are fixed
  as:

  ```
  delta = lift(S_joint) - max(lift(S_price), lift(S_payoff))
  PASS iff delta >= MIN_LIFT_MARGIN, where MIN_LIFT_MARGIN = 0.20
  ```

- **The tie rule, stated for the exact-equality case and one step either
  side.** The comparator is inclusive (`>=`, not `>`): at exactly
  `delta = 0.20` (rounded to the one-decimal-place display precision the
  rounding contract below fixes) the bar **PASSES** — deliberately, so the
  bar is never missed by an unmeasurable, sub-display-precision amount. One
  step below, `delta = 0.10`: **FAILS**, kill rule (i) fires. One step
  above, `delta = 0.30`: **PASSES**, and the margin is printed alongside the
  pass as evidence the bar was not merely scraped.
- **The minimum separation, justified from the denominator Plan 01
  produced.** `MIN_LIFT_MARGIN = 0.20` is proposed — not asserted — against
  the `account:` cohort's 160-match core join, the population that actually
  reaches a report. With a per-cell floor of `n ≥ 100` (the same floor
  `DUEL_MIN_SAMPLE` and SPEC-0067 §B.2 already use in this codebase), a
  two-proportion comparison at `n ≈ 100` per side carries roughly ±10-12
  percentage points of sampling noise at conventional confidence. A required
  20-point margin between the joint lift and the best single-ingredient lift
  is therefore close to double that noise band — deliberately conservative,
  given how thin the `account:` population is (barely 1.6× the per-cell
  floor) and given this codebase's own recent history: SPEC-0065 measured a
  1.28× lift against a 1.5× bar and its placebo reproduced 1.30× — a margin
  smaller than 0.20 turned out to be pure noise on a population of
  comparable order of magnitude. **This exact number is what Task 3 asks the
  founder to bless or correct** — it is Claude's proposal, not a settled
  fact, and the founder's answer to "what would make this bar impossible to
  fail" is recorded against it.

**The rounding and display contract.** Every rate in this spec, in the probe
report, and in any Done entry is computed from an **integer numerator and
denominator** — the counts are the authority. The percentage is **display
only**, rendered at one decimal place, matching `pct()` in
`apps/api/src/scripts/reportCandidates.ts` (`((n / of) * 100).toFixed(1)`).
**No rate is ever quoted without its raw count pair** — "702/3,170 (22.1%)",
never "22.1%" alone. Where a comparison of two rates decides any part of the
bar (the `delta` comparator above, the bar sweep, the kill rules), the comparison
is made on the underlying counts before rounding, never on two already-
rounded percentages subtracted from each other.

**The base rate (D-06), named before the trigger is allowed to mean
anything.** Before `S_joint`'s "wasted" trigger is read as informative, the
probe reports its fire rate — the share of laning-phase (or, secondarily,
all episode-bearing) deaths in the intersection population it fires on — as
a raw count pair, against the SAME population's base rate of qualifying
deaths. The named trap: «died while disabled» measured **69.7%** and was
dead as a claim precisely because the base rate IS the game
(`docs/ANALYSIS-ROUTES.md`, "Modifier presence" killed row). If the "wasted"
trigger fires on **more than half** of laning-phase deaths in the
intersection population, that is presumptive evidence it is measuring the
base rate of dying, not a meaningful subset — and kill rule (iii) below
fires regardless of whether the marginal-contribution bar above passes.

**The bar sweep, committed before any number exists.** `PRICE_THRESHOLD`
("expensive") is swept at **1.25× / 1.5× / 2.0×** the same-population,
same-minute median (the SPEC-0067 §B.2 convention, reused rather than
re-invented), with **1.5×** as the voting value. `PAYOFF_WINDOW_SECONDS` is
swept at **30 / 60 / 90 / 120** seconds following the death, with **60 s**
as the voting value — the same order of magnitude as the shipped grace
period `GIFTED_CONVERSION_GRACE_SECONDS` (`giftedSpace.ts`) and the
SPEC-0066 killing-window convention, both already calibrated in this
codebase. The probe report states the fire rate each
swept value produces, per `.claude/rules/analysis-quality.md`'s category-3
obligation: a threshold whose comment cannot say what rate it produces and
what rate the rejected value produced is a guess wearing a number.

**The kill rule — three ways this route closes, each checked before the
next, and each reported as itself, not folded into "it failed".**

- **(i) Marginal-contribution fail.** `delta < MIN_LIFT_MARGIN` on the
  `account:`-cohort read (primary) — the join is decoration, the strongest
  single ingredient already explains what the join claims to add. Recorded
  as **killed** in `docs/ANALYSIS-ROUTES.md`, with `S_price`'s and
  `S_payoff`'s own lifts printed so the reader can see which single
  ingredient would have sufficed.
- **(ii) Coverage kill (D-13, the SPEC-0067 §B.2 shape).** If the
  `account:`-cohort population cannot produce `n ≥ 100` in **both** the
  "`S_joint` fires" and "`S_joint` does not fire" buckets simultaneously —
  and the corpus-wide 702-match population also cannot — the comparison
  cannot be run at all. Recorded as **coverage**, not as truth, exactly the
  distinction SPEC-0067 §B.2 kill rule (ii) drew: this is a fact about what
  is on disk/in cache today, and the only licensed follow-up is more
  coverage, never a lower `n` floor.
- **(iii) Base-rate kill (D-06).** If the "wasted" trigger's fire rate
  exceeds 50% of qualifying deaths in the intersection population — even if
  `delta >= 0.20` — the route is killed on the base-rate trap, because a
  trigger that fires on a majority of deaths cannot be the "unambiguous"
  conservative trigger `.claude/rules/analysis-quality.md` requires,
  whatever its measured lift. This check runs **before** (i) is read as a
  pass — a `delta >= 0.20` pass on a >50%-firing trigger is not a pass, it
  is (iii).

**Kill rules are checked in order (ii) → (iii) → (i).** Coverage is
checked first because a comparison that cannot run has nothing to report on;
base rate is checked second because a comparison that CAN run but is
measuring the wrong thing should not be dignified with a marginal-
contribution verdict.

### At least one control, matched to the claim's failure shape

`trade-outcome` is fundamentally a **join** — price and payoff, paired on
the same episode. Per `docs/DATA-VERDICTS.md` §Controls, checked before
either reusable control below was chosen:

- **Primary control: SHUFFLED/SWAPPED ASSIGNMENT (SPEC-0055's shape).** The
  join's specific risk is that it "scores high by construction" — if `price`
  and `payoff` are both driven by some common cause (match duration, hero
  power spike, bracket) rather than by any real relationship between THIS
  death's cost and THIS death's payoff, then pairing a random episode's
  `price` with a DIFFERENT random episode's `payoff` (shuffled within the
  same match, seed fixed and stated in the probe report) would score nearly
  as well as the real pairing. This is exactly SPEC-0055's failure shape —
  its shuffled control reproduced the real run to the unit (100.0% against
  an 80% ceiling) and that reproduction was the kill. Chosen as PRIMARY
  because the join, not a window, is this route's central construction.
- **Secondary control: PLACEBO WINDOW (SPEC-0065's shape), on `payoff`'s
  window specifically.** `payoff` is itself window-shaped — it reads
  `PAYOFF_WINDOW_SECONDS` after the death — which carries the separate risk
  SPEC-0065 named: "we localised something that is really just how often
  something happens in this game overall". The placebo re-runs `payoff`'s
  computation over a window of the SAME length placed at a random offset
  elsewhere in the same match (SPEC-0065's exact seeding convention,
  `20260813`-shaped, restated with a fresh seed stated in the probe report).
  If the placebo's `payoff`-fire rate approaches the real window's, `payoff`
  is measuring "how often good things happen to this team in this game",
  not "what this specific death bought".
- **Both run**, per 01-CONTEXT's own instruction ("if both failure shapes
  are live, run both") — the join risk and the window risk are both live
  here, and they are independent failure modes: a join could pass the
  shuffle control while its window still fails the placebo, or vice versa.
  **Either control failing is sufficient to kill the route** — passing one
  and failing the other is not a partial credit, it is kill rule (i) with
  the failing control's number printed as the reason.

### The referee is not a subset

**Population under test**: every episode in the core-join population (Plan
01's 702/685-match figures, restricted further to episodes carrying BOTH a
computable `price` signal and a computable `payoff` signal).

**Referee population** (the denominator `rate(Y | population)` in the lift
statistic above): the SAME core-join population's complement — episodes
where the trigger under test does NOT fire — drawn from the identical
intersection, never a pre-filtered "clean" slice. Concretely: the referee
must **not** be restricted to only the 28 matches carrying `goldLostSteps`
(the SPEC-0056 referee-2 shape — a subset that excludes exactly the
majority, 674 of 702 matches, of the population the claim is about) merely
because that subset's `price` signal is the more precisely measured one.
Every episode whose `price` was reconstructed from the `networthPerMinute`
fallback stays in both the tested and the referee population on equal
footing with the `goldLostSteps`-priced ones. The probe report states both
populations' sizes side by side and asserts, in prose, that neither is
nested inside the other.

### The verdict lands in the docs

Committed, in this spec: the outcome — pass, kill rule (i), (ii), or (iii),
or a mixed result where the corpus-wide read passes while the `account:`-
cohort read fails coverage — is written into `docs/DATA-VERDICTS.md` (a new
row under Verified or Corpses, matching whichever it is) and
`docs/ANALYSIS-ROUTES.md` (the `trade-outcome` row's status cell) **in the
same commit as Plan 03's probe report**, pass or fail. No verdict is ever
recorded in one document and left stale in the other.

## Non-goals / future

- **Running the probe.** This spec pre-registers; Plan 03 measures. No number
  from this route's own data appears anywhere above, and none may be added
  to this file after Plan 03's first commit — a bar edited after the numbers
  exist is not a bar (the standing prohibition this plan's `must_haves`
  states explicitly).
- **The `EPISODE_RULES` entry's exact conditions and wording.** Named as
  `01-07-PLAN.md`'s job, on the Option-B branch. This spec fixes the
  contract (`payoff` as a factor, `trade-outcome` as the union member, the
  bar the rule's own validation must clear if it makes a statistical claim);
  it does not author the rule.
- **Any prescription phrased without a number, window, or trigger.** Every
  `kind: "coaching"` sentence this spec licenses names
  `PAYOFF_WINDOW_SECONDS` and `PRICE_THRESHOLD` explicitly — a future
  implementation that softens either into "play more carefully" is a
  regression against this spec, not a stylistic choice.
- **Any coaching claim on the "traded" (good-trade) branch.** §Behaviour
  above deliberately keeps that branch at `kind: "observation"` — confirming
  a trade was fair is not, by itself, a mechanism to teach; upgrading it
  would need its own control, and is explicitly deferred.
- **The second swing (level investment / talents).** Named in `01-CONTEXT.md`
  D-07 as the pre-authorised fallback if `trade-outcome` dies on its own
  bar. Out of scope for this spec regardless of outcome.
