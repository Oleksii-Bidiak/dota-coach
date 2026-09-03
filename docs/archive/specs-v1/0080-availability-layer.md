> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The availability layer — «what was AVAILABLE», pre-registered before it is measured

- **Status:** approved — founder, 2026-08-22, in-chat («approved —
  заморозити»). This document is the pre-registration itself. No probe in
  Phase 1.1 has run against it and **no number produced by this phase exists
  anywhere below**. Every figure quoted in it comes from an ALREADY-PUBLISHED
  measurement and names the spec or verdict row it is quoted from. Its
  integrity is provable only from commit order: this commit lands before the
  first commit of `01.1-03-PLAN.md`, and `git log --oneline -- docs/specs/0080-availability-layer.md`
  against that commit is the whole evidence.
  **NO BAR MOVED AT THE FREEZE.** The founder was offered the amendment and
  declined it: §§A–D are frozen exactly as they were written, before any
  number existed. His three rulings on the questions put to him are recorded
  verbatim at § The freeze — what the founder ruled, below the adversarial
  pass and above §A, so they are read before the protocol rather than after a
  result.
- **Frozen at:** commit **`0c89253`** — the approval commit, **re-derived with
  `git log --oneline -1 -- docs/specs/0080-availability-layer.md` after that
  commit existed**, never guessed and never remembered. Run one commit earlier
  the same command answers `0db0862`, which is Task 2's authoring commit and
  the WRONG freeze point — Phase 1 cited exactly that class of hash and only
  its verifier caught it. Amendment was free until `0c89253` and is forbidden
  after the first commit of `01.1-03-PLAN.md`; `git diff 0c89253 -- docs/specs/0080-availability-layer.md`
  is what any later reader runs to see whether a bar moved after a number
  existed.
- **Owner:** founder
- **Related:** ADR-0013 (playback/replay perishability), ADR-0015 (the datafeed
  is the only sanctioned source of ability/item constants; hand-written
  class-to-name tables are banned), ADR-0020 (episode facts → rules → the
  `episode-rule` source and its two validation legs), SPEC-0049 (the
  cooldown/feasibility check against Valve's datafeed — the control §A reuses
  rather than invents), SPEC-0066 (the measured base-rate ceiling this shape has
  already hit), SPEC-0067 (the swapped-assignment control), SPEC-0069 (the
  knowledge base and its `draft → founderReviewed → shipped` ladder),
  `.planning/ROADMAP.md` Phase 1.1 and requirements AVAIL-01…AVAIL-06.

## Problem / why

Half of the product's own coaching sentence is unbanked. «Правильно, бо ти зміг
вийти без втрат» and its mirror «там не було виходу» both require enumerating
what was AVAILABLE at the moment of a death, and nothing banked today can say
that.

`EpisodeRuleConditions` (`packages/core/src/analysis/lessons/episodeRules.ts`)
is a closed set of thirteen knobs — enemies and allies in region, nearest-ally
distance, region, map half, union disabled seconds, visibility, gold lost,
downtime — and **every one of them describes an event; none describes a
resource.** There is no health term, no possession term, no cooldown-state term.
The one factor that touches availability, `items.activatedInWindow`
(`apps/api/src/corpus/episodeFacts.ts`), records a PRESS and never a non-press,
so it cannot say «and it was off cooldown». The founder's own canonical example
— «340 HP, 2.1 s of enemy disable in range, there was no out» — is not
expressible.

**Nothing is missing from the replay; the parser simply did not look.** A hero
entity carries roughly 250 keys in `docs/generated/replay-schema.json`
(252–256 measured across four heroes); before Phase 1.1 the census extractor
read five of them, none of which was health, mana, possession or cooldown state.

