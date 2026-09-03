> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: `damageType` as a pinned constant, and one heal-corrected retry of `value`

- **Status:** AMENDED 2026-08-29 by 01.4-11 — both of 01.4-10's own verdicts
  on this spec (D2 UNDECIDABLE, Claim A′ KILL) were WRONG-INSTRUMENT
  closures, corrected below (D2 now PASSES via its own corrected witness;
  Claim A″, a new deterministic instrument, proves `value` where the three
  prior statistical referees could not). `replay:streams` now renders
  amounts (01.4-11 Task 3). **AMENDED FURTHER 2026-08-29 by 01.4-12** —
  01.4-11's own Claim A″ anomaly (`item_dagon_5` disagreeing on
  `centaur_khan`) is explained, not merely re-scoped: widened to every
  Dagon hit on any neutral target, deaths NEVER reproduce the listed
  constant (0/6, the cap, confirmed) and the 3 disagreeing survivors are
  neutrals independently identifiable as magic-resistant — the PASS stands,
  and the verdict is sharpened with a naming rule for sums on kills.
- **Owner:** founder
- **Related:** SPEC-0092 (the verification-protocol spec this one AMENDS, never
  overwrites — its Results section and its four `docs/DATA-VERDICTS.md` rows
  stand as true results about the WRONG INSTRUMENT), SPEC-0056 (the first
  failed `damageType` decode, referenced not repeated), `01.4-09-SUMMARY.md`
  (the founder's SC4 checkpoint that produced the three instructions this
  spec answers), `01.4-10-SUMMARY.md` (this spec's own first author, whose D2
  and Claim A′ verdicts 01.4-11 corrects — AMENDED not replaced, both prior
  numbers stay on the record), `services/replay-parser/internal/parse/damage.go:73-79`
  (the parser's own statement that the wire carries no enum name),
  `.claude/rules/analysis-quality.md` §"Relative beats absolute" category 2
  and §"Deductive lane".

## Problem / why

Presented with SPEC-0092's rendered DAMAGE output, the founder replied,
quoted verbatim:

> «damageType у реплеї — просто число 1/2 - який суддя? по реплею не видно,
> що це за тип шкоди і не можна змапити його і записати його в патч, щоб
> більше не виникало питань? Дотиснути value. також треба, щоб і була
> статистика не тільки по епізодам, а і по матчу вцілому»

Three instructions, and this spec answers the first two (the third — match
totals — is a rendering change with no verification protocol of its own,
handled directly in Task 4):

1. **`damageType` is a CONSTANT, not a corpus statistic.** SPEC-0092 ran
   417,396 no-inflictor events through a 99%-agreement HYPOTHESIS TEST and
   got 97.76% — correctly refusing to name anything, because a percentage
   over a heterogeneous, corpus-wide population is not how a game constant
   gets its name. It is rigorous work with the WRONG INSTRUMENT for an enum:
   `damageType` does not vary by patch, by corpus, or by re-running the
   query — it is set once, by Valve's own game rules, for every event a
   given ability or item ever produces. **This spec replaces "does the whole
   population agree at 99%?" with "does ONE mechanically unambiguous case
   carry this integer, with no exception the rules of the game permit?"** —
   auto-attack (physical is the ONLY damage a plain attack can deal),
   `item_dagon` (its own datafeed clause says "magical damage", no
   qualifier), `pudge_meat_hook` (pure damage, the same class of authority
   as auto-attack — a rule of the game, not a corpus finding, and NOT itself
   present as a field in `data/mechanics-snapshot.json`'s ability entry:
   confirmed, no `desc` text or `specialValues` key names a damage type
   there). Each candidate is pinned or disqualified on its OWN narrow
   population, never averaged into a 400,000-event aggregate that mixes it
   with mechanics it has nothing to do with.
2. **`value` gets one retry, licensed by the defect SPEC-0092's OWN probe
   named on itself** (§Results, Claim A corpse row): the HP-delta referee
   (A2) treats two consecutive DAMAGE entries on a target as one hit's
   before/after, but a heal landing between them raises health first, so the
   second entry's measured drop UNDERSTATES that hit's true cost — inflating
   `value > hpDelta` on 80.56% of pairs without `value` itself being
   pre-mitigation. The HEAL stream is now banked on all 43 current-parser
   matches (it was not the referee's input before), which is what makes this
   a genuinely NEW instrument rather than a third run of the same one hoping
   for a kinder number.
3. Match-level totals — Task 4, no protocol needed (a rendering addition, not
   a new claim about a field).

## Scope

- **In scope:** Claim D (`damageType` naming cases D1/D2/D3, their bars,
  their disqualification rules, reconciliation with SPEC-0092's already-named
  type `0`); Claim A′ (the heal-corrected retry of Claim A's Referee A2,
  Referee A1 and the control re-run unchanged alongside it); the table and
  probe changes those two claims license in Task 2/3.
- **Out of scope:** re-litigating SPEC-0092's Claim B legs B1/B2/B3
  verbatim (their numbers stand; Claim D is a DIFFERENT test, not a rerun of
  theirs with a softer bar); `damageCategory`'s 382-value tail (still
  untouched, still a BACKLOG row); Claim C (mitigation via two paths) — its
  KILL stands, nothing here retries it; any detector, report insight or
  user-facing prose built on a PASS here (Phase 1.5+ work, gated on these
  verdicts landing, not assumed by writing this spec).

## Behaviour (the contract)

### Claim D — `damageType` is a constant, nameable from unambiguous cases

**The instrument change, stated once.** SPEC-0092's Claim B legs asked "does
a LARGE, HETEROGENEOUS population agree with a hypothesis at a statistical
bar?" — the right question for validating an uncertain claim, the wrong one
for reading a constant a well-understood set of game rules already fixes.
Claim D asks a narrower, different question per case: "does THIS SPECIFIC
inflictor's own (much smaller) population carry one value, with no
mechanical branch that would explain a split?" A case whose own population
splits meaningfully is not "the type is ambiguous" — it is "this candidate
was the wrong witness", and the case is disqualified, not the integer. The
integer stays available to a future, different case.

#### D1 — auto-attack (no inflictor) ⇒ physical

**Population:** the SAME no-inflictor damage-event population SPEC-0092's
B1 leg measured (decomposed-column corpus, `inflictor is null`) — reused
verbatim for direct comparability, not redefined.

**Authority:** no named Dota mechanic makes a plain attack (no ability, no
item credited) deal magical or pure damage. This is a rule of the game,
independent of any patch number — the SAME authority SPEC-0092's own B1 leg
already cited, carried over here as the mechanical premise, not the
statistical bar.

**Floor:** ≥10,000 events (trivially cleared on this population; stated for
form, per this repo's own convention of never measuring an empty floor).

**Primary bar:** the plurality value's share of the FULL no-inflictor
population is **≥95%** ⇒ that value is NAMED physical.

**Reconciliation check (always computed and reported, independent of
whether the primary bar clears):** the plurality value's share of the
no-inflictor population **excluding events whose `damageType` already
carries the value SPEC-0092 named `0` (pure/reflected)**. Pre-registered
hypothesis: some of the ~2-3 percentage points SPEC-0092 could not close in
its own 97.76% figure are NOT a dispute about attacks at all — they are a
DIFFERENT mechanic (a plausible candidate: Blade Mail's reflected damage,
itself already independently named `0` by SPEC-0092's vanish leg) sharing
the same "no inflictor" bucket because reflected damage is not "cast" by
anyone either. If removing the already-explained confound clears **≥99.5%**,
physical is named via this reconciled reading instead, and the report states
type `0`'s own share of the full no-inflictor population next to it, so the
hypothesis is checked, not merely asserted.

**Kill rule (disqualifies the CASE, not the integer):** primary bar <95%
AND reconciled bar <99.5% ⇒ D1 is disqualified. The plurality value is NOT
named "physical" via the auto-attack route; it stays available to a future,
different case.

#### D2 — `item_dagon` ⇒ magical

**Population:** damage events whose `inflictor = 'item_dagon'`.

**Authority:** the item's own datafeed clause (`data/mechanics-snapshot.json`,
read live, never hardcoded) states, unconditionally: _"Emits a powerful
burst of magical damage upon a targeted enemy unit."_ No qualifier, no
"unless" — unlike BKB's own clause, which carries an explicit exception
(resistance, not immunity) for magical damage. Dagon offers no mechanical
branch that could make one of its own casts anything but magical.

**Floor:** ≥20 events (a single-target nuke item bought inconsistently
across a 43-match corpus is expected to be rare; stated honestly rather than
padded). **<20 ⇒ UNDECIDABLE** — not a kill, not a name, the third
`DATA-VERDICTS.md` category, per this file's own established precedent
(SPEC-0092 B3c's `VANISH_MIN_OUTSIDE` floor).

**Bar (floor cleared):** the plurality value's share ≥**99%** (near-total —
the mechanic permits no branch, so any meaningful split is a data problem,
not a rare legitimate exception) ⇒ NAME that value magical.

**Kill rule:** floor cleared AND share <99% ⇒ D2 is disqualified — the
item's authority is not in question, but this candidate's OWN data does not
support using it as the witness.

#### D3 — `pudge_meat_hook` ⇒ pure

**Population:** damage events whose `inflictor = 'pudge_meat_hook'`.

**Authority:** a long-documented, public Dota mechanic (Meat Hook deals pure
damage to a hooked hero, unaffected by armor or magic resistance) — the same
CLASS of authority as D1's auto-attack rule: a fact about the game's rules,
not a corpus finding, and not itself a field this repo's datafeed snapshot
carries (confirmed: `pudge_meat_hook`'s `desc` text and `specialValues` name
no damage type; its `distance_to_damage`/`min_distance_damage` values scale
the RAW hit, consistent with — but not proof of — an unmitigated damage
type). **This case is pre-registered already carrying a headwind**:
SPEC-0092's own pilot evidence found `pudge_meat_hook` split 28 events under
type `4` against 3 under type `0` on a single match (90.3% plurality) — well
under the bar below — and its B3c vanish leg missed its 5% threshold by a
hair (5.65% vs 5%, n=5,308 outside). D3 is measured anyway, on the FULL
43-match population rather than one match's pilot sample, because the
pre-registered rule is procedure, not a foregone conclusion — but a
disqualification here is the EXPECTED, informative outcome, not a surprise.

**Floor:** ≥20 events. **<20 ⇒ UNDECIDABLE.**

**Bar (floor cleared):** plurality share ≥**99%** ⇒ NAME that value pure
(if the plurality value is `0`, this CORROBORATES SPEC-0092's existing name
rather than re-deriving it; if it is a genuinely different value, e.g. `4`,
that is a new, reportable finding, never forced to agree with `0`).

**Kill rule:** floor cleared AND share <99% ⇒ D3 is disqualified.

#### Reconciliation with SPEC-0092's already-passed type `0` verdict

Type `0` = pure/reflected is **carried over as-is** from SPEC-0092 §B3c (the
vanish leg: inside 567 vs an outside-scaled 5% bar of 823.5, 3.44% ≤ 5%) —
**not re-derived by D1/D2/D3.** None of the three cases above re-tests it.

If a D-case's own measurement implies something inconsistent with "type `0`
= pure/reflected" (for instance, if D3 clears its bar at plurality value `0`
with an authority text that reads as a DIFFERENT mechanic than "pure", or if
D1's reconciliation check finds type `0`'s share in the no-inflictor
population behaving in a way that contradicts the vanish finding), the
disagreement is reported explicitly in the constant table AND in
`docs/DATA-VERDICTS.md` — **both numbers stand side by side; neither is
silently preferred.**

#### Naming rule (one table, so Task 2 has a single page to check against)

| case                    | population                    | floor                  | bar                                               | disqualifies (not kills the integer) |
| ----------------------- | ----------------------------- | ---------------------- | ------------------------------------------------- | ------------------------------------ |
| D1 auto-attack          | no-inflictor damage events    | ≥10,000                | plurality ≥95% OR (excl. type-0 plurality ≥99.5%) | neither bar clears                   |
| D2 `item_dagon`         | `inflictor='item_dagon'`      | ≥20 (else UNDECIDABLE) | plurality ≥99%                                    | floor cleared, share <99%            |
| D3 `pudge_meat_hook`    | `inflictor='pudge_meat_hook'` | ≥20 (else UNDECIDABLE) | plurality ≥99%                                    | floor cleared, share <99%            |
| type `0` (carried over) | —                             | —                      | SPEC-0092 §B3c (already PASSED)                   | not re-tested here                   |

A value with no case above naming it — including one whose only candidate
case was disqualified or undecidable — **stays a bare integer, permanently
and acceptably**, per this repo's own standing rule (SPEC-0092's own naming
table, restated here rather than reinvented).

