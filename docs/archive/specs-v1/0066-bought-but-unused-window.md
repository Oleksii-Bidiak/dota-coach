> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Bought, but not used in the window — the save-item FAMILY, probe-first

- **Status:** **MEASURED AND STOPPED AT §B (2026-08-15)** — §A's gate PASSED and
  the `behavior` decode is a durable asset (`bit 2 ∨ bit 3`, 96.3%), but §B.3's
  pre-registered control killed the form: the stratified lift is −1.3 pp against
  ≥ +10 pp and its sign survives none of the three controls. Nothing shipped; §C
  is not written. Probe report at the bottom of this file. _(approved 2026-08-13,
  in-chat «затверджую» after the Ukrainian retelling; open questions resolved —
  decisions recorded in this file)_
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

- [x] §A probe report appended to this spec with the 2×2 tables and both
      agreement figures (with and without the 1.0% noise floor), the
      reclassified keys named, and the `item_ultimate_scepter` row addressed
      explicitly. If agreement is <95%, the spec is marked stopped-at-§A and
      nothing else in it is implemented.
- [x] The `desc`-«Active:» cross-check is printed and labelled as a
      cross-check; no code path selects bits from it.
- [x] §B.1 family table printed — every candidate key with its p90 use count,
      its same-team share, its duration share, and its uses↔modifiers pairing
      rate; every exclusion visible with its reason. Founder review recorded
      (removals only) before any §C code. _[The review was NOT held: §B killed
      the form before the list could matter, so there is no §C code for it to
      gate. The 8-key list stands in the report as a measurement, not as an
      approved family.]_
- [x] The probe prints its own denominator by cohort, and names the STREAM
      (not the parse) in every coverage sentence.
- [x] §B.3 printed in full: K1 fire rate, the stratified AND unstratified
      lift, and all three controls, each with denominators.
- [x] Whichever kill-rule fires is applied explicitly in the report — which
      rule, what closed, what (if anything) earned a follow-up spec.
- [~] If §C ships: fixture tests for fire / no-fire / missing-data (each
  stream absent in turn ⇒ silence + coverage note) / on-cooldown /
  sub-second burst / toggle-item key (asserting the §A gate's exclusion
  is respected). _[N/A — §C is not written. The probe's own pure logic
  does carry 16 unit tests in
  `apps/api/src/corpus/saveItemWindow.test.ts`, because the burst walker
  decides which deaths are eligible at all.]_
- [x] `pnpm report:candidates` re-run; coaching-rate AND mechanism-rate
      deltas stated with denominators, the honest pair, in the Done entry.
      If the spec stops at §A or §B, the delta is ZERO **by construction**
      (nothing under `packages/core/src/analysis` touched) and is stated that
      way rather than as a measurement. _[Not re-run, deliberately, on the
      SPEC-0064/0065 precedent: nothing under `packages/core/src/analysis`
      changed, so both deltas are ZERO by construction and there is no figure
      to quote.]_
- [x] `pnpm eval` green if any report path changed; `pnpm lint &&
pnpm typecheck && pnpm test` green regardless. _[No report path changed, so
      `pnpm eval` was not run; lint, typecheck and the suite are green.]_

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

## Probe report — the bitmask decodes, and the finding it unlocked does not exist (2026-08-15)

**Run 2026-08-15** — `pnpm probe:save-item-window`, **0 vendor calls**: no vendor
client is constructed in the file, which is what makes that structural rather
than a promise. Nothing written. Re-runnable and **deterministic** — the corpus
is walked in ascending `matchId` order and no randomness is drawn anywhere.
`packages/core/src/analysis` was not touched, so the coaching-rate and
mechanism-rate deltas are **ZERO by construction** and no rate was re-measured
to claim it.

**The headline, in the order the gates ran: §A PASSED and §B KILLED the spec.**
Valve's `behavior` bitfield does decode from data — `bit 2 ∨ bit 3` at 96.3%
agreement against a pre-registered 95% — which closes the open half of
VENDOR-INVENTORY row 18 and is a durable asset. What the decode unlocked then
died on its own control: the stratified lift is **−1.3 pp against a
pre-registered ≥ +10 pp**, and its sign does not survive a single one of the
three controls.

### The bars

| rule                             | needs       |    measured | verdict  |
| -------------------------------- | ----------- | ----------: | -------- |
| §A decode agreement (floored)    | ≥ 95%       |   **96.3%** | **PASS** |
| K1 fire rate                     | ≥ 3 per 100 |        80.1 | pass     |
| K2 stratified lift               | ≥ +10.0 pp  | **−1.3 pp** | **FAIL** |
| sign survives all three controls | yes         |      **no** | **FAIL** |

