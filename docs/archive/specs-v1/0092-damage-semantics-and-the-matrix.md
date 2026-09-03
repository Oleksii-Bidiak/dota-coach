> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: damage semantics — proving `value` and `damageType` before rendering either

- **Status:** implemented 2026-08-29 — bars measured, verdicts recorded,
  `replay:streams` DAMAGE section shipped gated on them. Founder verdict on
  the rendered output (Task 4 checkpoint) still pending.
- **Owner:** founder
- **Related:** SPEC-0045/0046 (the damage stream itself), SPEC-0056 (the prior,
  FAILED `damageType` decode this spec builds on and must not repeat verbatim),
  SPEC-0058 (`damageSource`, the ownership edge that already shipped),
  `01.4-05-PLAN.md`/`SUMMARY.md` (`replay:streams`, the CLI this spec's Task 3
  extends), `packages/core/src/domain/replayDerived.ts:326-388`
  (`DerivedDamageEvent`, carrying the standing opacity warning on both
  `value` and `damageType`), `docs/DATA-VERDICTS.md` (both prior corpse rows
  this spec cites and does not re-litigate), SPEC-0093 (AMENDS this spec's
  own KILL verdicts on `value` and `damageType` value `2` — see this file's
  own "Amendment (01.4-11)" section at the end for what changed and why the
  numbers above still stand).

## Problem / why

The founder was shown HEAL/ABILITY/PLAYERSTATS on his own match (`01.4-05`)
and replied, quoted verbatim:

> «не вистачає нанесеної шкоди, яким чином, який тип/типи, кому нанесений,
> також ще 9 героїв потрібні для повної картини, перетин даних - хто і по
> кому наніс шкоду, хто і скільки її отримав і як відбувався резист шкоди.
> проаналізуй і доповни, задай уточнюючі запитання»

The damage stream already carries almost everything this asks for — 46,866
events on his match, 12,175 hero-on-hero, each naming attacker, target,
inflictor, a type integer and a value integer. Two of those fields cannot be
rendered honestly today:

- `value` carries a standing warning in this repo's own domain layer: "NOT to
  be described as «the damage that landed» until the agreement against
  `m_flHeroDamage` is measured — this parser has read a field as the thing
  its name suggested and been wrong before" (`replayDerived.ts:337-341`,
  citing the `value`-on-a-death-entry corpse at 1.1% agreement).
- `damageType` was already put to a pre-registered decode in SPEC-0056 and
  **failed at its own 99% bar** (98.00% on referee 1, 6.2M events). That
  attempt is the precedent this spec must extend with a NEW referee, not
  repeat with a softer bar.

This spec pre-registers bars, kill rules and controls for three claims
(`value`, `damageType`, mitigation-without-a-mitigation-event) BEFORE any
number in this document exists. `apps/api/src/scripts/damageSemanticsProbe.ts`
(Task 2) measures against these frozen bars and records the verdict — pass or
kill — in `docs/DATA-VERDICTS.md`. Only what the probe earns is rendered in
`replay:streams`'s new DAMAGE section (Task 3).

## Scope

- **In scope:** the three claims below, their referees, their controls, and
  the DAMAGE section of `replay:streams` gated on their verdicts.