This spec does not build any of that. **It writes down, before any number
exists, what each of this phase's four measurements must clear to be believed
and what outcome closes its direction.** That is a standing rule since
2026-08-15 (`.claude/rules/analysis-quality.md`, "Pre-registered bar + control
before any new source ships") and it is the reason four consecutive probe-first
waves closed for the price of a probe each rather than for the price of a
shipped falsehood.

## Scope

**In scope.** The bars, kill rules and controls for four measurements, plus the
order in which each measurement's kill rules are checked:

- **§A** — what `m_fCooldown` and `m_flCooldownLength` actually mean (measured by `01.1-03-PLAN.md`).
- **§B** — what `m_iHealth` and `m_flMana` actually are (measured by `01.1-03-PLAN.md`).
- **§C** — the availability rule's fire-rate-vs-base-rate gate (measured by `01.1-06-PLAN.md`).
- **§D** — level investment, swing two (measured by `01.1-07-PLAN.md`).

**Out of scope, and each has its own plan.** The Go parser extension (Tier A
shipped in `01.1-01-PLAN.md`; the cooldown dump mode belongs to `01.1-03`;
Tier B possession is contingent on a founder decision in `01.1-04`), the
`EpisodeRuleConditions` vocabulary widening (`01.1-05`), the user-facing rule
text (`01.1-06`), and shipping anything to a reader. This document measures
nothing and implements nothing; it is the contract the measurements are read
against.

**Explicitly out of scope: amending a bar after its number exists.** Amendment
of this file is FREE before the first commit that produces a number for the
section being amended, and FORBIDDEN after it. Phase 1's precedent is the
standard to copy: five amendments landed on `docs/specs/0079-trade-outcome.md`
before its Plan 03's first commit, each recorded inline at the section it
touched with what was wrong and what replaced it, and `git log` against that
commit is the whole evidence. A frozen spec that changes without saying why
cannot be told apart from one that moved its goalposts.

## Behaviour (the contract)

The contract here is not an API. It is **what a later verdict in this phase is
allowed to say**, and the shape of the silence when it may not say it.

- **Inputs:** banked derived-replay streams (`positions`, `heroDeaths`,
  `itemPurchases`, `itemUses`, `damage`, `modifiers`, `resourceSamples`), the
  banked episode corpus (`match_episode_facts`), the `.dem` files still on disk,
  and `data/mechanics-snapshot.json`. Zero vendor calls, in every section.
- **Outputs:** a verdict per section, read off the bar written here, appended
  strictly below the protocol; one row per field verdict in
  `docs/DATA-VERDICTS.md` in the same commit as its measurement; and — for a
  DIRECTION that lives or dies — a row in `docs/ANALYSIS-ROUTES.md`.
- **Failure modes.** A field that does not clear its bar is banked as a
  **corpse with the specific wrong reading named**, which is what makes a corpse
  row useful later. A direction that fires above its base-rate ceiling is
  **closed**, not narrowed until it passes. Neither is a failure of the phase:
  three of the four prior probe waves closed by killing their route.
- **Edge cases.** An absent factor is never «behaviour absent» — a condition on
  an absent factor fails, and the evaluable denominator excludes it. A missing
  datafeed fact arrives as `n/a` and drops its row; it must never arrive as a
  silent `0` (`apps/api/src/scripts/deathStateProbe.ts` already holds this
  discipline and is the pattern to copy).

**The silence rule («урок або мовчання»).** An availability claim is a
prescription, so it must carry its mechanism: what was available, that it was
usable, and what the player could have done with it. **A partial availability
read is worse than silence.** «He had a stun» teaches nothing without «and it
was up, and he had the mana» — a rule that can express possession but not
readiness does not ship, at any fire rate.

**No live path.** Every computation defined here runs offline, over banked rows,
after the match is over. See the fair-play section.

## Acceptance criteria (testable)

Written directly from the five numbered Phase 1.1 Success Criteria in
`.planning/ROADMAP.md` and mapped one-to-one onto the requirement ids minted
for this phase.

- [ ] **(AVAIL-01)** Given a field this phase intends to put under a rule, when
      a rule condition is authored on it, then `docs/DATA-VERDICTS.md` already
      carries a dated, corpus-scale row for that field — Verified or Corpse —
      added in the same commit as the measurement that produced it.
- [ ] **(AVAIL-02)** Given the `.dem` files still on disk, when
      `pnpm replay:reparse-local` runs at the phase's parser version, then every
      one of them carries the hero-resource stream and the count is stated as
      the number it is, never as «the corpus».
- [ ] **(AVAIL-03)** Given §A's banked verdict, when the Tier-B decision is
      taken, then it is recorded as an explicit `build` / `reshape` / `defer`
      with its named cost — and a `defer` closes AVAIL-03 as satisfied, with the
      reason, rather than leaving it open.
- [ ] **(AVAIL-04)** Given the widened `EpisodeRuleConditions`, when a condition
      set expresses possession, then it can also express readiness — a partial
      availability read must be unrepresentable by the type rather than
      discouraged by a comment.
- [ ] **(AVAIL-05)** Given a candidate availability rule, when its fire rate is
      measured, then the measurement is read against §C's gate in §C's order,
      and `pnpm report:candidates` is re-run with the coaching-rate and
      mechanism-rate delta stated in BOTH halves — corpus and covered —
      including when the delta is zero.
- [ ] **(AVAIL-06)** Given the level fields, when swing two is answered, then
      the answer is banked whichever way it goes, and no talent is NAMED in any
      user-facing text while the datafeed carries no `special_bonus_*` entry.

## Fair-play check

Stated explicitly rather than by reference, because this is the one phase in the
roadmap where a Red-list case is genuinely adjacent.

**Green, and why.** Every field named in this spec is post-match `.dem` state.
It passes the founder's own 2026-08-11 test verbatim: «Все, що ти можеш
дізнатись, дивлячись реплей, або те, що API від Valve дозволяє взяти, — це
чесно… Якщо це може зробити кожен — використання всіх цих даних абсолютно
чесне.» Any player can load the same replay and read the same health, mana,
inventory and cooldown state off it, at their leisure, with the client's own
tools.

**Red live, and this is the sharper half.** A deductive «you could not have
survived this» delivered DURING a running match is the Red list's central case,
and it is **more dangerous than a statistical claim**, because it is instant and
certain. A live «he has no escape, go now» is an edge no player could obtain
themselves in that moment, which is precisely what the invariant forbids.

**What this phase therefore adds: no live path, no route, no real-time
consumer.** Every computation defined here runs offline over banked rows, in an
operator CLI or in report composition after the match has ended. The parser
stays operator-CLI-only (`services/replay-parser`, outside the pnpm workspace);
`.planning/REQUIREMENTS.md` lists productionising it as a live request-path
service under Out of Scope, and nothing here reopens that. No GSI consumer, no
overlay, no in-match surface of any kind is created, extended or contemplated by
this spec.

## Data & dependencies

`docs/DATA-VERDICTS.md` was read before any field below was named, per its own
maintenance rule. **No field this spec proposes to measure carries a corpse row
today** — the four cooldown/resource keys carry no row at all, which is exactly
the gap AVAIL-01 exists to close, and is why §A and §B are measurements rather
than uses.

| Dependency                                                                  | Role                                                              | Standing today                                                                                                            |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `m_iHealth`, `m_iMaxHealth`, `m_flMana`, `m_flMaxMana` (hero entity)        | §B's population, banked as `resourceSamples` by `01.1-01-PLAN.md` | READ, banked, and **read by nothing** — the stream carries a `*HasNoConsumer` pin until a verdict exists                  |
| `m_fCooldown`, `m_flCooldownLength`, `m_iLevel` (ability and item entities) | §A's population                                                   | Present on **344 of 348** `CDOTA_Ability_*`/`CDOTA_Item_*` classes; unread by the parser; **meaning unmeasured**          |
| `m_hItems` slots (hero entity, twenty-five)                                 | Tier B possession, contingent on `01.1-04-PLAN.md`                | Present; handles, not names — resolution needs a per-update index→class read, a mechanism this parser has never built     |
| `m_iCurrentLevel`, `m_iCurrentXP`, `m_iAbilityPoints` (hero entity)         | §D's population                                                   | Present; unread                                                                                                           |
| `m_nHeroFacetKey`                                                           | §D, facets                                                        | Present on ABILITY entities and **absent from every `CDOTA_Unit_Hero_*` class** — see §D; a facet read is not a hero read |
| `data/mechanics-snapshot.json`                                              | §A's and §B's referee — cooldowns and mana costs, per level       | Patch `7.41e`, taken `2026-07-30`. A game constant: the patch it was read on is printed beside any number quoted from it  |
| `DOTA_COMBATLOG_ITEM` / `DOTA_COMBATLOG_ABILITY`                            | The use events §A's referee case and §B's mana referee key off    | Banked as `itemUses`; carries the item key, the user and the timestamp                                                    |
| `DOTA_COMBATLOG_DAMAGE`'s own `health` field                                | §B's third, NON-DECIDING reading — a cross-stream corroboration   | Banked on `damage`; **itself unverified**, which is why it is not a bar (see §B)                                          |
| `match_episode_facts`                                                       | §C's and §D's denominators, via `conditionsEvaluable`             | Banked; `episode_version` names which build wrote a row                                                                   |

**One field is named here only to be excluded.** `damage.value` — whether it is
damage DEALT or damage MITIGATED is a live open question carried inline at
`packages/core/src/domain/replayDerived.ts:238`. **No bar in this spec rests on
it**, because a bar resting on it would fail for a reason that has nothing to do
with the field under test. `damage.health` is a different field on the same
stream and is used only as §B's non-deciding third reading.

## Verification protocol (required for any new insight source / detector)

The four house checkboxes, answered for this spec as a whole; then the four
sections, each with its own bar, its own kill rule and its own control. **One
shared bar for four questions is not a pre-registration**, which is why §§A–D
are separate and why each names the plan that will run it.

- [x] **The bar and the kill rule, pre-registered.** Every bar below carries a
      numeric threshold and the outcome that closes its direction, written into
      this file before any of this phase's numbers exist.
- [x] **At least one control, matched to the claim's failure shape.** §A reuses
      the cooldown/feasibility check against Valve's datafeed (SPEC-0049). §B
      uses a placebo (random alive seconds, same hero, same match) plus a
      datafeed mana referee. §C uses a feasibility ENUMERATION plus a
      discrimination arm this repo has never run. §D uses a stratified
      team-state control aimed at the one restatement it is most likely to be.
- [x] **The referee is not a subset of the population under test**, and — the
      stronger form this repo learned in Phase 1 — **it shares no ARITHMETIC**
      with what it referees. Argued per section, in each section's own words.
- [ ] **The verdict lands in `docs/DATA-VERDICTS.md`** (and, for a direction, in
      `docs/ANALYSIS-ROUTES.md`) in the same commit as the report — pass or
      fail. Unchecked because it is discharged by the plans that measure, not by
      this one.

### The adversarial pass over this contract

Run before approval and recorded here in the spec's own voice, because Phase 1
measured what it is worth: an adversarial review before approval returned
do-not-approve with two independently-confirmed fatals plus a units error and a
population reversal — four defects caught for the price of a review, none
costing a probe run.

Four questions were asked of every bar below, in writing: **(1)** what could
make this bar PASS while the claim is FALSE; **(2)** what could make it FAIL
while the claim is TRUE; **(3)** does the referee share ARITHMETIC with its
defendant; **(4)** are the margin and the noise band stated in the SAME unit.

**What the pass changed before anything was frozen**, stated so the reader can
see it did work rather than take the claim on trust:

1. **§A's duration bar was moved off exact agreement and onto a bound.**
   Cooldown reduction — Octarine Core, the Arcane rune, talents, facets — lowers
   a genuinely-correct duration below the datafeed's base value. An exact-match
   bar would have FAILED while the seconds-remaining hypothesis was TRUE, on a
   mechanism the game has. The bar is now `length ≤ base + tolerance`; exact
   agreement is reported beside it **without a bar**, because this probe cannot
   yet tell a reduction from a wrong semantic.
2. **§A gained a fourth branch, because a probe that can only confirm has no
   verdict to give.** Three candidate semantics are enumerated with the
   signature each predicts, and the discriminating statistic is named. Without
   it, «the numbers looked right» would have been the whole finding — the exact
   shape of both prior misreads in this repo.
3. **§B's cross-stream reading was demoted from a bar to a reading.** The
   combat log's own `health` field is an attractive referee — a different wire
   stream — but it carries **no prior verdict of its own**. Two unverified
   fields agreeing is mutual corroboration, not proof; and a disagreement would
   not say which side is wrong. Making it a bar would have let §B pass or fail
   on a field nobody has measured. It is reported, with that caveat stated in
   the section rather than in a footnote.
4. **§C's ceiling was set at one half, not at nine tenths.** A ceiling of 0.90
   would have been CLEARED by disable presence at 75.4%
   (`docs/specs/0049-disable-duration-probe.md` §B.2) — a direction this repo
   has already killed, twice. A bar that the known corpses would have passed is
   not a bar.
5. **Every threshold in §§C and D is stated as a RATE or as PERCENTAGE POINTS
   of a rate, and never as a lift ratio.** This is the `MIN_LIFT_MARGIN` lesson
   applied at design time: a margin of `0.20` was once defended as «close to
   double» a `±13.9 pp` noise band it was in fact below, because the two were in
   different units. The cure is not a better conversion — it is having one unit
   in the section. The conversion, kept for anyone who needs it:
   `Δ percentage points = margin × base rate`.

**Per-bar adversarial answers.** Each section below ends with its own
`Adversarial answers` block covering the four questions for that section's bars.

### The freeze — what the founder ruled (2026-08-22)

The four bars below were put to the founder in full while **no number produced
by this phase existed anywhere**, together with the three judgements this
document deliberately refused to make on his behalf. He was told plainly that
this was the last moment amendment was free, and that after the first commit of
`01.1-03-PLAN.md` an amendment is indistinguishable from a result-shaped bar.
His answers, in his own words:

1. **Is §C worth shipping if it fires on roughly one death in fifty?**
   — **«Так, планка лишається як є».**
   The `fireRate ∈ [0.005, 0.50)` gate is frozen UNCHANGED. What he accepted
   with it: the 0.5% floor is not tuned to a result — it sits BELOW the 1.4%
   honest prior (the BKB counterfactual, 21 deaths), so it admits even a
   weaker signal than the one comparable refereed run this repo has produced;
   and the real cost question is `01.1-04-PLAN.md`'s decision — whether to
   build Tier B at all — not this bar. A floor set below the prior cannot be
   accused later of having been fitted to what arrived.

2. **If `m_fCooldown` is NOT «seconds remaining», is that a result or a
   failure?** — **«Результат, який банкуємо».**
   A verdict of «поле не те, що обіцяє ім'я» is **a result to bank**, and
   explicitly not a failure to route around. `01.1-03-PLAN.md` is therefore
   authorised to STOP on the negative and bank the corpse in
   `docs/DATA-VERDICTS.md`; §A's fourth branch — the alternative-semantics
   discriminator, which names WHAT the field is instead of merely reporting
   that it is not what was hoped — is what makes that corpse useful rather
   than merely closed. This is the ruling that makes §A's kill rule real: a
   kill rule nobody has agreed to pay for is a bar with an exit.

3. **Is «talents measured but never named» an acceptable shipped state?**
   — **«Так, прийнятно».**
   §D's naming ban is frozen as written. His reasoning, accepted with it:
   «ти протримав вільне очко таланту 4 хвилини» is a lesson that needs no
   talent name, and a hand-written class-to-name table would violate ADR-0015
   and rot at the first patch. The precondition for naming stays where §D put
   it — a datafeed that carries the entries, not a table we type.

4. **The freeze itself.** — **«approved — заморозити».**

**Nothing above or below this section was rewritten to record these rulings.**
They are a decision ABOUT the bars, taken before the bars were run; the bars
themselves are byte-identical to the commit that wrote them, and the two
commits on this file's path prove it.

### §A — what `m_fCooldown` and `m_flCooldownLength` actually mean

**Measured by `01.1-03-PLAN.md`. Zero vendor calls.**

**The hypothesis, stated as a hypothesis.** `m_flCooldownLength` is the
cooldown's DURATION for the entity's current level, and `m_fCooldown` is the
SECONDS REMAINING until the entity is ready.

**The prior evidence, quoted with its source so it is visibly prior and not a
result.** From the one-replay dump `docs/generated/replay-schema.json`
(replay `8916184747`): `CDOTA_Item_BlinkDagger` samples `m_flCooldownLength`
at `15.000458` against the datafeed's `item_blink` cooldown of `15`, and
`CDOTA_Item_TeleportScroll` samples `80.00244` against `item_tpscroll`'s `80` —
residuals consistent with float32 quantisation of an exact integer. The same two
entities sample `m_fCooldown` at `4.2999773` and `6.1006427`, each strictly
below its own length. **That is consistent with seconds-remaining and equally
consistent with elapsed-since-last-use, so it is not discriminating** — it is
what makes the hypothesis worth testing, not what settles it.
`CDOTA_Item_Black_King_Bar` appears in that dump with one entity and one update,
both fields reading `0`; one sample settles nothing in either direction.

**Population.** Item and ability entity identities keyed `(index << 32) | serial`
— never by index alone, because Source 2 recycles indices and a table cached once
would misattribute an item after its slot's occupant changes — sampled from the
`.dem` files still on disk.

**Gate 0 — the class-to-key correspondence is MEASURED, not assumed.** Joining an
entity class to a datafeed key with a hand-written table is banned (ADR-0015,
SPEC-0035, and `services/replay-parser/internal/parse/items.go` already rejects
the entity-value route for exactly this reason). The join's own resolution rate
is therefore reported as a measurement — how many distinct `CDOTA_Item_*` classes
resolved, how many did not, **and which** — cross-checked against the combat log's
own purchase and use keys for the same match. An unresolved class is dropped from
the population and NAMED; it is never guessed at. **Kill rule A0:** if fewer than
three of the four named anchors resolve, §A cannot run at all and says so — the
semantic is unmeasurable without a banned table, which is itself a result.

**The four anchors, and why four.** `item_black_king_bar` at 95 s, `item_blink`
at 15 s, `item_tpscroll` at 80 s and `item_cyclone` at 23 s — each pinned
independently by `data/mechanics-snapshot.json` at patch 7.41e. Each is reported
separately as well as pooled, because **one anchor agreeing is a coincidence and
four is a semantic.**

**The bars and their kill rules, in the order they are checked.** Each later
check is only worth dignifying with a verdict if every earlier one cleared.

| #       | Bar                                                                                                                                                                                                                                        | Threshold                                            | Kill rule                                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **A1**  | `bounded` — share of sampled identities where `m_flCooldownLength ≤ datafeed.cooldowns[m_iLevel − 1] + tol`, `tol = max(0.01 s, 0.001 × base)`. `exact` (`\|length − base\| ≤ tol`) is reported beside it **without a bar**.               | `bounded ≥ 0.95` over **≥ 1,000** sampled identities | **A1 fires below 0.95:** a value that routinely EXCEEDS its own base cooldown is not the current-level duration; the direction closes. |
| **A2**  | `decay` — among consecutive same-identity sample pairs where neither reading is `0` and no upward jump occurred, the share where `prev − curr ∈ [Δt − tol, Δt + tol]`, `tol = max(0.05 s, 0.05 × Δt)`. `Δt`'s own distribution is printed. | `decay ≥ 0.90` over **≥ 5,000** pairs                | **A2 fires below 0.90:** the value does not count down in real time, and the seconds-remaining reading is dead as pre-committed.       |
| **A2b** | `ceiling` — share of samples where `m_fCooldown ≤ m_flCooldownLength + tol` for the same identity.                                                                                                                                         | `ceiling ≥ 0.99`                                     | Folded into A2: a countdown that exceeds its own duration is not a countdown.                                                          |
| **A3**  | `startRate` — after a logged `DOTA_COMBATLOG_ITEM` use of item `K` by its owner at `t`, the first sample at or after `t` reads `m_fCooldown ∈ [base − tol_start, base]`, `tol_start = max(0.5 s, Δt)`.                                     | `startRate ≥ 0.90` pooled, **≥ 30 uses per anchor**  | **A3 fires below 0.90 pooled:** the value does not take the datafeed's cooldown on activation; the seconds-remaining semantic closes.  |
| **A3b** | `endRate` — the same identity reaches `m_fCooldown ≤ 0.5 s` at `t + base ± 2 s`, over uses followed by at least `base + 2` seconds of match.                                                                                               | `endRate ≥ 0.90` pooled                              | Folded into A3.                                                                                                                        |

An anchor with fewer than thirty uses is reported **with its count** and excluded
from the pooled bar — never silently folded in.

**The fourth branch: if it is NOT seconds-remaining, say what it is.** A probe
that can only confirm has no verdict to give. Three candidate shapes, and the
signature each predicts after a logged use at `t` with base cooldown `B`:

| candidate                  | predicted signature                                                                         | discriminating statistic                          |
| -------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **seconds remaining**      | jumps to ≈ `B` at `t`; falls at ≈ one unit per wall-clock second; reaches zero at ≈ `t + B` | signed slope ≈ `−1`; post-use value ≈ `B`         |
| **absolute ready-time**    | jumps to ≈ `t + B` at `t` and then holds CONSTANT; grows across the match                   | signed slope ≈ `0`; strong correlation with clock |
| **elapsed since last use** | resets to ≈ zero at `t` and RISES at ≈ one unit per second thereafter                       | signed slope ≈ `+1`; post-use value ≈ `0`         |

**Kill rule A4:** the semantic whose predicted signature holds on **≥ 0.90** of
post-use windows is the one named. If no candidate reaches 0.90, §A reports
«none of the three» and banks a corpse naming what was ruled OUT — which is still
a verdict, and a more useful one than a shrug.

**The control, and why it is independent.** `data/mechanics-snapshot.json` is a
**different file, produced by a different pipeline** — Valve's own published
ability and item constants, snapshotted at a named patch — and it shares **no
arithmetic** with the replay's networked entity properties. Neither is computed
from the other, so an agreement between them cannot be an accounting identity.
**This is precisely the property SPEC-0055's proposed referee lacked**, where
`radiantNetworthLeads` turned out to be a second view of the same
`networthPerMinute` series it was meant to judge and agreed with it on 1,792 of
1,793 matches; had it survived to the probe, the verdict would have been decided
by arithmetic before any data was read.

**The second control, and why it is second.**
`apps/api/src/scripts/deathStateProbe.ts` already computes a cooldown state
HEURISTICALLY, from purchase and use timestamps plus the known duration; it never
reads `m_fCooldown` off the entity. Its BKB numbers are an independent reading of
the ENTITY stream and are reported against the direct read as an agreement rate
with counts. It is **not** independent of the datafeed — it uses the same 95 s —
which is exactly why it is the second control and never the deciding one.
Disagreement is a finding to state and quantify, not to reconcile by adjusting
either side.

**Adversarial answers (§A).**

- **Pass while false.** A1 alone can pass on a value that is a per-cast constant
  which happens to equal the base cooldown while `m_fCooldown` means something
  else entirely. A1 is therefore explicitly NECESSARY AND NOT SUFFICIENT, the
  verdict is not read off it, and A2/A3/A4 carry the discrimination. A3 could
  also pass spuriously if the value were elapsed-since-some-other-event that
  happened to sit near `B`; A3b and A4's slope sign together rule that out.
- **Fail while true.** Cooldown reduction lowers a correct duration below base —
  handled by bounding A1 rather than requiring exact agreement. Sampling cadence
  is the second risk: the dump emits on change, so `Δt` is not fixed and a coarse
  `Δt` inflates A2's tolerance; the tolerance scales with `Δt` and `Δt`'s own
  distribution is printed so the reader can see whether it did.
- **Referee arithmetic.** The datafeed shares none with the entity stream
  (argued above). The heuristic cross-check shares the datafeed constant with
  A3's `base`, which is stated, and is why it is a second control.
- **Units.** Every §A bar is a RATE over a stated denominator and every tolerance
  is in SECONDS. There is no lift and no margin in this section, deliberately, so
  there are no two units to confuse.

### §B — what `m_iHealth` and `m_flMana` actually are

**Measured by `01.1-03-PLAN.md`. Zero vendor calls.**

Structural bars first, because they need no discriminating number, then one
discriminating bar with a placebo, then a datafeed referee for mana.

| #       | Bar                                                                                                                       | Threshold | Kill rule                                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------- |
| **B0a** | share of banked `resourceSample` rows satisfying `0 ≤ health ≤ maxHealth`; the `health == 0` count is reported separately | `≥ 0.999` | **B0 fires below 0.999:** the field is not the quantity its name states, and §B stops before its discriminating bar. |
| **B0b** | share satisfying `0 ≤ mana ≤ maxMana`                                                                                     | `≥ 0.999` | as B0a                                                                                                               |

A row reading exactly zero health in a stream that emits only for ALIVE heroes
is itself worth counting, which is why it is reported rather than assumed away.
The stream's schema deliberately bounds nothing, so such a row survives to be
counted.

**B2 — the discriminating bar, with its placebo.**

- **Treatment arm.** For each hero death, the health FRACTION
  (`health / maxHealth`) at that victim's last `resourceSample` strictly before
  the death, requiring the sample to be no older than **2 s** (the parser's own
  emission period is one second; two is one period of slack).
- **Placebo arm.** For each treatment episode, one randomly drawn ALIVE second
  of the SAME hero in the SAME match, excluding seconds within ±5 s of any of
  that hero's deaths. **The draw is seeded and the seed is printed**, so the
  arm is reproducible.
- **Statistic.** `separation = median(placebo) − median(treatment)`, stated in
  **percentage points of maxHealth**, with the bootstrap 95% half-width over the
  same draw printed **in the same unit**.
- **Bar: `separation ≥ 20 pp`** with `n ≥ 500` per arm.
- **Kill rule B2:** below 20 pp, the sampled `m_iHealth` does not track the
  victim's state at death closely enough to carry an availability term, and the
  health leg closes.
- **Why 20 pp, honestly.** This is an INSTRUMENT floor, not a calibrated
  detector threshold. A hero's health immediately before dying should sit near
  the bottom of its own range and a random alive second should not; a field that
  cannot separate those two by 20 pp is either too stale to use or is not
  health. The rejected value is **5 pp**, which any field weakly correlated with
  combat would clear while telling us nothing.
- **Staleness is reported as a curve, not as a single point.** The separation is
  printed at 1 s, 2 s and 3 s maximum staleness; the bar is read at 2 s. A burst
  death can take a hero from full to zero inside one sampling period, which
  shrinks the separation for a reason that is about the CADENCE and not about
  the field, and the curve is what makes that visible.

**B3 — the third reading, and it is deliberately NOT a bar.** The combat log's
own `health` field (`DOTA_COMBATLOG_DAMAGE`, present on every entry in the dump)
is «the target's health AFTER the entry» and rides a **different wire stream**
from the entity properties `m_iHealth` rides. Reported: `agree` = share of
DAMAGE entries against a hero victim where the nearest `resourceSample` for that
hero within ±1 s reads a health within `max(50, 0.05 × maxHealth)` of the combat
log's value, with its denominator.

**This is reported at `≥ 0.80` as a reading aid and there is no kill rule on
it.** Neither side of the comparison carries a prior verdict, so an agreement is
MUTUAL CORROBORATION of two independently-networked readings rather than proof
of either, and a DISAGREEMENT does not say which side is wrong. Writing that
down now is what stops it being promoted to a bar once the number exists. The
0.80 level is where «the same quantity, sampled apart» is a reasonable reading:
the two streams are sampled at different instants, so a hero taking heavy damage
loses a whole tolerance band between entity samples.

**B4 — the mana referee, against the datafeed.** For each logged
`DOTA_COMBATLOG_ITEM` use of item `K` where `datafeed.items[K].manaCosts[0] > 0`,
and where the bracketing samples are within 2 s of each other: the user's mana
at the first sample at or after the use is lower than at the last sample before
it by at least `manaCosts[0] − tol`, `tol = max(10, 0.1 × manaCosts[0])` mana.

- **Bar: `≥ 0.75`** over **≥ 100** qualifying uses, reported per-anchor and
  pooled. Anchors the datafeed pins independently: `item_cyclone` 175,
  `item_force_staff` 150, `item_glimmer_cape` 125, `item_tpscroll` 75,
  `item_black_king_bar` 50.
- **Kill rule B4:** below 0.75, `m_flMana` does not respond to a known
  expenditure and the mana leg cannot carry «and he had the mana» — which, by
  the silence rule, closes the whole «he had a stun» shape, not just the mana
  half.
- **Why 0.75 and not 0.95.** At one-second sampling another spend, a regen tick
  or a second item in the same second lands inside the bracket. 0.75 is what
  «the field moves by roughly the right amount when we know what was spent»
  looks like at this cadence. The rejected value is **0.50**, which a coin flip
  clears.

**Adversarial answers (§B).**

- **Pass while false.** B2 could pass on a field that merely correlates with
  combat rather than being health. Mitigation: the placebo is drawn from the SAME
  hero in the SAME match, so no match-level or hero-level confound can produce
  the separation; and B4 tests a different property of a different field against
  an external constant, so both would have to fail in the same direction by
  coincidence.
- **Fail while true.** Sample staleness on burst deaths, handled by the staleness
  curve above. For B4, an ability cast in the same second as the item use
  inflates the drop rather than deflating it, so B4's error is conservative — it
  can only make a true field look better on the magnitude and worse on the
  tolerance, and the tolerance is one-sided (`at least`) for that reason.
- **Referee arithmetic.** `manaCosts` is the datafeed — a different file, a
  different pipeline. `damage.health` is a different wire stream, and it is not a
  bar precisely because it is unverified. The placebo IS drawn from the same
  stream, deliberately: a placebo's job is to hold the instrument constant and
  vary only the TARGETING.
- **Units.** The separation and its noise band are both in percentage points of
  `maxHealth`; the mana tolerance is in mana points; every rate is a share over
  a stated denominator. No ratio appears in this section.

### §C — the availability rule's bar, and it is a FIRE RATE

**Measured by `01.1-06-PLAN.md`. Zero vendor calls.**

`.claude/rules/analysis-quality.md` § Deductive lane point 2 is explicit: a
deductive verdict that fires on most episodes **describes the game, not a
decision**, and every deductive claim pre-registers the fire rate that would make
it a base rate and **dies on that FIRST, before anyone asks if it is right**.
That gate is therefore written first here, with its number.

Let `E` be the episodes on which the candidate condition set is EVALUABLE
(`conditionsEvaluable` returns true — a coverage gap must never be counted as
«behaviour absent»), and `F ⊆ E` the episodes on which it FIRES.
`fireRate = |F| / |E|`.

| #      | Gate                                                                                               | Threshold                                               | What it does                                                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **C1** | **the base-rate ceiling — checked FIRST**                                                          | `fireRate < 0.50`                                       | At or above one half the condition describes the game. **The direction CLOSES HERE**: nothing further is measured, no text written. |
| **C2** | the usefulness floor                                                                               | `fireRate ≥ 0.005` over `\|E\| ≥ 5,000`                 | Below it nothing reaches a reader. `\|E\|` against all banked episodes (the coverage) is printed beside it.                         |
| **C3** | the threshold sweep — at least three swept values, each with its fire rate                         | inside `[0.005, 0.50)` at **more than one** swept value | A condition inside the band at exactly one point is a **threshold found by looking**, and closes.                                   |
| **C4** | the discrimination arm — the rule must stay SILENT on the matched case where the out WAS available | false-fire rate `≤ 0.10`                                | Above it the rule is firing on the surrounding conditions and the availability leg is decorative.                                   |
| **C5** | the feasibility enumeration — a human, reading BLIND                                               | **≤ 3 missed outs of 30** episodes                      | Above it, «there was no out» is not supportable at this vocabulary's resolution.                                                    |

**The order is pre-registered: C1 → C2 → C3 → C4 → C5.** C1 and C2 are
trigger-unconditional — computable from the evaluable denominator and the fire
count alone, before any question of whether the claim is RIGHT. Phase 1's route
closed at its fifth gate, two gates before its bar, so no signal number was ever
produced, which is precisely what left its pre-registration provable after a
verdict had been read off it. Same design here, for the same reason.

**Why C1 is one half and not nine tenths.** The three prior deaths on this exact
ceiling sat at 98.7% versus 99.0% (`docs/specs/0066-bought-but-unused-window.md`),
69.7% (`docs/specs/0045-replay-damage-and-modifiers.md` §C) and 75.4%
(`docs/specs/0049-disable-duration-probe.md` §B.2). A ceiling of 0.90 would have
been cleared by disable presence at 75.4% — a direction this repo has already
killed. **A bar the known corpses would have passed is not a bar.**

**Why C2 is one in two hundred, and why small is the EXPECTED shape.** The one
properly-refereed narrow run this repo has is the BKB counterfactual: after
applying Valve's real 95 s cooldown, the honest residue was **21 deaths — 1.4% of
all deaths** (`pnpm probe:death-state`, 2026-08-11, over 1,474 deaths in the 16
banked matches; `docs/ANALYSIS-ROUTES.md`). C2 sits roughly three times BELOW
that precedent on purpose, so a rule genuinely narrower than the BKB case still
has room to exist. **State plainly, now and in the results: a fire rate of one or
two percent is the shape this direction is expected to have, and it is not a null
result.** The rejected value is 0.05, which would have excluded the only
comparable refereed run this repo has ever produced.

**The control is a FEASIBILITY ENUMERATION, not a statistical one (C5).** For a
deductive claim, «there was no out» is checked by a human reading the episode
evidence **BLIND** — the banked facts with the verdict withheld — naming every
candidate out they can see, and then checking each named out against banked data
or the datafeed: was the item owned; was it off cooldown; did the disable pierce
it; was there a gap in the lock. A **missed out** is one the human named and the
data confirms was available while the rule said there was none. Sample **n = 30**;
**bar ≤ 3 missed**. Thirty is the per-side minimum this repo's own validation
probe already uses; 3/30 is the same one-in-ten tolerance C4 uses, deliberately,
so the human control and the machine control are held to one standard. The
rejected value is 6/30 — one claim in five wrong is a confident counterfactual,
and a confidently wrong counterfactual destroys trust faster than an obvious
correct fact.

**The discrimination arm (C4) has never been run in this repo.** It is the
deductive analogue of a placebo window: construct the matched arm by inverting
ONLY the availability leg — same hero, same phase scope, same positional and
control conditions, availability leg SATISFIED instead of violated — and require
the rule to stay silent there.

**The standing instruction this section must obey.** `docs/ANALYSIS-ROUTES.md`
carries it in the killed table's own column: the next idea for the disable stream
**must not be a fourth way to ask «were you disabled»**. §C's candidate condition
must therefore change the POPULATION it fires on — narrow, hero-specific,
ability-specific, in the shape the eighteen shipped rules already use — rather
than re-ask the same question wearing a new field.

**The floor-reporting obligation (AVAIL-05).** `pnpm report:candidates` is re-run
and the delta stated in BOTH halves — corpus AND covered — including a zero
delta. The most recent published baseline, for reference only: measured
2026-08-21 over the default cohort with zero vendor calls, coaching-rate
**428/1,633 = 26.2%** corpus and **139/195 = 71.3%** covered; mechanism-rate
**258/1,633 = 15.8%** corpus and **128/195 = 65.6%** covered
(`.planning/phases/01-a-sixth-teaching-source/01-BASELINE.md`). The corpus grows
weekly, so the measuring run re-derives its own before-number rather than quoting
these.

**Adversarial answers (§C).**

- **Pass while false.** A condition can land inside `[0.005, 0.50)` because it is
  NARROW, not because it is RIGHT — narrowness is not correctness. This is
  exactly why C1 and C2 are gates that can only KILL and never confirm, and why
  C4 and C5 exist downstream of them. A second route to a false pass:
  `conditionsEvaluable` scoping the denominator to a tiny unrepresentative subset
  that carries the new factor. Mitigation: `|E| ≥ 5,000` is part of C2, and the
  coverage is printed beside the rate.
- **Fail while true.** The availability legs may land only PARTIALLY — if Tier B
  is deferred by `01.1-04-PLAN.md`, a genuinely real condition may be
  inexpressible and fire at zero. **That is a failure of the VOCABULARY, not of
  the claim**, and it must be reported as such, naming which leg was missing —
  never as «the availability axis is dead». A power gate kills a DESIGN against a
  POPULATION, never an idea.
- **Referee arithmetic.** C4's matched arm is drawn from the same episode corpus
  but inverts only the availability predicate, so it shares the population and not
  the predicate — which is the point of a matched arm. C5's referee is a human
  plus the datafeed, sharing arithmetic with nothing. The one live risk is that
  the availability leg is derived from the same `EpisodeFacts` the surrounding
  conditions read; C4 is precisely the check for that, and its failure mode — the
  leg is decorative — is named.
- **Units.** C1 through C5 are all rates or counts over stated denominators.
  There is no lift and no margin in this section, deliberately: the way not to
  repeat a margin defended against a noise band in a different unit is to have
  only one unit in the section.

### §D — level investment (swing two)

**Measured by `01.1-07-PLAN.md`. Zero vendor calls.**

The claim under test: **the victim's level or ability-point investment at the
death instant explains something a report can teach.** It is a deductive claim
too, so it owes the same first gate as §C.

| #      | Gate                                                                                    | Threshold                    | What it does                                                                                                                           |
| ------ | --------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **D0** | coverage — computed FIRST, because it needs no signal number                            | **≥ 500** evaluable episodes | Below it, §D reports a COVERAGE corpse: unmeasurable at today's population, and the licensed follow-up is coverage, never a lower bar. |
| **D1** | the base-rate ceiling                                                                   | `fireRate < 0.50`            | Identical to C1, for the identical reason.                                                                                             |
| **D2** | the usefulness floor                                                                    | `fireRate ≥ 0.005`           | Identical to C2, for the identical reason.                                                                                             |
| **D3** | the control that separates the claim from its restatement                               | stratum gap `≤ 10 pp`        | A wider gap means the condition is reading TEAM STATE, and the claim IS «the losing team is behind on levels».                         |
| **D4** | the unspent-ability-point reading, reported separately whatever the pooled reading says | its own D1/D2 gates          | `m_iAbilityPoints` is the one field here that is a CHOICE rather than a proxy for match state.                                         |

**D3 in full, because it is the one that matters.** «The losing team is behind on
levels» is a restatement of the RESULT, not a lesson — and it is the specific
defect this direction is most likely to be. The control is a stratified
comparison: the same condition evaluated within the stratum where the victim's
team is AHEAD on net worth and within the stratum where it is BEHIND. **The claim
survives only if the two strata's fire rates sit within 10 percentage points of
each other.** Ten is the same tolerance C4 uses for its false-fire rate, in the
same unit — percentage points of a rate — so §C and §D are held to one standard
and there is nothing to convert.

**The naming precondition, as a hard constraint and not a caveat.** Talents may
be **MEASURED but not NAMED**. `data/mechanics-snapshot.json` at patch 7.41e
holds 734 abilities and **zero** `special_bonus_*` entries, and the twelve
`CDOTA_Ability_Special_Bonus_*` classes in the dump are all generic —
`Armor_5`, `Attack_Damage_253`, `Attack_Speed_50`, `Attributes`, `Base`,
`HP_175`, `HP_200`, `HP_300`, `HP_Regen_4`, `Magic_Resistance_15`,
`Movement_Speed_15`, `Spell_Lifesteal_8` — none hero-specific. A hand-written
class-to-name table is banned (D-17, SPEC-0035, ADR-0015). **If a §D finding
requires naming a talent to be teachable, the finding is BLOCKED on the naming
precondition and says so.** It does not ship with a guessed name.

**One fact recorded here before §D runs, because the phase's own framing does not
carry it.** `m_nHeroFacetKey` **does not live on the hero unit entity**. In the
dump it appears on ABILITY entities and is ABSENT from every
`CDOTA_Unit_Hero_*` class. A facet reading is therefore an ability-entity read —
Tier-B-shaped work, not a Tier-A hero-field addition — and anyone planning it as
the latter is planning the wrong cost.

**Adversarial answers (§D).**

- **Pass while false.** A level condition can clear D1 and D2 purely because
  being low-level correlates with dying, which is exactly the restatement D3
  exists to catch — which is why D3 is checked before any claim is written.
- **Fail while true.** D0's coverage. These fields are forward-only, so a real
  effect can be invisible at today's population. That closes the direction as a
  COVERAGE corpse against a POPULATION, and the licensed follow-up is
  arithmetically fixed — more coverage — never a lower bar.
- **Referee arithmetic.** D3's strata come from the net-worth series in a
  different store from the episode facts the condition reads, and
  `m_iCurrentLevel` / `m_iAbilityPoints` are entity properties not derived from
  net worth. The check is stated so that a future author who wants to build the
  strata out of the same series knows it would void the control.
- **Units.** D3's tolerance is 10 percentage points of a rate, in the same unit
  as the rates it compares. No ratio appears in this section either.

## Non-goals / future

- **Shipping anything.** This spec measures nothing and implements nothing.
- **A sixth `LessonSource` union member.** Phase 1's post-close re-read
  established that no gate in this roadmap requires one: ADR-0020 §9 asks for an
  episode-class source reaching readers and `episode-rule` has satisfied that
  since 2026-08-15. This phase widens the CONDITION vocabulary on the existing
  source.
- **Validating any rule against the Immortal etalon corpus.** That leg is a
  logged corpse — the etalon holds zero positional episodes, permanently — and
  all eighteen shipped rules already take the datafeed lane. Any rule this phase
  ships takes the mechanics-basis ladder.
- **Damage mitigation, and anything resting on `damage.value`.** Gated
  elsewhere and deliberately untouched here.
- **Naming talents.** Blocked on the datafeed carrying `special_bonus_*`
  entries. Re-check on a future snapshot, never with a hand-written table.
- **A live surface for any of this.** Permanently out of scope — see the
  fair-play section.

## Results

_Empty at approval, by design._ Every verdict this phase produces is appended
BELOW this line, under a per-section heading, by the plan that measured it.
**Nothing above this line moves after approval**, so a single
`git diff <freeze-commit> HEAD -- docs/specs/0080-availability-layer.md` is the
proof that the bars predate their numbers. If a bar must change, the amendment
lands in an earlier commit than the first commit that produces a number for that
section, with both hashes named in the summary that reports it.
---

### §A results — measured 2026-08-22 by `01.1-03-PLAN.md`

**Reproduce with `pnpm probe:cooldown-referee -- --all`** over the 16 `.dem`
still on disk. 0 vendor calls. Datafeed `data/mechanics-snapshot.json`, patch
`7.41e`, taken `2026-07-30` — the patch rides every number quoted from it.

**Gate 0 — the class-to-key correspondence, measured.** The join is read out of
the replay's OWN `EntityNames` string table rather than written by hand, which
is a stronger form of what this gate asked for: `CDOTA_Item_BlinkDagger` resolves
to `item_blink` and `CDOTA_Item_TeleportScroll` to `item_tpscroll`, neither of
which any string transformation produces. **987 of 989** classes carry a name
(99.8%); **2,160 of 2,767** resolved item keys also appear in the same match's
own purchase/use stream (78.1%), the remainder being recipes, rune spawners, the
aegis and neutral enhancements — entities that exist but are never BOUGHT under
that key, named in the output rather than dropped silently. Four classes resolve
to two keys and are named (`CDOTA_Ability_Special_Bonus_Base`,
`CDOTA_Item_Dagon_Upgraded`, `CDOTA_Item_Recipe_Dagon`,
`CDOTA_Item_Recipe_BootsOfTravel`). **All four anchors resolve, so kill rule A0
does not fire.**

| #       | Threshold                     | Measured                                   | Kill rule                                    |
| ------- | ----------------------------- | ------------------------------------------ | -------------------------------------------- |
| **A1**  | `bounded >= 0.95`, n >= 1,000 | **99.0%** (80,535/81,372)                  | does NOT fire                                |
| **A2**  | `decay >= 0.90`, n >= 5,000   | **99.8%** (6,775,570/6,786,178)            | does NOT fire                                |
| **A2b** | `ceiling >= 0.99`             | **94.0%** (6,684,278/7,108,050) — MISSED   | cell reads "Folded into A2"; A2 did not fire |
| **A3**  | `startRate >= 0.90` pooled    | **96.6%** (2,610/2,702)                    | does NOT fire                                |
| **A3b** | `endRate >= 0.90` pooled      | **89.1%** (1,834/2,059) — MISSED           | cell reads "Folded into A3"; A3 did not fire |
| **A4**  | a candidate at >= 0.90        | **seconds remaining, 96.6%** (2,604/2,696) | names the semantic                           |

**A2b and A3b MISSED their thresholds, and both sentences must travel
together.** The frozen table gives each of them a threshold and, in the
kill-rule column, the words "Folded into A2" / "Folded into A3" — neither
carries a `fires` clause of its own, and the only §A rows that state one are A1,
A2, A3 and A4, all four of which cleared. That is what the frozen text says,
quoted rather than recalled; it is **not** a re-scoping, and "A2b missed 0.99 by
5 pp" may never be dropped from a quotation of this section.

Composition, disclosed BESIDE the miss and not instead of it: **417,577 of the
423,772 ceiling misses (98.5%) sat against a `m_flCooldownLength` the wire read
as `0`** — a running countdown whose DURATION the wire had not (or no longer)
published. That is a statement about `m_flCooldownLength`'s publication, not
about the countdown, and it is why `m_flCooldownLength` earns a NARROWER verdict
than `m_fCooldown` in `docs/DATA-VERDICTS.md`.

**A4, the fourth branch — the field is what its name says, and the two
alternatives are dead at zero.** Pooled over 2,696 post-use windows on the four
anchors: seconds-remaining **96.6%**, absolute ready-tick **0.0% (0/2,696)**,
elapsed-since-last-use **0.0% (0/2,696)**, none-of-the-three 3.4%. Three
corroborations, none of which needed the anchors: the per-window slope sits at
**-1.003/s** at the median; the correlation of `m_fCooldown` with the clock is
**r = -0.0263** over 7,108,050 readings, where an absolute ready-tick would need
a strong positive one; and the largest `m_fCooldown` ever seen is **480.0 s**
against a clock reaching **3,725 s**, which an absolute tick could not be.

**The controls.** The datafeed shares no arithmetic with the entity stream, as
argued before the run. The SECOND control — `deathStateProbe.ts`'s
purchase-and-use heuristic — agrees with the direct entity read on **112 of 112**
deaths (100.0%), with zero disagreements in either direction; it shares the
datafeed's 95 s with A3's `base`, which is why it is second and never deciding.
The owner join A3 rests on is itself reported as a measurement: **8,606 of 9,524
votes (90.4%)** agree with their player's winner, 159 players mapped, **2
ambiguous and DROPPED rather than guessed**, and the purchase-to-entity-creation
residual (an independent check on two clocks off two streams) is **0.033 s p50 /
1.200 s p90**.

**Where the datafeed, not the field, is the weaker side.** A1's largest single
outlier is **160 identities of `CDOTA_Item_TeleportScroll` reading a length of
100.0 s against the datafeed's single pinned 80**. The same key is also §B.4's
worst anchor. Two independent measurements, one in seconds and one in mana, say
the one value the datafeed pins for `item_tpscroll` is not the value these
matches applied. This run cannot say which side is wrong and does not claim to.

### §B results — measured 2026-08-22 by `01.1-03-PLAN.md`

Same command, same population, 0 vendor calls. Population: the **373,119**
banked `resourceSample` rows of the 16 replays on disk.

| #       | Threshold                           | Measured                                | Kill rule       |
| ------- | ----------------------------------- | --------------------------------------- | --------------- |
| **B0a** | `>= 0.999`                          | **100.0%** (373,119/373,119)            | does NOT fire   |
| **B0b** | `>= 0.999`                          | **100.0%** (373,119/373,119)            | does NOT fire   |
| **B2**  | separation `>= 20 pp`, n >= 500/arm | **88.0 pp +-1.1 pp**, n = 1,474 per arm | does NOT fire   |
| **B3**  | reported at `>= 0.80`, NO kill rule | **77.3%** (156,367/202,163)             | none, by design |
| **B4**  | `>= 0.75` over >= 100 uses          | **64.8%** (1,962/3,026)                 | **FIRES**       |

**B0.** Every row satisfies both bounds. `health == 0` occurs **0/373,119** times
— the stream emits only for ALIVE heroes, so the reading Plan 01 deliberately
left unbounded never arrives — while `mana == 0` occurs **6,195/373,119 (1.7%)**,
which is an emptied pocket and a real reading.

**B2.** At the bar's 2 s staleness: treatment median **11.5 pp** of maxHealth
against a placebo median of **99.6 pp**, separation **88.0 pp** with a bootstrap
95% half-width of **+-1.1 pp** in the same unit. The staleness curve is flat —
88.5 pp at 1 s, 88.0 pp at 2 s, 88.5 pp at 3 s — so the cadence is not carrying
the result. The placebo is seeded (`mulberry32`, seed **20260822**, printed by
the run) and drawn from the SAME hero in the SAME match, so no match-level or
hero-level confound can produce it. This is **4.4x the 20 pp bar** and the first
discrimination-style arm this repo has run.

**B3 came in at 77.3%, below the 0.80 reading level, and there is no kill rule
on it — in either direction.** The spec pre-committed that neither side carries a
prior verdict, so this may not be promoted to a bar now that the number exists,
and it may not be read as evidence against `m_iHealth` either. It is recorded and
left where it was put.

**B4 FIRES, and its consequence is the frozen one.** Quoted from the contract:
"below 0.75, `m_flMana` does not respond to a known expenditure and the mana leg
cannot carry «and he had the mana» — which, by the silence rule, closes the whole
«he had a stun» shape, not just the mana half." **The mana leg is closed and the
composite availability shape with it.** Per anchor:

| anchor                | cost | rate                  | observed drop p50 |
| --------------------- | ---: | --------------------- | ----------------: |
| `item_force_staff`    |  150 | **88.4%** (76/86)     |        144.0 mana |
| `item_glimmer_cape`   |  125 | **86.1%** (143/166)   |        119.0 mana |
| `item_black_king_bar` |   50 | **71.4%** (95/133)    |         45.0 mana |
| `item_cyclone`        |  175 | **44.7%** (17/38)     |        152.5 mana |
| `item_tpscroll`       |   75 | **37.9%** (468/1,234) |         57.0 mana |

Composition, again beside the fire and not instead of it: two of five anchors
clear 0.75 and three do not; `item_tpscroll` alone supplies **1,234 of the 3,026
qualifying uses (40.8%)** and its observed drop sits 18 mana under the datafeed's
pinned cost — the same key whose cooldown A1 found 20 s over. The observed drop
is in every case CLOSE to the pinned cost rather than absent, so the failure is
one of MAGNITUDE against a one-sided tolerance, not of a field that does not
move. **None of that reverses the fire.** The spec chose 0.75 rather than 0.95
explicitly because "another spend, a regen tick or a second item in the same
second lands inside the bracket" — regen was already priced into the bar, and
64.8% is below the bar that priced it.

**What would license a retry** (arithmetically fixed, never a lower bar): a
datafeed whose per-key values are verified against the game these matches were
played on, or a resource stream sampled faster than one second so the bracket
stops containing a regen tick. Both are coverage, not thresholds.

### What this licenses, and what it does not

- **Licensed:** a readiness term on `m_fCooldown` — «the ability was up» —
  refereed by A1/A2/A3/A4 and by a 112/112 heuristic agreement. Licensed too: a
  health term on `m_iHealth`/`m_iMaxHealth`, at 88.0 pp of placebo separation.
- **NOT licensed:** anything resting on `m_flMana`, and therefore — by the
  silence rule quoted above — the composite «he had a stun, it was up, and he
  had the mana» shape as a whole. `01.1-04-PLAN.md`'s Tier-B decision is taken
  against that, not against a hoped-for version of it.
- **Narrowed:** `m_flCooldownLength` is the duration where the wire publishes
  one, and it publishes `0` often enough that 98.5% of the ceiling misses sit
  there. A rule may not read a `0` length as «no cooldown».

### Tier B shipped — the possession leg, and what its join is worth (2026-08-22)

Appended strictly below the protocol; nothing above this line moved. Recorded
by `01.1-04-PLAN.md` after the founder answered its Task-1 checkpoint with
**`build`** — the full Tier B, both arrays, items AND abilities — against a
screen that showed him the 1.4% yield prior, the B4 falsification of the
`build` option's own headline, and the ability leg's missing falsifier.

Measured on match 8916184747, 0 vendor calls, one `.dem` already on disk.

| what was checked                                              | result                            |
| ------------------------------------------------------------- | --------------------------------- |
| item-state rows emitted (one per ALIVE hero-second)            | **25,778** — exactly the position count |
| occupied slot entries inside them                              | **537,028** across **218** distinct classes |
| classes outside `CDOTA_Item_` / `CDOTA_Ability_`               | **0**                             |
| handle resolution vs the entity's own serial (BOTH legs)       | **100.0%** (537,028/537,028)      |
| item ownership vs `m_iPlayerOwnerID` (ITEM leg only)           | **99.8%** (137,284/137,556), 0 absent, mapping one-to-one |
| ability class infix vs the owning hero's class (ABILITY leg)   | **100.0%** (152,301/152,301), 0 neutral-creep classes |
| …of which the infix route cannot judge                         | 247,171 resolutions over **15** classes, all named |
| entity class → Valve item key, via Valve's OWN name table      | items **144/144 (100.0%)**; abilities **56/74 (75.7%)** |
| unresolved slots                                               | 232,002, **all** ability slots 15–25; 229,630 point at an index nothing was networked at, 2,372 at `CDOTA_Item_IronwoodBranch` |

**The ability leg's second derivation does not exist and cannot be
manufactured.** No ability entity carries an owner property of any kind — 0 of
170 classes, searched exhaustively for
`owner|caster|m_hHero|m_hUnit|m_iPlayerID|m_nPlayer|player` — against 174 of 178
item classes that carry `m_iPlayerOwnerID`. The 100.0% serial check falsifies
the RESOLUTION, not the OWNERSHIP: it proves the handle named the entity the
wire said it named, and says nothing about whether a hero's ability array is a
statement of ownership. That is banked in `docs/DATA-VERDICTS.md` under a new
**UNFALSIFIED** heading rather than under Verified, and it is enforced
structurally rather than by prose — `playerOwnerId` is `null` on every ability
slot in the banked payload, and no consumer may read this stream at all.

### What Tier B adds to «what this licenses»

- **Licensed:** a possession term for ITEMS — «he had it in a slot» — on a join
  with two independent derivations. Combined with the readiness term already
  licensed above, `possession ∧ readiness` is a COMPLETE availability claim for
  any item Valve's datafeed prices at **zero mana** (120 of 179 active items on
  7.41e, headed by Blink Dagger), because there is no third leg to be silent
  about.