**Verdict: the spec STOPS at §B.** No detector, no insight id, no i18n key, no
migration; `packages/core` and `packages/dota-client` are untouched. §C is not
written and the founder's removals-only review of the family never became
load-bearing — the form died before the list could matter.

**The one number that explains all the others: non-activation is 98.7% in the
windows that killed people and 99.0% in the windows they survived.** Both arms
sit against the ceiling. «Owned it and did not press it» is not a rare mistake
this corpus can select on — it is what essentially every window looks like, so
there is no variance left for a control to separate. That is a different failure
from SPEC-0065's (where a real difference turned out to be reproducible by a
placebo) and from SPEC-0053's (where a real fire rate had no lift): here the
measure itself is degenerate.

### Coverage — the STREAM, never the parse

| population                                                   |         matches |
| ------------------------------------------------------------ | --------------: |
| carries `itemPurchases` ∧ `itemUses` (§A)                    |             192 |
| …readable                                                    |             192 |
| …also carries `damage` / `modifiers` / `heroDeaths`          | 192 / 192 / 192 |
| skipped — uncached / unreadable                              |           0 / 0 |
| player-matches in the §B population (the report denominator) |           1,920 |

**Cohort split: 192 of 192 are `public:*`. Not one is the founder's own.** The
spec predicted this from our operating history — the item streams have only been
banked since 2026-08-11 and `replay:acquire --entitled` reads an empty
SUBSCRIPTIONS table — and the probe prints it rather than letting the prediction
stand as evidence. 0 matches carry more than one `corpus_labels` row.

### §A — the decode, and it holds

The labelled set was RECOMPUTED by SPEC-0053 §A.2's construction rather than
copied (founder decision, this session: what the spec pre-registered is the
construction, not the integer). **It reproduced 2026-08-12 exactly — 219 keys
clearing the 30-owner floor, 156 of them at 0.0%, 271 bought keys seen at all**
— which is itself a measurement: the forward item streams have not grown by a
single match in three days, and the reach line in this spec's «Honest reach»
section is still current rather than stale.

The 1.0% noise floor reclassified **exactly one** key, and it is the one the
spec named in advance: `item_ultimate_scepter`, 2 activations in 644 owners
(0.3%), `behavior = 2` — counted NEVER for the gate.

25 bit positions are set by some value in the snapshot; every single bit and
every two-bit disjunction was tried, 325 candidates in all.

| candidate         |  TP |  FP |  FN |  TN | agreement (floored) | agreement (raw) | inverted |
| ----------------- | --: | --: | --: | --: | ------------------: | --------------: | -------: |
| `bit 2 ∨ bit 3`   |  54 |   0 |   8 | 157 |           **96.3%** |           95.9% |     3.7% |
| `bit 3 ∨ bit 11`  |  50 |   0 |  12 | 157 |               94.5% |           94.1% |     5.5% |
| `bit 11 ∨ bit 25` |  39 |   0 |  23 | 157 |               89.5% |           89.0% |    10.5% |

**Both halves of the pair, as the spec demands: 96.3% floored and 95.9%
unfloored.** The gate reads the floored one because the floor was pre-registered
as part of it; the unfloored figure clears 95% too, so the verdict does not
depend on which half is quoted — and that is worth saying explicitly, because
SPEC-0056's standing lesson is that the flattering half alone is not a result.

**`FP = 0` is the shape of the answer.** The decode never calls activatable
anything the corpus has seen nobody activate; all eight errors are the other
direction — keys the bits say are activatable that 192 matches never caught in
use. That is exactly what an under-powered corpus looks like against a correct
rule, and it is why the two-bit disjunction is admissible rather than a lookup:
it is wrong in one direction only.

**Cross-check, reported and never load-bearing:** against the `desc`
`<h1>Active:</h1>` heading over all 544 datafeed items, the same decode scores
88.60% (TP 111, FP 47, FN 15, TN 371) — it calls 88.1% of the headed items
activatable, and 70.3% of what it calls activatable carries a heading. No code
path selects bits from this, and it could not have rescued the gate had the bits
failed.

**What this closes.** `docs/VENDOR-INVENTORY.md` row 18's open half — «the source
is parsed, the decode of the bit positions is the open half» — is closed from
data, with no bit named from memory. The decode survives this spec's death and
is the wave's durable asset.

### §B.1 — the family, and the rule that shaped it