- **Out of scope:** re-running SPEC-0056's own referees verbatim (its
  verdict on the values it already tested stands); decoding `damageCategory`
  (SPEC-0056 already found it is not a small closed enum — 382 distinct
  values — and no claim here depends on it); any UI beyond the operator CLI;
  any detector or user-facing report insight built on these fields (that is
  Phase 1.5+ work and depends on this spec's verdicts landing PASS first).

## Behaviour (the contract)

### Claim A — `value` is post-mitigation damage actually dealt

**Population:** hero-on-hero damage events — `attackerHeroId` present AND
`targetHeroId` present — over every match whose `match_replay_derived` row
carries a non-null `damage` column (the decomposed-column population; see
"Data & dependencies" for why a legacy raw-embedded row is out of scope).

**Referee A1 — vendor cross-check.** Per hero, per match: sum `value` over
that hero's attacking events in the population above, and compare against
that same hero's `heroDamage` in the cached `matches.raw.players[]` row for
the same match (join key: `heroId`). Valve's own `heroDamage` is the
POST-mitigation total the client itself displays, so agreement with it is
what "actual damage dealt" means operationally here.

- Metric: `ratio = ourSum / heroDamage` per hero-match row.
- **PASS band (names `value` as post-mitigation):** median `ratio` in
  `[0.95, 1.05]` AND at least 80% of hero-match rows fall in `[0.85, 1.15]`.
- **PRE-MITIGATION band (kills the "post-mitigation" framing, does not
  merely miss it):** median `ratio ≥ 1.10` AND at least 80% of hero-match
  rows show `ratio ≥ 1.00` (the excess sits in ONE direction — systematically
  above heroDamage — not scattered around it).
- **Kill rule (opaque):** anything else — scattered disagreement in both
  directions, or a band this spec did not anticipate. `value` is declared
  opaque and is NEVER rendered; a corpse row goes into DATA-VERDICTS.

**Referee A2 — internal HP-delta check.** For consecutive damage events on
the SAME `targetUnit` (ordered by the stream's own array order, which is
chronological — manta processes the combat log sequentially and no event
carries an independent sequence number), the drop in `health` between the
two entries is the ACTUAL amount removed from that unit's health pool.
Compare it to the later event's claimed `value`.

- Metric: for each consecutive pair, `agrees = |value − hpDelta| ≤ max(1,
0.05 × value)` (5% relative tolerance, 1 HP floor for small hits).
- **PASS:** ≥90% of consecutive pairs on hero targets agree.
- **Kill rule:** <90% agree, OR the systematic-direction check mirrors
  referee A1's (if disagreements are one-sided toward `value > hpDelta`,
  state that explicitly — it corroborates the pre-mitigation reading even if
  A1 alone did not kill decisively).

**Combined verdict for Claim A:** `value` is named and rendered as "damage
dealt" ONLY if BOTH A1 and A2 clear their PASS bands. Either one killing
means `value` stays unrendered everywhere in Task 3 — counts and event
structure may still be shown, never a number claimed to be damage.

**Control — attacker↔target shuffle (placebo, matched to a mis-attribution
failure shape).** Within each match, randomly reassign the attacker↔target
hero pairing of every hero-on-hero event (preserving each event's own
`value`, `damageType`, timing and the constraint that attacker/target sit on
opposite teams), then recompute referee A1 on the shuffled assignment.
Because heroes in one match carry heroDamage totals that differ by up to 5×
(pilot match: 13,566 to 65,783), a random reassignment should NOT reproduce
close per-hero agreement — if it does, referee A1's apparent pass is a
volume-conservation artifact (the match's TOTAL damage happens to split
close to each hero's total regardless of who is credited), not evidence that
`attackerHeroId` correctly names who dealt it.

- Pre-registered kill rule: if the shuffled run's PASS-band hit rate comes
  within 20 percentage points of the real run's, Claim A's whole verdict is
  downgraded to KILL regardless of A1/A2's raw numbers — the referee cannot
  be trusted to discriminate real attribution from a random one.

### Claim B — `damageType` names physical / magical / pure

**The correction this spec makes to its own governing plan, recorded here
because it changes the discrimination test's design.** The originating plan
text describes the BKB leg as "a target under a magic-immunity modifier
(BKB) should stop taking the magical type." That describes FULL magic
immunity. **SPEC-0056 already measured that this is not what BKB grants on
patch 7.41e**: the item's own datafeed desc reads "Grants `spell_reduce`%
magic resistance and immunity to reflected and pure damage" — a 60%
RESISTANCE to magical damage, and full immunity only to reflected/pure. A
discrimination test built on "magical vanishes under BKB" would be
falsified by a mechanic this repo already measured, not by the enum. This
spec's leg B3 below is built on the CORRECT mechanic instead. (Logged as a
Rule 1 deviation in the plan's own terms — a bug in the instrument's design,
fixed before the instrument is built, per this repo's `analysis-quality.md`
"referee must not be a subset" and "state the mechanic from the datafeed,
never from memory" precedents.)

**Population partition.** Every damage event partitions cleanly into exactly
one of: (i) no `inflictor` (a plain/auto-attack) — this is the LOOSE
reading SPEC-0056 already established is the only usable one, because no
event on this corpus has ever carried `spellGeneratedAttack` as an explicit
`false` (that flag is a wire pointer: present only on inflictor-bearing
events); or (ii) `inflictor` present (an ability or item). These two
populations are COMPLEMENTARY, not one a subset of the other — the
"referee must not be a subset" trap SPEC-0056's own referee 2 (buildings, a
subset of referee 1) fell into does not apply to legs B1/B2 below.

