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
  `stats.networthPerMinute` series (present on **1,979/3,170, 62.4%** —
  corrected from an earlier 62.5%, which was `laneReport`'s own rounding
  of 1,980/3,170 misapplied to this series' 1,979) as a fallback.
  **`networthPerMinute[t]` is a per-player net-worth LEVEL at minute `t`,
  not itself a growth rate** — verified against
  `docs/specs/0032-story-claim-engagement.md:493-502` (1,793/1,793 matches
  read as levels, 0 as increments) before writing this sentence, per this
  codebase's own recorded failure mode of reading a field as its name
  suggests. `price`'s fallback DIFFERENCES this level series across the
  window — the victim's own `nw` at the window's end minus its start — a
  window swept in the same pass that sweeps `PAYOFF_WINDOW_SECONDS` below.
  This fallback is itself a category-3 calibrated threshold
  (`.claude/rules/analysis-quality.md`) and inherits that category's
  obligation — the probe reports the fire rate it produces and the rate
  the rejected window would have produced, same as `PAYOFF_WINDOW_SECONDS`.
- **`payoff`** — what the death bought (or failed to buy). Not banked
  anywhere today; this is the new factor D-09 requires. Computed from two
  already-cached vendor fields — `stats.killEvents` (did an ally on the
  victim's team secure a kill within the window following the death) and
  `stats.networthPerMinute` (did an ally's own `nw` LEVEL rise faster in
  the window following the death than in the equal-length window
  preceding it — a DIFFERENCE of levels, never `nw[t]` read alone as a
  rate). Both fields are already selected by the existing match query and
  already sit in the Postgres cache (`matches.raw`) — reading them costs no
  new vendor call, only a mapping change at the zod boundary (currently
  dropped, per the `trade-outcome` row in `docs/ANALYSIS-ROUTES.md`).
  **The universal +1 index offset between this series and
  `radiantNetworthLeads`** (`nw[t] ↔ leads[t + 1]`, 1,793/1,793,
  `0032:498-500`) no longer bears on `Y` — the referee fix below retires
  `radiantNetworthLeads` from this spec entirely — but it stays a recorded
  fact for Plan 05's implementation: `price` and `payoff` both read
  `networthPerMinute` and never mix it with `radiantNetworthLeads`, so the
  offset cannot silently misalign this route's own two ingredients against
  each other. Named here so the next reader who reaches for
  `radiantNetworthLeads` for any other purpose does not rediscover the
  offset the hard way.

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

**Under Option B, this source engages ADR-0020 §9 clause 2's full text —
not "BOTH halves" as an earlier draft of this section claimed. The clause
names THREE parts, not two**
(`docs/adr/0020-episodes-are-the-reports-center.md:83-86`): "an episode
verdict on measured tier-3 factors" **plus** "a knowledge-base rule"
**reaching readers on forward-covered reports**. The earlier draft
satisfied the first two and silently dropped the third:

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
3. **"Reaching readers on forward-covered reports"** — the part this spec
   cannot satisfy by writing a factor and a rule alone, and the part the
   parked deploy and the thin `account:`-cohort population (160 of 702
   core-join matches, `01-01-SUMMARY.md`) make hardest: a rule that fires
   needs a REPORT to fire on, and the population that ever reaches one is
   exactly the population this spec's own bar is measured against. Not
   resolved here — named as the open third part rather than silently
   assumed satisfied, so Phase 5's GATE-01 re-measurement of this clause
   finds an honest gap instead of a claim that assumed it away.

**Rule id:** recorded under `## Rule id` at the end of §Verification
protocol below, not here — `01-07-PLAN.md:29` requires everything Plan 07
writes into this file to sit below §Verification protocol, while
`01-07-PLAN.md:28` requires it to fill this marker; the two could not both
be satisfied with the marker in its original position above §Verification
protocol, so this amendment relocates the marker rather than leaving Plan
07 to resolve a contradiction its own plan file already names.

`docs/adr/0020-episodes-are-the-reports-center.md` is **not** amended by this
plan — the appended-note path is Option A's, and Option A was not chosen.

## Acceptance criteria (testable)

**Criteria 1-4 below are licensed _only if_ Plan 03's probe (§Verification
protocol below) returns a PASS** — the same "Licensed only if …" gate
SPEC-0067 §C already uses for its own conditional insight
(`0067:283-284`). Before this amendment these four checkboxes were
unconditional, so shipping them after a kill would satisfy the letter of
this spec while contradicting its whole purpose. **On any kill — rule (i),
(ii), (iii), (iv), or (v) — nothing ships, in any form, including `kind:
"observation"` and including the traded-death `laningDeaths` exclusion
presented as a correctness fix.** A demotion from `kind: "coaching"` to
`kind: "observation"` after a kill is this kill with a softer word, not a
lesser version of the feature — the join itself, not only its coaching
claim, is what the kill rules test.

- [ ] **(Licensed only on PASS.)** `EpisodeFacts` gains a `payoff` factor
      (Plan 05) whose presence/absence follows the same
      independently-optional contract every other factor keeps — `partial`
      derives from it, never drifts from it.
- [ ] **(Licensed only on PASS.)** `LessonSource` gains `trade-outcome` as
      its sixth member, with `LESSON_SOURCES`'s runtime mirror updated in
      the same change (Plan 05).
- [ ] **(Licensed only on PASS.)** `laningDeaths` excludes "traded" deaths
      from its severity count and composes with `death-attribution` per the
      precedence rule above (Plan 05); a fixture test exists for: (a) a
      traded death excluded from count, (b) a wasted death carrying source
      `trade-outcome` and `kind: "coaching"`, (c) a death where both
      sources could apply and `trade-outcome` wins, (d) missing `payoff`
      data falling back to today's behavior unchanged.
- [ ] **(Licensed only on PASS.)** One `EPISODE_RULES` entry consumes
      `payoff` (Plan 07, Option-B branch only), authored against the closed
      `EpisodeRuleConditions` vocabulary this spec extends.
- [ ] The bar, kill rule and control below are run by Plan 03 exactly as
      written here — no threshold in this spec is edited after Plan 03's
      probe produces its first number.
- [ ] **Plan 03 runs coverage (kill rule (ii)) and the power gate (kill
      rule (v)) as their own standalone step, before computing a single
      lift.** That step's output is `n1`, `n2` (the two bucket sizes),
      `rate(Y | population)` with its raw count pair, `MDE_pp` and
      `MDE_lift` at those actual bucket sizes, and the coverage/power
      verdict — nothing conditional on whether `S_joint`, `S_price`, or
      `S_payoff` fires. If either kill rule fires at this step, Plan 03
      stops there: no lift is computed and no signal number from this
      route is ever produced.
- [ ] The verdict (pass, kill rule (i), (ii), (iii), (iv), or (v)) is
      written into `docs/DATA-VERDICTS.md` and `docs/ANALYSIS-ROUTES.md`
      in the same commit as the probe report, pass or fail.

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
| `stats.killEvents`               | STRATZ `matches.raw` (**cache**/**deep**)        | yes — 1,979/3,170 (62.4%), dropped at the zod boundary today (`docs/ANALYSIS-ROUTES.md`) | no               |
| `stats.networthPerMinute`        | STRATZ `matches.raw` (**cache**/**deep**)        | yes — 1,979/3,170 (62.4%), same boundary                                                 | no               |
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
spec (`01-01-SUMMARY.md`; **77.2% (542/702)** of the core population is
public games with no subject player — corrected by this amendment from an
earlier **83.6% (941/1,126)**, a figure computed before the LAX-mode
`jsonb_path_exists` fix superseded the 1,126-match pass it was measured
against; `docs/ANALYSIS-ROUTES.md`'s own `trade-outcome` row already
carries the corrected 542/702 split, and this spec did not — and
`reportCandidates.ts:331` resolves the subject as `steamAccountId ===
account`, so only `account:`-cohort matches ever reach an actual report):

- **The single-ingredient candidates**, each computed independently on the
  same intersection: `S_price` (a "high-price" trigger on `price` alone —
  the SPEC-0067-shaped observation with no consequence attached), `S_payoff`
  (a "payoff-present" trigger on `payoff` alone — whether an ally benefited,
  with no cost attached).
- **The joint signal `S_joint`**, named as ONE binary predicate rather than
  the contrast an earlier draft of this bullet described — the lift ratio
  below is defined over one predicate, and leaving `S_joint` as "wasted vs
  traded" let Plan 03's author pick whichever branch had the better numbers
  once they existed. **`S_joint` is the "wasted" predicate: price high
  (the sweep below) AND `payoff` does not fire.** This is the only branch
  §Behaviour licenses to carry `kind: "coaching"` (lines 158-171 above); the
  "traded" branch stays `kind: "observation"` by this spec's own
  §Non-goals ("Any coaching claim on the 'traded' … branch" is explicitly
  deferred), so it is not a candidate for the bar this section exists to
  clear — the bar tests whether the CLAIM this route intends to ship (a
  wasted trade predicts a worse team outcome) beats its own ingredients,
  not whether the join is informative in general.
- **The external criterion `Y`.** The independence claim previously written
  here — that `radiantNetworthLeads` "is external to both ingredients …
  distinct from the per-player `killEvents`/`networthPerMinute` `payoff`
  reads" — **is false, and this repo already measured it false.**
  Verbatim, `packages/core/src/domain/match.ts:144-148`:

  > "The per-player `networthPerMinute` series is a SECOND view of the same
  > number and is deliberately not mapped: the two agree bit for bit on
  > 1,792 of 1,793 matches and cover the same rows, so mapping both would be
  > two sources for one feature (SPEC-0042 constraint (a))."

  Same finding at `packages/dota-client/src/stratz/map.ts:229-235`. `Y` as
  originally defined (`radiantNetworthLeads` trending up around the death)
  is arithmetically downstream of the exact `networthPerMinute` series
  `payoff` reads: an ally's `nw` accelerating (a `payoff` fire) is a
  positive summand of a net-worth lead trending toward the death's team;
  the `price` fallback's `nw` drop is a negative summand of the same lead.
  **`delta` would have been decided by an accounting identity before the
  probe ran** — SPEC-0056's "referee is not a subset" failure, one level
  up: not a subset of rows, a subset of ARITHMETIC.

  **The test a replacement must pass: it shares no summand with either
  ingredient.** Two candidates were measured (0 vendor calls, orchestrator
  pass, type-safe predicates) against that test:

  - **`towerDeaths`** — 1,980/3,170 non-empty arrays (the same deep-parse
    population `laneReport` covers), median 25 towers/match. Shares no
    summand with `killEvents`/`networthPerMinute`. But **only 638 of 1,980
    (32.2%) matches have any tower falling before 600 s at all**, and the
    median FIRST tower falls at 664 s (11:04, p10 466 s) — well after the
    laning-phase window `trade-outcome`'s first consumer (`laningDeaths`)
    fires on. A referee that has essentially not happened yet for the
    population under test is not usable at this granularity, whatever its
    independence.
  - **`didRadiantWin`** — 3,170/3,170, universal, shares no summand with
    either ingredient (the match's terminal result, not a windowed
    economic series). But it is coarse to the point of near-irrelevance for
    a single laning-phase death: one early trade is a small fraction of a
    ~40-minute game's variance, and a `K`-minute windowed "trend" has no
    meaning against one terminal boolean.

  **Neither candidate is both clean and usable at the `K`-minute-windowed
  granularity this bullet originally proposed — that is a structural
  finding about this route, stated plainly rather than patched over with an
  invented third field.** It forces a change of unit, not a kill: `Y`
  becomes the coarser, match-terminal statistic — **whether the death's own
  team (not Radiant specifically) ultimately wins the match**:
  `Y = (didRadiantWin === isDeathTeamRadiant)`. The windowed `K` this
  bullet used to reference twice with no value, no voting value and no
  sweep (an earlier defect in this same section) is **retired along with
  the windowed definition it belonged to** — there is no window left to
  give it a value for. The lift formula below is unchanged in SHAPE —
  SPEC-0053/0065/0066's own comparator — only in what `Y` measures.

  **This is a materially weaker referee than the one the bar's own
  noise-band justification below was written against**: a windowed
  net-worth trend responds within minutes of the death, while a match's
  eventual winner is a function of everything that happens after it too.
  Plan 03 reports `Y`'s own base rate and the resulting lift alongside the
  bar's pass/fail for exactly this reason — a marginal pass against a
  near-50%-base-rate, low-power referee carries less weight than the same
  number would against a tighter one, and that tradeoff is the founder's
  own read to make on the actual number, not a threshold this amendment
  presumes to set.

- **The separation statistic**: a lift ratio, the same shape SPEC-0053,
  SPEC-0065 and SPEC-0066 already use and the codebase already trusts —
  `lift(trigger) = rate(Y | trigger fires) / rate(Y | population)`, computed
  once for each of `S_price`, `S_payoff`, `S_joint`.
- **The comparator, stated as a symbol.** The margin is called `delta`
  below (rendered `Δ` in prose); its definition and pass condition are fixed
  as:

  ```
  delta = lift(S_joint) - max(lift(S_price), lift(S_payoff))
  PASS iff delta >= MIN_LIFT_MARGIN, where MIN_LIFT_MARGIN = 0.10 (re-derived below)
  ```

- **The tie rule, stated for the exact-equality case and one step either
  side.** The comparator is inclusive (`>=`, not `>`): at exactly
  `delta = 0.10` (`MIN_LIFT_MARGIN`, re-derived below; rounded to the
  one-decimal-place display precision the rounding contract below fixes)
  the bar **PASSES** — deliberately, so the bar is never missed by an
  unmeasurable, sub-display-precision amount. One step below, `delta =
0.00`: **FAILS**, kill rule (i) fires. One step above, `delta = 0.20`:
  **PASSES**, and the margin is printed alongside the pass as evidence the
  bar was not merely scraped.
- **`n`'s unit, stated before it is used anywhere else in this spec.** `n`
  is a DEATH/EPISODE count in a bucket, never a match count — the same unit
  `DUEL_MIN_SAMPLE` and SPEC-0067 §B.2 already use (`0067:264-265`, "100
  deaths per (bracket × bucket) cell"). An earlier draft of this paragraph
  imported that floor's NUMBER while silently reading it as MATCHES
  ("barely 1.6× the per-cell floor" = 160 matches / 100) — this amendment
  corrects the unit rather than inheriting the error.
- **What the population looks like, on the corrected unit.** Measured on
  the banked corpus (0 vendor calls, orchestrator pass): the `account:`
  cohort carries **185 episode-bearing matches, 17,096 episodes, 3,219
  laning-phase (< 600 s) episodes across all ten players** in those
  matches. A price-high PROXY (`price.unfarmedGoldEstimate` against the
  same-minute median — NOT `S_joint`, which additionally requires `payoff`
  absent, so this is a proxy on ONE ingredient, not the join) fires on 996
  of 3,219 at 1.25×, **596 (18.5%) at the voting 1.5×**, 113 (3.5%) at
  2.0×, over ALL TEN PLAYERS. Only the subject's own deaths ever reach a
  report (`reportCandidates.ts:331`), and the subject occupies roughly one
  slot of ten, so the population this bar is actually read against is on
  the order of **~370 subject-only laning deaths**, not 3,219. Scaling the
  proxy rate to subject-only gives roughly **50-60 fires** — reported as a
  PROXY, not a measurement of `S_joint`, because it used
  `unfarmedGoldEstimate` (not this spec's `price` definition), all ten
  players (not subject-restricted), and the 185-match set (not the
  economic-ingredient-restricted core join). Plan 03 computes the real
  number; this proxy exists only to state the coverage band honestly
  before that number exists.
- **The admissible fire-rate band.** With `n ≥ 100` DEATHS required on
  BOTH the "`S_joint` fires" and "`S_joint` does not fire" buckets, and a
  subject-only universe on the order of ~370 laning episodes, the "fires"
  bucket must sit between roughly **27% (100/370) and 73% (270/370)** of
  that universe for both buckets to clear the floor at all — and kill rule
  (iii)'s 50% base-rate cap independently forbids anything above half.
  **The two constraints together leave an admissible band of roughly
  27-50%.** The proxy figure above (18.5%, on price alone, over all ten
  players) sits BELOW that band, which is exactly why it is reported as a
  proxy rather than read as a verdict: it under-counts the subject-only,
  join-restricted population this bar is actually about. Whether a `delta`
  computed anywhere in this band could ever be told apart from noise at
  the bar below is a separate question, answered by the power gate —
  checked as kill rule (v), before any lift is computed.
- **The minimum separation — re-derived from an effect worth teaching, not
  from a noise band (second amendment, 2026-08-21).** The prior text here
  set `MIN_LIFT_MARGIN` from a SAMPLING-NOISE figure while stating the
  comparison in PERCENTAGE-POINT units and treating it as already a
  lift-ratio-unit quantity — a units conflation, not a judgement call.
  `delta` is a difference of two dimensionless ratios
  (`lift = rate(Y|trigger) / rate(Y|population)`), never itself a
  percentage-point quantity. The conversion between the two units is
  exact, not approximate — shown here rather than asserted:

  ```
  delta = lift(S_joint) - max(lift(S_price), lift(S_payoff))
  delta * rate(Y|pop) = rate(Y|S_joint) - max(rate(Y|S_price), rate(Y|S_payoff))
  ```

  i.e. **`Δ percentage points = MIN_LIFT_MARGIN × rate(Y | population)`** —
  a `MIN_LIFT_MARGIN` of `0.20` does not mean "20 percentage points of
  sampling noise cleared"; it means a raw win-rate gap of
  `0.20 × rate(Y | population)` between the joint trigger's conditional
  win rate and its best single ingredient's.

  **The base rates this conversion needs** (orchestrator pass, 0 vendor
  calls, no trigger involved — population facts only, so no signal leak),
  measured 2026-08-21 on `Y = (didRadiantWin === isDeathTeamRadiant)`
  against the core join: `account:` **76/159 (47.8%)**, `public:`
  **281/526 (53.4%)**, `high-mmr` 0/0. `Y` is close to a coin flip on the
  cohort that actually reaches a report — unsurprising for a
  match-terminal referee applied to one laning-phase death among many
  events across a 40-minute match.

  **At the `account:` cohort's 47.8%, the superseded `MIN_LIFT_MARGIN =
0.20` converts to a required raw margin of `0.20 × 0.478 ≈ 9.6`
  percentage points — not the ±10-12-point noise band the superseded text
  compared it against, and BELOW the corrected ±13.9-point 95%
  sampling-noise half-width at `n = 100` per side
  (`SE = sqrt(0.05² + 0.05²) ≈ 7.1` pp, `1.96 × SE ≈ 13.9` pp). The
  superseded claim — "close to double that noise band" — had the
  relationship backwards: the margin sat BELOW the noise band, not above
  it. A marginal pass at the superseded bar would have been
  indistinguishable from noise, which is exactly how SPEC-0065 died (real
  lift 1.28×, placebo 1.30×). This paragraph does not re-derive the bar
  from that noise figure either — that is the mistake being fixed, not a
  mistake to repeat with a different number attached. The noise question
  is answered separately, below, by the power gate: a bar states what is
  worth teaching; power states whether this population could ever tell it
  apart from noise.**

  **Re-derived from what's worth teaching.** Once converted, `delta` is
  the INCREMENTAL raw win-rate contribution of the JOIN over its own best
  single ingredient — `rate(Y|S_joint) − max(rate(Y|S_price),
rate(Y|S_payoff))` — not a raw effect against the whole population. A
  join whose incremental value is too small isn't worth teaching as its
  OWN mechanism: price alone or payoff alone would already say almost as
  much, which is exactly the D-04 bar this section opens with ("the join
  must beat its own best single ingredient"). **Proposed: the smallest
  incremental win-rate contribution worth telling a player about is 5
  percentage points** — large enough that "this joint pattern moved your
  odds five points further than either half alone" is new information,
  and small enough to be a plausible contribution from ONE early-game
  trade to a match's terminal outcome (the same "small fraction of
  variance" the referee-fix section above already grants a windowed
  metric, let alone a match-terminal one). No established in-repo anchor
  exists for "incremental win-rate points worth teaching" — this is the
  first route built on a match-terminal referee, so this is a domain
  judgement call, stated as such rather than dressed as a statistical
  derivation.

  Converted: `MIN_LIFT_MARGIN = 0.05 / 0.478 ≈ 0.105`, **proposed at
  `0.10`** (rounded to the same two-decimal display convention `0.20`
  used). **This exact number, like the superseded one, is what Task 3
  asks the founder to bless or correct** — it is Claude's proposal, not a
  settled fact, derived from teaching-worth and never from the noise band
  the superseded draft leaned on. Whether `0.10` is even achievable given
  this population's actual bucket sizes is the power gate's question, not
  this bullet's — see below.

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

**The sweep is a `delta` sweep, not only a fire-rate log.** SPEC-0053's
three triggers each cleared their own bar and were killed by their own
sweep — LIFT went negative at every swept bar (`0053:320-332`: ① −6.9…
−30.3 pp, ② −6.2…−10.5 pp, ③ −1.3…+0.3…−4.4 pp) — which a fire-rate-only
sweep obligation (the paragraph above) would never have caught, because a
fire rate says nothing about whether the join beats its ingredients.
`delta` is therefore recomputed at **every** swept `PRICE_THRESHOLD` and
`PAYOFF_WINDOW_SECONDS` value, not only the voting pair. PASS requires
**all** of:

1. `delta >= MIN_LIFT_MARGIN` at the voting pair (1.5× / 60 s) — unchanged.
2. `delta > 0` at **≥ 2 of the 3** swept `PRICE_THRESHOLD` values.
3. `delta > 0` at **≥ 3 of the 4** swept `PAYOFF_WINDOW_SECONDS` values.

A pass at the voting value whose neighbours go negative is **kill rule
(i)**, not a near miss reported alongside a pass — SPEC-0065 already wrote
this shape for its own tercile check (`0065:219`, "the lift keeps the same
sign in ≥ 2 of the 3 duration terciles") and 0079 dropped it when it
copied 0065's control instead of its sweep discipline.

**Two more arms, on top of the sweep — the ones SPEC-0053 actually died
on.** SPEC-0053's trigger ③ (Dispel) SURVIVED its own bar sweep (+0.3 pp
at one swept value, `0053:325`) and was only killed by matching on the
thing a bar sweep cannot see — the trigger stopped separating once HERO
was held constant (`0053:332-339`, −1.2 pp, positive on 23 of 47, "a coin
flip"). `duration` and `hero` are each named exactly once in this spec
before this amendment (inside the shuffle control's worry list below) and
never run as an arm — closed here:

4. `delta > 0` in **≥ 2 of 3 terciles of the death's own game-minute**
   (WHEN in the game the death happened, not how long the match ran).
5. `delta > 0` in **≥ 2 of 3 terciles of match duration**.
6. `delta` reported (not gated — two cells cannot support a "2 of 3" rule)
   within **coarse role** (core / support, this codebase's existing
   classification) — SPEC-0053's own hero-match arm, scaled to a cell this
   population can fill. A same-sign result on both cells is expected; an
   opposite-sign "coin flip" (SPEC-0053's own outcome for its hero arm) is
   printed as a caveat on any pass, not silently absorbed into it.

Conditions 4 and 5 are part of kill rule (i)'s pass condition, alongside
conditions 1-3 above — a `delta` sign that only holds in one tercile or one
threshold is the shape that already burned this codebase once (SPEC-0053).
Condition 6 is reported, not gating, and is read alongside the verdict.
Cells under the `n ≥ 100`-DEATHS floor (stated above) are **printed and
not read**, the same ambiguity-ledger discipline SPEC-0053 used for its
own thin cells.

### The power gate — computed before any lift, pre-registered here

**The bar above (`MIN_LIFT_MARGIN`) names the smallest effect worth
teaching. This subsection asks a different, prior question: given the
bucket sizes this population can actually produce, could ANY value of
`delta` this population might return ever be told apart from sampling
noise at that effect size?** Confusing the two questions is exactly the
defect the re-derivation above fixes — the noise band belongs here, as a
DESIGN check that runs before a single lift is computed on real trigger
data, never as the bar's own justification.

**Inputs — bucket sizes and a base rate, nothing conditional on the
trigger's outcome.** `n1` = the "`S_joint` fires" bucket size, `n2` = the
"`S_joint` does not fire" bucket size — the same two counts kill rule
(ii)'s coverage check already produces — and `p = rate(Y | population)`,
the `account:` cohort's **47.8% (76/159)** measured above. No lift, no
`delta`, no trigger-conditional `Y` reading enters this calculation — it
is a fact about the design and the population, computable the moment
coverage clears, before `S_joint`/`S_price`/`S_payoff` are ever evaluated
against `Y`.

**The minimum detectable effect (MDE), at 80% power / 95% two-sided
confidence** — the conventional pairing; nothing in this repo
pre-establishes a different one, since this is the first power gate this
codebase has needed, so it is named explicitly rather than assumed
silently:

```
MDE_pp(n1, n2)   = (z_0.025 + z_0.20) * sqrt(p*(1-p) * (1/n1 + 1/n2))
                 = 2.80 * sqrt(p*(1-p) * (1/n1 + 1/n2))
MDE_lift(n1, n2) = MDE_pp(n1, n2) / p
```

**The gate: PASS requires `MDE_lift(n1, n2) <= MIN_LIFT_MARGIN`, computed
at Plan 03's ACTUAL bucket sizes.** If `MDE_lift > MIN_LIFT_MARGIN`, no
`delta` this design could produce would be distinguishable, at
conventional power, from the effect size the bar requires — this is
**kill rule (v)**, a fact about the design and the population, exactly as
kill rule (ii) is a fact about coverage rather than a truth about the
route. **The only licensed follow-up is more coverage** — more
`account:`-cohort matches carrying both a computable `price` and a
computable `payoff` — **never a lower `MIN_LIFT_MARGIN`.** Lowering the
margin to fit an achievable MDE sets the bar to whatever noise permits,
which is the "threshold moved after the fact" defect
`.claude/rules/analysis-quality.md` names, wearing a statistical costume.

**Read against the two illustrative points this spec can already
compute** (bucket sizes Plan 03 has not yet measured; these bracket the
admissible band above, they do not replace Plan 03's own number):

- **At the pre-registered floor, `n1 = n2 = 100`:**
  `MDE_pp(100,100) = 2.80 * sqrt(0.478*0.522*0.02) ≈ 19.8` percentage
  points; `MDE_lift ≈ 0.41`.
- **At the generous end of the admissible band, `n1 = n2 ≈ 185`** (half of
  the ~370-episode subject-only universe — the point where kill rule
  (iii)'s 50%-firing cap would itself start to bind):
  `MDE_pp(185,185) = 2.80 * sqrt(0.478*0.522*(2/185)) ≈ 14.5` percentage
  points; `MDE_lift ≈ 0.30`.

**Both ends exceed `MIN_LIFT_MARGIN = 0.10` (re-derived above) by roughly
3-4×, and both would still exceed the superseded `0.20`.** This is not
sensitive to which margin the founder blesses at Task 3 — at every bucket
size this bar's own admissible-fire-rate-band paragraph already computed,
the population looks underpowered for an effect worth teaching, before
Plan 03 computes a single lift. Plan 03 still runs this gate on the
ACTUAL `n1`/`n2` it measures, and that number — not these two
illustrative points — is what rules.

**The honest consequence, stated plainly.** `Y` is close to a coin flip
at this cohort's own measured base rate, and the buckets this route can
ever fill sit in the 100-185-per-side range the admissible band above
computes. At every point in that range, the power gate's own MDE
(0.30-0.41 in lift-ratio terms) sits well above either candidate margin
(0.10 or the superseded 0.20). Read plainly: the arithmetic already
visible today, before Plan 03 runs, points at a power kill — not because
the join is false, and not because `delta` will necessarily be small, but
because no `delta` this population could produce would be distinguishable
from noise at the effect size worth teaching about, anywhere in the
admissible band. This is not a foregone verdict; Plan 03 still computes
the actual `n1`/`n2` and the actual MDE against them, and that number is
what rules. Stating the direction here means Task 3's founder review is
not blindsided by a coverage/design verdict arriving only after Plan 03
has already run.

**The kill rule — five ways this route closes, each checked before the
next, and each reported as itself, not folded into "it failed".**

- **(i) Marginal-contribution fail.** `delta < MIN_LIFT_MARGIN` on the
  `account:`-cohort read (primary), OR the sweep/tercile sign conditions
  above (voting-pair pass plus ≥2/3 `PRICE_THRESHOLD`, ≥3/4
  `PAYOFF_WINDOW_SECONDS`, ≥2/3 game-minute tercile, ≥2/3 duration tercile)
  fail even though the voting pair itself clears `MIN_LIFT_MARGIN` — the
  join is decoration, or a construction artefact of one particular
  threshold choice, and the strongest single ingredient already explains
  what the join claims to add. Recorded as **killed** in
  `docs/ANALYSIS-ROUTES.md`, with `S_price`'s and `S_payoff`'s own lifts,
  the full sweep table, and both tercile tables printed so the reader can
  see which single ingredient would have sufficed and at which swept
  values or terciles the sign held or broke.
- **(ii) Coverage kill (D-13, the SPEC-0067 §B.2 shape).** `n` is a
  DEATH/EPISODE count in each bucket — the same unit `DUEL_MIN_SAMPLE` and
  SPEC-0067 §B.2 use (`0067:264-265`), never a match count (an earlier
  draft of the paragraph above imported this floor's number while reading
  it as matches — corrected there). If the `account:`-cohort population —
  the only population `reportCandidates.ts` ever resolves a subject
  against, and therefore the only one whose read can ever reach an actual
  report — cannot produce `n ≥ 100` DEATHS in **both** the "`S_joint`
  fires" and "`S_joint` does not fire" buckets, the comparison cannot be
  run at all on the population this bar is about. Recorded as
  **coverage**, not as truth, exactly the distinction SPEC-0067 §B.2 kill
  rule (ii) drew: this is a fact about what is on disk/in cache today, and
  the only licensed follow-up is more coverage, never a lower `n` floor.
  **The corpus-wide 702-match population's own read, even where it clears
  this floor, does NOT rescue an `account:`-cohort coverage failure** — see
  §The verdict lands in the docs, below, which this amendment closes
  rather than leaves open as a mixed result with no ruling.
- **(v) Power kill.** `MDE_lift(n1, n2) > MIN_LIFT_MARGIN` at Plan 03's
  actual bucket sizes — the power gate above, run immediately after
  coverage clears and before any lift is computed on real trigger data.
  Recorded as **underpowered**, not as truth about the route — the same
  distinction kill rule (ii) draws for coverage: a fact about what this
  population's bucket sizes can and cannot distinguish today, and the
  only licensed follow-up is more coverage, never a lower
  `MIN_LIFT_MARGIN`.
- **(iii) Base-rate kill (D-06).** If the "wasted" trigger's fire rate
  exceeds 50% of qualifying deaths in the intersection population — even if
  `delta >= MIN_LIFT_MARGIN` — the route is killed on the base-rate trap,
  because a trigger that fires on a majority of deaths cannot be the
  "unambiguous" conservative trigger `.claude/rules/analysis-quality.md`
  requires, whatever its measured lift. This check runs **before** (i) is
  read as a pass — a `delta >= MIN_LIFT_MARGIN` pass on a >50%-firing
  trigger is not a pass, it is (iii).
- **(iv) Control fail.** Either control below — SHUFFLED/SWAPPED
  ASSIGNMENT or PLACEBO WINDOW — failing its own numeric pass condition,
  independently of whether `delta` clears `MIN_LIFT_MARGIN` at the voting
  pair. An earlier draft of this spec folded a control failure into rule
  (i) ("Either control failing … it is kill rule (i)") even though (i) is
  defined solely as a `delta`/sweep-sign condition — a route can clear (i)
  on the real data and still be a construction artefact the controls
  catch, which is exactly what this separate, fourth rule exists to name.
  Recorded as **killed (control)**, with the failing control's own number
  (the shuffled `delta`, or the placebo `delta`) printed as the reason —
  never folded into "it failed" generically.

**Kill rules are checked in order (ii) → (v) → (iii) → (i) → (iv).**
Coverage is checked first because a comparison that cannot run has
nothing to report on; power is checked second, immediately after
coverage and before any lift is computed, because a comparison that CAN
run but could never distinguish the bar's own effect size from noise
should not be allowed to produce a number at all, let alone one
dignified with a base-rate or marginal-contribution verdict; base rate is
checked third because a comparison that CAN run and IS powered but is
measuring the wrong thing should not be dignified with a
marginal-contribution verdict either; controls are checked last because
they test whether a result that already cleared (ii), (v), (iii) and (i)
survives adversarial reconstruction — there is nothing to control for in
a result that was already dead on its own numbers.

### At least one control, matched to the claim's failure shape

`trade-outcome` is fundamentally a **join** — price and payoff, paired on
the same episode. Per `docs/DATA-VERDICTS.md` §Controls, checked before
either reusable control below was chosen:

- **Primary control: SHUFFLED/SWAPPED ASSIGNMENT (SPEC-0055's shape).** The
  join's specific risk is that it "scores high by construction" — if
  `price` and `payoff` are both driven by some common cause (match
  duration, hero power spike, bracket) rather than by any real
  relationship between THIS death's cost and THIS death's payoff, then
  pairing a random episode's `price` with a DIFFERENT random episode's
  `payoff` would score nearly as well as the real pairing. This is exactly
  SPEC-0055's failure shape — its shuffled control reproduced the real run
  to the unit (100.0% against an 80% ceiling) and that reproduction was
  the kill.

  **Numeric pass condition, on the verdict statistic, not a fire rate.**
  The shuffle re-runs the WHOLE pipeline — `S_joint`, `Y`, `delta` — on the
  shuffled pairing, seed fixed and stated in the probe report. PASS
  requires `delta(shuffled) <= 0.80 * delta(real)` — the same 80% ceiling
  SPEC-0055 pre-registered for its own shuffle (`0055:104`, "if the
  shuffled control performs within 20% of the real assignment, the referee
  cannot discriminate"), applied here to `delta` because `delta`, not a
  bare residual, is this spec's own comparator. A prose fire-rate
  comparison ("would score nearly as well") is exactly the shape this
  spec's own header (`0079:25-26`) claims to reuse from SPEC-0065 and, in
  the pre-amendment draft, did not: SPEC-0065 was killed by a NUMBER
  (`0065:489`, 1.28× vs a 1.5× bar, placebo 1.30×) invisible in a fire rate
  and visible only once both sides were read as numbers against a stated
  bar.

  **The shuffle's own artefact, fixed before it runs.** An unconstrained
  within-match shuffle that swaps `price` and `payoff` between two
  episodes also breaks the death's TIME alignment with `Y` — if `Y` (the
  match-terminal, team-relative statistic per the referee fix above) or
  any future windowed variant of it trends with the minute of the match, a
  shuffled pairing could beat or lose to the real one for reasons that
  have nothing to do with trade quality. The shuffle draws `payoff` labels
  **within the same minute-bucket** as the episode being paired, or, where
  that leaves too few candidates per match, permutes only the `payoff`
  label while keeping `Y` and `price` anchored to the real death — never
  an unconstrained within-match shuffle.

- **Secondary control: PLACEBO WINDOW (SPEC-0065's shape), on `payoff`'s
  window specifically.** `payoff` is itself window-shaped — it reads
  `PAYOFF_WINDOW_SECONDS` after the death — which carries the separate risk
  SPEC-0065 named: "we localised something that is really just how often
  something happens in this game overall". The placebo re-runs the ENTIRE
  pipeline — `payoff`, `S_joint`, `Y`, `delta` — at a same-length random
  offset elsewhere in the same match (SPEC-0065's exact seeding
  convention, restated with a fresh seed stated in the probe report), not
  only `payoff`'s fire rate in isolation.

  **Numeric pass condition, on `delta`.** PASS requires
  `delta(placebo) < MIN_LIFT_MARGIN` — the placebo's own margin over its
  own single-ingredient baselines must not itself clear the bar the real
  run has to clear. SPEC-0065 died on exactly this shape stated as numbers
  (`lift(placebo)` 1.30× against a `< 1.2×` requirement, `0065:489`)
  rather than a fire-rate comparison, which is the form this spec's own
  header claims to have reused and, before this amendment, had not.

- **Both run**, per 01-CONTEXT's own instruction ("if both failure shapes
  are live, run both") — the join risk and the window risk are both live
  here, and they are independent failure modes: a join could pass the
  shuffle control while its window still fails the placebo, or vice versa.
  **Either control failing its own numeric pass condition above is its own
  kill rule — kill rule (iv), above** — passing one and failing the other
  is not a partial credit.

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

Committed, in this spec: the outcome — pass, kill rule (i), (ii), (iii),
(iv), or (v) — is written into `docs/DATA-VERDICTS.md` (a new row under Verified or
Corpses, matching whichever it is) and `docs/ANALYSIS-ROUTES.md` (the
`trade-outcome` row's status cell) **in the same commit as Plan 03's probe
report**, pass or fail. **The mixed result — corpus-wide read passes while
the `account:`-cohort read fails coverage — is not a fifth outcome with its
own ruling; it IS kill rule (ii)**, per the amendment to that rule above:
the `account:`-cohort read is the only one that can ever reach a report, so
a corpus-wide pass cannot rescue it, and this spec previously left that
conjunction open with no ruling attached — closed here. No verdict is ever
recorded in one document and left stale in the other.

## Rule id (Option B, filled by Plan 07)

_(intentionally empty — a marker, not a guess. `01-07-PLAN.md` fills this
line with the shipped rule's `id` once it ships. A section that already
named an id nobody authored would be the invented-field defect in prose
form, applied to a rule instead of a replay field. Placed here, below
§Verification protocol, per the `01-07-PLAN.md:28-29` constraint — see
§Episode-class reading above, where this marker previously sat and where a
pointer to this location now stands instead.)_

**Rule id:**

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
