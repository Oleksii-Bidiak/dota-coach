> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The verdict rule for the 25 declared-but-unseen types and 16 unseen fields

- **Status:** draft. This document IS the pre-registration; **it contains no
  verdict** — only the rule that will produce one, once Plan 15 runs the
  designed sample against it.
- **Owner:** founder
- **Related:** ADR-0025 (the three-column read model), SPEC-0087 (the drift
  mechanism this verdict rule complements), SPEC-0089 (the designed sample
  the verdicts are read against), READ-08, `.claude/rules/analysis-quality.md`

## Problem / why

25 combat-log types are declared by the pinned manta's proto and were never
observed on the one-replay dump; 16 declared fields never appeared on any
entry. Each absence has three candidate explanations a single number cannot
separate: the client no longer sends it, the sample was too narrow, or the
triggering mechanic simply did not occur in the one match censused.

The open question the inventory itself will settle is the worked example:
`DOTA_COMBATLOG_PICKUP_RUNE` did not appear although runes are taken every
game. The classification cannot wait for the numbers to exist, because the
absence of a UNIVERSAL event is strong evidence and the absence of a RARE
one is almost none — a class assigned AFTER the sample is a class assigned
to make the sample look conclusive. Every `DOTA_COMBATLOG_*` name in this
spec is declared-only — none of them has been observed on any replay this
repo has parsed.

## Scope

- **In scope:** the class definitions; the per-class threshold (what each
  class LICENSES); the trigger-witness rule; the `m_fGameTime` standard for
  «dead»; the classification tables for all 25 types and all 16 fields; the
  falsifiable prediction about which of them the designed sample will
  observe.
- **Out of scope, each with its own home:**
  - The observations themselves — Plan 15's, against SPEC-0089's designed
    sample.
  - The drift mechanism — SPEC-0087's.
  - The eleven observed-but-unread combat-log types — a parser task under
    SPEC-0086, a different kind of work entirely (those types already fire;
    this spec is about types that have never once fired).
  - The mitigation DERIVATION itself.
  - Any consumer of any of it.

## Behaviour (the contract)

### §A The three classes, defined mechanically

- **UNIVERSAL** — the mechanic producing the event occurs in essentially
  every match regardless of hero, item or player choice.
- **COMMON** — it occurs in most matches but only if the game goes a
  certain way (a player choice, an item purchase, a specific interaction).
- **RARE** — it depends on a specific hero, item or deliberate player
  action that a sample may simply not contain.

Each is defined by the MECHANIC, not by intuition. **The conservative
default that keeps the classification honest: where no named source
supports a class, the row is classified RARE**, because rare is the class
whose absence licenses the least. Uncertainty must cost the claim, not fund
it.

### §B What each class LICENSES — the real per-class threshold

- **UNIVERSAL absence**, across the pre-registered opportunity count,
  licenses «declared and not sent by build X» — the strongest statement
  available without external confirmation. **Opportunity count: K ≥ 20.**
  Twenty independently-witnessed opportunities of a mechanic expected to
  fire on essentially every one is already strong absence evidence; more
  would cost acquisition for little additional confidence.
- **COMMON absence** licenses «not sent on K witnessed opportunities of
  build X». **Opportunity count: K ≥ 50.** A mechanic that fires on «most,
  but not all» matches needs a larger witnessed sample before its absence
  across all of them is surprising, since a natural non-occurrence rate is
  expected even when the mechanic is present in the client.
- **RARE absence** licenses only «not observed; the sample carried K
  opportunities», and where K is zero it licenses NOTHING and the row says
  exactly that. **Opportunity count: K ≥ 5.** Rare mechanics are hard to
  witness at all; five is the floor below which reporting anything beyond
  «not observed» would overstate the evidence, not a bar the row must clear
  to say more.

### §C The trigger witness — the control, generalised

For every row, name what would have to occur in a replay for its absence to
mean anything, and how that occurrence is INDEPENDENTLY attested in data we
already bank or in Valve's datafeed — a Roshan death for an aegis event, a
rune entity or a bottle-fill for a rune pickup, a tree entity change for a
tree cut, and so on for every row. This is
`.claude/rules/analysis-quality.md`'s feasibility enumeration generalised
past one item, and it is what turns «we did not see it» into a statement
with a denominator.

**The anti-bend clause, stated explicitly:** if the designed sample
delivers fewer witnessed opportunities than §B's pre-registered count, the
verdict is **«unresolvable on this sample»** and the count DOES NOT MOVE.
The count is fixed by this spec, not adjusted to fit whatever the sample
happens to deliver.

### §D The `m_fGameTime` standard for «dead»

«Valve stopped sending it» is writable only with all three of:

1. A NAMED external source — a Valve changelog or datafeed statement, a
   proto deprecation comment, or an upstream manta record.
2. A REPRODUCIBLE local check naming its command — the way the existing
   `HISTORICAL` entry for `m_fGameTime` names `--dump-clock`.