- **NOT licensed:** «the hero owned this ABILITY» as a measured fact, and
  anything resting on `m_flMana` — unchanged by this plan. Only **47 of 530**
  active abilities cost zero mana, so the dead affordability leg bites across
  91.1% of the ability population regardless of the ownership question.
- **Not yet asked:** what any of it is WORTH. The join has a verdict; the fire
  rate does not, and §C's pre-registered fire-rate-vs-base-rate bar is where
  that is decided. A 15-second cooldown is up most of the time, so «he had a
  Blink and it was ready» risks being a base rate — the ceiling that already
  killed disable-presence (69.7%/75.4%) and non-activation (98.7%/99.0%).

### §C results — the candidate, declared 2026-08-22 by `01.1-06-PLAN.md` BEFORE its number

**This section is written in a commit that contains no fire count.** §C's bar is
frozen at `0c89253` and this is the mirror obligation on the other side of the
measurement: the CONDITION is fixed in writing before it is counted, so neither
end of the comparison can be adjusted after the other is known.
`git log --oneline -- apps/api/src/scripts/episodeRulesProbe.ts` and
`git log --oneline -- docs/specs/0080-availability-layer.md` are the evidence.

**The candidate.** Ogre Magi (hero 84), support (`pos4`/`pos5`), any phase,
`{ maxHealthFraction: 0.25, minItemsOnCooldown: 1 }` — the victim died at or
under a quarter of his own health bar with at least one carried item still
running a cooldown.