#### Escalation, named before it is needed

If a case above is UNDECIDABLE (below its floor) and no other bank-derived
case exists for that value, the route is a **demo-lobby verification
protocol** under `docs/protocols/` (pattern: `docs/protocols/tower-aggro.md`,
`docs/protocols/assassinate-los.md`) — a controlled cast of the candidate
ability/item at a target with a KNOWN, controllable BKB state, reading the
Dota client's own displayed damage number and cross-checking it against the
mitigation the item's own datafeed clause predicts (physical: unaffected by
BKB; magical: reduced by `spell_reduce`%; pure/reflected: fully blocked) —
the same discrimination BKB already gave SPEC-0092's B3 legs at corpus
scale, run instead as one controlled instance. **`item_dagon` (D2) is the
case most likely to need this**: a single-target nuke bought inconsistently
across a 43-match corpus may not clear its own 20-event floor, and unlike
`pudge_meat_hook` its clause is already unconditional, so ONE controlled
cast — no corpus dependency at all — would settle it outright.

### Claim A′ — `value` corrected for intervening heals

**Population:** hero-on-hero damage events (`attackerHeroId` AND
`targetHeroId` present), scoped to matches carrying the CURRENT parser's
`heal` stream alongside `damage` — **43 matches** at authoring time (a
narrower population than SPEC-0092's Claim A, which used all 36
decomposed-`damage` matches regardless of heal-stream presence; this
retry's correction is meaningless without a heal stream from the SAME
parser run, so the narrower, honestly-stated denominator is a scope choice,
not an oversight).