3. The entry recorded in `HISTORICAL` WITH that reason — the allowlist's
   own docstring says an allowlist without reasons is where a real miss
   hides.

Absent all three, the honest verdict is «not observed on N replays of
build X», and the row keeps its `ABSENT_BY_RECORD` entry, which stays
falsifiable — the resurrection check FAILS the moment the dump carries the
name again.

### §E The classification tables

**Every row is tagged `inferred`** (D-15's provenance vocabulary:
`measured` / `datafeed` / `proto` / `inferred`) — nothing in this table has
been measured, and none of `measured`/`datafeed`/`proto` honestly applies
to an event that has never once fired. An `inferred` row may never be cited
as evidence; it is a domain-mechanic reading of a Valve-authored enum name,
held to the conservative default of §A until Plan 15 measures it.

**Type rows** — 25, one per declared-but-unseen `DOTA_COMBATLOG_*` type,
transcribed verbatim from `01.3-CONTEXT.md` § D-17 (never re-derived from
memory) and cross-checked against `apps/api/src/scripts/docsFieldAudit.ts`'s
`ABSENT_BY_RECORD`:

| Type                                       | Class     | Trigger witness                                                                                                                               | Basis                                                                                                                                                | Provenance              |
| ------------------------------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `DOTA_COMBATLOG_LOCATION`                  | Rare      | a distinguishable position-reveal moment independently attested by a nearby ward/Roshan-state change at that timestamp                        | the mechanic this type names is not identifiable from the enum name alone; conservative default applies                                              | inferred, declared-only |
| `DOTA_COMBATLOG_NEUTRAL_CAMP_STACK`        | Common    | a camp-stack action attested by the next spawn cycle's spawned-unit count rising above the camp's base count                                  | camp stacking is a standard support/jungle mechanic performed in most matches, but is a player CHOICE, not guaranteed                                | inferred, declared-only |
| `DOTA_COMBATLOG_PICKUP_RUNE`               | Universal | a rune pickup attested by a rune entity despawning or a hero gaining a matching buff at that timestamp                                        | runes spawn on a fixed timer and are collected in essentially every completed match — the flagship UNIVERSAL example named in D-17                   | inferred, declared-only |
| `DOTA_COMBATLOG_REVEALED_INVISIBLE`        | Common    | an invisible unit becoming visible, attested by a Sentry Ward/Gem/dust or a detection ability active near the unit at that timestamp          | detection items are commonly purchased at most brackets, but not in every single match                                                               | inferred, declared-only |
| `DOTA_COMBATLOG_HERO_SAVED`                | Rare      | a hero surviving a lethal-range hit, attested by a `resourceSample` health jump or a teleport at the same timestamp                           | the mechanic this type names is not clearly identifiable from the enum alone; conservative default applies                                           | inferred, declared-only |
| `DOTA_COMBATLOG_MANA_RESTORED`             | Common    | a mana-restoring effect (Arcane Boots, Bottle, a regen aura), attested by a `resourceSample` mana jump at that timestamp                      | mana-restoring items are common purchases but not universal ones                                                                                     | inferred, declared-only |
| `DOTA_COMBATLOG_HERO_LEVELUP`              | Universal | a hero's level incrementing, attested DIRECTLY by `resourceSample`'s own already-banked level field                                           | every hero levels up at least once in essentially every completed match, and this row has an already-banked cross-check on disk                      | inferred, declared-only |
| `DOTA_COMBATLOG_BOTTLE_HEAL_ALLY`          | Rare      | an ally receiving a Bottle-share heal, attested by a `resourceSample` jump on the ally at the bottle owner's use timestamp                    | Bottle-sharing is an optional, hero/lane-dependent laning tactic, not present in every match                                                         | inferred, declared-only |
| `DOTA_COMBATLOG_ENDGAME_STATS`             | Common    | a match reaching a natural, non-abandoned conclusion, attested by the vendor's own match-outcome field                                        | fires at most once per match if it fires at all; an abandoned match may never trigger it, so COMMON rather than UNIVERSAL                            | inferred, declared-only |
| `DOTA_COMBATLOG_INTERRUPT_CHANNEL`         | Common    | a channeled ability (TP scroll, Chronosphere, Black Hole, Ravage) interrupted, attested by a stun/disable landing on the channeler            | channel-interrupting spells and TP-scroll cancels are common team-fight and rotation events, but not universal ones                                  | inferred, declared-only |
| `DOTA_COMBATLOG_ALLIED_GOLD`               | Rare      | gold transferred between allies, attested by a simultaneous gold delta on two allied heroes with no independent kill/creep/buyback cause      | no common Dota mechanic directly shares raw gold between allies outside niche interactions; conservative default applies                             | inferred, declared-only |
| `DOTA_COMBATLOG_AEGIS_TAKEN`               | Rare      | a Roshan kill followed by a hero picking up the Aegis, attested by the Roshan NPC's death and the Aegis buff appearing on a hero              | Roshan kills are infrequent relative to combat-log volume — the flagship RARE example named in D-17                                                  | inferred, declared-only |
| `DOTA_COMBATLOG_MANA_DAMAGE`               | Rare      | mana-pool damage from a known source (Diffusal Blade, Nether Ward), attested by a `resourceSample` mana drop coincident with a `damage` row   | mana-damage sources are item/hero-specific and not present in every match                                                                            | inferred, declared-only |
| `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` | Rare      | a hit whose landed damage is measurably below its expected raw value given the target's armour, cross-referenced against `resourceSample`     | conservative default per §A; see §F — this is a thing to measure, never a thing to assume                                                            | inferred, declared-only |
| `DOTA_COMBATLOG_UNIT_SUMMONED`             | Common    | a summoned unit appearing, attested by a new owned-unit entity keyed to a summoner hero at that timestamp                                     | many, but not all, matches feature a summoning hero or item                                                                                          | inferred, declared-only |
| `DOTA_COMBATLOG_ATTACK_EVADE`              | Rare      | an attack evaded by a known evasion source (Butterfly, a passive, illusions), attested by an expected `damage` row absent against the target  | evasion items/heroes are not present in every match                                                                                                  | inferred, declared-only |
| `DOTA_COMBATLOG_TREE_CUT`                  | Common    | a tree entity despawning in the same tick as a hero ability or attack-move against it                                                         | tree-clearing for positioning and juking is a common, hero-independent player action across most matches                                             | inferred, declared-only |
| `DOTA_COMBATLOG_SUCCESSFUL_SCAN`           | Rare      | a Scan use revealing an enemy, attested by the vendor's own Scan-use timestamp and a subsequent reveal of a previously-fogged hero            | Scan is a limited per-team resource used sparingly — the second flagship RARE example named in D-17                                                  | inferred, declared-only |
| `DOTA_COMBATLOG_END_KILLSTREAK`            | Rare      | a hero on an active kill streak dying, attested by the victim's preceding kill count meeting a streak threshold                               | sustained killstreaks are not guaranteed to develop in every match                                                                                   | inferred, declared-only |
| `DOTA_COMBATLOG_BLOODSTONE_CHARGE`         | Rare      | a Bloodstone charge tied to a kill near the owner, attested by an `itemPurchase`/`itemUse` row naming `item_bloodstone` on that hero          | item-specific; Bloodstone is not purchased in every match                                                                                            | inferred, declared-only |
| `DOTA_COMBATLOG_SPELL_ABSORB`              | Rare      | a spell absorbed by Linken's Sphere/Lotus Orb/Aeon Disk, attested by an `itemPurchase` naming one of those items and a cast with no landing   | conservative default per §A; see §F — this is a thing to measure, never a thing to assume                                                            | inferred, declared-only |
| `DOTA_COMBATLOG_UNIT_TELEPORTED`           | Common    | a TP scroll or Boots of Travel teleport, attested by an `itemUse` row naming `item_tpscroll`/`item_travel*` at that timestamp                 | TP scrolls are used very frequently, but a genuinely TP-free match is not provably impossible, so COMMON rather than UNIVERSAL                       | inferred, declared-only |
| `DOTA_COMBATLOG_KILL_EATER_EVENT`          | Rare      | a stat increment on a cosmetic item socketed with a Kill Eater augment, attested only by vendor item-augment metadata this repo does not bank | Kill Eater is an optional cosmetic feature, not present on every player's inventory                                                                  | inferred, declared-only |
| `DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED`       | Universal | a neutral item drop, attested by an item entity appearing in a hero's inventory with a neutral-tier className and no shop purchase            | neutral items have dropped automatically from neutral-creep kills on a fixed tier timer since patch 7.23; fires in effectively every completed match | inferred, declared-only |
| `DOTA_COMBATLOG_STAT_TRACKER_PLAYER`       | Rare      | a per-player stat-tracker increment, attested only by vendor player-level telemetry this repo does not bank                                   | the name suggests a generic tracking mechanism whose trigger cannot be confidently named from the enum alone; conservative default applies           | inferred, declared-only |