Eight of the 54 keys the decode calls activatable survive all four conditions:
`item_tango`, `item_clarity`, `item_smoke_of_deceit`, `item_black_king_bar`,
`item_flask`, `item_shadow_amulet`, `item_ghost`, `item_satanic`.

**Four of the eight are consumables and three carry a datafeed cooldown of 0**
(`item_tango`, `item_clarity`, `item_flask`), where E2 can never exclude a window
and E1's overstatement is at its worst: a charge-based item is CONSUMED, nothing
in the bank tracks that, and «bought it earlier» keeps counting long after it is
gone. The spec's four conditions describe an own-side timed buff, and a healing
salve is one. This is not a bug in the filter; it is what the filter says.

**The named cost could not be shown and a bigger one appeared instead.**
`item_armlet` — the loss the spec named in advance — does not clear the 30-owner
floor in this population at all, so the anticipated example is absent. What the
p90 ≤ 14 rule actually excluded is 27 of the 54 activatable keys, and the
canonical save items are among them: `item_force_staff` (p90 15),
`item_glimmer_cape` (21), `item_lotus_orb` (25), `item_mjollnir` (15) and
`item_hurricane_pike` (17). (`item_cyclone` is also absent from the family, but
on condition 3 rather than this one — 53.3% same-team, because Eul's is cast on
enemies at least as often as on allies.) **The obvious explanation is measured and
does NOT hold**: the median datafeed cooldown of the excluded keys is 16 s
against 18 s for those that stayed, so the rule is not a cooldown proxy in
disguise. Whatever it separates, it is not «toggle vs active», and the arc's own
example — the founder's friend's Mjolnir — is on the excluded side.

The full table, printed by the probe and reproducing on any run — every
activatable key with its p90 use count, same-team share, duration share,
uses↔modifiers pairing rate, datafeed cooldown and, where it was excluded, the
reason:

| item                    | owners | p90 uses | max |  `add` | same team | duration | paired |  cd | verdict                                         |
| ----------------------- | -----: | -------: | --: | -----: | --------: | -------: | -----: | --: | ----------------------------------------------- |
| `item_tango`            |    954 |        9 |  18 |   7178 |    100.0% |   100.0% | 100.0% |   0 | IN                                              |
| `item_clarity`          |    707 |        6 |  15 |   2004 |    100.0% |   100.0% |  96.2% |   0 | IN                                              |
| `item_smoke_of_deceit`  |    542 |        5 |   9 |   2754 |    100.0% |    96.4% |  42.2% |   1 | IN                                              |
| `item_black_king_bar`   |    464 |        7 |  14 |   1678 |    100.0% |   100.0% |  99.7% |  95 | IN                                              |
| `item_flask`            |    377 |        2 |   6 |    534 |    100.0% |   100.0% |  82.4% |   0 | IN                                              |
| `item_shadow_amulet`    |    365 |        1 |   5 |    110 |    100.0% |   100.0% |  85.5% |  18 | IN                                              |
| `item_ghost`            |    119 |        8 |  15 |    391 |    100.0% |   100.0% | 100.0% |  22 | IN                                              |
| `item_satanic`          |     81 |        5 |  11 |    192 |    100.0% |   100.0% | 100.0% |  40 | IN                                              |
| `item_sphere`           |     63 |        0 |   6 |     15 |    100.0% |   100.0% |   0.0% |  14 | out — its modifiers NEVER pair to its own uses  |
| `item_radiance`         |    105 |        2 |   6 |  38963 |      3.0% |    20.3% |   0.0% |   0 | out — not own-side (3.0% same team)             |
| `item_magic_stick`      |    851 |        8 |  33 |      0 |       n/a |      n/a |    n/a |  17 | out — no modifier `add` carries this key        |
| `item_moon_shard`       |     33 |        1 |   6 |     19 |    100.0% |     0.0% |  89.5% |   0 | out — not time-bounded (0.0% carry a duration)  |
| `item_bfury`            |     98 |       16 |  87 |      0 |       n/a |      n/a |    n/a |   4 | out — toggle (p90 16 > 14)                      |
| `item_mekansm`          |    112 |        6 |  11 |   7959 |    100.0% |    38.8% |   2.5% |  50 | out — not time-bounded (38.8% carry a duration) |
| `item_force_staff`      |    231 |       15 |  30 |   1177 |     97.4% |     0.0% |  82.0% |  19 | out — toggle (p90 15 > 14)                      |
| `item_power_treads`     |    596 |       81 | 420 |      0 |       n/a |      n/a |    n/a |   0 | out — toggle (p90 81 > 14)                      |
| `item_enchanted_mango`  |    322 |        5 |  15 |      0 |       n/a |      n/a |    n/a |   0 | out — no modifier `add` carries this key        |
| `item_faerie_fire`      |    273 |        2 |   5 |      0 |       n/a |      n/a |    n/a |   5 | out — no modifier `add` carries this key        |
| `item_greater_famango`  |    133 |        2 |   5 |      0 |       n/a |      n/a |    n/a |   5 | out — no modifier `add` carries this key        |
| `item_quelling_blade`   |    198 |       28 | 104 |      0 |       n/a |      n/a |    n/a |   4 | out — toggle (p90 28 > 14)                      |
| `item_great_famango`    |    195 |        1 |   4 |      0 |       n/a |      n/a |    n/a |   5 | out — no modifier `add` carries this key        |
| `item_dust`             |    434 |        6 |  14 |   5885 |     18.1% |    39.2% |   0.6% |  30 | out — not own-side (18.1% same team)            |
| `item_mjollnir`         |     78 |       15 |  19 |    448 |    100.0% |    94.0% |  79.9% |  35 | out — toggle (p90 15 > 14)                      |
| `item_abyssal_blade`    |     65 |        6 |  12 |   1804 |      0.2% |    39.8% |   0.2% |  35 | out — not own-side (0.2% same team)             |
| `item_refresher`        |     52 |        3 |   8 |      0 |       n/a |      n/a |    n/a | 180 | out — no modifier `add` carries this key        |
| `item_wind_waker`       |     30 |        6 |  23 |    211 |     82.9% |    50.7% |  37.4% |  19 | out — not own-side (82.9% same team)            |
| `item_urn_of_shadows`   |    155 |       17 |  33 |   1059 |     34.6% |    99.7% |  24.6% |  10 | out — toggle (p90 17 > 14)                      |
| `item_invis_sword`      |    153 |       17 |  33 |   1137 |    100.0% |    99.8% |  99.2% |  25 | out — toggle (p90 17 > 14)                      |
| `item_ancient_janggo`   |     38 |       17 |  22 |   8280 |    100.0% |    31.7% |   2.9% |  45 | out — toggle (p90 17 > 14)                      |
| `item_cyclone`          |    153 |       11 |  21 |   1464 |     53.3% |    49.5% |  27.0% |  23 | out — not own-side (53.3% same team)            |
| `item_silver_edge`      |     84 |       21 |  36 |   1165 |     66.6% |    94.0% |  65.2% |  22 | out — toggle (p90 21 > 14)                      |
| `item_diffusal_blade`   |     66 |       21 |  30 |    704 |      0.0% |    99.1% |   1.0% |  15 | out — toggle (p90 21 > 14)                      |
| `item_hurricane_pike`   |    102 |       17 |  32 |   1001 |     86.3% |    13.7% |  83.5% |  19 | out — toggle (p90 17 > 14)                      |
| `item_harpoon`          |     61 |       15 |  29 |   7037 |     52.0% |    71.3% |  10.4% |  19 | out — toggle (p90 15 > 14)                      |
| `item_lotus_orb`        |     64 |       25 |  34 |    624 |    100.0% |   100.0% |  59.5% |  15 | out — toggle (p90 25 > 14)                      |
| `item_orchid`           |    112 |       12 |  18 |    673 |      0.0% |    97.0% |   0.6% |  18 | out — not own-side (0.0% same team)             |
| `item_sheepstick`       |     52 |       10 |  17 |    301 |      0.0% |    90.0% |   1.3% |  20 | out — not own-side (0.0% same team)             |
| `item_crimson_guard`    |     33 |       14 |  22 |   1668 |    100.0% |    73.4% |  27.0% |  40 | out — not time-bounded (73.4% carry a duration) |
| `item_soul_ring`        |    150 |       34 |  50 |   2731 |    100.0% |   100.0% | 100.0% |  30 | out — toggle (p90 34 > 14)                      |
| `item_glimmer_cape`     |    202 |       21 |  88 |   6548 |    100.0% |    83.7% |  52.0% |  15 | out — toggle (p90 21 > 14)                      |
| `item_mask_of_madness`  |     88 |       44 |  61 |   2169 |    100.0% |   100.0% | 100.0% |  16 | out — toggle (p90 44 > 14)                      |
| `item_guardian_greaves` |     94 |       14 |  27 |  27934 |    100.0% |    35.6% |   2.4% |  45 | out — not time-bounded (35.6% carry a duration) |
| `item_spirit_vessel`    |    102 |       26 |  33 |   1599 |     27.6% |    97.3% |  18.8% |  10 | out — toggle (p90 26 > 14)                      |
| `item_arcane_boots`     |    482 |       25 |  45 | 178333 |    100.0% |    27.7% |   0.1% |  55 | out — toggle (p90 25 > 14)                      |
| `item_rod_of_atos`      |     96 |       21 |  31 |   1053 |      0.0% |    97.2% |   1.1% |  18 | out — toggle (p90 21 > 14)                      |
| `item_manta`            |    194 |       20 |  39 |      0 |       n/a |      n/a |    n/a |  34 | out — toggle (p90 20 > 14)                      |
| `item_shivas_guard`     |    106 |       16 |  29 |  28199 |      3.2% |    22.7% |   0.3% |  27 | out — toggle (p90 16 > 14)                      |
| `item_magic_wand`       |   1144 |       18 |  38 |      0 |       n/a |      n/a |    n/a |  15 | out — toggle (p90 18 > 14)                      |
| `item_blade_mail`       |    169 |       20 |  33 |   1846 |    100.0% |   100.0% | 100.0% |  25 | out — toggle (p90 20 > 14)                      |
| `item_phase_boots`      |    340 |      152 | 246 |  33650 |    100.0% |   100.0% | 100.0% |   8 | out — toggle (p90 152 > 14)                     |
| `item_bottle`           |    190 |       84 | 448 |   7400 |    100.0% |   100.0% |  99.5% | 0.5 | out — toggle (p90 84 > 14)                      |
| `item_hand_of_midas`    |     76 |       26 |  41 |      0 |       n/a |      n/a |    n/a |   0 | out — toggle (p90 26 > 14)                      |
| `item_pipe`             |     71 |        9 |  20 |  23721 |    100.0% |    37.1% |   3.2% |  60 | out — not time-bounded (37.1% carry a duration) |
| `item_bloodthorn`       |     51 |       15 |  25 |    392 |      0.0% |    97.4% |   0.8% |  15 | out — toggle (p90 15 > 14)                      |

