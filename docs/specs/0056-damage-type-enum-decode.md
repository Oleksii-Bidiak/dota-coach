# Spec: the damage-type enums decoded by referees — or left honestly opaque

- **Status:** approved (founder, 2026-08-12 — shortlist top-3)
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
2. **Hard referee — buildings as targets.** Damage dealt TO buildings by
   attacks: must agree with referee 1's value. Disagreement is a finding,
   not a footnote.
3. **Measured signal — BKB windows.** What immunity/resistance BKB grants
   THIS patch is read from `data/mechanics-snapshot.json`
   (`item_black_king_bar` desc — the verified source; do NOT assume the
   pre-7.3x «magic immunity» from memory). Derive the expectation from that
   text: full immunity ⇒ the magical value's events on the bearer should
   VANISH inside windows; resistance ⇒ they persist with reduced values —
   then only the vanish form can name the magical value, the reduction form
   is supporting evidence at best. State which form applied.
4. **Remainder.** A value carried predominantly by ability-inflicted,
   non-physical events that referee 3 could not bind is a PURE candidate —
   recorded as candidate only, never promoted by elimination alone.

Kill-rule, pre-committed: **a value earns a name only at ≥99% agreement with
a HARD referee (1–2) or a vanish-form referee 3.** Anything below stays
opaque, the UI keeps its placeholder, and REPLAY-INVENTORY records the
failed attempt with its numbers — a recorded failure is a result.

`damageCategory` is measured the same way but SEPARATELY (hypothesis from
the field names — type = phys/magic/pure, category = attack/spell-shaped —
must come OUT of the data, not go in).

## Acceptance criteria (testable)

- [ ] Offline probe over banked rows, 0 vendor calls; prints per-value
      event counts and each referee's agreement rate.
- [ ] Every named value carries its referee and its agreement number;
      every unnamed value is listed as opaque with its count.
- [ ] REPLAY-INVENTORY updated: the two enum rows move from «not decoded»
      to either the measured mapping (with rates) or «decode attempted
      <date>, failed at the 99% bar — numbers inside».
- [ ] The BKB expectation quotes the snapshot desc it derived from.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green; report numbers
      untouched (`report:candidates` delta ZERO — nothing consumes this yet).

## Fair-play check

Green — post-match banked data; the decoded labels feed a post-match view
only.

## Data & dependencies

Banked damage + modifiers streams; `data/mechanics-snapshot.json`. No
migration, no new banking, no vendor calls.

## Non-goals / future

The W2 drill-down UI (design track + a small API shaping change, after this
mapping exists); per-source type splits in the damage view; any other enum.