**Field rows** — 16, one per never-observed declared field. **A field
whose name-associated type is itself among the 25 above INHERITS that
type's class**, because its absence is EXPLAINED by the type never firing
at all — it carries no independent mystery. A field whose associated type
IS observed (fires thousands of times per match already) gets its OWN
class and OWN trigger witness, because its absence, despite its type
firing constantly, is a genuinely separate question. **Every
type-association below is `inferred` from the field's NAME** —
`CMsgDOTACombatLogEntry` is ONE FLAT message and the proto does not declare
which field belongs to which type, so no such association may be cited as
evidence:

| Field                         | Class     | Trigger witness                                                                                                                        | Basis                                                                                                                                     | Provenance | Type association (inferred)                              |
| ----------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------- |
| `assist_player0`              | Common    | a kill with ≥1 assisting ally, attested by a second hero dealing damage to the same victim within the last-hit window before death     | assisted kills are common in team fights; its type (`DEATH`) already fires on every kill                                                  | inferred   | `DOTA_COMBATLOG_DEATH` (observed)                        |
| `assist_player1`              | Rare      | a kill with ≥2 assisting allies, same attestation extended to a third damage-dealer                                                    | multi-assist kills are a narrower subset of all kills                                                                                     | inferred   | `DOTA_COMBATLOG_DEATH` (observed)                        |
| `assist_player2`              | Rare      | a kill with ≥3 assisting allies                                                                                                        | a narrower subset still                                                                                                                   | inferred   | `DOTA_COMBATLOG_DEATH` (observed)                        |
| `assist_player3`              | Rare      | a kill with all 4 allies assisting                                                                                                     | a full-team gank is the narrowest subset of the four indexed assist fields                                                                | inferred   | `DOTA_COMBATLOG_DEATH` (observed)                        |
| `assist_players`              | Rare      | an alternate assist-encoding on the same `DEATH` entry as the indexed fields                                                           | unclear whether this is a summary or a duplicate of the indexed fields; conservative default applies                                      | inferred   | `DOTA_COMBATLOG_DEATH` (observed)                        |
| `rune_type`                   | Universal | inherited — explained by `DOTA_COMBATLOG_PICKUP_RUNE`'s own absence, not an independent mystery                                        | see the `PICKUP_RUNE` type row above                                                                                                      | inferred   | `DOTA_COMBATLOG_PICKUP_RUNE` (§E, declared-only)         |
| `is_heal_save`                | Rare      | a heal specifically credited with preventing a death, attested by a `resourceSample` health jump from near-zero within the heal's tick | a narrow subset of all heals; its type (`HEAL`) already fires thousands of times per match                                                | inferred   | `DOTA_COMBATLOG_HEAL` (observed)                         |
| `attacker_hero_level`         | Rare      | a hero-attacker's level at the moment of the event, attested by cross-referencing `resourceSample`'s already-banked level field        | never observed set despite its likely type (`DAMAGE`) firing tens of thousands of times per match; conservative default applies           | inferred   | `DOTA_COMBATLOG_DAMAGE` (observed)                       |
| `target_hero_level`           | Rare      | the same reading for the target hero                                                                                                   | same reasoning as `attacker_hero_level`                                                                                                   | inferred   | `DOTA_COMBATLOG_DAMAGE` (observed)                       |
| `xpm`                         | Common    | inherited — explained by `DOTA_COMBATLOG_ENDGAME_STATS`'s own absence, not an independent mystery                                      | see the `ENDGAME_STATS` type row above                                                                                                    | inferred   | `DOTA_COMBATLOG_ENDGAME_STATS` (§E, declared-only)       |
| `gpm`                         | Common    | inherited — same reasoning as `xpm`                                                                                                    | see the `ENDGAME_STATS` type row above                                                                                                    | inferred   | `DOTA_COMBATLOG_ENDGAME_STATS` (§E, declared-only)       |
| `spell_evaded`                | Rare      | inherited — explained by `DOTA_COMBATLOG_ATTACK_EVADE`'s own absence, not an independent mystery                                       | see the `ATTACK_EVADE` type row above                                                                                                     | inferred   | `DOTA_COMBATLOG_ATTACK_EVADE` (§E, declared-only)        |
| `inflictor_is_stolen_ability` | Rare      | a Spell Steal (Rubick) cast attested by an `itemPurchase`/hero-pick check naming Rubick as the caster                                  | Rubick is a specific, uncommon hero pick; its likely type (`ABILITY`) fires constantly, so absence here is a narrow field, not a type gap | inferred   | `DOTA_COMBATLOG_ABILITY` (observed)                      |
| `kill_eater_event`            | Rare      | inherited — explained by `DOTA_COMBATLOG_KILL_EATER_EVENT`'s own absence, not an independent mystery                                   | see the `KILL_EATER_EVENT` type row above                                                                                                 | inferred   | `DOTA_COMBATLOG_KILL_EATER_EVENT` (§E, declared-only)    |
| `regenerated_health`          | Rare      | a passive regen tick distinct from `HEAL`'s ordinary `value`, attested by a `resourceSample` health rise with no matching heal entry   | its likely type (`HEAL`) fires thousands of times per match, so absence here is a narrow field, not a type gap                            | inferred   | `DOTA_COMBATLOG_HEAL` (observed)                         |
| `tracked_stat_id`             | Rare      | inherited — explained by `DOTA_COMBATLOG_STAT_TRACKER_PLAYER`'s own absence, not an independent mystery                                | see the `STAT_TRACKER_PLAYER` type row above                                                                                              | inferred   | `DOTA_COMBATLOG_STAT_TRACKER_PLAYER` (§E, declared-only) |

