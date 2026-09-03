> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the damage-type enum decoded by a referee that is not a subset of attacks

- **Status:** approved 2026-08-23 (founder: «затверджую спеку») — frozen before
  any number exists; the bar in §B and the kill rules in §B/§C may not be moved
  by the implementing session
- **Owner:** founder (reopening ruling) + the executing session
- **Related:** SPEC-0056 (the first attempt — its bar stands, its instrument
  failed); SPEC-0045/0046 (the damage stream banks `damageType` and
  `damageCategory` as opaque numbers); SPEC-0058 (`damageSource`, the route that
  shipped through a different instrument after its own control killed the first
  one); ADR-0015/SPEC-0035 (no class-to-Valve-key table); `docs/PRODUCT.md`
  story W2; `docs/ANALYSIS-ROUTES.md` rows «`damageCategory`'s 382 values»
  (`open`) and «Damage-enum decode»; `docs/DATA-VERDICTS.md`;
  `.claude/rules/analysis-quality.md`

## Problem / why

`docs/BACKLOG.md` row 8 carries the founder's damage-parity complaint: the
report says only «Шкода, яку Valve не зараховує жодному герою», while «в dota
plus все розкладається, і тип шкоди». The blocker is that `damageType` is an
opaque number on all 6.2 M banked damage entries.

SPEC-0056 tried to name it on 2026-08-13 and **failed at its own
pre-registered bar**. That bar is not in question here and is **not lowered by
this spec**. What is reopened is the QUESTION, on the founder's ruling of
2026-08-23, because the repo's own record already says what would move it:

> «What would move it is a referee that is NOT a subset of «attacks» — never a
> narrower population.» — `docs/ANALYSIS-ROUTES.md`, the Damage-enum decode row

That row files the direction `open`, not `killed`, with a `<57-day` disk
deadline. SPEC-0056's `Status` line says the decode failed — never that the
topic is closed. `docs/specs/0083-report-information-architecture.md` briefly
mis-stated it as «dead, permanently»; the founder caught that at the freeze
read-back and it was corrected in the same commit (`e96469f`).

**This is a wrong-instrument reopening, not a second bite at a dead idea.**
`docs/ANALYSIS-ROUTES.md`'s `killed` table holds ten measured directions and
not one says «this coaching question wasn't worth answering» — every kill names
a broken control, bar or referee. The sharpest precedent is SPEC-0055, whose
own control reproduced its run to the unit (100.0%) and whose idea shipped
anyway through `damageSource` (SPEC-0058).

## Scope

- **In scope:** the measurement (§B), its controls (§C), and the verdict
  landing in `docs/DATA-VERDICTS.md` and `docs/ANALYSIS-ROUTES.md`.
- **Out of scope:** ANY UI change. `ux-audit.md` §D's rule stands until a
  decode ships — «фіз/магія/чиста ПОКИ НЕ малювати як дані… можна закласти
  МІСЦЕ під нього з плейсхолдером». No detector. No new teaching source.
- **Out of scope: naming `damageCategory`.** SPEC-0056 measured it separately
  and found **382 distinct values including `uint32 −1`**, with 2 values
  covering 99.79% of 6.2 M entries. «Not a small closed enum» is already a
  banked verdict (`docs/DATA-VERDICTS.md`, 2026-08-13); re-running the same
  question on the same field is not what «a different referee» means. §D
  carries one descriptive clause about it and nothing more.

## Behaviour (the contract)

### §A Facts already measured — do not re-derive

From SPEC-0056, all at 0 vendor calls over all banked rows:

1. **Referee 1 (plain attacks) FAILED**: `damageType` 1 on **98.00%** of
   2,302,225 entries, `damageCategory` 1 on **97.38%** — against a ≥99% bar.
   One point short, not a rout.
2. **Referee 2 (buildings as targets) cleared at 99.92% / 100.00% and named
   nothing** — by founder decision, because it is a **SUBSET** of referee 1 and
   precisely the subset that excludes what breaks it.
3. **What breaks referee 1, named:** the residue is **41,521 entries of value
   0** (44.24% carried by illusions, led by `npc_dota_hero_phantom_lancer`) and
   **3,537 of value 4** (all of them `npc_dota_witch_doctor_death_ward`).
4. **Referee 3 (BKB) yields no prediction** for this patch: 7.41e's desc grants
   `60%` magic resistance, not immunity, so the vanish form never applied.
   Measured anyway over 1,673 windows: no vanish on any value.
5. `spellGeneratedAttack` is a pointer — an explicit `false` **never occurs**
   (0 of 6,236,597); it is present on exactly the 3,934,372 entries carrying an
   inflictor. Any «= false» test must state which reading it uses.