**Leg B1 — hard referee, auto-attack ⇒ physical.** Population: no
`inflictor`. An auto-attack is physical damage by the rules of the game,
unconditionally — no named Dota mechanic makes a plain attack deal magical
or pure damage. Bar: **≥99% single-value agreement** — reusing SPEC-0056's
own pre-committed bar verbatim, because this is the identical mechanical
claim measured the identical way; softening it now to reach a nicer answer
than the 98.00% SPEC-0056 already recorded would be exactly the "founding
defect wearing a metric as a disguise" `analysis-quality.md` warns against.

- **PASS (≥99%):** that value is NAMED physical.
- **Kill (<99%):** stays a number, corpse row (a straight reproduction of
  SPEC-0056's own finding is an acceptable, expected outcome here — not a
  regression).

**Leg B2 — corroboration only, ability/item ⇒ non-physical candidate.**
Population: `inflictor` present. This is explicitly **not** a hard
mechanical guarantee — some abilities deal physical damage (critical-strike
procs) and some deal pure damage, so no bar here may claim exclusivity.
Reported as: the plurality value among this population, and its share.
**Pre-registered corroboration bar: ≥70%** for that plurality to count as a
genuine candidate worth testing further (a bar chosen to tolerate real,
named exceptions — crits, pure nukes — while still requiring true
dominance; below 70% the population is too heterogeneous to carry a single
candidate forward). This leg alone **never names anything** — it only
selects WHICH value leg B3 is tested against, matching SPEC-0056's own
treatment of soft/reduction evidence as corroboration, not naming.

**Leg B3 — the required magical/pure discrimination leg**, built on the
CORRECT 7.41e mechanic. Reuses the add→remove BKB-window join SPEC-0056
already built and proved (`modifierAbility === "item_black_king_bar"`,
paired by `(bearerHeroId, modifier)`, elapsed duration from the wire).
`spell_reduce` is read from `data/mechanics-snapshot.json` at run time, per
SPEC-0056's own rule never to hardcode it.