### §F The two mitigation-shaped types, handled by name

`DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` and `DOTA_COMBATLOG_SPELL_ABSORB`
each get this paragraph. `docs/REPLAY-INVENTORY.md`'s statement that no
`prevented`/`mitigated`/`pre_reduction` FIELD exists anywhere in the combat
log is about fields on `DAMAGE` entries and **remains true as written**.
What changes is that these two are declared TYPES — if the client emits
them, the mitigation story changes, because a dedicated event type would
carry the derivation's numerator directly rather than requiring an
armour/resistance cross-reference. This is a thing to MEASURE, never a
thing to assume — the same rule that killed `is_target_hero`. Nothing in
this spec licenses a mitigation claim from either type's mere existence in
the proto; both are classified RARE above under the conservative default,
pending Plan 15's observation. Both are declared-only today — named, not
claimed as carried.

## Acceptance criteria (testable)

- [ ] Given this spec and `apps/api/src/scripts/docsFieldAudit.ts`, when the
      two sets of `DOTA_COMBATLOG_*` names are compared, then they are
      equal and both hold 25.
- [ ] Given any row in either table, when it is read, then it names a
      class, a trigger witness, a basis and a provenance tag, and none of
      them is empty.
- [ ] Given a sample that delivers fewer witnessed opportunities than the
      pre-registered count for a row's class, when the verdict is written,
      then it reads «unresolvable on this sample» and the count is
      unchanged.
