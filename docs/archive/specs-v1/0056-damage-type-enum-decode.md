> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the damage-type enums decoded by referees — or left honestly opaque

- **Status:** shipped 2026-08-13 (`40514cd` + this commit) — **the decode
  FAILED at its own bar and that is the result.** Both enums stay numbers;
  REPLAY-INVENTORY carries the attempt with its rates. Nothing was renamed,
  nothing shipped to a screen, `report:candidates` delta ZERO.
- **Owner:** founder
- **Related:** SPEC-0045/0046 (the damage stream banks `damageType` and
  `damageCategory` as opaque numbers), `docs/PRODUCT.md` story W2 (the
  founder's drill-down: «Рубік — скільки сам, фіз/магія/чиста, і по
  окремості від джерел»), the standing rule «this repo has not decoded and
  must not guess» (REPLAY-INVENTORY, written for `gold_reason` and equally
  binding here).

## Problem / why

Every banked damage event carries two enum fields nobody can read. The W2
story needs «фіз/магія/чиста» on the damage view, and the only admissible
way to get it is a measured decode: a name that fits is not evidence (this
repo has paid four times), and a wrong type label on a user screen is a
fabricated fact. The decode is cheap because the corpus already contains
events whose type is KNOWN from structure, not from guessing.

## Scope

- **In scope:** the measurement (§B) and its record in REPLAY-INVENTORY.
- **Out of scope:** ANY UI change (the W2 drill-down is design-track work
  that starts only after this mapping exists); any detector; decoding
  `gold_reason` or any other opaque enum (one enum, one spec).

## Behaviour (the contract)

### §A Facts already measured — do not re-derive

1. `damageType` and `damageCategory` are present on every damage event
   (14 required fields, SPEC-0045); their VALUES have never been read by
   any consumer.
2. The stream also carries `inflictor?`, `spellGeneratedAttack`,
   `isBuilding`/`buildingType`, `isSelf` — the structural anchors §B uses.
3. The modifiers stream banks add→remove windows per bearer, including
   `item_black_king_bar` (SPEC-0049 used exactly these windows with the
   real 95 s cooldown).

### §B The referees — hard first, then measured signals

Enumerate the distinct values of both enums over all banked damage events,
with counts. Then test each value against referees IN THIS ORDER:

1. **Hard referee — plain attacks.** Events with NO inflictor and
   `spellGeneratedAttack = false` are basic attacks. The value they carry is
   the PHYSICAL candidate. Pre-committed bar: ≥99% of such events carry one
   value, or the referee has failed and the report says so.
   _[implemented as: the probe measures BOTH readings of «= false», because
   the wire has two — `spellGeneratedAttack` is a pointer, so absence means
   «nothing was sent». Measured outcome: an explicit `false` NEVER occurs
   (0 of 6,236,597), and the flag is present on exactly the 3,934,372 entries
   carrying an inflictor. The strict reading is therefore empty by
   construction, and the bar is applied to the loose one, which the output
   labels `reading: loose-only` rather than picking silently. **Referee 1
   FAILED**: `damageType` 1 on 98.00% of 2,302,225, `damageCategory` 1 on
   97.38%.]_
2. **Hard referee — buildings as targets.** Damage dealt TO buildings by
   attacks: must agree with referee 1's value. Disagreement is a finding,
   not a footnote.
   _[implemented as: measured at `damageType` 1 on 99.92% of 437,137 and
   `damageCategory` 1 on 100.00% — it clears the bar and **still names
   nothing** (founder decision, 2026-08-13). This population is a SUBSET of
   referee 1's, and it is the subset that excludes what breaks referee 1:
   the residue is 41,521 entries of value 0 (44.24% by illusions, led by
   `npc_dota_hero_phantom_lancer`) and 3,537 of value 4 (all of them
   `npc_dota_witch_doctor_death_ward`), almost none of it on buildings.
   Naming there would take the flattering half of a pair. The kill-rule's
   «hard referee (1–2)» reading was put to the founder rather than resolved
   in code.]_