**Why this candidate and not a wider one.** The datafeed says Ogre's kit holds
no mobility and no save: Fireblast is a single-target stun, Bloodlust an
ally-cast buff, Multicast a passive amplifier. The knowledge base already ships
that fact as `episode:ogre-magi:hp-is-not-an-escape`. A hero whose KIT contains
no out has only ITEMS for outs, which is the one hero shape where the
possession ∧ readiness term the vocabulary actually carries
(`availability.onCooldownCount`) is load-bearing rather than decorative. It also
obeys the standing instruction `docs/ANALYSIS-ROUTES.md` carries in its killed
table — it changes the POPULATION the claim fires on rather than re-asking «were
you disabled» through a new field.

The health leg is a FRACTION and never an absolute: §B2 verified
`m_iHealth`/`m_iMaxHealth` at 88.0 pp of placebo separation, and
`.claude/rules/analysis-quality.md` § Relative beats absolute puts «died under
400 HP» in the category that rots silently when a patch moves a base pool.

**The pre-registered sweep (C3).** Six cells, both legs swept, because sweeping
one leg with the other pinned would hide exactly the coupling C3 exists to
expose: `maxHealthFraction` ∈ {0.15, 0.25, 0.35, 0.50} at `minItemsOnCooldown`
≥ 1, and `minItemsOnCooldown` ∈ {1, 2, 3} at `maxHealthFraction` ≤ 0.25.