### §B.2 / §B.3 — the window against its control

458,474 owned-and-available windows across the three gap widths. **Every rate is
an UPPER bound**: E1 reads possession as «bought it before the window» and there
is no sell or consume tracking.

The two arms are anchored differently and the spec says so: a killing window ends
at the DEATH, a survived one at its own last damage entry, because a survived
cluster has no later moment to point at. Survived windows are therefore shorter
by construction, which the swept reactability bar makes visible — at ≥ 1.0 s,
92.1% of killing windows survive against 60.6% of survived ones.

| bar     | killing windows | survived windows |
| ------- | --------------: | ---------------: |
| ≥ 0.5 s |  11,160 (94.7%) |   77,935 (66.1%) |
| ≥ 1.0 s |  10,854 (92.1%) |   71,472 (60.6%) |
| ≥ 1.5 s |  10,422 (88.4%) |   60,976 (51.7%) |
| ≥ 2.0 s |   9,825 (83.4%) |   53,391 (45.3%) |
| ≥ 3.0 s |   8,515 (72.2%) |   41,537 (35.2%) |

**K1 clears its floor and the way it clears it is the first warning.** 1,538 of
1,920 player-matches would carry the insight — **80.1 per 100 covered reports**,
against a floor of 3 — over 10,717 qualifying deaths, a median of 7 per firing
report and a maximum of 24. A finding that fires on four reports in five and
names seven deaths in the median game is not thickness, it is wallpaper. The
spec wrote down that clearing K1 proves nothing; this run is the sharpest
illustration of that sentence anyone has produced.

**K2, the real gate:**

| measure                                   |       value |
| ----------------------------------------- | ----------: |
| killing windows (T)                       |      10,854 |
| survived windows (C)                      |      71,472 |
| non-activation, T                         |       98.7% |
| non-activation, C                         |       99.0% |
| **stratified lift**                       | **−1.3 pp** |
| unstratified lift                         |     −0.2 pp |
| deciles usable / dropped for an empty arm |      10 / 0 |

The pair is quoted as the spec requires, and both are negative: non-activation is
very slightly LESS common in the windows that killed people.

**The three controls, and the sign fails all of them:**