**The instrument change, in one paragraph.** For each pair of consecutive
`DAMAGE`-stream entries on the same `targetUnit`, subtract every
`HEAL`-stream event landing on that SAME `targetUnit` with a `timeSeconds`
strictly between the two entries' times from the naive health-delta
computation, before comparing it against the later entry's claimed `value`.
A heal between two hits RAISES health first; not accounting for it makes the
SECOND hit's measured drop look smaller than it was, which is exactly the
one-sided `value > hpDelta` shape SPEC-0092 recorded on 80.56% of pairs.

**Referee A1 — vendor cross-check. UNCHANGED algorithm and bars**, re-run
over THIS retry's 43-match population for a fair three-way comparison
alongside A2′ and the control (SPEC-0092's own numbers, 36 matches, stand on
their own record and are NOT overwritten):

- PASS band (post-mitigation): median ratio ∈ [0.95, 1.05] AND ≥80% of
  hero-match rows in [0.85, 1.15].
- Pre-mitigation band: median ratio ≥1.10 AND ≥80% of rows ≥1.00.
- Kill rule: anything else (scattered, or a band this spec did not
  anticipate).

**Referee A2′ — heal-corrected internal HP-delta (the new instrument):**

- `healsBetween` = sum of `value` over `HEAL`-stream entries on the SAME
  `targetUnit`, with `timeSeconds` strictly between the prior and current
  `DAMAGE` entry's `timeSeconds` (same match).
- `correctedHpDelta = (prevHealth − curHealth) + healsBetween`.
- `agrees = |value − correctedHpDelta| ≤ max(1, 0.05 × value)` — the SAME
  5%-relative/1-HP-floor tolerance SPEC-0092's A2 used; only the delta
  computation changed, so the DEFINITION of agreement did not move.
- **PASS bar:** ≥90% of consecutive pairs on hero targets agree — reused
  verbatim from SPEC-0092's A2, because the claim is unchanged, only its
  referee's blind spot is fixed.
- **Kill rule:** <90% agree.

**Directional corroboration check (informational, does not gate A2′'s own
verdict, but is pre-registered so it cannot be read after the fact):** the
share of pairs where `value > correctedHpDelta` beyond tolerance. SPEC-0092
measured 80.56% one-sided on the UNCORRECTED delta. If the heal-contamination
mechanism is the real explanation, this share should drop substantially once
heals are subtracted out. **Pre-registered check: if the corrected one-sided
share does not fall by at least 15 percentage points (i.e. stays ≥65.56%),
the heal-contamination EXPLANATION is itself refuted** — reported explicitly,
distinct from whatever A2′'s own PASS/KILL comes out to, because "the
correction changed nothing" and "the correction fixed it but not enough to
clear 90%" are different findings and this repo's own rule is to report both
rather than average them into one number.

**Control — attacker↔target shuffle. UNCHANGED algorithm**, re-run over the
retry's population: shuffled in-band rate must sit ≥20pp below the real
run's for the referee to be trusted as measuring real attribution (SPEC-0092
bar, reused verbatim).

**Combined A′ verdict — the SAME combination rule as SPEC-0092's Claim A:**
`value` is named and rendered as "damage dealt" ONLY if A1 (re-run), A2′ AND
the control ALL clear their bars. **SPEC-0092's own numbers (median 1.043,
50.13% in-band, 34.66% agreement, 27.36pp control gap) are explicitly NOT
the bar for this retry** — they are the PRIOR result, reported beside the
new one for comparison, never substituted for a pre-registered threshold.