**The coverage reading, taken before the candidate was chosen** (`pnpm
probe:episode-rules -- --avail-coverage`, commit `6fbfd3f`, 0 vendor calls, no
condition evaluated and no share computed). Over 1,134 banked match rows and
**97,677 episodes**: `resources` present on **1,440/97,677 (1.5%)**,
`availability` on **1,474/97,677 (1.5%)**, both on **1,440/97,677 (1.5%)**;
**79 heroes** carry at least one availability-covered episode. Coverage is the
one quantity §C treats as pre-signal — C2's denominator clause and §D's D0 are
both computable from it with no fire count anywhere near them — which is why
reading it first commits nobody to a threshold, and why choosing a scope the
vocabulary can speak about at all is a scoping decision rather than a fishing
expedition.

### §C results — the fire rate, measured 2026-08-22 by `01.1-06-PLAN.md`

**Reproduce with `pnpm probe:episode-rules -- --avail-fire` and
`-- --avail-postmortem`.** 0 vendor calls; reads `match_episode_facts` only, one
match at a time. The bar is frozen at `0c89253`; the candidate is frozen at
`dd32dec`; this reading is the commit after both, and `git log` on either file
is the evidence that neither end moved.

**Verdict: the direction CLOSES at C1, the first gate.**

| quantity                                            | measured                    |
| --------------------------------------------------- | --------------------------- |
| `\|E\|` — evaluable, Ogre Magi                       | **52/97,677 (0.1%)**        |
| `\|F\|` — fired                                      | **31/52**                   |
| **fireRate**                                        | **59.6%**                   |
| base rate — the same conditions over every OTHER hero | **819/1,388 (59.0%)**       |