- [ ] Given a type among the 25 that IS observed by Plan 15, when
      `pnpm docs:field-audit` runs, then it FAILS on the resurrection and
      the entry is dropped in the same commit as the observation is
      recorded — that failure is the mechanism working, not a defect.

## Fair-play check

This spec banks nothing and reads nothing; it classifies names. Two rows
touch detection state explicitly: `DOTA_COMBATLOG_REVEALED_INVISIBLE` and
`DOTA_COMBATLOG_SUCCESSFUL_SCAN` are among the 25, and
`.claude/rules/fair-play.md` makes post-match use of such data Green under
the founder's own 2026-08-11 test, while any live or real-time-inferred
form of vision, fog or detection state is permanently Red — the one kind of
data where a delayed or approximated version is still the same cheat.
Classifying a type NAME is neither a live read nor a post-match one — both
named rows are declared-only, never claimed as observed.

## Data & dependencies

| Dependency                                                        | Role                                             | Standing today                                 |
| ----------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------- |
| pinned manta v1.5.0 protos                                        | the declared set                                 | current                                        |
| `docs/generated/replay-schema.json`                               | the observed set                                 | one replay, one build                          |
| `docsFieldAudit.ts`'s `ABSENT_BY_RECORD`                          | the 25 as already falsifiably recorded (Plan 01) | in production, resurrection-checked            |
| SPEC-0089's designed sample and the cached corpus it selects from | the population Plan 15 observes against          | not yet acquired at this spec's authoring time |
| `data/mechanics-snapshot.json` / the Valve datafeed               | any mechanics-based basis for a future verdict   | patch `7.41e`, taken `2026-07-30`              |

Zero vendor calls in this spec and zero in the verdict run that follows it,
except the acquisition Plan 15's `checkpoint:decision` may or may not
authorise — the verdict machinery itself is 0-call regardless of how that
checkpoint is answered.

## Verification protocol (required for any new insight source / detector)

1. **The bar** — §B's per-class opportunity counts, pre-registered above,
   and the statement that a verdict is admissible only when its row's
   trigger witness fired at least that many times.
2. **The kill rule** — a row whose trigger witness cannot be produced by
   the cached corpus at all closes as «unresolvable on the cached corpus»
   and moves to `docs/DATA-VERDICTS.md` § «Open questions with a clock»
   with the 57-day window as its clock, rather than being carried as an
   indefinite TODO nobody owns.
3. **The control** — §C's trigger-witness enumeration, checked against
   banked data or the datafeed rather than against a reading of the type's
   name.
4. **The instrument check** — the run that reports on the 25 must, in the
   same pass, reproduce the 20 types already known to be emitted. If it
   does not, the run is VOID and says nothing about absence. SPEC-0055 is
   the precedent: its own control reproduced its run to the unit and the
   instrument was what was wrong.
5. **The falsifiable prediction** — named in advance, so the eventual table
   is informative rather than a list of whatever happened. This spec
   EXPECTS the designed sample to observe `DOTA_COMBATLOG_PICKUP_RUNE`,
   `DOTA_COMBATLOG_HERO_LEVELUP` and `DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED` —
   all three declared-only today — (the three rows classified Universal
   above) and expects most of the
   eight rows classified Common to appear at least once across a
   multi-match sample. If a Universal-classified type's witness fires
   repeatedly across the designed sample and the type still never appears,
   that is a finding about the CLIENT (a build genuinely stopped sending
   it) or about OUR CENSUS (a parsing gap), and the spec that reports it
   says which one it would implicate, per the `m_fGameTime` standard in
   §D.
