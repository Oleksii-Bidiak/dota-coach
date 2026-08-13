# Spec: Bought, but not used in the window — the save-item FAMILY, probe-first

- **Status:** approved (2026-08-13, in-chat «затверджую» after the Ukrainian retelling; open questions resolved — decisions recorded in this file)
- **Owner:** founder
- **Related:** the route sitting's queue, 2026-08-13 (item arc ①,
  «купив, але не використав у критичний момент» — the founder's friend's
  Mjolnir story); SPEC-0042 (purchase stream), SPEC-0044 (use stream),
  SPEC-0045 (damage + modifier streams, and the §C probe that killed the
  BKB-only form), SPEC-0047 (`cooldowns[]`, display names — the datafeed
  bank), SPEC-0049 (the cooldown control run against the FACT), SPEC-0053
  (the composition→purchase form, CLOSED, and its §A.1/§A.2 measurements
  this spec stands on), SPEC-0056 (the damage enums are still numbers),
  `docs/VENDOR-INVENTORY.md` Part 5 row 18 (the `behavior` bitmask — the
  open half is the decode), `docs/REPLAY-INVENTORY.md` («An `ITEM` entry is
  not a use»), ADR-0015 (invented meanings rot silently), ADR-0017
  (own-corpus benchmarks).

## Problem / why

Two things are true at once and this spec sits between them.

**The composition⇒purchase TRIGGER is closed and stays closed.** SPEC-0053
§A.3 measured three candidates over 6,250 slots; every one cleared the fire
rate floor and every one died on the control — the purchase gap was _no
likelier_ where the composition held (−6.9, −6.2, −1.3 pp), under a bar
sweep, a duration match and a hero match. Nothing in this spec reopens that
shape, and no clause here may cite a draft composition as a trigger.

**A different form was never measured: possession + usage against a death
window.** «Did they buy the right item» and «did they press the item they
already had, while they were being killed, with the cooldown up» are not the
same question, and only the first one has been answered. The second needs
four streams that are all banked today and were not banked when the arc was
first raised.

The one previous attempt at this form was **BKB-only, and it was measured
thin**: SPEC-0049's re-run put the surviving residue at **21 deaths — 1.4% of
all 1,474 deaths** (18.8% of the 112 BKB-owner deaths), after the real 95 s
cooldown from the datafeed removed 72.0% of the population that the 60/75/90
guesses had left standing. That is why this spec is scoped to a **FAMILY of
save items rather than one item**: a single item cannot carry a detector at
that thickness, and the founder's own framing of the arc was never
BKB-specific — the story that produced it is about a Mjolnir shield.

## Scope

- **In scope:** a `behavior`-bitmask decode GATE (§A) which may stop the
  spec; one probe (§B) which may stop the spec; and, only if both pass, ONE
  observation insight (§C). 0 vendor calls throughout — every input is
  already banked.
- **Out of scope:** any counterfactual («you should have pressed it») — that
  is the claim SPEC-0045 §C killed and §C below deliberately does not make;
  any composition/draft trigger (closed, above); any per-item detector
  shipping on its own; any reading of `damageType` / `damageCategory`
  (SPEC-0056: the decode was attempted over 6,236,597 entries and FAILED at
  the 99% bar, so no clause may filter a burst by damage type).

## Honest reach, stated before any method

The two item streams are **forward-only and never backfilled**. On today's
bank that is **192 matches carrying both** (`itemUses` + `modifiers`;
`itemPurchases` reaches 625) — the same denominator SPEC-0053 §A ran on, and
the same warning applies verbatim: **the denominator is not «parse-covered»**.
`derivedIsComplete` means positions plus the creep log, and 1,154 matches
carry that while 192 carry uses. Every coverage sentence in this spec names
the STREAM, never the parse.

The 192 grow weekly with `replay:acquire`, and they are **dominated by the
public rank-band cohorts** rather than by the founder's own games: the item
streams have only been banked since 2026-08-11 (SPEC-0044/0045), and
`replay:acquire --entitled` reads the SUBSCRIPTIONS table, which is empty and
therefore a no-op (measured 2026-08-06, recorded in CLAUDE.md). **So the
founder's own reports are touched only by matches acquired after 2026-08-11
through an explicit `--account` run.** This is a claim about our operating
history, so the probe PRINTS the cohort split of its own denominator rather
than letting this paragraph stand as the evidence.