**The honest prior, quoted beside the measurement because it reframes which
failure this is.** §C pre-registered that small is the EXPECTED shape here and
named the scale: the BKB counterfactual, the one properly-refereed narrow run
this repo has, left a residue of **21 deaths — 1.4% of all deaths**. The
measured 59.6% is **roughly forty times that prior**. So this is not the failure
§C spent a paragraph warning against — it is the opposite one. The direction did
not die of being too rare to matter; it died of being too common to mean
anything. That distinction is the whole reason C1 is checked before C2.

**C1 — `fireRate < 0.50`: FAILED at 59.6%.** At or above one half the condition
describes the game rather than a decision, and §C's pre-registered consequence
is that the direction closes there, nothing further is measured and no
user-facing text is written. It was not written.

**The complement is the diagnosis, not a footnote.** The identical condition
over every hero that is NOT Ogre Magi fires at **59.0%** — **0.6 percentage
points** from the scoped figure. The hero scope, chosen for a real kit fact,
buys essentially nothing: this condition is a property of DYING, not a property
of Ogre Magi dying. That is the SPEC-0055 complement lesson arriving through a
different door.

**The sweep, and why it is reported but not read as C3.** All six cells were
computed in the same single pass as the fire count, so they exist; C3 sits
downstream of a gate that closed, so they are not a gate reading:

| swept cell            | fire rate over `\|E\|` = 52 |
| --------------------- | -------------------------- |
| `hp≤0.15 & onCd≥1`    | 24/52 (46.2%)              |
| `hp≤0.25 & onCd≥1` ← the declared candidate | **31/52 (59.6%)** |
| `hp≤0.35 & onCd≥1`    | 37/52 (71.2%)              |
| `hp≤0.50 & onCd≥1`    | 37/52 (71.2%)              |
| `hp≤0.25 & onCd≥2`    | 14/52 (26.9%)              |
| `hp≤0.25 & onCd≥3`    | 5/52 (9.6%)                |

**A numerical rescue exists in that table and is FORBIDDEN, and it would not
have worked anyway.** Three cells sit inside `[0.005, 0.50)`. Re-declaring one
of them as «the candidate» after seeing the numbers is a threshold moved after
its number — the precise defect the freeze of `0c89253` and the candidate freeze
of `dd32dec` exist to make impossible. It is recorded here rather than left
unsaid, because a rescue nobody names is a rescue somebody takes later. And it
is doubly dead: **C2's denominator clause fails independently** — `|E|` for this
condition set is 52 for Ogre and **1,440 corpus-wide against a frozen floor of
5,000**, so even a permitted re-declaration would close one gate later.

**The C2 coverage arithmetic, stated in full because it outlives this
candidate.** `conditionsEvaluable` requires the `availability` factor for ANY
condition set that touches an availability knob, and availability is present on
**1,474/97,677 (1.5%)** of banked episodes. `|E| ≤ 1,474` is therefore an
arithmetic ceiling on **every** availability condition set at today's
population — **3.4× below C2's frozen floor of 5,000** — before a single hero,
role or phase scope narrows it further. This is a COVERAGE corpse in §D0's exact
sense, and the licensed follow-up is fixed by that arithmetic: **more coverage,
never a lower bar.** Replay coverage is forward-only and grows one weekly
acquisition wave at a time.

**The post-mortem — which leg carried the base rate.** Run after the gate
closed, on each leg ALONE, which is strictly weaker than the conjunction that
had already failed, so it can rescue nothing by construction:

| leg alone      | Ogre Magi          | corpus-wide                |
| -------------- | ------------------ | -------------------------- |
| `hp ≤ 0.25`    | 42/52 (80.8%)      | 1,117/1,440 (77.6%)        |
| `hp ≤ 0.50`    | 52/52 (100.0%)     | **1,386/1,440 (96.3%)**    |
| `onCd ≥ 1`     | 37/52 (71.2%)      | **1,086/1,474 (73.7%)**    |
| `onCd ≥ 2`     | 18/52 (34.6%)      | 621/1,474 (42.1%)          |

**Both legs are base rates independently, and each fails for its own reason.**

1. **Health at a death is near-tautological.** 96.3% of banked deaths happened
   at or under half the victim's own bar; for Ogre it is 52 of 52. And this is
   §B2's verdict read correctly rather than contradicted: §B2 separated a DEATH
   from a random ALIVE second of the same hero in the same match by 88.0 pp,
   which is a statement that health is nearly CONSTANT across deaths. **A field
   verified as a death-state signal is thereby disqualified as a between-deaths
   discriminator** — the same property that makes it a good detector of «this is
   a death» makes it a bad one of «this death differs from that death». That
   generalises past this route and past this field.
2. **«Something of yours was on cooldown» is the disable question wearing item
   clothes.** 73.7% lands inside the 69.7% / 75.4% band that already killed
   disable presence twice, making it the **fourth** measurement in that band.
   `docs/ANALYSIS-ROUTES.md`'s standing instruction — the next idea for this
   stream must not be a fourth way to ask «were you disabled» — was obeyed at
   the level of the FIELD and broken at the level of the QUESTION. The
   availability leg did not escape that family; it rejoined it through a
   different stream.

**What this reading does NOT kill.** The vocabulary (four knobs, three-legged
option type, ability exclusion by construction), the parser extension (the Tier
B possession join at 99.8%), and both field verdicts (§A4 `m_fCooldown` VERIFIED
at 96.6%, §B2 `m_iHealth` VERIFIED at 88.0 pp) all survive intact and remain
reusable. What died is **this condition's fire rate**, on the first gate of a bar
frozen before it existed — not the availability layer, and not the idea that
what a player still held at the moment of death can teach.

### §C — the founder's ruling on how this result is FILED (2026-08-22)

The §C reading above is unchanged by this section: no number was re-measured, no
bar moved, and §C's pre-registered text is still byte-identical to its freeze at
`0c89253`. What the founder ruled is where the result is **filed**, and he ruled
it at the `gate="blocking-human"` checkpoint of `01.1-06-PLAN.md`.

**His verdict was `hold`, not `kill`** — «щось треба змінити» before this became
a record. Asked what specifically, he answered verbatim:

> **«Не вбивати на покритті — рядок має бути `gated`, не `killed`.»**

with this caveat visible on screen as part of the option he selected:

> «C2 провалюється на 1,474 проти 5,000 тому, що покриття мале й forward-only —
> воно РОСТЕ щотижня. "Напрям мертвий" і "напрям ще не вимірюваний" — різні
> записи. Але C1 (59.6% проти 0.50) провалився НЕ на покритті — це треба
> розвести в рядку.»

**The distinction he is drawing, stated once so nothing later blurs it.** Two
clauses of §C failed, and they fail for reasons of opposite character:

| clause                            | what failed                                        | does coverage growth change it?                                                                                                                           |
| --------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **C2** — `\|E\| >= 5,000`         | the POPULATION: 1,474 evaluable episodes today     | **Yes.** Forward-only and growing one weekly acquisition wave at a time. This is «not yet measurable», and it is the GATE                                 |
| **C1** — `fireRate < 0.50`        | the CONDITION: 59.6% against a ceiling of 0.50     | **No. Never.** A larger `\|E\|` makes 59.6% more PRECISE, not smaller — a base rate is a property of the population, not an artefact of its sample size |

**C1 is therefore not gated and is not waiting for anything.** The complement is
the proof rather than a corroboration: the identical condition over every hero
that is NOT Ogre Magi fires at **819/1,388 (59.0%)**, 0.6 pp away. A quantity
that lands within 0.6 pp of itself on a disjoint population is measuring the
population, and more of that population measures it again.

**What this ruling does NOT license.** It is not a re-reading of the numbers and
it does not revive the candidate. The three swept cells inside the passing band
(26.9% at `onCd>=2`, 9.6% at `onCd>=3`) stay **REFUSED** — the refusal was
written at `ae32f2c`, before the founder saw anything, and a `hold` on the filing
does not reopen a threshold. Nor does opening C2's gate rescue C1: a reopened
attempt needs a different condition **shape**, not the same shape on more rows.

**Filed accordingly:** `docs/ANALYSIS-ROUTES.md` § Routes — `gated`, with the two
failures separated inside the row as he instructed.

### §D results — the two candidates, declared 2026-08-22 by `01.1-07-PLAN.md` BEFORE their numbers

**This section is written in a commit that contains no fire count**, the same
mirror obligation §C discharged at `dd32dec`: §D's bar is frozen at `0c89253`
and the CONDITIONS are fixed in writing before they are counted, so neither end
of the comparison can be adjusted once the other is known.
`git log --oneline -- docs/specs/0080-availability-layer.md` and
`git log --oneline -- apps/api/src/scripts/cooldownRefereeProbe.ts` are the
evidence.

**§D names a claim, not a condition** — «the victim's level or ability-point
investment at the death instant explains something a report can teach» — and it
splits that claim across a pooled reading (D1–D3) and a separate
ability-point reading (D4). Two conditions are therefore declared, one for each.