3. **Measured signal — BKB windows.** What immunity/resistance BKB grants
   THIS patch is read from `data/mechanics-snapshot.json`
   (`item_black_king_bar` desc — the verified source; do NOT assume the
   pre-7.3x «magic immunity» from memory). Derive the expectation from that
   text: full immunity ⇒ the magical value's events on the bearer should
   VANISH inside windows; resistance ⇒ they persist with reduced values —
   then only the vanish form can name the magical value, the reduction form
   is supporting evidence at best. State which form applied.
   _[implemented as: **the RESISTANCE form applied** — 7.41e's desc is «Grants
   %spell_reduce%%% magic resistance and immunity to reflected and pure
   damage» with `spell_reduce = 60`, quoted verbatim by the probe. Referee 3
   therefore could not name the magical value by construction, and the desc's
   only vanish clause points at pure damage instead. Measured anyway over
   1,673 windows (12,122 s, 83 bearers, 43,029 incoming entries): **no vanish
   on any value**, best suppression 48.35%. `damageType` 2's share RISES
   inside a window (−44.21%) at a per-event ratio of 0.71, not the 0.40 a 60%
   reduction predicts — the «enemies fight the BKB carrier» confound the
   report states out loud. Two additions the spec did not ask for and the
   first draft needed: `VANISH_MIN_OUTSIDE = 500`, without which a value with
   one lifetime event prints «100.00% suppression»; and the BKB modifier is
   DISCOVERED from `modifierAbility` (`modifier_black_king_bar_immune`), never
   hard-coded. Windows with no `remove` are dropped and counted (0 of 1,673),
   never closed at the snapshot's duration.]_
4. **Remainder.** A value carried predominantly by ability-inflicted,
   non-physical events that referee 3 could not bind is a PURE candidate —
   recorded as candidate only, never promoted by elimination alone.
   _[implemented as: printed as candidates and promoted to nothing — every
   value of both enums is opaque in the §7 verdict.]_

Kill-rule, pre-committed: **a value earns a name only at ≥99% agreement with
a HARD referee (1–2) or a vanish-form referee 3.** Anything below stays
opaque, the UI keeps its placeholder, and REPLAY-INVENTORY records the
failed attempt with its numbers — a recorded failure is a result.

`damageCategory` is measured the same way but SEPARATELY (hypothesis from
the field names — type = phys/magic/pure, category = attack/spell-shaped —
must come OUT of the data, not go in).

_[implemented as: measured separately through referees 1–2, and referee 3 is
run against it but printed as CONTEXT with its reason — the BKB desc speaks of
magic resistance and pure damage, i.e. damage TYPES, so it yields no
prediction for a category enum and a number with no prediction behind it
cannot name anything. The separate run also found what a shared one would have
hidden: `damageCategory` carries **382 distinct values**, not two. 0 and 1
account for 99.79%; the other 380 are ~13,000 events scattered over summons,
wards and Techies mines, largest 597. Whatever that field is, it is not a
small closed enum on every entry.]_

## Acceptance criteria (testable)

- [x] Offline probe over banked rows, 0 vendor calls; prints per-value
      event counts and each referee's agreement rate.
      _[`pnpm probe:damage-enum`, 192 rows / 6,236,597 entries, ~8 min.
      `--match <id>` narrows it to one.]_
- [x] Every named value carries its referee and its agreement number;
      every unnamed value is listed as opaque with its count.
      _[no value was named, so §7 is 17 rows and every one of them is opaque:
      4 for `damageType`, 12 named values of `damageCategory`, and one «370
      further values» row. The truncated tables all print what they dropped
      and what it totals, rather than stopping silently at twelve.]_
- [x] REPLAY-INVENTORY updated: the two enum rows move from «not decoded»
      to either the measured mapping (with rates) or «decode attempted
      <date>, failed at the 99% bar — numbers inside».
      _[the failed form, with every rate; plus the Part 1 `DAMAGE` row and the
      «a name is not a meaning» standing rule, which now records that the rule
      has been exercised rather than only stated.]_
- [x] The BKB expectation quotes the snapshot desc it derived from.
      _[verbatim, with `spell_reduce`, `duration` and `cooldown`, and patch
      7.41e / taken 2026-07-30 printed beside it.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green; report numbers
      untouched (`report:candidates` delta ZERO — nothing consumes this yet).
      _[delta ZERO confirmed: 393/1621 (24.2%) coaching, 223/1621 (13.8%)
      mechanism, 93/183 (50.8%) covered — identical to SPEC-0058's run.]_

## Fair-play check

Green — post-match banked data; the decoded labels feed a post-match view
only.

## Data & dependencies

Banked damage + modifiers streams; `data/mechanics-snapshot.json`. No
migration, no new banking, no vendor calls.

## Non-goals / future

The W2 drill-down UI (design track + a small API shaping change, after this
mapping exists); per-source type splits in the damage view; any other enum.

_[implemented as: **the W2 «фіз/магія/чиста» half of that story is now blocked
on a mapping that does not exist**, and the failure is what says so. PRODUCT.md
already carries «the damage-type enum is banked but undecoded — needs its probe
first (never guessed)»; the probe has now run, and the honest update is that
the split is not reachable from this field. The rest of W2 — who dealt it, and
per source — shipped with SPEC-0058 and is unaffected.]_