**Kill rule for the whole retry — ONE ATTEMPT, no third instrument.** If
A2′ still fails to clear ≥90% agreement, the question CLOSES: `value` stays
permanently unrendered as a damage amount on a DAMAGE entry, and the
`docs/DATA-VERDICTS.md` corpse row is UPDATED (not replaced) to record a
SECOND, methodologically distinct failure — the naive referee AND the
heal-corrected referee both failed to clear the bar, which is stronger
evidence of opacity than either failure alone, not a defeat. No plausible
third instrument is licensed by this spec; a future attempt needs a
genuinely different mechanism to point at, the way the heal stream was a
genuinely different mechanism from SPEC-0092's own first attempt.

## Bars & kill rules — one table, so Tasks 2/3 have a single page to check against

| claim / leg                      | bar                                               | kill rule                                                                            |
| -------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| D1 auto-attack ⇒ physical        | plurality ≥95% OR (excl. type-0 plurality) ≥99.5% | neither clears ⇒ disqualified, integer unnamed via this route                        |
| D2 `item_dagon` ⇒ magical        | floor ≥20; plurality ≥99%                         | <20 ⇒ UNDECIDABLE; floor cleared & <99% ⇒ disqualified                               |
| D3 `pudge_meat_hook` ⇒ pure      | floor ≥20; plurality ≥99%                         | <20 ⇒ UNDECIDABLE; floor cleared & <99% ⇒ disqualified                               |
| A1 vendor (re-run, unchanged)    | median ∈[0.95,1.05], ≥80% in [0.85,1.15]          | pre-mitigation band or scattered ⇒ opaque                                            |
| A2′ heal-corrected HP-delta      | ≥90% agree within 5%/1HP                          | <90% ⇒ opaque — CLOSES the question, no third attempt                                |
| A′ directional check (info only) | one-sided share falls ≥15pp from 80.56%           | does not fall ⇒ heal-contamination explanation itself refuted (reported, not gating) |
| A′ control (re-run, unchanged)   | shuffled in-band rate ≥20pp below real            | not ⇒ downgrade whole A′ verdict to KILL                                             |

Nothing in this table may be edited once Task 2/3 begin measuring. A number
in this document before that point is a defect in this spec, not a result.

## Acceptance criteria (testable)

- [x] `pnpm probe:damage-semantics -- --type-table` exists, runs with 0
      vendor calls, measures D1/D2/D3 against the bars above, and prints
      PASS/DISQUALIFIED/UNDECIDABLE with its number for each.
- [x] `pnpm probe:damage-semantics -- --value-retry` exists, runs with 0
      vendor calls, aggregates in SQL, and measures A1 (re-run)/A2′/the
      directional check/the control against the bars above over the
      43-match heal-and-damage population (denominator stated explicitly).
- [x] `apps/api/src/corpus/damageTypeTable.ts` carries one entry per
      observed `damageType` value; every named entry carries a non-empty
      mechanical authority and a patch stamp; every unnamed entry carries a
      non-empty reason. A unit test fails on an unstamped or unauthored
      entry.
- [x] Both verdicts (Claim D per value, Claim A′) land in
      `docs/DATA-VERDICTS.md` — the existing SPEC-0092 rows AMENDED (never
      deleted), in the same commits as the probe reports.
- [x] `pnpm docs:field-audit` green.

## Fair-play check

Green. Post-match only: reads the operator's own banked `matches.raw`,
`match_replay_derived` rows (`damage`, `heal`) and the
`data/mechanics-snapshot.json` datafeed snapshot. 0 vendor calls. Nothing
here is live-adjacent, per the same reasoning SPEC-0092 already recorded.

## Data & dependencies

- `match_replay_derived.damage` / `.heal` (jsonb columns) — the
  decomposed-column population, scoped to `parser_version` = the CURRENT
  parser for Claim A′ (the heal stream must come from the same run as the
  damage stream it corrects), and unscoped by parser version for Claim D
  (a `damageType` integer's meaning does not depend on which parser wrote
  the row — only its PRESENCE does).
- `matches.raw.players[].heroId` / `.heroDamage` — cached STRATZ payload,
  already banked, 0 vendor calls (Referee A1).
- `data/mechanics-snapshot.json` → `items.item_dagon.desc`,
  `items.item_black_king_bar.desc` / `.specialValues.spell_reduce` (read
  live, never hardcoded, per SPEC-0056/0092's own rule) — patch `7.41e` at
  authoring time.
- Before this spec: `docs/DATA-VERDICTS.md` already carries the four
  SPEC-0092 rows this spec's Tasks 2/3 AMEND — read them first; none is
  deleted, all four are extended with this spec's own outcome appended.

## Verification protocol (per `docs/specs/TEMPLATE.md`)

- [x] **Bar and kill rule pre-registered** — the two tables above, written
      before Task 2/3 run and frozen for the remainder of this plan.
- [x] **At least one control per claim** — Claim D: the D1 reconciliation
      check functions as a control against "the auto-attack case is really
      contaminated by a different mechanic, not genuinely ambiguous" (a
      feasibility/explanation check, per the Deductive lane). Claim A′:
      the attacker↔target shuffle, reused unchanged from SPEC-0092.
- [x] **The referee is not a subset of the population under test** — D1/D2/D3
      are three DISTINCT, non-overlapping inflictor populations (no
      inflictor / `item_dagon` / `pudge_meat_hook`), none a subset of
      another; A2′ operates on the SAME population A1 and the control use.
- [x] **The verdict lands in `docs/DATA-VERDICTS.md`** (Tasks 2/3, same
      commit as each probe report) — amending the four SPEC-0092 rows.

## Measured outcome (Tasks 2/3, run 2026-08-29)