6. **The referee is not a subset** — the observation run reads the WHOLE
   designed sample, never a «cleaner» subset chosen because it parsed
   without incident.
7. **Where the verdict lands** — `docs/DATA-VERDICTS.md` in the same commit
   as the measurement, and `ABSENT_BY_RECORD` entries dropped in that same
   commit for anything observed.

## Non-goals / future

- **The verdicts themselves** — Plan 15's, against SPEC-0089's designed
  sample.
- **Any read of any of the 25** — observing a type is not banking it, and
  banking one is a separate decision that must name its question first
  under D-16.
- **The eleven observed-but-unread types** — SPEC-0086's, a parser task
  against types that already fire.
- **The mitigation derivation** — deferred until §F's measurement exists.
- **The description layer** — SPEC-0090's.

## Results

_Empty at approval, by design. Every verdict this spec's implementing plan
produces is appended below this line, under a per-section heading, by the
plan that measured it. Nothing above this line moves after approval, so a
single `git diff <freeze-commit> HEAD -- docs/specs/0088-declared-but-unseen-verdicts.md`
is the whole proof that the classification predates its numbers. Plan 15 is
the plan that writes into this section._

---

### Measured by 01.3-15 Task 5 (2026-08-25)

**The sample this section rests on.** 16 replays, ALL build 6869 — the same
16 `.dem.bz2` files Task 3 of this plan already censused, unchanged by this
task: `8916184747, 8916184791, 8916184798, 8916184844, 8916184904,
8916184908, 8916185036, 8916185054, 8916185070, 8916185088, 8916185131,
8916185367, 8916185416, 8916185426, 8916185530, 8916185554` — every one
already ON DISK before this plan started; **none were acquired by this
plan's own `--match` run.**

The founder's checkpoint approved `acquire-designed-sample` (9 match ids,
Chen-first: `8873552376, 8902986771, 8916185424, 8941414349, 8916185263,
8916184905, 8916185531, 8936605246, 8936605923`), and the run genuinely
executed that branch (`pnpm replay:acquire -- --match <ids> --dry-run` then
the real run — both recorded, both 0 vendor calls). Of the 9: **8 already
carried a `matchReplayDerived` row from an EARLIER, unrelated acquisition
wave** (parser versions `2026-08-08.hero-deaths` through
`2026-08-12.player-rank`, all predating this phase's combat-log/entity/
messages census work) and were therefore skipped by `hasDerived`'s own
reuse-avoidance guard, and the 9th (`8916185263`) carries a terminal
`unreachable` attempt from 2026-08-12 (HTTP 403, CDN refusal). Net
acquisition: **0 downloaded, 0 newly parsed, 0 vendor calls spent** — the
`--match` queue was empty on both the dry run and the real run. The
census-only re-run confirms this directly: same 16 files on disk, same
11-of-16 entity-layer ceiling at the IDENTICAL byte counts Plan 11 recorded
(6,324,898 / 6,343,810 / 6,336,378 / 6,319,484 / 6,369,979 bytes, all over
the 6,291,456-byte bound), `git diff` on every generated inventory artifact
empty. This is the same class of finding as Task 3's own — a plan premise
(that acquiring 9 designed-sample matches would widen the census) proven
stale at execution time by the acquisition machinery's own reuse-avoidance
guard, reported here rather than smoothed over.

**Why the guard is not bypassed.** `hasDerived`'s definition of "parsed"
exists for the WEEKLY operator routine — never re-download 56 MB for a match
whose currently-registered streams are already banked — and Task 5's own
action text requires the `--match` door keep every existing guard, `hasDerived`
included. The 8 stale rows never ran through `createInventoryObserver` (that
hook did not exist when they were parsed weeks ago), so they carry zero
census contribution regardless of what their old row holds — but overriding
`hasDerived` for this door is an architectural change to what "parsed" means
for the whole acquisition guard, outside this task's scope and this plan's
`files_modified`. Recorded as a finding for a future spec, not routed
around.