**Candidate D-pooled — «you were outlevelled by the side that killed you».**
The victim's level at the death second was **at least 2 below the MEDIAN level
of the enemy heroes alive at that same second**.

Why this shape and not a simpler one, argued before the number:

- **Relative, never absolute** (`.claude/rules/analysis-quality.md` § Relative
  beats absolute, category 1). «Died under level 10» is a hardcoded number that
  a patch moves silently; a comparison against the heroes actually on the map
  self-normalises and needs no re-tuning, ever.
- **Against the ENEMY, not against the victim's own team.** «Below your own
  team's median» is a statement about your team's level DISTRIBUTION, which is
  much closer to the restatement D3 exists to catch. The enemy median is the
  matchup the victim actually lost, and it is the reading a lesson could be
  built on.
- **A margin of 2 levels, chosen for the mechanism rather than for a rate.**
  One level is inside the noise of a single creep wave; two is roughly the gap
  at which Dota's own level-scaled damage and durability separate two heroes.
  It is declared here because after a number exists it could not be.

**Candidate D-points — «you died holding power you had not taken».** The victim
died with **`m_iAbilityPoints >= 1`** — at least one earned and unspent ability
point.

This is §D4's field and it is read on its own line whatever D-pooled says,
because it is the one quantity in this group that is a CHOICE and not a proxy
for match state: every other field here moves because the match moved, and this
one moves because the player did not act. It is also the founder's own accepted
example of a lesson that needs no talent name — «ти протримав вільне очко
таланту 4 хвилини» — which is why it can be teachable while §D's naming ban
holds.

**Evaluability, declared with the conditions.** An episode is evaluable for
D-pooled when a banked resource row exists for the victim at the death second
AND at least one enemy hero has one at that second; for D-points when the
victim's own row exists. An episode missing either is EXCLUDED from the
denominator rather than counted as a non-fire — the standing rule that an
absent factor is never «behaviour absent».

**D3's strata, and the store they come from.** The stratum is
`Match.radiantNetworthLeads[minute]` — radiant net worth minus dire at each
match minute, from the CACHED STRATZ match, signed against the victim's own
side. It is deliberately a different store from the replay the condition reads
and shares no arithmetic with `m_iCurrentLevel`, which is the requirement §D's
adversarial answers wrote down. An episode whose minute has no lead, or whose
lead is exactly 0, is in neither stratum.

**What would make each gate fire, stated now so no reading can be re-narrated
later:** D0 fails below 500 evaluable episodes and the direction is a COVERAGE
corpse whose only licensed follow-up is more coverage; D1 fails at or above a
fire rate of 0.50 and the direction CLOSES there with nothing further measured
and no user-facing text written; D2 fails below 0.005; D3 fails above a 10 pp
gap between the two strata and the claim IS the restatement.

### §D results — the reading, measured 2026-08-22 by `01.1-07-PLAN.md`

**Reproduce with `pnpm probe:cooldown-referee -- --level-investment`.** 0 vendor
calls; reads `match_episode_facts`, the `resourceSamples` key of
`match_replay_derived`, and `matches`, one match at a time. The bar is frozen at
`0c89253`; the two conditions are frozen at `6bd4d99`; this reading is the
commit after both.

> **⚠ RE-READ 2026-08-22 ON A LARGER POPULATION — every figure in this section
> is the re-read, and the superseded one is named beside it.** The first reading
> ran on **13** covered matches: Windows Application Control had blocked the
> parser on 3 of the 16 replays sitting on disk, so their rows stayed pre-bump.
> `b976649` chose the launch mode by measurement instead of belief, those 3
> re-parsed, and the population became **16/16** — evaluable **606 → 742**.
> **The numbers moved because the DATA grew, not because a measurement was
> redone until it read better**, and the distinction is the whole reason the old
> figures are kept in view rather than overwritten.
>
> **Nothing above this section moved.** The bars, the kill rules and the
> controls are frozen at `0c89253` and still are; this is the RESULTS section
> and only results were touched. **The verdict is unchanged and is strictly
> STRONGER:** D3 is unreadable on **16/16** covered matches rather than 13/13,
> and **0 of 742** episodes land in a stratum rather than 0 of 606. A bigger
> population did not rescue the control — it widened the hole.

**Verdict: D0, D1 and D2 all PASS for both candidates — and the direction does
not survive, because D3 CANNOT BE READ AT ALL.**

| gate                         | D-pooled                 | D-points                 |
| ---------------------------- | ------------------------ | ------------------------ |
| **D0** — evaluable ≥ 500     | **742/97,677 (0.8%)** ✅ | **742/97,677 (0.8%)** ✅ |
| **D1** — fireRate < 0.50     | **193/742 (26.0%)** ✅   | **144/742 (19.4%)** ✅   |
| **D2** — fireRate ≥ 0.005    | ✅                       | ✅                       |
| **D3** — stratum gap ≤ 10 pp | **UNREADABLE**           | **UNREADABLE**           |

_Superseded 13-match reading (`606/97,677` evaluable; D-pooled `157/606`, 25.9%;
D-points `103/606`, 17.0%). Every gate landed on the same side of its bar then
as now._

**D3 is unreadable for a structural reason, and the reason is the finding.**
The stratum source declared at `6bd4d99` is `Match.radiantNetworthLeads` from
the cached STRATZ match — deliberately a different store from the replay, which
is what §D's adversarial answers required. Measured: **16/16 (100.0%) of the
covered matches carry NO net-worth series at all**, so **742 of 742** evaluable
episodes land in neither stratum. STRATZ never parsed these games. _(The
superseded 13-match reading said 13/13 and 606 of 606 — the three replays
`b976649` unblocked brought no net-worth series with them either, so growing the
population widened the hole rather than closing it.)_

**The two populations barely intersect, and that is the general lesson.** The
replay corpus on disk is public-cohort draws, and the vendor parses almost none
of a random public sample — `docs/ANALYSIS-ROUTES.md` records **526 of 1,237
public** against **1,154 of 1,633 account** matches. So «replay-covered» and
«vendor-parsed» are close to disjoint here, and **any control that referees a
replay-derived claim with a vendor-derived series inherits that intersection as
its ceiling.** This is the first time this repo has priced that, and it applies
to controls not yet written.

**§D's frozen wording decides the outcome, and it is not a judgement call.**
«**The claim survives only if the two strata's fire rates sit within 10
percentage points of each other.**» Two rates that do not exist do not sit
within 10 pp of each other. The claim therefore does not survive, **no
user-facing text is written, and none was.**

**Which KIND of failure this is — the distinction the founder drew at §C, applied
here by its own terms.** D3 failed on **COVERAGE of the control**, not on the
condition:

| clause                       | what failed                                                 | does coverage growth change it?                                                                                                                                         |
| ---------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D0/D1/D2**                 | nothing — all three passed                                  | —                                                                                                                                                                       |
| **D3** — stratum gap ≤ 10 pp | the POPULATION of the CONTROL: 0 episodes in either stratum | **Yes, but only through one specific acquisition** — a match that is BOTH vendor-parsed AND has a replay we obtained. That is not «wait»; it is a named kind of ingest. |

**The base-rate reading, which is a READING and not a gate** (§D's gates are
D0–D4 and a fifth invented now would be a bar chosen with a number in view).
Each evaluable episode draws ONE alive second of the SAME victim in the SAME
match and evaluates the identical condition there:

| candidate    | at the death    | at a random alive second | separation |
| ------------ | --------------- | ------------------------ | ---------- |
| **D-pooled** | 193/742 (26.0%) | 165/739 (22.3%)          | **3.7 pp** |
| **D-points** | 144/742 (19.4%) | 99/742 (13.3%)           | **6.1 pp** |

_Superseded 13-match reading: D-pooled 157/606 (25.9%) vs 143/604 (23.7%), **2.2
pp**; D-points 103/606 (17.0%) vs 75/606 (12.4%), **4.6 pp**. Both separations
came out WIDER on the larger population, which is the direction that matters
here: a future attempt now has a harder number to beat, not an easier one, and
quoting the old pair would hand it a bar 40–70% too low._

**D-pooled's 3.7 pp is the number a future attempt has to answer.** «Outlevelled
by two against the enemy median» is very nearly as true of a random second the
victim survived as of the second they died — it describes the MATCH, not the
death. This is §B2's lesson arriving from the other side: a field can fail to
discriminate between deaths (health), and a condition can fail to discriminate a
death from a non-death (this one). D-points separates **1.6× as far** (6.1 pp
against 3.7 pp) and is the half worth carrying forward — and it is also the half
that needs no talent name. _On the 13-match reading that ratio read 2.1× (4.6
against 2.2); the ORDER survived the population growing but the MARGIN did not,
which is exactly why the ratio is stated with both figures beside it rather than
as «twice as far»._

**The two free internal consistency checks, both clean.** Over 372,959
consecutive same-hero pairs: **experience never falls, 372,959/372,959
(100.0%)**, and **level never falls, 372,959/372,959 (100.0%)** _(superseded
13-match reading: 299,966/299,966 on both — three more replays added 72,993
pairs and not one violation)_. A violation of
either would have been a field-MEANING finding; there is none, so
`m_iCurrentLevel` and `m_iCurrentXP` behave exactly as their names claim on the
one axis that could have falsified them cheaply.

**Coverage, stated as the number it is rather than as «the corpus».** Of 97,677
banked episodes: **96,203 (98.5%) sit on a match with no resource stream at
all**, **0 (0.0%) on a PRE-BUMP resource stream** — the three matches that held
six-key rows were re-parsed by `b976649`, so that row of the probe's coverage
block is now empty — and **742 (0.8%) are evaluable**. 0 episodes were dropped
for a roster/slot disagreement, and 0 had a victim reading without an enemy
reading. _(Superseded 13-match reading: 288 (0.3%) pre-bump, 606 (0.6%)
evaluable. The 96,203 with no resource stream at all did not move, and will not
until acquisition waves widen it — see the `gated` row in
`docs/ANALYSIS-ROUTES.md`.)_

**The naming ban held and cost nothing.** Talents were MEASURED — 742 episodes
carry an unspent-point count, and 144 of them are non-zero — and not one talent,
facet or ability was NAMED anywhere. `data/mechanics-snapshot.json` at 7.41e was
re-derived this session: **734 abilities, ZERO `special_bonus_*` entries**, and
the dump's twelve `CDOTA_Ability_Special_Bonus_*` classes are all generic.
`apps/api/src/corpus/talentsAreNeverNamed.test.ts` now fails if that changes.