- **B3a — magnitude reduction (the referee SPEC-0056 did not run).**
  SPEC-0056 tested only the FREQUENCY/share of a value inside vs outside a
  BKB window, and explicitly refused to let that reduction form name
  anything because "enemies fight the BKB carrier" confounds frequency (its
  own §4 finding: ratio 0.71 against a 0.40 prediction). This leg instead
  tests the MAGNITUDE of individual events: `mean(value)` for the leg-B2
  candidate, restricted to events landing on a bearer while a BKB window is
  active, divided by `mean(value)` for the same candidate value on the same
  bearers OUTSIDE any window. A behavioural confound (enemies casting less
  often at a BKB target) does not bias the SIZE of the spells that do land —
  only their frequency — so this is a genuinely different test, not
  SPEC-0056's rerun.
  - Predicted ratio: `1 − spell_reduce/100` (currently 0.40 at
    `spell_reduce = 60`, read live, never hardcoded).
  - **PASS band:** observed ratio within ±0.15 of the predicted ratio (i.e.
    `[0.25, 0.55]` at today's `spell_reduce`).
  - **Kill:** outside that band, or the inside-window population for this
    value is smaller than `VANISH_MIN_OUTSIDE`-equivalent for a magnitude
    read (reuse the same `500`-event floor SPEC-0056 named, applied here to
    the OUTSIDE population, so a value with a handful of lifetime events
    cannot produce a spurious "60% reduction" from noise).
- **B3b — physical corroboration / discrimination (the "matched case where
  the out was available" `analysis-quality.md`'s Deductive lane item 4
  requires).** The SAME magnitude-ratio test, run on the leg-B1 physical
  value instead of the candidate. BKB does not affect physical damage, so
  the predicted ratio is 1.0.
  - **PASS band:** observed ratio within `[0.85, 1.15]`.
  - **Kill (discriminating failure):** if physical ALSO shows a reduction
    comparable to the candidate's, the "reduction" is a general confound
    (BKB carriers simply take less total damage for unrelated reasons — a
    positioning or focus-fire effect, not a type-specific mitigation), and
    B3a's pass is voided regardless of its own number. This is the silence
    test the Deductive lane requires: the claim must stay silent exactly
    where a confound would produce the same signal on the CONTROL case.
- **B3c — vanish, pure/reflected candidates.** For values NOT captured by B1
  or the B2 plurality (the residue — pilot data: type 0 and type 4), test
  whether their EVENT COUNT drops to near zero inside BKB windows (full
  immunity, not resistance, per the datafeed's own clause). Requires an
  OUTSIDE-window count ≥500 (SPEC-0056's own `VANISH_MIN_OUTSIDE`, reused
  verbatim, not reinvented) before a verdict may be printed at all.
  - **PASS (names the value pure/reflected):** inside-window count ≤5% of
    the rate predicted by the outside-window base rate (a near-vanish).
  - **Undecidable (not a kill, not a pass — an UNFALSIFIED row per
    DATA-VERDICTS' third category):** outside-window count <500. Given the
    pilot's tiny type-0/type-4 samples (272 and 63 events on ONE match) this
    is the LIKELY outcome on today's corpus and is pre-registered as such —
    an honest non-verdict, not smoothed into either neighbour.

**Naming rule, stated once so Task 3 has one place to read it:**

| value clears                        | is named                                              |
| ----------------------------------- | ----------------------------------------------------- |
| B1 alone (≥99%)                     | physical                                              |
| B2 (≥70% plurality) AND B3a AND B3b | magical                                               |
| B3c (decidable AND passing)         | pure / reflected                                      |
| none of the above                   | stays a bare integer, unnamed — an acceptable outcome |

**Type 4, named explicitly per the governing plan's own instruction.** The
pilot sample is MIXED — `pudge_meat_hook` (28 events) and
`skeleton_king_mortal_strike` (34) under type 4, but `pudge_meat_hook` ALSO
appears under type 0 (3 events) on the same match. No per-ability lookup
exists to settle this by inflictor identity (`data/mechanics-snapshot.json`
carries 734 abilities and ZERO `damage_type` fields — confirmed 2026-08-29,
the `damage_type` substring that does exist there is `pure_damage_type`
inside one ability's `specialValues`, an unrelated key, and is NOT the
referee here). Type 4 is named ONLY if B3c is decidable AND passes for it;
otherwise it is reported explicitly AS MIXED, with both inflictors and both
carrying type values printed, never averaged or smoothed into a single
story.

**Control — damageType label shuffle (placebo, matched to a
marginal-frequency-luck failure shape).** Within each match, randomly
reassign `damageType` labels across all damage events, preserving the
match's own marginal distribution of values (i.e. a permutation, not a
resample). Recompute leg B1's agreement rate on the shuffled labels.

- Pre-registered kill rule: because the marginal share of the plurality
  value (pilot: type 2 at 58.6%) sets a ceiling on what a permutation can
  "agree" with by chance restricted to the no-inflictor subset, the shuffled
  agreement rate must be reported and must fall at least 30 percentage
  points BELOW the real run's for leg B1's pass to be trusted as structural
  rather than a marginal-frequency artifact.

### Claim C — mitigation is readable without a mitigation event (two paths)

**There is no direct mitigation event to read.** `DOTA_COMBATLOG_
PHYSICAL_DAMAGE_PREVENTED` (declared-only), `DOTA_COMBATLOG_SPELL_ABSORB`
(declared-only) and `DOTA_COMBATLOG_ATTACK_EVADE` (declared-only) are
declared in manta's proto and observed **zero** times across all 18 replays
this repo has parsed — under CLAUDE.md's D-06 they may be NAMED as
declared-only and must never be cited as available. `DOTA_COMBATLOG_
MANA_DAMAGE` (declared-only) is the same. `DOTA_COMBATLOG_CRITICAL_DAMAGE`
is different: declared, observed 901 times, and already read
(`readDerivedCriticalDamage`) — it is a DAMAGE BONUS marker, not a
mitigation marker, and this claim does not lean on it.

Per the founder's own ruling, mitigation is answered by BOTH paths:

**Path 1 — WHY (modifiers active).** Scoped explicitly to the ONE
defensive mechanic this repo has already modelled: whether the target had
an active `item_black_king_bar` window (via `DOTA_COMBATLOG_MODIFIER_ADD` /
`DOTA_COMBATLOG_MODIFIER_REMOVE`, observed 197,119 / 196,139 times, already
read) at the instant of a damage event, reusing Claim B's window-join
machinery. **This claim does not model evasion, armor, or any other
defensive item/modifier** — that scope limit is stated in the render (Task
3), not left implicit, so "resistance" is never overclaimed beyond what was
actually tested.

**Path 2 — HOW MUCH (health delta).** Reuses Claim A's Referee A2 output
directly (not recomputed): the gap between claimed `value` and the observed
`health` drop, restricted to hero-on-hero events on players who carry at
least one BKB window in the match, split by inside/outside that window.

**Agreement bar (matched-population, not a subset — same bearer set in both
arms, only the inside/outside label differs):** the rate of "value exceeds
`hpDelta` by an amount consistent with `spell_reduce`" (Path 2's signal that
mitigation actually reduced the hit) must be **at least 20 percentage
points higher** for events Path 1 says were inside a BKB window than for
events on the SAME bearers outside any window.

- **PASS:** the two paths corroborate — WHY correctly predicts where HOW
  MUCH's gap opens.
- **Kill:** less than 20 points apart, or the wrong direction (inside-window
  events show LESS of a value/hpDelta gap than outside).

**Where the two paths disagree, Task 3 shows the disagreement rather than
picking one** — this is a rendering instruction, not a verdict override: the
PASS/KILL above governs whether the section may assert "mitigation
happened here" in prose; the raw inside/outside numbers print either way.

## Bars & kill rules — one table, so Task 2 has a single page to check against

| claim / leg          | bar                                                | kill rule                                                              |
| -------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| A1 vendor            | median ratio ∈ [0.95,1.05], ≥80% in [0.85,1.15]    | pre-mitigation band or scattered ⇒ opaque                              |
| A2 HP-delta          | ≥90% agree within 5%/1 HP                          | <90% ⇒ opaque                                                          |
| A control            | shuffled hit-rate ≥20pp below real                 | not ⇒ downgrade whole claim to KILL                                    |
| B1 auto-attack       | ≥99% single value                                  | <99% ⇒ opaque (SPEC-0056 precedent)                                    |
| B2 ability/item      | ≥70% plurality                                     | <70% ⇒ no candidate forwarded to B3                                    |
| B3a magnitude        | ratio ∈ [0.25,0.55] (pred. 0.40), outside pop ≥500 | outside band, or <500 outside events ⇒ not named magical               |
| B3b physical control | ratio ∈ [0.85,1.15]                                | physical also reduced ⇒ voids B3a regardless of its number             |
| B3c vanish           | inside ≤5% of predicted rate, outside pop ≥500     | outside <500 ⇒ undecidable (not a kill); else outside band ⇒ not named |
| B control            | shuffled agreement ≥30pp below real                | not ⇒ leg B1's pass is not trusted as structural                       |
| C                    | inside-window gap-rate ≥20pp above outside         | <20pp or wrong direction ⇒ opaque, paths disagree                      |

Nothing in this table may be edited by Task 2. A number in this document
before Task 2 runs is a defect in this spec, not a result.

## Acceptance criteria (testable)

- [x] `pnpm probe:damage-semantics` exists, runs with 0 vendor calls, and
      re-runs to the same numbers (deterministic — the shuffle controls use
      a fixed, printed seed). **Caveat, stated rather than hidden:** the
      corpus itself grows mid-run (Plan 04's concurrent acquisition), so a
      re-run's exact numbers move with the denominator — the ALGORITHM is
      deterministic for a fixed input, the input is not fixed today.
- [x] Every bar above is measured and printed as PASS or KILL, with its
      number, against every match carrying the decomposed `damage` column
      (denominator stated explicitly, since a concurrent acquisition wave is
      growing it while this plan runs). Measured 2026-08-29 over 36 matches.
- [x] Both verdicts (Claim A, Claim B per named value, Claim C) land in
      `docs/DATA-VERDICTS.md` in the house format, pass or corpse, in the
      same commit as the probe report.
- [x] `replay:streams`'s DAMAGE section (Task 3) names a unit or a type ONLY
      where this spec's bars were cleared; everywhere else it renders raw
      counts/structure with a note pointing at the DATA-VERDICTS row.
- [x] `pnpm docs:field-audit` green — every `DOTA_COMBATLOG_*` name above is
      in the inventory, and the four declared-only names carry the literal
      `declared-only` marker wherever cited.

## Fair-play check

Green. Post-match only: reads the operator's own banked `matches.raw` and
`match_replay_derived` rows and the `data/mechanics-snapshot.json` datafeed
snapshot. 0 vendor calls (both the damage stream and the vendor
`heroDamage`/`heroHealing` figures are already banked). Nothing here is
live-adjacent — `visibleToRadiant`/`visibleToDire` are present on this
stream but this spec does not read them, and per the founder's own test
(`.claude/rules/fair-play.md`) a post-match render of anything obtainable
from a replay a player could load themselves is Green regardless.

## Data & dependencies

- `match_replay_derived.damage` / `.modifiers` (jsonb columns, SPEC-0085
  decomposition) — the decomposed-column population only. A row whose damage
  stream still lives inside `raw` (pre-decomposition; measured 2026-08-29:
  217 rows carry `damage` via `raw` or the column, only 29 via the column)
  is OUT OF SCOPE for this spec's probe: reading it would require exactly
  the `raw`-reconstruction pattern this phase's OOM incident forbids. This
  is a real, named scope limit, not an oversight — Task 2 states the
  resulting denominator plainly.
- `matches.raw.players[].heroId` / `.heroDamage` / `.heroHealing` — the
  cached STRATZ payload, already banked, 0 vendor calls.
- `data/mechanics-snapshot.json` → `items.item_black_king_bar` (`desc`,
  `specialValues.spell_reduce`), read live per SPEC-0056's own rule, never
  hardcoded.
- Combat-log types cited: `DOTA_COMBATLOG_DAMAGE` (observed, read),
  `DOTA_COMBATLOG_MODIFIER_ADD` / `DOTA_COMBATLOG_MODIFIER_REMOVE`
  (observed, read), `DOTA_COMBATLOG_CRITICAL_DAMAGE` (observed, read, not
  leaned on by any claim here), `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED`
  (declared-only), `DOTA_COMBATLOG_SPELL_ABSORB` (declared-only),
  `DOTA_COMBATLOG_ATTACK_EVADE` (declared-only), `DOTA_COMBATLOG_
MANA_DAMAGE` (declared-only).
- Before this spec: `docs/DATA-VERDICTS.md` already carries `value` on a
  death entry (corpse, NOT gold) and both damage-type enums (corpse, opaque
  after SPEC-0056's decode). Neither row is re-litigated — Claim A concerns
  `value` on a DAMAGE entry specifically (a different type from the death
  entry SPEC-0042 measured), and Claim B is a NEW referee set (B2/B3) on the
  SAME enum SPEC-0056 already tried and failed with a different referee.

## Verification protocol (per `docs/specs/TEMPLATE.md`)

- [x] **Bar and kill rule pre-registered** — the table above, written before
      Task 2 runs and frozen for the remainder of this plan.
- [x] **At least one control per claim** — Claim A: attacker↔target
      shuffle (mis-attribution failure shape). Claim B: damageType label
      shuffle (marginal-frequency-luck failure shape) PLUS the B3b physical
      control (a matched-case discrimination test, per Deductive lane item
      4). Claim C reuses Claim A's referee and Claim B's window machinery
      rather than inventing a third control shape for the same population.
- [x] **The referee is not a subset of the population under test** — B1
      (no inflictor) and B2 (inflictor present) are COMPLEMENTARY
      partitions, not one a subset of the other (unlike SPEC-0056's own
      referee 2, which WAS a subset of referee 1 and is not repeated here).
- [x] **The verdict lands in `docs/DATA-VERDICTS.md`** (Task 2, same commit
      as the probe report) — done: one new Verified row, one extended
      corpse row, two new corpse rows.

## Non-goals / future

`damageCategory`'s 382-value tail (SPEC-0056's own open BACKLOG row,
untouched here). Any detector, report insight, or user-facing prose built on
a PASS verdict from this spec — that is Phase 1.5+ work, gated on these
verdicts landing, not assumed by writing this spec. Modelling any defensive
mechanic beyond BKB for Claim C (evasion, armor, other magic-resist items) —
named explicitly as future scope, not smuggled in as "resistance" today.

## Measured outcome (Task 2, run 2026-08-29)

`pnpm probe:damage-semantics`, 0 vendor calls, over **36 matches** carrying
the decomposed `damage` column (grew from 29 mid-run — Plan 04's concurrent
acquisition wave, expected per the phase's own concurrency note, not a
defect). Full per-leg output is reproducible by re-running the command; the
summary below is what each bar's frozen number decided.

| claim / leg                                 | verdict                         | number                                                                                                                                |
| ------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| B1 auto-attack ⇒ physical                   | **KILL**                        | 97.76% (408,060/417,396) vs 99% — reproduces SPEC-0056's 98.00% almost exactly, on fresh, independent data                            |
| B2 ability/item plurality                   | PASS (corroboration only)       | 76.13% (540,198/709,609)                                                                                                              |
| B control (label shuffle)                   | PASS                            | real 97.76% vs full-corpus marginal 46.30%, gap 51.46pp                                                                               |
| A1 vendor cross-check                       | **KILL**                        | median 1.043, only 50.13% in [0.85,1.15] (n=375) — neither band                                                                       |
| A control (attacker↔target shuffle)         | PASS                            | real in-band 50.13% vs shuffled 22.78%, gap 27.36pp                                                                                   |
| A2 HP-delta                                 | **KILL**                        | 34.66% agree (n=441,068); 80.56% show value>hpDelta, one-sided                                                                        |
| B3a magnitude reduction (candidate value 2) | **KILL**                        | ratio 0.911 vs predicted band [0.25,0.55]                                                                                             |
| B3b physical control (discriminator)        | **KILL — voids B3a**            | ratio 2.212 vs [0.85,1.15] — physical damage is 2.21× BIGGER inside a BKB window, a fight-intensity confound, not a resistance signal |
| B3c vanish — value 0                        | **PASS — NAMED pure/reflected** | inside 567 / outside 16,470 = 3.44% ≤ 5% bar                                                                                          |
| B3c vanish — value 4                        | KILL (near-miss)                | inside 300 / outside 5,308 = 5.65% vs 5% bar                                                                                          |
| C — WHY vs HOW MUCH                         | **KILL — wrong direction**      | inside gap-rate 50.98% (n=10,416) vs outside 62.15% (n=131,750), diff −11.17pp against a required +20pp                               |

**What this licenses for Task 3, per the naming rule table above:**

- `value` stays **UNRENDERED** as "damage dealt" everywhere — Claim A killed
  on both referees. Counts and event structure may still print.
- `damageType` values `1` (physical) and `2` (magical) stay **UNNAMED** —
  both legs required for each failed (B1 just under its bar; B3a/B3b
  mutually void each other). They render as bare integers.
- `damageType` value `0` is **NAMED pure/reflected** — the one genuine new
  fact this run earned, via the vanish leg SPEC-0056 never ran because it
  tested the wrong candidate (magical, not pure) against the vanish clause.
- `damageType` value `4` stays explicitly **MIXED**, per its own pilot
  evidence and its own near-miss vanish result — never smoothed into 0 or 2.
- Claim C's two paths (BKB-window presence, HP-delta gap) may print their
  raw inside/outside numbers, but Task 3 may not assert "mitigation
  happened here" from them — the corroboration failed, in the wrong
  direction.

Both verdicts recorded in `docs/DATA-VERDICTS.md` in the same commit as the
probe (one new Verified row for value `0`; the existing "both damage-type
enums" corpse row extended; two new corpse rows for Claim A's `value` and
Claim C's mitigation corroboration).

## Amendment (01.4-11, 2026-08-29): both KILLs above were wrong-instrument, not wrong-answer

**Every number in the table above stays on the record, unedited — this is
the true result of the STATISTICAL instruments run against them.** Both
were later reopened by a categorically DIFFERENT instrument (SPEC-0093
Claim A″), never by re-running A1/A2/A2′ with a softer bar:

- **`damageType` value `2` (candidate here, still unnamed above)** is now
  **NAMED magical** — not via this spec's own B3a/B3b legs (which stay
  KILLed as measured: BKB-window fight intensity confounds the magnitude
  reading 2.21×, exactly as recorded), but via SPEC-0093's D2 leg,
  corrected 01.4-11 to query Dagon's full five-tier witness family instead
  of the bare `item_dagon` string this spec's own follow-up (01.4-10)
  originally under-counted. 86/86 events, all five tiers, damageType 2 —
  see SPEC-0093's own "Correction (01.4-11)" section for the full record.
- **`value` (Claim A, KILLed here on both A1 and A2)** is now **PROVEN as
  post-mitigation damage dealt**, not by a third statistical referee (this
  spec's own A1/A2 numbers above stand exactly as measured — the
  percentage-based approach genuinely could not answer this question,
  which is the lesson, not a bug) but by SPEC-0093 Claim A″: a
  fixed-damage witness (`item_dagon`'s own listed, unconditional damage
  constant) reproduces exactly, on independently-known zero-resistance
  targets, four times with zero exceptions. A deterministic "does a known
  number appear" test succeeded where every statistical "do two aggregates
  agree" test (this spec's A1/A2, SPEC-0093's own A2′) had failed — see
  SPEC-0093's "Amendment (01.4-11)" section for the full protocol and
  result.

Both corrections are recorded in `docs/DATA-VERDICTS.md` in the same commit
as this amendment, extending (never replacing) the rows this spec's own
Task 2 already wrote.