**Verdict method.** For every row, the trigger witness §C names is checked
against data ALREADY banked for these 16 replays — no new detector/probe
file was written this task (none is in this plan's `files_modified`). Where
an existing stream or the entity census already counts the witness directly,
the delivered count is real and cited with its source. Everywhere else the
delivered count is **0 (no counting instrument exists for that witness in
this task)**, which is below every class's required K, so the row reads
**"unresolvable on this sample"** per §C's anti-bend clause — permitted and
expected, not a failure, and the pre-registered count is quoted unchanged.

#### Type verdicts — all 25

| Type                                       | Class (§A) | Required K (§B) | Delivered K, source                                                                                                                                                                                                                   | Verdict                                                                                                                                   |
| ------------------------------------------ | ---------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `DOTA_COMBATLOG_LOCATION` (declared-only)                  | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_NEUTRAL_CAMP_STACK` (declared-only)        | Common     | ≥50             | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 50 required                                                               |
| `DOTA_COMBATLOG_PICKUP_RUNE` (declared-only)               | Universal  | ≥20             | **493** — `CDOTA_Item_Rune` entity instances, entity layer, 11/16 replays, build 6869                                                                                                                                                 | **declared and not sent by build 6869**                                                                                                   |
| `DOTA_COMBATLOG_REVEALED_INVISIBLE` (declared-only)        | Common     | ≥50             | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 50 required                                                               |
| `DOTA_COMBATLOG_HERO_SAVED` (declared-only)                | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_MANA_RESTORED` (declared-only)             | Common     | ≥50             | 0 — a naive `resourceSample` mana-jump count cannot distinguish an item restore from ordinary regen, so it does not qualify as the witness                                                                                            | unresolvable on this sample — 0 qualifying opportunities delivered against 50 required                                                    |
| `DOTA_COMBATLOG_HERO_LEVELUP` (declared-only)              | Universal  | ≥20             | **3,312** — `resourceSamples.level` transitions (sum of per-hero level deltas), 16/16 replays, build 6869                                                                                                                             | **declared and not sent by build 6869**                                                                                                   |
| `DOTA_COMBATLOG_BOTTLE_HEAL_ALLY` (declared-only)          | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_ENDGAME_STATS` (declared-only)             | Common     | ≥50             | ≤16 — STRUCTURAL: fires at most once per match, and this sample is 16 matches, so 50 opportunities cannot be delivered by any instrument                                                                                              | unresolvable on this sample — the sample cannot structurally deliver 50 opportunities of a once-per-match event                           |
| `DOTA_COMBATLOG_INTERRUPT_CHANNEL` (declared-only)         | Common     | ≥50             | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 50 required                                                               |
| `DOTA_COMBATLOG_ALLIED_GOLD` (declared-only)               | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_AEGIS_TAKEN` (declared-only)               | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_MANA_DAMAGE` (declared-only)               | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` (declared-only) | Rare       | ≥5              | 0 — no counting instrument (the armour-based damage-expectation model §E names was not built)                                                                                                                                         | unresolvable on this sample — 0 opportunities delivered against 5 required; **see §F below** for the separate observed-or-not measurement |
| `DOTA_COMBATLOG_UNIT_SUMMONED` (declared-only)             | Common     | ≥50             | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 50 required                                                               |
| `DOTA_COMBATLOG_ATTACK_EVADE` (declared-only)              | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_TREE_CUT` (declared-only)                  | Common     | ≥50             | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 50 required                                                               |
| `DOTA_COMBATLOG_SUCCESSFUL_SCAN` (declared-only)           | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_END_KILLSTREAK` (declared-only)            | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_BLOODSTONE_CHARGE` (declared-only)         | Rare       | ≥5              | 0 — no counting instrument                                                                                                                                                                                                            | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_SPELL_ABSORB` (declared-only)              | Rare       | ≥5              | 0 — no counting instrument (the itemPurchase+no-landing-cast correlation §E names was not built)                                                                                                                                      | unresolvable on this sample — 0 opportunities delivered against 5 required; **see §F below** for the separate observed-or-not measurement |
| `DOTA_COMBATLOG_UNIT_TELEPORTED` (declared-only)           | Common     | ≥50             | **1,381** — `itemUses` rows naming `item_tpscroll`/`item_travel*`, 16/16 replays, build 6869                                                                                                                                          | **not sent on 1,381 witnessed opportunities of build 6869**                                                                               |
| `DOTA_COMBATLOG_KILL_EATER_EVENT` (declared-only)          | Rare       | ≥5              | 0 — the witness is vendor item-augment metadata, which this repo does not bank                                                                                                                                                        | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |
| `DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED` (declared-only)       | Universal  | ≥20             | 0 qualifying — nearest available proxy is `CDOTA_BaseNPC_NeutralItemStash` (22 entities, 11/16 replays), which attests the STASH's existence, not an item appearing in a hero's inventory, so it does not qualify as §E's own witness | unresolvable on this sample — 0 qualifying opportunities delivered against 20 required                                                    |
| `DOTA_COMBATLOG_STAT_TRACKER_PLAYER` (declared-only)       | Rare       | ≥5              | 0 — the witness is vendor player-level telemetry, which this repo does not bank                                                                                                                                                       | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                |

#### Field verdicts — all 16

| Field                         | Class (§E)                                   | Required K | Delivered K, source                                                                                             | Verdict                                                                                                                                                                                                                            |
| ----------------------------- | -------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assist_player0`              | Common                                       | ≥50        | 0 — the ≥1-assist witness needs a DAMAGE-to-DEATH-window join this task does not build                          | unresolvable on this sample — 0 opportunities delivered against 50 required                                                                                                                                                        |
| `assist_player1`              | Rare                                         | ≥5         | 0 — no counting instrument                                                                                      | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `assist_player2`              | Rare                                         | ≥5         | 0 — no counting instrument                                                                                      | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `assist_player3`              | Rare                                         | ≥5         | 0 — no counting instrument                                                                                      | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `assist_players`              | n/a — OBSERVED                               | n/a        | **205,843 `setOn`** across 16/16 replays, build 6869                                                            | **observed — resolved (Plan 10 fix), not an absence verdict.** The single repeated slice among `CMsgDOTACombatLogEntry`'s 82 tagged fields — the census's own blind spot until Plan 10, and the ONLY one of the 16 explained by it |
| `rune_type`                   | Universal — **inherited from `PICKUP_RUNE`** | ≥20        | **493** — the SAME witness as `PICKUP_RUNE` above; §E: "it carries no independent mystery"                      | **declared and not sent by build 6869**                                                                                                                                                                                            |
| `is_heal_save`                | Rare                                         | ≥5         | 0 — the near-death-save witness needs a HEAL-to-`resourceSample`-near-zero-health join this task does not build | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `attacker_hero_level`         | Rare                                         | ≥5         | **408,718** — `damage` rows carrying `attackerHeroId`, 16/16 replays, build 6869                                | **not observed; the sample carried 408,718 opportunities**                                                                                                                                                                         |
| `target_hero_level`           | Rare                                         | ≥5         | **202,985** — `damage` rows carrying `targetHeroId`, 16/16 replays, build 6869                                  | **not observed; the sample carried 202,985 opportunities**                                                                                                                                                                         |
| `xpm`                         | Common — inherited from `ENDGAME_STATS`      | ≥50        | ≤16 — same structural cap as `ENDGAME_STATS`                                                                    | unresolvable on this sample — the sample cannot structurally deliver 50 opportunities of a once-per-match event                                                                                                                    |
| `gpm`                         | Common — inherited from `ENDGAME_STATS`      | ≥50        | ≤16 — same structural cap as `ENDGAME_STATS`                                                                    | unresolvable on this sample — the sample cannot structurally deliver 50 opportunities of a once-per-match event                                                                                                                    |
| `spell_evaded`                | Rare — inherited from `ATTACK_EVADE`         | ≥5         | 0 — same as `ATTACK_EVADE`, no counting instrument                                                              | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `inflictor_is_stolen_ability` | n/a — OBSERVED                               | n/a        | **290 `setOn`**, 1/16 replays, build 6869                                                                       | **observed — resolved.** The single replay carrying a Rubick pick; a second field this plan's must-haves did not name, found while confirming `assist_players`                                                                     |
| `kill_eater_event`            | Rare — inherited from `KILL_EATER_EVENT`     | ≥5         | 0 — same as `KILL_EATER_EVENT`, vendor telemetry not banked                                                     | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `regenerated_health`          | Rare                                         | ≥5         | 0 — the passive-regen-vs-`HEAL`-diff witness needs a `resourceSample`/`heals` join this task does not build     | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |
| `tracked_stat_id`             | Rare — inherited from `STAT_TRACKER_PLAYER`  | ≥5         | 0 — same as `STAT_TRACKER_PLAYER`, vendor telemetry not banked                                                  | unresolvable on this sample — 0 opportunities delivered against 5 required                                                                                                                                                         |

### §F — the two mitigation-shaped types, measured (not assumed)

`DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` (declared-only): **not observed on 16 replays of
build 6869 (0/16)**. `DOTA_COMBATLOG_SPELL_ABSORB` (declared-only): **not observed on 16
replays of build 6869 (0/16)**. Both stay classified RARE under §A's
conservative default; neither one's own witness (an armour-based
damage-expectation model for the first, an `itemPurchase` + no-landing-cast
correlation for the second) was measured this task — see their rows above,
both "unresolvable on this sample" at the witness-opportunity level.
`docs/REPLAY-INVENTORY.md`'s statement that no `prevented`/`mitigated`/
`pre_reduction` FIELD exists on a `DAMAGE` entry stays true as written.
Nothing here converts either type's non-appearance into a mitigation claim
in either direction: a type not appearing is not evidence there IS no
mitigation, and it is not evidence there is one either. The same rule that
killed `is_target_hero` applies a third time — the answer is whatever the
count says, in both directions, and today the count is 0/16 for both.

### Resurrections — zero

All 25 types remain `observed: false` in the accumulated inventory after
this plan's census re-run, confirmed TWICE (Task 3's own run, and this
task's confirmatory re-run — both idempotent, `git diff` on every generated
inventory artifact empty). `ABSENT_BY_RECORD` in `docsFieldAudit.ts` is
therefore untouched — there is nothing to drop, and dropping is the only
sanctioned edit. `apps/api/src/scripts/docsFieldAudit.ts` itself was not
touched by this task.