6. The stream carries `damageType`, `damageCategory`, `damageSource`,
   `inflictor`, `spellGeneratedAttack`, `isBuilding`/`buildingType`, `isSelf`
   (`services/replay-parser/contract.json`).

### §B Referee 4 — ability-inflicted damage with a datafeed-named type

**Why this is not a subset, structurally rather than by luck.** Referee 1's
population is defined by the ABSENCE of an inflictor. Referee 4's population is
defined by the PRESENCE of one. The two sets are disjoint by construction, and
the probe asserts that disjointness (their intersection must be exactly 0
entries) rather than assuming it. This is the one property SPEC-0056's referee
2 lacked.

**The allowlist is curated, never regex-derived.** `data/mechanics-snapshot.json`
carries no damage-type field — measured: 734 abilities and 544 items, whose
records hold `id, name, displayName, desc, behavior, immunity, dispellable,
cooldowns, manaCosts, goldCosts, healthCosts, itemCost, itemInitialCharges,
specialValues`. The type lives only in `desc` prose. A regex over that prose
finds **72 entries naming exactly one type** (34 magical, 27 physical, 11 pure)
— and that set is dirty: `slardar_amplify_damage` names «physical damage»
because it AMPLIFIES it, `skywrath_mage_shield_of_the_scion` because it
absorbs it. **A prose match is a candidate, not a referee.**

The allowlist is therefore built in two steps and both are recorded:

1. **Machine candidate generation** — the 72 single-type prose matches, printed
   with their `desc` quoted verbatim.
2. **Hand curation to a KEEP set** — an entry survives only if its own desc says
   the ability ITSELF DEALS damage of that type. Amplifiers, barriers,
   absorbers, conditional/secondary-type effects and anything whose desc names
   a type it does not deal are DROPPED, each with its drop reason recorded in
   the probe output. The KEEP set with reasons is committed **before** any
   agreement number is computed, in the same commit as this spec's approval.

**Minimum population, pre-registered.** A value may be named only if the KEEP
set supplies **≥ 3 distinct inflictors** and **≥ 50,000 damage entries** for
that type. Below either floor the type is `insufficient-population`, which is
neither a pass nor a fail — it is a coverage statement, and coverage can be
bought by a later acquisition wave while agreement cannot.

**The bar, pre-registered and UNCHANGED from SPEC-0056: ≥ 99% agreement.** A
`damageType` value earns a name only when ≥ 99% of referee-4 entries for that
datafeed type carry that one value. The bar is not lowered because the
instrument changed; lowering a bar to let a direction pass is the founding
defect wearing a metric as a disguise (`.claude/rules/analysis-quality.md`).

**Kill rule, pre-registered:** any type that misses 99%, or that fails either
control in §C, stays **opaque**. The UI keeps its placeholder, `DATA-VERDICTS`
records the attempt with its numbers, and `ANALYSIS-ROUTES` moves the row to
`killed` with the failing clause named. A recorded failure is a result.

### §C The controls — both required, both pre-registered

**C1 — the discriminating control: is `damageType` a damage type at all?**

This is the control SPEC-0056 did not run, and its own residue is why it is
needed. Value 0 concentrates on ILLUSIONS and value 4 is entirely
`npc_dota_witch_doctor_death_ward` — a pattern that reads at least as well as
«the field encodes the SOURCE CLASS of the damage» as it does «the field
encodes the damage type». This repo has read a field as the thing its name
suggested and been wrong three times (`value` on a death entry is not gold at
1.1% agreement; `is_target_hero` is false on a self-purchase; the `deathEvents`
shape).

Partition every damage entry by SOURCE CLASS — hero, illusion, summon, ward,
building, creep — using `damageSource`/`damage_source_name` (SPEC-0058's banked
edge, already verified) and never a class-to-Valve-key table (ADR-0015).
Compute, for `damageType`:

- `A_type` = best achievable agreement when the label is the datafeed DAMAGE
  TYPE (§B's referee-4 measurement).
- `A_source` = best achievable agreement when the label is the SOURCE CLASS.

**Kill rule for C1: if `A_source` ≥ `A_type`, the damage-type reading is
REFUSED regardless of how `A_type` scored**, and the direction closes with a
different, more valuable verdict — a named hypothesis for what the field
actually is. That outcome is a SUCCESS of this spec, not a failure: it converts
an opaque field into a characterised one and stops a fourth attempt.

**C2 — shuffled-assignment placebo.** Re-run §B's measurement with the KEEP
set's type labels randomly permuted across its inflictors, holding the
populations fixed. Report the agreement the shuffle produces.

**Kill rule for C2: if shuffled agreement reaches ≥ 90% of the real
measurement's agreement, the real number is a property of the population's
skew, not of the labels, and no value may be named.** (`damageType` 1 already
carries ~98% of plain attacks, so a skew this control must be able to see.)

### §D `damageCategory` — one descriptive clause, no naming attempt

Report `damageCategory`'s value distribution over the referee-4 population only,
as CONTEXT. Do not test it against the bar and do not name any of its values.
Its «not a small closed enum» verdict (382 values, `uint32 −1`) stands from
SPEC-0056 and is unchanged by a new referee for a different field.

## Acceptance criteria (testable)

- [ ] The KEEP set — inflictor → datafeed damage type, each with its `desc`
      quoted and each DROPPED candidate carrying its drop reason — is committed
      BEFORE any agreement number is computed.
- [ ] The probe is an operator CLI (`pnpm probe:damage-enum --referee-4`),
      **0 vendor calls**, reachable from no route, batching its reads (a prior
      probe OOM'd at 12 GB on raw rows).
- [ ] The probe ASSERTS referee-4 ∩ referee-1 = 0 entries and prints the count;
      a non-zero intersection halts the run rather than being footnoted.
- [ ] Per datafeed type, the probe prints: distinct inflictors, entry count,
      the winning `damageType` value and its agreement %, against the ≥99% bar
      and the ≥3-inflictor / ≥50,000-entry floors.
- [ ] C1 prints `A_type` and `A_source` side by side with the source-class
      partition counts, and states which won.
- [ ] C2 prints shuffled agreement next to real agreement and their ratio.
- [ ] Every value that misses the bar or fails a control is printed as OPAQUE
      with its number — never omitted, never rounded up to a name.
- [ ] The verdict lands in `docs/DATA-VERDICTS.md` AND `docs/ANALYSIS-ROUTES.md`
      in the SAME commit as the probe report, pass or fail.
- [ ] `pnpm docs:field-audit` green — every field this spec names exists in
      `docs/generated/replay-schema.json`.
- [ ] Floor delta stated in both halves of both metrics; expected **ZERO** —
      this spec ships no teaching source and no detector.

## Fair-play check

Post-match only. The probe reads banked rows and `.dem` files already on disk,
plus Valve's own published datafeed snapshot. **0 vendor calls, no live
surface, no game-memory read, no input automation, no game-file modification.**
Nothing here is reachable during a match, and a damage-type label on a
finished match is information any player can obtain by loading the replay —
the founder's own post-match test.

## Data & dependencies

Reads only what is already banked: `damageType`, `damageCategory`,
`damageSource`, `inflictor`, `spellGeneratedAttack`, `isBuilding`, `isSelf` on
the damage stream (`services/replay-parser/contract.json`), and
`data/mechanics-snapshot.json` (patch-stamped; the probe prints its `patch` and
`takenAt` so a later reader knows which build the KEEP set was curated against).

No schema change, no new table, no parser change, no `PARSER_VERSION` bump.

**⚠ The `<57-day` deadline is real and is the reason this is not indefinitely
deferrable.** `docs/ANALYSIS-ROUTES.md` files the tail-value question against
`.dem` files on disk that expire and cannot be re-requested (ADR-0013). The
referee-4 measurement itself runs off banked rows and is not on that clock;
only a re-parse would be.

## Verification protocol

- [x] **Bar and kill rule pre-registered** — §B's ≥99% (unchanged from
      SPEC-0056) plus the ≥3-inflictor / ≥50,000-entry floors, and §C's two
      kill rules. Written here before any number exists.
- [x] **Two controls, matched to the failure shape** — C1 is a competing-label
      discrimination test (the shape SPEC-0056's residue demands and did not
      run); C2 is a shuffled-assignment placebo, the reusable control from
      SPEC-0055/0067.
- [x] **The referee is not a subset** — asserted structurally (inflictor
      present vs absent) and checked at runtime, not argued.
- [x] **The verdict lands in `docs/DATA-VERDICTS.md` and
      `docs/ANALYSIS-ROUTES.md`** in the same commit as the probe report.

## Non-goals / future

- **The W2 damage drill-down UI** — design-track work that starts only after a
  mapping exists. `ux-audit.md` §D already prescribes the honest interim shape:
  reserve the slot with a placeholder, draw no numbers.
- **Naming `damageCategory`** — see § Scope. A different field with an already
  banked «not a small closed enum» verdict.
- **The 380 tail values of `damageCategory`** — `docs/ANALYSIS-ROUTES.md` keeps
  that as its own `open` row with the `<57-day` disk deadline and its own entry
  point (`--census-combatlog`). Not this spec's question.
- **The dominated-creep half of damage parity** — needs time-aware per-entity
  ownership in the Go parser and has no analog in this codebase. Untouched.
- **A third attempt if this one fails** — pre-committed: none, on this field,
  without a NEW instrument that is neither referee 1 nor referee 4. Two
  measured refusals on one field is where a direction stops being a
  wrong-instrument question and starts being a base rate.