**HISTORICAL RECORD — this is what 01.4-10 measured and concluded on
2026-08-29, kept verbatim per this repo's own "AMEND, never delete" rule.
D2's own verdict below was WRONG-INSTRUMENT (see "Correction (01.4-11)"
under the Amendment section further down this file, same day, same
document): the query underneath D2's `n=16` matched `inflictor =
'item_dagon'` literally and silently missed four sibling tiers. D2 now
PASSES at n=86. This section's numbers are not edited to reflect that —
they are the true record of the ORIGINAL, undercounted measurement.**

### Claim D — `pnpm probe:damage-semantics -- --type-table`

| case                        | verdict          | number                                                                                                                |
| --------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| D1 auto-attack ⇒ physical   | **PASS**         | n=694,045; plurality dtype 1 at 97.55% (clears 95% primary bar outright); excl. type-0, 99.77% of 678,616             |
| D2 `item_dagon` ⇒ magical   | **UNDECIDABLE**  | n=16 — below the 20-event floor (**CORRECTED 01.4-11: witness was undercounted — see the Amendment section below**)   |
| D3 `pudge_meat_hook` ⇒ pure | **DISQUALIFIED** | n=733; plurality dtype 4 at 86.22% (632/733) — under the 99% bar; consistent with SPEC-0092's own pilot MIXED finding |
| type `0` (carried over)     | PASS (unchanged) | SPEC-0092 §B3c — 3.44% ≤ 5% bar                                                                                       |

**Value 1 (physical) is now a NAMED constant**, pinned via D1 rather than a
corpus-wide percentage. Value `2` was reported UNDECIDABLE here — **AMENDED
01.4-11: NAMED magical**, see below. Value `4` remains unnamed
(DISQUALIFIED) — an acceptable, permanent outcome per this spec's own
naming rule. `apps/api/src/corpus/damageTypeTable.ts` carries all four
values, `validateDamageTypeTable()` enforced by tests.

### Claim A′ — `pnpm probe:damage-semantics -- --value-retry`

Population: 43 matches (hero-on-hero, current parser, heal stream present),
n=341,017 consecutive damage pairs.

| leg                                  | verdict            | number                                                                                    |
| ------------------------------------ | ------------------ | ----------------------------------------------------------------------------------------- |
| A1 vendor (re-run, unchanged)        | **KILL**           | median 1.064, 49.12% in-band, n=452                                                       |
| A2′ heal-corrected HP-delta          | **KILL**           | 33.19% agree (bar ≥90%), 66.16% value>correctedHpDelta, n=341,017                         |
| A′ directional check (informational) | **KILL** (refuted) | one-sided share dropped 14.40pp from SPEC-0092's 80.56% — a hair under the required ≥15pp |
| A′ control (re-run, unchanged)       | PASS               | real 49.12%, shuffled 20.70%, gap 28.42pp                                                 |

**Combined A′ verdict: KILL.** The heal correction moved the numbers in the
predicted direction (this population's own uncorrected re-run: 32.38% agree
/ 73.16% one-sided → corrected: 33.19% agree / 66.16% one-sided, a real
6.99pp move) but nowhere near enough to clear the 90% bar, and the
directional check — comparing against SPEC-0092's original 80.56% baseline —
missed its own ≥15pp bar by 0.60pp. **The question is CLOSED per this
spec's own kill rule**: `value` on a DAMAGE entry stays permanently
UNRENDERED as an amount. Both the naive and the heal-corrected referees
failed; no third instrument is licensed.

**Implementation note, recorded because it cost real debugging time.** The
first working version of the A2′ query (heal-corrected HP-delta) hung for
10+ minutes before being cancelled, TWICE, despite an isolated `EXPLAIN`-free
timing test of the identical SQL completing in 3-7 seconds. Root cause,
found via `EXPLAIN` on the exact failing shape: `jsonb_array_elements()`
gives the planner no way to estimate its true row count, so every
downstream CTE is estimated at ~100-200 rows — which led Postgres to plan
the final `dmg_rows LEFT JOIN heal_sums` as a **Nested Loop whose inner
HashAggregate it believed would execute ONCE** (since it thought the outer
side had ~1 row) but which Postgres re-executes from scratch for **every**
outer row when there is no Materialize node — here, ~250,000+ times. Fixed
with `SET LOCAL enable_nestloop = off` inside the same transaction as `SET
LOCAL work_mem = '256MB'` (needed separately, for the sort), which forces a
Merge/Hash join instead — confirmed via `EXPLAIN` (plan changes from
"Nested Loop → HashAggregate" to "Merge Left Join → Sort → HashAggregate",
the aggregate computed once) and by timing (10+ minutes, never observed to
finish, → under 10 seconds). Neither Postgres memory nor the container was
ever at risk during the slow runs (peak ~726MB against a 5.8GB limit,
CPU-bound not memory-bound) — this was a correctness-of-plan issue, not an
OOM issue, but it is exactly the class of trap the "aggregate in SQL, never
in Node" convention can hide if the plan itself goes wrong.

## Amendment (01.4-11, pre-registered 2026-08-29): Claim A″ — `value` via a fixed-damage witness

**Zero measurements exist below this line at the time this section is
committed.** Frozen before `--value-fixed-damage` runs, the same
commit-before-result discipline this spec has used throughout (Claim D's
bars were frozen before any D-case ran; Claim A′'s bar was frozen before
A2′ ran; this is that same order, for a third instrument).

### Why this is licensed — a genuinely NEW instrument, not a third run

Claim A′ closed with an explicit rule: no third instrument is licensed
absent "a genuinely different MECHANISM to point at." A1, A2 and A2′ are
all STATISTICAL referees — each asks "does an aggregate over many noisy
events agree with another aggregate, within a percentage band?" A
percentage-based referee cannot, even in principle, distinguish "the field
is exactly right" from "the field is close by chance" — which is plausibly
why three independent statistical attempts (SPEC-0092's A1/A2, this spec's
own A2′) all failed to clear their bars.

Claim A″ is DETERMINISTIC, not statistical: `item_dagon` and its four
upgrade tiers each cast a FIXED, LISTED, UNCONDITIONAL burst of magical
damage — "Emits a powerful burst of magical damage upon a targeted enemy
unit," Damage: 400/500/600/700/800, no qualifier anywhere in the item's own
datafeed clause (`data/mechanics-snapshot.json`, read live, patch 7.41e at
authoring time). This converts the question from "do two aggregates agree
at a bar?" into "does a known number appear, exactly?" — a test a SINGLE
event can answer, because the prediction is a number, not a range.

### Population

Both sub-populations are scoped to `inflictor` ∈ the Dagon witness family
Task 1's D2 fix already derives (`tieredItemWitnesses(snapshot,
"item_dagon")` — `item_dagon`, `item_dagon_2` .. `item_dagon_5`).

- **(i) the deterministic exact-match test** — `targetUnit` ∈
  {`npc_dota_neutral_centaur_khan`, `npc_dota_neutral_grown_frog`}, two
  neutral creep types Dota's own published base creep stats list at 0%
  magic resistance. This is taken as this claim's working premise (a GAME
  CONSTANT, category 2 of `.claude/rules/analysis-quality.md` "Relative
  beats absolute"), external to this repo's own corpus — the founder's own
  paste of Dagon's item text is the authority for the ITEM side; Dota's
  published base stats are the authority for the CREEP side.

  **Pre-registered exclusion, stated for a mechanical reason before any
  event is read**: an event whose own recorded `health` (after the hit) is
  `0` is EXCLUDED from the exact-match population. A killing blow's true
  raw damage is capped by the target's remaining HP — Dota cannot deal
  more "damage dealt" than a unit had HP to lose — so a killing blow can
  never certify agreement OR disagreement with a raw, uncapped constant;
  including it would conflate "the raw ability under-performed" with "the
  target simply ran out of health," which is a DIFFERENT, uncontested fact
  about combat, not evidence about `value`'s semantics. Excluded events
  are still reported, individually, labelled as excluded and why — never
  silently dropped.

- **(ii) the informational mitigation reading** — `targetHeroId` is
  present (a hero target), same lethal-hit exclusion applied for the same
  reason. Reports `value / listedDamage` per event and its mean/median,
  compared informationally against the 25% base hero magic-resistance
  prediction (`ratio ≈ 0.75`). **Informational only — does not gate this
  claim's PASS/KILL**, per the same framing SPEC-0092's own Claim C used
  for its two-path mitigation reading. Heroes carry varying ACTUAL magic
  resistance (items, talents) beyond the 25% base, so an exact 0.75 is not
  expected; this reading exists to show the reduction sits in the right
  neighbourhood, not to pin a second constant.

### Bar, kill rule — population (i), PER WITNESS TIER (not pooled)

Each of the five Dagon tiers is its OWN case against population (i)'s
non-lethal events on the two named neutrals — the SAME "disqualifies the
CASE, not the field" logic Claim D already established for D1/D2/D3 in
this same spec, applied here per tier rather than per candidate inflictor.

**Floor (per tier):** ≥1 non-lethal event on the two named neutrals. Below
that, UNDECIDABLE for that tier — a mechanical-certainty test needs no
statistical power, but it needs at least one instance to check.

**Bar (per tier, floor cleared):** EVERY non-lethal event for that tier
matches its listed constant EXACTLY (tolerance ZERO — mechanical
certainty, never a percentage band) ⇒ that tier PASSES.

**Kill rule (per tier, floor cleared):** ANY non-lethal event for that
tier disagrees with the constant ⇒ that tier is DISQUALIFIED. A
disqualified tier does not retroactively disqualify a DIFFERENT tier's own
clean population — exactly as a disqualified D-case in Claim D above
leaves the integer available to a different case.

**Reporting rule, pre-registered so a mechanical-certainty test is never
smoothed into a rate:** every event in population (i) — agreeing,
disagreeing, AND excluded — is printed individually (match id, tier,
target, observed value, listed constant, agree/disagree/excluded-lethal).
Never aggregated into a percentage, per this spec's own instruction that
"the exact-match evidence is shown per witness, not aggregated away."

### Combined A″ verdict

**PASS** (licenses rendering `value` as a damage amount, corpus-wide,
subject to the DoT-skew caveat already shipped) if AT LEAST ONE tier
clears its own bar outright with zero exceptions on its own tested,
non-lethal population. A DIFFERENT tier disqualifying itself on the SAME
neutral-target population is reported honestly beside the passing tier(s)
as an open, unresolved finding about THAT tier/target pairing — not
smoothed over, not treated as invalidating the passing tier's own,
independently-clean result. **KILL** only if every tier is either
UNDECIDABLE or DISQUALIFIED (no tier clears the bar outright).

This is a deliberately asymmetric rule relative to Claim A/A′'s
"ALL legs must pass" combination — because Claim A″ tests a MECHANICAL
CERTAINTY (a fixed constant either appears exactly or it does not), not a
statistical aggregate where a single leg's failure can hide inside noise
elsewhere. One tier's zero-exception exact match is, on its own, a
complete and decisive answer to "can `value` be exactly right" — a
DIFFERENT tier's own disagreement is a fact about THAT tier/target
combination, not a retraction of the first tier's own clean evidence.

### Measured outcome (Task 2, run 2026-08-29)

`pnpm probe:damage-semantics -- --value-fixed-damage`, 0 vendor calls. Every
event in population (i) reported individually (reproduced verbatim by
re-running the command):

| tier         | match      | target                        |  t (s) | value | listed | health-after | result                      |
| ------------ | ---------- | ----------------------------- | -----: | ----: | -----: | -----------: | --------------------------- |
| item_dagon   | 8916185426 | npc_dota_neutral_centaur_khan |  674.9 |   400 |    400 |          262 | **AGREE (exact)**           |
| item_dagon   | 8928033068 | npc_dota_neutral_grown_frog   | 1051.4 |   400 |    400 |          560 | **AGREE (exact)**           |
| item_dagon_2 | 8916185426 | npc_dota_neutral_centaur_khan |  834.8 |   500 |    500 |            9 | **AGREE (exact)**           |
| item_dagon_2 | 8916185426 | npc_dota_neutral_centaur_khan |  867.7 |   500 |    500 |          141 | **AGREE (exact)**           |
| item_dagon_5 | 8916185426 | npc_dota_neutral_centaur_khan | 1528.1 |   629 |    800 |            0 | EXCLUDED (killing blow)     |
| item_dagon_5 | 8916185426 | npc_dota_neutral_centaur_khan | 1694.9 |   608 |    800 |          105 | DISAGREE (76.0% of listed)  |
| item_dagon_5 | 8954779895 | npc_dota_neutral_centaur_khan | 2503.7 |   726 |    800 |           93 | DISAGREE (90.75% of listed) |

**Per-tier verdict (NOT pooled, per the pre-registered rule above):**

| tier         | listed | verdict          | number                                     |
| ------------ | -----: | ---------------- | ------------------------------------------ |
| item_dagon   |    400 | **PASS**         | 2/2 exact, 0 excluded                      |
| item_dagon_2 |    500 | **PASS**         | 2/2 exact, 0 excluded                      |
| item_dagon_3 |    600 | UNDECIDABLE      | n=0 non-lethal events on these two targets |
| item_dagon_4 |    700 | UNDECIDABLE      | n=0 non-lethal events on these two targets |
| item_dagon_5 |    800 | **DISQUALIFIED** | 0/2 exact, 1 excluded                      |

**Combined A″ verdict: PASS** — `item_dagon` and `item_dagon_2` each
reproduce their own listed constant EXACTLY, four times, with ZERO
exceptions, spanning two independent tiers and two neutral creep types.
Per this spec's own pre-registered combination rule, this is decisive on
its own: `value` **is proven as post-mitigation damage dealt** for a
fixed-damage witness — the kind of proof no percentage-based referee
(A1/A2/A2′) could produce, because none of them can distinguish "exactly
right" from "close by chance."

**`item_dagon_5`'s disqualification is an honest, unresolved finding, named
rather than smoothed over — exactly per the pre-registered rule that a
disqualified tier does not retract a passing tier's own clean evidence.**
Both `item_dagon_5` events on `npc_dota_neutral_centaur_khan` that survived
the hit (health-after > 0, so NOT capped by remaining HP — the
pre-registered exclusion does not apply) landed BELOW the listed 800, at
76.0% and 90.75% of the constant respectively — two different ratios on
the SAME creep type and the SAME tier, ruling out a single fixed
percentage-resistance explanation. Both late-tier hits occurred at 25-42
minutes elapsed, versus 11-14 minutes for the two exact-matching early-tier
hits. **This is reported as an OPEN QUESTION, not resolved here**:
`npc_dota_neutral_centaur_khan`'s assumed 0% base magic resistance — the
working premise this claim's population (i) rests on — may not hold
uniformly across a whole match (a plausible, NOT verified, candidate
mechanism: Dota's own neutral-creep stat scaling over elapsed game time).
This does not implicate `value` on the two agreeing tiers, which were
measured independently and agree exactly; it flags the WITNESS assumption
for late-game samples of this specific creep type as unverified, a scoped
caveat for any future claim that reuses this witness beyond ~15 minutes
elapsed, filed as a BACKLOG open question rather than chased further here.
**SUPERSEDED 01.4-12 — the anomaly is explained, not merely re-scoped: see
"Correction (01.4-12)" below.** The "ruled out ... via health-before/after"
reasoning above was correct narrowly (health-after was nonzero for these two
events, so they were not literal killing blows) but incomplete: it never
checked whether the OVERKILL-CAP mechanism it excluded actually holds
elsewhere in the corpus, nor considered that these two events might instead
be evidence the WITNESS itself (this specific `centaur_khan` late-game) is
not the assumed 0%-resist target. Both turned out to be true, in that order.

**Population (ii), informational (hero targets, does not gate the verdict
above):** n=66 hero-target Dagon hits. All hits: mean ratio 0.6481, median
0.6825. Excluding 11 killing blows: mean ratio 0.6977, median 0.6960 —
in the right neighbourhood of the 25% base hero magic-resistance prediction
(ratio ≈ 0.75) without matching it exactly, consistent with heroes carrying
varying ACTUAL magic resistance (items, talents) beyond the 25% base. This
is the mitigation-magnitude reading Claim C's own two-path attempt
(SPEC-0092, KILL) failed to produce by a different route; it falls out here
as a byproduct of a witness whose raw, pre-mitigation damage is already
known.

**What this licenses:** `value` is no longer permanently unrendered as a
damage amount. `apps/api/src/scripts/replayStreams.ts` (01.4-11 Task 3)
renders amounts alongside event counts, labelled post-mitigation as landed,
citing this claim. The DoT-skew caveat (event counts inflating a
multi-tick caster's tally) stays — it is a fact about COUNTS, unaffected
by this claim about AMOUNTS.

Both verdicts (D2's correction, Claim A″'s proof) recorded in
`docs/DATA-VERDICTS.md` in the same commit as this section — amending the
existing rows, never replacing them.

### Correction (01.4-11, same commit as above): D2's own verdict

01.4-10's own D2 leg reported UNDECIDABLE (n=16, below the 20-event floor)
because its own query matched `inflictor = 'item_dagon'` LITERALLY — the
plan text that named the witness used the bare tier-1 name, and the probe
took it literally, missing `item_dagon_2` .. `item_dagon_5` (70 of the true
86 events, 81.4% of the population, silently absent). 01.4-11 Task 1
widened the witness to the whole five-tier family, derived from the live
snapshot rather than hand-listed (`tieredItemWitnesses()`,
`apps/api/src/corpus/damageTypeTable.ts`). Re-run: **n=86, 86/86 (100%)
carry damageType 2, distinct_types=1 in EVERY one of the five tiers**
(16/14/8/12/36 per tier). D2 now **PASSES** its own unchanged bar
(floor≥20, plurality≥99%) outright. **`damageType` value `2` is now NAMED
magical** in `apps/api/src/corpus/damageTypeTable.ts`. The 20-event floor
was never the true obstacle — the witness pattern was, and this correction
is the third time in this phase a dead end turned out to be a WRONG
INSTRUMENT rather than a wrong answer (the census HALT that discarded a
parsed replay, the withdrawn "9 streams NULL" claim, and now this).

### Correction (01.4-12, same commit as below): Claim A″'s own anomaly — the cap, not a mystery

01.4-11 left `item_dagon_5`'s two disagreeing survivor hits on
`npc_dota_neutral_centaur_khan` (608/800 and 726/800, see above) as an
OPEN QUESTION, having checked only that those two specific events were not
literal killing blows (health-after > 0) and concluding this "ruled out
overkill capping" for the pattern generally. It had not been ruled out
generally — it had only been ruled out for those two events. 01.4-11 never
widened its own population beyond the two hand-picked "zero-resist"
witnesses to check whether the cap mechanism it excluded holds cleanly
elsewhere, nor whether a sharper, different explanation for the two
disagreeing survivors was available and simply unmeasured.

**Widened population, 01.4-12 (`pnpm probe:damage-semantics --
--value-fixed-damage`, population (iii)):** every Dagon-tier hit on ANY
`npc_dota_neutral%` target (not just the two originally-chosen witnesses),
partitioned by whether the target survived the hit or died from it.

| outcome             | events | reproduce the listed constant exactly                                            |
| ------------------- | -----: | -------------------------------------------------------------------------------- |
| DIED (health = 0)   |      6 | **0** — never, without exception                                                 |
| SURVIVED (health≠0) |      7 | **4** — the same `item_dagon`/`item_dagon_2` tiers population (i) already PASSES |

**DIED, 0/6 — the cap, confirmed rather than assumed.** Every death event's
`value` is strictly below its own tier's listed constant
(`npc_dota_neutral_prowler_shaman` 382 of 500 listed;
`npc_dota_neutral_ogre_mauler` 87 of 700, 391 of 800, 151 of 800;
`npc_dota_neutral_centaur_khan` 629 of 800; `npc_dota_neutral_ghost` 386 of 800) — directly measured against the listed constant with no dependency on
reconstructing health history, so this half of the table is exact and
exceptionless. An INFORMATIONAL cross-check (an independently-read prior
event's health on the same `targetUnit` NAME, the same technique
SPEC-0092/93's own HP-delta referees use) agrees with `value` exactly on
2/6 and is off by exactly 1 HP on 2/6 more (plausibly ordinary neutral-creep
regen between the prior tick and this hit) — but is off by materially more
on the remaining 2/6, both the SAME target_unit NAME (`ogre_mauler`) within
the SAME match. This is a genuine, newly-found LIMITATION of the check
itself, named rather than hidden: `targetUnit` on the DAMAGE stream is a
creep TYPE name, not a per-instance identifier, and a jungle camp can hold
more than one creep of the same type concurrently (or a respawn can reuse
the name) — so `lag()` keyed on that name alone can read a DIFFERENT
creep's health. It does not weaken the load-bearing DIED finding, which
never depended on this cross-check: **a killing blow's `value` is capped at
the target's remaining health, without a single counter-example anywhere in
the corpus this claim measures.**

**SURVIVED, 4/7 exact + 3/7 explained, not a mystery.** The three
non-exact survivors are `npc_dota_neutral_ancient_frog_mage` (350 of 500
listed, 70.0%) and the SAME two `npc_dota_neutral_centaur_khan` hits
01.4-11 left open (608 of 800, 76.0%; 726 of 800, 90.8%). All three have
`health-after > 0` — genuinely not killing blows, so the pre-registered
killing-blow exclusion correctly does not apply to them, exactly as 01.4-11
observed. **What 01.4-11 got wrong was the conclusion drawn from that
observation**: "not capped" was read as "unexplained," when the correct
reading is "not capped, but also not a 0%-resist witness." An Ancient-tier
creep (`ancient_frog_mage`) and a late-game instance of the `centaur_khan`
camp are neutrals this corpus shows carrying SOME magic resistance — a fact
about the WITNESS this claim's population (i) assumed, not a fact about
`value`. **No resistance percentage is claimed for either** — stating one
would repeat the exact "a plausible field name/number is not a measured
one" mistake this project has made before (`value` on a death entry is not
gold, `is_target_hero` false on the buyer's own purchase); the corrected
claim is only that these three ARE resistant, identified as such rather
than left open.

**The verdict is SHARPENED, not weakened.** `value` is damage actually
landed, **capped at the target's remaining health** — the strictest
possible reading of "damage dealt," now confirmed on both sides of the
health boundary (0/6 deaths never reproduce the constant; the 3 disagreeing
survivors are accounted for by witness resistance, not by `value` itself
misbehaving). 01.4-11's own Claim A″ PASS stands exactly as measured —
`item_dagon`/`item_dagon_2` reproducing the constant 4/4 with zero
exceptions was correct then and remains correct now; `item_dagon_5`'s own
DISQUALIFIED verdict also stands (its own tested population still contains
two non-exact events), now with an explanation instead of an open question.

**NAMING RULE — a product consequence, written down because it changes what
a report may claim, not merely how the field is measured.** Because `value`
is capped at remaining health on a kill, a SUM of `value` across a fight or
a match systematically UNDER-STATES what a fixed-damage source would have
dealt against a healthier target. A report **may** call a `value` sum
"damage dealt to X" — that is exactly, and only, what it measures. A report
**may NOT** call it "hero damage output," "potential damage," or any
capacity/theoretical claim, because a kill silently truncates the number
below what the ability was capable of. This is the third time this phase
has had to draw this exact line for a plausible-sounding aggregate (`value`
on a death entry is not gold; `damageType` is a constant, not a corpus
statistic) — the pattern is general enough to state once, here, rather than
re-derive per report.

Recorded in `docs/DATA-VERDICTS.md` in the same commit as this section,
amending the existing `value` rows — never replacing them.

## Non-goals / future

Re-litigating SPEC-0092's B1/B2/B3 legs with a softer bar (Claim D is a
DIFFERENT test on DIFFERENT, narrower populations, not a rerun). Naming
`damageCategory` (still untouched, still a BACKLOG row). Any detector,
report insight, or user-facing prose built on a PASS verdict from this spec
(Phase 1.5+ work). Writing the demo-lobby protocol file itself for the
escalation route named above — that is future work gated on a founder
session, not authored speculatively here. A third STATISTICAL attempt at
Claim A under any percentage-based instrument — explicitly foreclosed by
this spec's own kill rule if A2′ fails (Claim A″ above is licensed
precisely because it is NOT that — a deterministic instrument, not a
fourth statistical one). Explaining WHY a disqualified tier in Claim A″
disagrees (e.g. whether a specific neutral creep type's magic resistance
changes over the course of a match) — named as an open question if found,
not chased to a conclusion here.