## Behaviour (the contract)

### §A GATE — decode the `behavior` bitmask, MEASURED

`MechanicFacts.behavior` is Valve's raw `DOTA_ABILITY_BEHAVIOR` bitfield,
banked by SPEC-0047 and deliberately not decoded: its own TSDoc says the
arithmetic is certain and «the names of those bits are recalled rather than
read». VENDOR-INVENTORY row 18 records the same thing — the source is parsed,
the decode of the bit positions is the open half. **This gate closes that half
from data, or the spec stops.** No bit may be named from memory.

**The labelled set.** SPEC-0053 §A.2 produced it and it is reused, not
re-derived: **219 bought item keys with ≥30 owners**, of which **156 sit at
exactly 0.0% activation** (the measured passive set) and 63 are activated by
somebody. An owner is a (match, hero) pair that bought the key; activated
means that pair has ≥1 `ITEM` entry for it.

**The method.**

1. Join each of the 219 keys to `data/mechanics-snapshot.json` by NAME (the
   join SPEC-0042's TSDoc pins: the replay's item index is not STRATZ's item
   id, so the name is the only key).
2. Enumerate every bit position set by any behavior value in the snapshot.
3. For each single bit, compute the 2×2 table (bit set) × (ever activated)
   over the 219 keys, and its agreement.
4. **The admissible decode is a single bit, or a stated disjunction of at
   most two bits.** Anything wider is a per-key lookup wearing arithmetic
   clothes — the same object as a hand-written list, which is the class
   ADR-0015 and SPEC-0035 forbid.

**The pre-registered kill-rule.** If no admissible assignment separates
ever-activated from never-activated at **≥95% agreement over the 219 keys**,
the gate FAILS, **the spec stops at §A, and the probe report is the
deliverable**. There is no fallback: not a hand-written activatable list, not
a scrape of `desc` prose for an «Active:» heading, not «use the 63 keys we
measured». A substitute would be the invented meaning this gate exists to
avoid, in a different costume.

**The named contradiction the decode must survive.**
`item_ultimate_scepter` carries `behavior = 2` — the same value as 93 passive
components — with **2 activations in 644 owners (0.3%)**. Any decode must
either place it on the never-activated side (and then explain the 0.3%) or
exclude it with a stated reason. Pre-registered before the numbers exist:

- a key whose activation rate is **below 1.0% of its owners** counts as
  NEVER for the gate — one threshold, fixed now, and the probe prints how
  many keys it reclassified and which;