| control                   | cells                                                      | result                                                              |
| ------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| ① burst-gap sweep 1/2/3 s | −1.0 / −1.3 / **+0.1** pp                                  | sign flips at 3.0 s                                                 |
| ② game phase              | +0.8 (`<15:00`) / +0.2 (`15–30`) / **−10.2** (`30:00+`) pp | sign flips, and the late bucket is the strongest cell in the report |
| ③ hero match, 103 heroes  | weighted **−0.4 pp**, positive on 63 of 103                | a coin flip, SPEC-0053 ③'s 23-of-47 in a second costume             |

**Control ② is the interesting one and it points the other way.** After 30:00 —
where the save-item hypothesis should be at its strongest, because the items
exist and the deaths are expensive — non-activation is **10.2 pp LOWER** in the
killing windows. Players press these items MORE in the bursts that kill them,
not less. Read carefully, that is not evidence against pressing the item; it is
evidence that the burst that kills you is the one you already tried to answer.
No causal claim is made from it either way — the spec bans that on a positive
lift and the ban does not weaken on a negative one.

### What is licensed after this

1. **The `behavior` decode is real, measured, and reusable** — `bit 2 ∨ bit 3`,
   96.3% floored / 95.9% raw, FP 0. VENDOR-INVENTORY row 18's open half is
   closed. Nothing else in this spec survives.
2. **«Owned it and did not press it» is dead as a selector on this corpus**, and
   the reason is not a threshold: at 98.7% vs 99.0% there is no room for one.
   Anyone reopening this shape must first show a population where the base rate
   is not against the ceiling — which means a family that excludes consumables
   and a possession signal that tracks CONSUMPTION, neither of which is banked.
3. **The p90 ≤ 14 rule needs a replacement before any future item-family spec
   uses it.** It excludes the canonical save items, and the cooldown explanation
   is measured and false (16 s vs 18 s medians). What it actually separates is
   unknown, and «unknown» is the honest state to record.
4. **The E2 anchor question is now answered by data** and belongs to whoever
   comes next: with an explicit burst window, «off cooldown» must be read at the
   window's START, because reading it at the death makes non-activation a
   tautology. This run measured the non-tautological version and it still found
   nothing.

### What this report does NOT do

It does not claim that pressing a save item would have prevented any death; it
does not read `damageType` or `damageCategory` (SPEC-0056's decode failed at the
99% bar), the fog fields, or `targetSource`; it does not reopen the
composition⇒purchase trigger SPEC-0053 closed; and it does not treat the negative
late-game cell as a finding of its own. Three item-arc framings have now come
back negative on this corpus, and that count is the fact worth carrying forward.

### Deviations from the spec text, taken conservatively

- _[implemented as: `timeSeconds` throughout, not the `clockSeconds` named in
  «Data & dependencies». Every existing consumer — `deathStateProbe`,
  `disableIntervals`, `tpDiscipline` — reads `timeSeconds`, and the two agree
  to within 1.00 s on the measured corpus (the divergence is flooring; they can
  only truly differ during a pause, a branch the parser reports as
  UNVALIDATED).]_
- _[implemented as: E2 («off cooldown») is evaluated at the WINDOW'S START, not
  in the `cooldowns[0]` seconds before the death. The literal wording is
  inherited from SPEC-0049, whose window was death-anchored; with an explicit
  burst it empties E3 for every key whose cooldown exceeds the 10 s burst cap,
  because «no use in the cooldown before the death» then already implies «no use
  in the window» — and that is most of what a save family is (BKB 95 s, Satanic
  40, Ghost Scepter 22, Shadow Amulet 18 on 7.41e). Reading availability at the
  window's start keeps «did they press it» a real variable for every key,
  including the charge-based ones whose cooldown is 0 and for which E2 excludes
  nothing either way. The non-degenerate version is the one measured and
  reported.]_
- _[implemented as: the §B.1 pairing rule drops a key when its modifiers pair to
  its own uses ZERO times, per the spec's word «never». No share threshold was
  invented to soften it.]_
- _[implemented as: bit positions are enumerated over every item in the snapshot
  (§A method step 2), not only over the labelled set — 325 candidates. A bit no
  labelled key sets can only score the passive base rate and cannot win, so this
  widens the search rather than the result.]_
- _[implemented as: the game-phase buckets are local constants 900/1800 s,
  deliberately not `packages/core/src/analysis/phases.ts`'s 600/1500, which are
  laning/mid boundaries answering a different question.]_
- _[implemented as: the labelled set is recomputed on today's bank rather than
  copied from SPEC-0053, with the delta printed (founder decision, 2026-08-15).
  It reproduced 219/156/271 exactly.]_