- the agreement is printed **twice — with and without that floor** — and the
  Done entry quotes the pair. The flattering half alone is not a result
  (SPEC-0056's standing lesson).

**Cross-check, reported and never load-bearing.** The decode is also run
against every item in the snapshot whose `desc` contains an «Active:»
heading — an independent signal in the same bank, verified present in the
census sample (`<h1>Active: Blink</h1>`). Agreement is printed for the
record. It is a cross-check exactly as SPEC-0053 §A.2 framed the scepter row,
and it may never be promoted to the decode if the bits fail.

### §B The probe — conditional on §A passing

`pnpm probe:save-item-window`, 0 vendor calls, over the matches carrying both
item streams.

#### B.1 The family, built from the decode + a written filter

The family is **derived, then printed, then reviewed** — never enumerated in
this document. Glimmer Cape, Force Staff, Lotus Orb, Eul's, BKB and a
Mjolnir shield are the _kind_ of thing expected; none of them is admitted by
being named here.

A key is in the SAVE FAMILY when all four hold:

1. **Activatable** — the §A decode says so.
2. **Not a toggle** — its p90 `ITEM` entries per owner-match is **≤14**, the
   measured ceiling of a genuinely activated item (SPEC-0053 §A.1: BKB tops
   out at 14, a consumable at 33, and Power Treads reaches p90 81 / max 420).
   Every excluded key is printed with its p90, because this rule has a real
   cost: **Armlet is a toggle and is genuinely a survival item**, so its
   likely exclusion is a loss of coverage, not a rounding note.
3. **Applies to the actor's own side** — measured from the modifier stream,
   not from prose and not from Valve's undecoded `target_team`/`target_type`:
   over all banked matches, of the modifier `add` entries carrying
   `modifierAbility = <key>`, **≥90% have `bearerTeam === sourceTeam`**. This
   is deliberately the SPEC-0053 §A.3 construction the founder already ruled
   on — «the knowledge comes from the modifier stream's own typed flags,
   never a hand-written list».
4. **Time-bounded** — ≥90% of those `add` entries carry
   `modifierDuration > 0`. (`-1` appears in this field and, per the stream's
   own TSDoc, nothing may treat it as a length; it counts as absent here.)

The join in 3–4 is itself instrument-checked and the check is printed: an
item's modifier `add` must fall within 2.0 s of an `ITEM` entry for the same
key by the same hero. A key whose modifiers never pair to its own uses is
reported and dropped, so a silent mis-join cannot define the family.

**The resulting list goes to the founder once, before §C, and the review may
only REMOVE keys — never add one.** That is what keeps the review from
becoming the hand list the §A gate refuses, and it is the same Founder-queue
gate SPEC-0053 §B put in front of card text.

#### B.2 The unit and the eligible population

The unit is **one hero death of a family-item owner**, from the
`DerivedHeroDeath` stream (SPEC-0041). A death is ELIGIBLE when all four
hold for at least one family key:

- **E1 — possession.** The victim has a `PURCHASE` record for the key before
  the death. _This overstates possession_ (see Traps): there is no sell or
  consume tracking, so every rate below is an UPPER bound and the report
  says so on the same line as the number.
- **E2 — off cooldown.** No `ITEM` entry for that key by that hero within
  `cooldowns[0]` seconds before the death, read from
  `data/mechanics-snapshot.json`. **Against the fact, never a guess** —
  SPEC-0049 measured that the guesses were wrong by 5–35 s on the first item
  tried, and that the real cooldown removed _more_ of the population (72.0%)
  than any guess (53–65%). The probe prints any family key whose `cooldowns`
  array length is not 1, rather than silently taking index 0.
- **E3 — not activated in the window.** No `ITEM` entry for that key by that
  hero between the burst start and the death.
- **E4 — the window was reactable.** `death − first incoming damage entry of
the killing burst ≥ 1.0 s`. **A sub-second burst is not a mistake**, and
  this filter is the direct descendant of SPEC-0049's own warning about the
  21 BKB deaths: «the victim may have been bursted before they could react».

**The killing burst is defined precisely, and its constant is swept.** Walk
backwards from the death through the victim's incoming `DAMAGE` entries
(`targetHeroId` = victim); the burst begins at the earliest entry whose every
consecutive gap is ≤ **2.0 s**, capped at 10 s before the death (SPEC-0049's
window). The 2.0 s gap and the 1.0 s reactability bar are both category-3
calibrated thresholds under `analysis-quality.md`, so:

- the whole analysis is printed at burst gaps **1.0 / 2.0 / 3.0 s**, and
- the eligible-population share is printed at reactability bars
  **0.5 / 1.0 / 1.5 / 2.0 / 3.0 s**,

so that when either number reaches code its comment can state the rate it
produces and the rate the rejected value produced.

Deaths collapse to the FAMILY: a death counts once if ANY family key the
victim owns satisfies E1–E4. Per player-match, the statistic is the count of
such deaths.

#### B.3 The pre-registered kill-rules

**K1 — the fire-rate floor, necessary only.** ≥3 fires per 100 covered
reports, the same floor SPEC-0053 §A.3 used. Below it, the finding is content
at best and no detector is specced. _Clearing it proves nothing_ — all three
SPEC-0053 triggers cleared their floor at 33.3, 13.1 and 53.9 per 100 and
still died.

**K2 — the control, and this is the real gate.** Among windows where the
family item existed and the window was reactable, non-activation must be MORE
frequent for the deaths than for a control drawn from the same players:

> **the control = the SAME player-match's SURVIVED reactable bursts** — a
> maximal incoming-damage cluster on that hero under the same 2.0 s gap rule,
> lasting ≥1.0 s, that did not end in a death, where the same family key was
> owned and off cooldown.

Because a killing burst is bigger than a survived one by construction, the
headline lift is computed **stratified by deciles of total incoming damage in
the burst** (pooled over both populations) and reported sample-weighted. The
unstratified number is printed beside it; the pair is what gets quoted.

**The pre-registered margin: the stratified lift must be ≥ +10 pp, and its
SIGN must survive all three controls.** The three are SPEC-0053's, because
that is the discipline that caught a form which passed every floor:

1. **the burst-gap sweep** (1.0 / 2.0 / 3.0 s) — the bar-sweep analogue;
2. **a game-phase match** — the lift recomputed inside `<15:00`, `15–30`,
   `30:00+` clock buckets, because both death rate and item availability move
   with the game (the duration-match analogue);
3. **a hero match** — sample-weighted lift across heroes with ≥20 eligible
   windows on both sides, with the count of heroes on which the lift is
   positive printed (SPEC-0053's ③ came back 23 of 47 — a coin flip — and
   that was the number that read as an answer).

**If the lift is below the margin, or the sign flips under any control, the
spec STOPS at §B and the measurement is the deliverable** — SPEC-0049's shape
exactly, and no detector, insight id or i18n key is added.

**What a passing control would and would not establish**, written down before
the numbers so nobody has to be trusted afterwards: it would establish that
non-activation **selects** the deaths, i.e. the population is separable. It
would NOT establish that pressing the item would have prevented them.
Nobody may quote a positive lift as a causal fact — the same sentence
SPEC-0053 §A.3 had to write about its negative one.

### §C One insight — conditional on §A and §B, and it is an OBSERVATION

- id `items.save-unused`, joining `items.tp-discipline` in the `items.*`
  namespace.
- `kind: "observation"`. Stated plainly so no Done entry can imply otherwise:
  **this spec does not raise the mechanism-rate** (13.7% of the corpus /
  50.3% of tier-3-covered reports, `analysis-quality.md`), because only a
  `kind: "coaching"` insight with a non-`bracket-comparison` `lesson.source`
  counts there. It also emits an `items.*` id, so **it cannot move §1**
  (`laning.deaths`) — the gate-mismatch trap recorded 2026-08-11.
- Shape: «BKB був у руках, кулдаун порожній, вікно N с — активації не було»,
  carrying the item's `displayName` (SPEC-0047 — never the raw key), the
  death clock, the measured window length in seconds, the cooldown fact in
  seconds, and the count of such deaths in the match. Numbers and timestamps
  the player can check against their own replay, per the evidence rule.
- **The upgrade path is named and NOT taken here.** `kind: "coaching"` with
  `lesson.source: "explicit-rule"` would require a rule stating what to do
  instead — which is the «you should have pressed it» counterfactual
  SPEC-0045 §C killed on its own evidence. Taking it needs its own spec, its
  own rule, and a mechanism this spec does not have.
- Silence rules: no purchase stream, no use stream, no damage stream, or no
  family key owned ⇒ **silence plus the data-coverage note**, never a
  fabricated number, never «0 uses» read as «no item» (that inversion is
  precisely what SPEC-0053 §A.2's passive set forbids).
- Cap: at most one insight per report, naming at most the two latest
  qualifying deaths, so a thickness fix does not become a thickness problem.
- i18n en+uk in the same commit; `i18n/detectors.ts` keeps its single-owner
  invariant for the wave.

## Acceptance criteria (testable)

- [ ] §A probe report appended to this spec with the 2×2 tables and both
      agreement figures (with and without the 1.0% noise floor), the
      reclassified keys named, and the `item_ultimate_scepter` row addressed
      explicitly. If agreement is <95%, the spec is marked stopped-at-§A and
      nothing else in it is implemented.
- [ ] The `desc`-«Active:» cross-check is printed and labelled as a
      cross-check; no code path selects bits from it.
- [ ] §B.1 family table printed — every candidate key with its p90 use count,
      its same-team share, its duration share, and its uses↔modifiers pairing
      rate; every exclusion visible with its reason. Founder review recorded
      (removals only) before any §C code.
- [ ] The probe prints its own denominator by cohort, and names the STREAM
      (not the parse) in every coverage sentence.
- [ ] §B.3 printed in full: K1 fire rate, the stratified AND unstratified
      lift, and all three controls, each with denominators.
- [ ] Whichever kill-rule fires is applied explicitly in the report — which
      rule, what closed, what (if anything) earned a follow-up spec.
- [ ] If §C ships: fixture tests for fire / no-fire / missing-data (each
      stream absent in turn ⇒ silence + coverage note) / on-cooldown /
      sub-second burst / toggle-item key (asserting the §A gate's exclusion
      is respected).
- [ ] `pnpm report:candidates` re-run; coaching-rate AND mechanism-rate
      deltas stated with denominators, the honest pair, in the Done entry.
      If the spec stops at §A or §B, the delta is ZERO **by construction**
      (nothing under `packages/core/src/analysis` touched) and is stated that
      way rather than as a measurement.
- [ ] `pnpm eval` green if any report path changed; `pnpm lint &&
pnpm typecheck && pnpm test` green regardless.

## Fair-play check

Green, and not marginally. Every input is a finished match already banked in
our own database; the analysis is post-match; nothing reaches a live surface,
no GSI consumer is involved, no game file or process is touched. The founder's
own test applies directly — a player can load their replay and watch
themselves die with the item in the inventory. The fog fields
(`visibleToRadiant` / `visibleToDire`) sit on the damage entries this spec
reads and are **not read by any clause here**, named so the exclusion is
deliberate rather than incidental.

## Data & dependencies

All banked; **0 vendor calls**.

| input                              | type / field                                                                                                          | source                                                                                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| purchases                          | `ParsedReplay.itemPurchases` → `DerivedItemPurchase` (`item`, `clockSeconds`, `buyerHeroId`)                          | `packages/core/src/domain/replayDerived.ts:167` (SPEC-0042)                                               |
| uses                               | `ParsedReplay.itemUses` → `DerivedItemUse` (`item`, `clockSeconds`, `userHeroId`)                                     | `packages/core/src/domain/replayDerived.ts:196` (SPEC-0044)                                               |
| damage                             | `ParsedReplay.damage` → `DerivedDamageEvent` (`targetHeroId`, `clockSeconds`, `value`)                                | `packages/core/src/domain/replayDerived.ts:226` (SPEC-0045)                                               |
| modifiers                          | `ParsedReplay.modifiers` → `DerivedModifierEvent` (`modifierAbility`, `bearerTeam`, `sourceTeam`, `modifierDuration`) | `packages/core/src/domain/replayDerived.ts:304` (SPEC-0045)                                               |
| deaths                             | `ParsedReplay.heroDeaths` → `DerivedHeroDeath` (`victimHeroId`, `clockSeconds`)                                       | `packages/core/src/domain/replayDerived.ts:65` (SPEC-0041)                                                |
| cooldowns, behavior, display names | `MechanicFacts.cooldowns` / `.behavior` / `.displayName`                                                              | `packages/core/src/mechanics/types.ts:37,41,34` + `data/mechanics-snapshot.json` (SPEC-0047, patch 7.41e) |

New surface if §C ships: one detector in
`packages/core/src/analysis/detectors.ts` and its keys in
`packages/core/src/i18n/detectors.ts`. New script:
`pnpm probe:save-item-window` (`apps/api/src/scripts/`), alongside
`probe:death-state` and `probe:item-matchup`. **No migration** — every field
is already banked.

## Traps, each one measured somewhere else first

1. **An `ITEM` entry is not a use.** Power Treads: p90 **81**, max **420**
   entries for one hero in one match across 283 distinct instants, against a
   ceiling of **14** for a genuinely activated item and 33 for a consumable
   (SPEC-0053 §A.1; `docs/REPLAY-INVENTORY.md`). The count does not even
   measure «does this player toggle» — 32.7% of treads owners emit none.
   Closed here by §A plus the ≤14 p90 rule, with Armlet named as the cost.
2. **`is_target_hero` is FALSE on every `PURCHASE` entry**, even though the
   target IS the buying hero (measured on match 8934399513;
   `services/replay-parser/internal/parse/creeps.go:120` and the pinning test
   `items_test.go:28`). A filter on it yields an empty stream while every
   other test passes. Nothing in §B may reintroduce one.
3. **A purchase is not possession.** `items.tp-discipline` was withdrawn on
   exactly this: 56 hero-slots owning no travel boots bought zero scrolls and
   used **411** between them (SPEC-0043/0044), and the uses-over-purchases
   surplus is ≥2 on **129 of 137 measured hero-slots** (`ParsedReplay.itemUses`
   TSDoc). Save items are not granted the way scrolls are, but selling and
   consumption are untracked, so E1 overstates the population — **the error's
   direction is stated with every rate: these are upper bounds.**
4. **Cooldown against the datafeed, not a guess.** BKB is 95 s on 7.41e —
   none of the 60/75/90 that were swept — and the fact removed 72.0% of the
   population against 53–65% for the guesses (SPEC-0047 / SPEC-0049).
5. **A sub-second burst is not a mistake** (SPEC-0049's own caveat on the 21
   residual deaths) — E4 exists for that and its bar is swept, not asserted.
6. **The denominator names the stream, not the parse** (SPEC-0053 §A): 1,154
   matches carry a parse and 192 carry both item streams.
7. **The damage enums are still numbers.** `damageType` 98.00% and
   `damageCategory` 97.38% against a pre-committed 99% bar, over 6,236,597
   entries; `damageCategory` has 382 distinct values (SPEC-0056). No clause
   may say «it was magic damage, the item would have helped».
8. **A base rate is not a finding.** «69.7% of deaths had a disable begin in
   the last 5 s» was the game, not a lesson (SPEC-0045 §C), and three
   framings of that stream have now come back negative (SPEC-0045/0049/0057).
   K2 exists so this spec cannot become the fourth.

## Non-goals / future

- **Composition⇒purchase triggers** — closed by SPEC-0053's control on three
  candidates and every bar measurable, and not reopened here.
- **Timing claims («купив пізно»)** — a separate question needing a
  game-difficulty control this spec does not build. Explicitly NOT this spec.
- **Any per-item detector shipping alone** — the BKB-only form was measured
  at 1.4% of deaths; the family is the unit, by decision.
- **The coaching upgrade** (`lesson.source: "explicit-rule"`) — named in §C,
  deferred to its own spec with its own rule and mechanism.
- **The fog fields**, `targetSource`, and the `gold_reason` enum — untouched.

## Founder questions (2)

1. **The §A gate is strict on purpose: if no single bit (or two-bit
   disjunction) reaches 95% over the 219 keys, the whole spec stops and the
   family is never built.** The cheaper alternative — take the 63 keys the
   corpus has actually seen activated and call that the activatable set —
   is a measured list rather than a decode, and it is exactly the shape
   ADR-0015 bans, but it would let §B run this week. Do you want the strict
   gate as written, or the measured-list fallback with the ban explicitly
   waived once, in writing, for this spec?

   **Decision (founder, 2026-08-13, in-chat):** the strict gate stands — NO
   fallback list of seen-activated keys. A hand list is the SPEC-0035 ban class
   in different clothes; if the decode fails, that failure is the result.

2. **§C ships an `observation`, so it moves neither the mechanism-rate nor
   §1 — it buys report THICKNESS, which is the open defect with no fix
   attached.** Is thickness the accepted payoff for this wave, or should §C
   stay unwritten until the coaching upgrade has a rule, so the wave either
   delivers a mechanism or delivers only the measurement?

   **Decision (founder, 2026-08-13, in-chat):** accepted — thickness is the
   named open defect with no other fix attached, so §C ships as an
   `observation`; the coaching upgrade stays named-but-not-taken.
