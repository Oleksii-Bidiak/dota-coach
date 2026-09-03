> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: damage and modifier events from the replay (`DAMAGE`, `MODIFIER_*`)

- **Status:** implemented and CLOSED (2026-08-11). §A and §B shipped and
  measured against Valve's own counters; **§C ran the same day and came back
  negative** — see «§C probe report» at the end, whose verdict is that the kill
  rule fires and step 3 ships no detector on this evidence. Walkthrough queued
  in `docs/BACKLOG.md` per the 2026-07-30 batching rule.
- **Owner:** Oleksii
- **Related:** SPEC-0044 (item uses — the stream this one copies at every level),
  SPEC-0042 (purchases), SPEC-0037 (production replay parser), ADR-0015
  (mechanic knowledge tiers — the enum ban), ADR-0013 (perishability),
  `docs/REPLAY-INVENTORY.md`, `STRATEGY-2026H2.md` §4 Phase A

## Problem / why

`docs/REPLAY-INVENTORY.md` censused a `.dem` for the first time on 2026-08-11
and found that the combat log carries 18–19 entry types while the parser reads 3. The two largest unread ones are **`DAMAGE` (28,098 entries/match)** and the
**`MODIFIER` family (15,856)**. They appear in no spec, no ADR and no backlog
line — not because anybody rejected them, but because no list of them existed to
reject them from.

**What they are for is not a damage dashboard.** Dota Plus already ships
accounting — who dealt how much — and the Summer Scrub added post-game damage
and healing screens, which is why damage ATTRIBUTION was de-scoped
(`STRATEGY-2026H2.md`). These two streams together answer a different question:
**what state the player was in when the damage landed** — stunned, silenced,
rooted, invisible, at what health, with which ability opening the chain. That is
a mechanism, it is the half no vendor sells, and it is the only kind of source
`.claude/rules/analysis-quality.md` admits as a way to raise the floor.

**The clock is the replay's.** A `.dem` dies in under 57 days, cannot be
re-requested, and is deleted after a successful parse. Every weekly
`pnpm replay:acquire` that runs before this ships banks rows that can never
carry these streams. That is the entire reason this is step 1 of three rather
than the last one.

## Scope

- **In scope:** two more parser streams out of the one manta pass, their wire
  contract, their banked shape, the read edge into `ParsedReplay`, and the list
  of questions a probe must settle before any detector is specced.
- **Out of scope, deliberately:**
  - **Any detector, insight, or user-facing line.** Steps 2 and 3 of the Phase A
    line, each with its own spec. Building one now would repeat SPEC-0043: a
    finding shipped over an unmeasured premise.
  - **Naming `damage_type`, `damage_category`, `building_type`,
    `neutral_camp_type`, `neutral_camp_team`, `unit_status_label`.** These are
    bare `*uint32` in manta's vendored protos (`dota/dota_shared_enums.pb.go`,
    fields 49, 51, 53, 38, and the two the census found) — no enum type, no
    `String()`, unlike `type` itself, which prints
    `DOTA_COMBATLOG_DAMAGE`. They are banked as the integers the wire carries
    and are named NOWHERE, in code or in prose. This is the `gold_reason` and
    `npcId` rule (ADR-0015), and it is a real constraint on step 2: a
    «damage by type» column cannot be labelled until a decode arrives from a
    source this repo accepts.
  - **Any computed quantity.** Mitigation, effective HP, damage-per-fight,
    stun uptime — all of them are step 3's business and several need entity
    properties this stream does not read. The founder's instruction for this
    step is «тільки те, що читається на дроті».
  - **Re-parsing the banked corpus.** `hasDerived` is not extended, so no banked
    row is re-queued for a download it does not need (the SPEC-0042/0044
    precedent). Coverage grows forward, from the next acquisition on.
  - **Damage attribution as a product surface** — de-scoped when Dota Plus
    shipped it. The stream is banked because the STATE question needs it, not to
    re-ship Valve's screen.

## Behaviour (the contract)

### §A.0 What was measured, and why the field lists below are not a guess

Everything in §A.1 and §A.2 comes from
`go run ./cmd/replay-parser <file> --census-combatlog` on match **8916184791**
(2026-08-11, 0 vendor calls, a `.dem` already on disk), which prints each
entry type's populated fields with the count of entries carrying them. Nothing
below was inferred by analogy from another entry type — the standing warning is
that on a `PURCHASE` the player is `target_name` and the item is `value`, while
on an `ITEM` use the user is `attacker_name` and the item is `inflictor_name`.
Two sibling entry types, opposite spellings of one fact.

The census settled four things this spec would otherwise have had to assume:

1. **On a modifier entry, `target_name` is the BEARER and `attacker_name` is the
   SOURCE** — the same roles a `DAMAGE` entry uses, confirmed by
   `is_target_hero`/`target_team` travelling with `target_name`.
2. **`damage_type` and `damage_category` are bare integers**, see Scope.
3. **Which fields are set on only SOME entries** — those get pointer semantics
   (§A.3), so absent stays distinguishable from false.
4. **The referee exists**: `m_flHeroDamage`, `m_flTowerDamage` and `m_fStuns`
   sit per player on `CDOTA_DataRadiant`/`CDOTA_DataDire` and are Valve's own
   accounting for exactly what these two streams carry. Acceptance uses them.

Two fields the inventory did not list turned up and they change what step 3 can
do:

- **`modifier_elapsed_duration` is set on all 5,277 `MODIFIER_REMOVE` entries**
  — how long the modifier actually lasted, on the wire, with no ADD→REMOVE
  interval join needed. The join remains available as a cross-check.
- **`modifier_purged` (all REMOVE entries) plus `modifier_purge_ability` /
  `modifier_purge_npc` / `modifier_purged_duration` (15)** — dispels are
  distinguishable from expiry.

### §A.1 Stream 1 — `damage`

One JSONL line per `DOTA_COMBATLOG_DAMAGE` entry, written to `--damage-out`, in
combat-log order. **Every entry is emitted** — including creep-on-creep, which
is the founder's decision of 2026-08-11 taken against the cheaper «only entries
touching a hero»: the target's health after each hit is the future wave-state
reconstruction (the 🔴 tier SPEC-0037 §E names), and a `.dem` gives no second
chance.

| field                                                                                                                                               | wire                                        | set on          |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | --------------- |
| `timeSeconds`                                                                                                                                       | `timestamp − startTime`                     | all             |
| `clockSeconds`                                                                                                                                      | pause-corrected clock                       | all             |
| `attackerUnit` / `targetUnit`                                                                                                                       | the two `*_name` fields                     | all             |
| `attackerHeroId?` / `targetHeroId?`                                                                                                                 | resolved via the name map                   | when a hero     |
| `attackerTeam` / `targetTeam`                                                                                                                       | `attacker_team` / `target_team`             | all             |
| `value`                                                                                                                                             | `value`                                     | all             |
| `health`                                                                                                                                            | target health after                         | all             |
| `damageType` / `damageCategory`                                                                                                                     | opaque ints                                 | all             |
| `networth` / `lastHits`                                                                                                                             | as the wire carries                         | all             |
| `damageSource` / `targetSource`                                                                                                                     | `damage_source_name` / `target_source_name` | all             |
| `inflictor?`                                                                                                                                        | `inflictor_name`                            | 18,608 / 28,098 |
| `isUltimateAbility?` / `spellGeneratedAttack?`                                                                                                      | as named                                    | 18,608          |
| `visibleToRadiant?` / `visibleToDire?`                                                                                                              | `is_visible_radiant` / `is_visible_dire`    | 23,383 / 26,455 |
| `buildingType?`                                                                                                                                     | opaque int                                  | 3,430           |
| `attackerIsHero`, `attackerIsIllusion`, `attackerHasScepter`, `targetIsHero`, `targetIsIllusion`, `targetIsBuilding`, `targetIsSelf`, `atNightTime` | as named                                    | all             |
| `spellEvaded?`, `longRangeKill?`                                                                                                                    | as named                                    | 0 here          |

**No entry is dropped and no hero id is fabricated.** Unlike SPEC-0044, which
drops a use it cannot attribute, this stream keeps everything: a hero id is
**absent** when the name resolves to no hero, never `0`, and the unit NAME is
always on the line. A summon's damage therefore stays attributable later, when
time-aware ownership exists, instead of being thrown away now.

**Nothing filters on `is_attacker_hero` / `is_target_hero`.** That flag is the
same mistake in its fourth costume in this parser: it cost 76 hero-matches their
summon last hits on DEATH entries, and its sibling is false on every PURCHASE
entry despite the target being the buying hero. The flags are BANKED as data and
never consulted as a question.

**Clock handling is identical to the item streams** and reuses the same
machinery: times are buffered raw with `effectiveTicks` and converted once the
horn is known, because `m_flGameStartTime` is not published during the strategy
window. A negative `clockSeconds` is kept.

### §A.2 Stream 2 — `modifiers`

One JSONL line per `MODIFIER_ADD`, `MODIFIER_REMOVE` and `MODIFIER_STACK_EVENT`
entry, written to `--modifiers-out`. All three types, per the founder's decision
of 2026-08-11: one manta pass, and `STACK_EVENT` is 12% of the family that
cannot be recovered later.

Shared: `timeSeconds`, `clockSeconds`, `event` (`add` | `remove` | `stack` — OUR
discriminator, from the entry type), `modifier` (`inflictor_name`),
`bearerUnit` + `bearerHeroId?` (`target_name`), `sourceUnit` + `sourceHeroId?`
(`attacker_name`), `bearerTeam`, `sourceTeam`, `health`, `hiddenModifier`,
`modifierHidden`, `sourceIsHero`, `sourceIsIllusion`, `bearerIsHero`,
`bearerIsIllusion`, `bearerIsSelf`, `stackCount`.

_[Names corrected 2026-08-11 in review. This paragraph originally spelled the
four flags `isSourceHero`/`isBearerHero`, listed a `value?` field that exists on
the DAMAGE stream and not this one, and marked `stackCount` optional when it is
written on every entry. None of it reached the code — the Go struct,
`contract.json`, the TS interface and the zod schema agreed with each other all
along, which is what a spec is supposed to be checked AGAINST rather than
trusted over.]_

Optional, with their measured presence: `modifierAbility?` (4,620 / 4,558 /
5,216 across the three types), `damageSource?`, `visibleToRadiant?`,
`visibleToDire?`, `modifierDuration?` (2,609 on ADD), `auraModifier?` (855),
`neutralCampTeam?` / `neutralCampType?` / `unitStatusLabel?` (548 — opaque
ints), `slowDuration?` (290), `stunDuration?` (201),
`motionControllerModifier?` (98), `invisibilityModifier?` (80),
`armorDebuffModifier?` (30), `silenceModifier?` (29), `rootModifier?` (27),
`noPhysicalDamageModifier?` (1). REMOVE additionally:
`modifierElapsedDuration?` (all 5,277), `modifierPurged?` (all),
`modifierPurgeAbility?` / `modifierPurgeNpc?` / `modifierPurgedDuration?` (15).

**`-1` is left alone.** `modifier_duration` and `slow_duration` carry `-1` on
many entries. Whatever it encodes (no expiry is the obvious reading), this spec
does not name it and no consumer may treat it as a length.

### §A.3 The one encoding rule, and why it is not the absence rule

Fields the census shows on **every** entry of a type are plain Go values with
`omitempty`: an absent `atNightTime` means `false`, because the wire sets it on
28,098 of 28,098 and the count is recorded in `contract.json` beside the field.

Fields the census shows on a **subset** are POINTERS with `omitempty`: `nil` is
omitted, and an explicit `false` is written as `false`.

**What the run then measured about that choice, stated because it is weaker than
the argument for it:** on match 8916184791 the wire NEVER sends `false` for
either visibility field — `visibleToRadiant` is present on 23,383 entries and
`true` on all 23,383. So this build omits the field instead of sending a false,
and a plain `bool` would have produced byte-identical output here. The pointer
is kept because it is the faithful encoding of what the wire did or did not say,
not because a `false` was observed. **The consequence for readers is the part
that matters:** absence is currently the ONLY way «not visible» is expressed, so
a consumer must treat absent as unknown-or-not-visible and never as a definite
false.

**This is not a weakening of «absent ≠ empty».** That rule is about the ROW: a
missing `damage` key means the parser never looked, `[]` means it looked and
found none, and neither is defaulted into the other (§B). The rule here is one
level down, about a field inside an event, and it follows the wire exactly.

### §B The banked row

`match_replay_derived.raw.damage` and `.modifiers`, written by the same edge
that writes `itemPurchases` and `itemUses`.

- **Absent ≠ empty.** Every row banked before this spec carries neither key,
  which is the true statement «nobody looked».
- `PARSER_VERSION` bumps to `2026-08-11.damage-modifiers`.
- `hasDerived` is **not** extended (see Scope).
- The read edge validates with zod and returns `ParsedReplay.damage` /
  `.modifiers`, optional for the same reason the three streams before them are.

### §C What a probe must settle before any detector spec

The kill rule, stated before the numbers exist so it cannot be argued backwards:
**if no state-at-death measurement shows a mechanism, step 3 ships nothing** and
the measurement is the deliverable.

1. **How often is a hero death covered by a disabling modifier** — stun,
   silence, root, motion controller — on the bearer, in the seconds before it?
   Both the ADD→REMOVE interval and `modifierElapsedDuration` are available and
   should agree; where they disagree is itself a finding.
2. **What the damage in that window looks like** — how much, from how many
   sources, opened by which `inflictor`.
3. **Does it clear the banality gate?** Correlated against the tier-1 rows a
   report already carries, the way `probe:item-decisions` did. A measure that
   restates deaths-per-game is not a finding.
4. **Reach, on both denominators** — corpus and tier-3-covered. This is the
   number the Phase C trigger consumes, so it is measured here rather than
   assumed in the detector spec.
5. **Which stun quantity a finding means.** The probe report measured three
   that do not agree — nominal on `add`, elapsed on `remove`, and Valve own
   `m_fStuns` — and they disagree in opposite directions on the two teams of
   one match. A detector that says «you were stunned for N seconds» has to name
   which N it means and show it against the referee first.
6. **Whether ownership closes the attribution gap — now a question about ONE
   hero rather than a team.** The per-hero pass reproduces `m_flHeroDamage`
   exactly on 7 of 10; the summon term is Shadow Shaman alone, at −2,797. Two
   residuals stay unexplained (Jakiro +794, Spectre −119) and are a separate
   question from ownership. The parser already computes an ownership join for
   creep deaths, so applying it is cheap — but it is a computation, it belongs
   to a consumer, and the referee is available to check it on the one hero it
   would move.
7. **Whether the item half is real** — a BKB owned (from the
   `itemPurchases`/`itemUses` pair) and not used before the disable landed. This
   is the clause that would make step 3 an ITEM-based source, which the Phase C
   trigger's second clause requires. If the pair cannot establish possession at
   the moment of death, the item claim is dropped rather than softened.

## Acceptance criteria (testable)

- [x] Given a replay, when the parser runs with `--damage-out`, then one JSONL
      line is emitted per `DOTA_COMBATLOG_DAMAGE` entry — the count equals the
      census count for that match, with no filtering of any kind.
- [x] Given an entry whose attacker resolves to no hero, then the line carries
      `attackerUnit` and NO `attackerHeroId`, and no line carries a hero id of
      `0`.
- [x] Given an entry where `is_attacker_hero` is false but the name resolves to
      a hero, then the hero id IS resolved — pinned by a test, the way
      `TestPurchasesSurviveTheTargetHeroFlag` pins its sibling.
- [x] Given a field the wire did not set, then it is absent from the line; given
      a subset field the wire set to `false`, then it is present as `false`.
- [x] Given a replay, when the parser runs with `--modifiers-out`, then all
      three modifier types appear, discriminated by `event`, and a `REMOVE` line
      carries `modifierElapsedDuration`.
- [x] `contract.json` gains `streams.damage` and `streams.modifierEvent`, and
      both contract tests (Go and TypeScript) fail if either side renames a
      field.
- [x] Given a banked row written before this spec, when it is read, then
      `damage` and `modifiers` are absent — not `[]` — and no consumer treats
      the two alike.
- [x] Given a fresh parse, when the row is banked, then `readParsedReplay` —
      the ONE path the live route and the offline harness share — returns both
      streams, including a row that carries ONLY one of them. **A route-level
      proof is impossible here and is not claimed:** no route reads these
      streams until step 2 exists, so the SPEC-0039 `deps.replays` lesson is
      carried forward as step 2 acceptance rather than ticked now.
- [x] **Agreement against Valve's own counters, reported as measured:** per
      team, `Σ value` over entries whose target is a hero, against the sum of
      `m_flHeroDamage` for that team's five slots; the same for buildings
      against `m_flTowerDamage`; and `Σ stunDuration` per source against
      `m_fStuns`. **No pass threshold is invented after seeing the number.**
      Banking does not depend on it — the wire is the wire — but until it is
      measured, no document may say `value` is «the damage that landed».
- [x] The banked row's size is measured (`pg_column_size`) with and without the
      two streams, and stated with `BACKUP_KEEP = 7` applied against the 20 GB
      data budget.
- [x] `PARSER_VERSION` is bumped in the same commit as the streams.
- [x] `pnpm lint && pnpm typecheck && pnpm test` and `go test ./...` green.

## Fair-play check

Green, by the same argument as SPEC-0037/0042/0044. The `.dem` is downloaded
after the match has ended, from Valve's own CDN, with a salt minted by OpenDota;
nothing reads game memory, injects into the client, automates input, or modifies
a game file. There is no live consumer and no live path — the parser is an
operator CLI and never a route.

One point deserves stating because this stream is the first to carry it:
`is_visible_radiant` / `is_visible_dire` describe what each side could see
**during a match that is over**. Post-match, that is ordinary replay
information — the same thing the Dota client shows anybody who loads the file.
It is banked for later analysis and has no path to a live surface.

## Data & dependencies

- **manta** `DOTA_COMBATLOG_DAMAGE`, `..._MODIFIER_ADD`, `..._MODIFIER_REMOVE`,
  `..._MODIFIER_STACK_EVENT` via `OnCMsgDOTACombatLogEntry`, already hooked by
  `creepCollector`.
- `services/replay-parser/contract.json` — the wire between the two languages.
- `match_replay_derived.raw` (jsonb) and `parser_version`; no migration — the
  row is a document and gains two keys.
- `packages/core/src/domain/replayDerived.ts` — `DerivedDamageEvent`,
  `DerivedModifierEvent` and the two optional fields on `DerivedReplay` /
  `ParsedReplay`.
- No vendor call is added anywhere; the streams cost two flags on a parse that
  already runs.

## Non-goals / future

- The analytics view (step 2) and the state-at-death detector (step 3), each
  with its own spec; step 3 is gated on §C.
- Damage MITIGATION, which is a computation over entity properties
  (`m_flPhysicalArmorValue`, `m_flMagicalResistanceValue`) and is gated on the
  founder's OS switch for verification against the client's own screen.
- Decoding any of the opaque enums, here or anywhere.
- Re-parsing banked rows.

## Probe report — agreement against Valve's own counters (2026-08-11)

One replay (**8916184791**, `public:CRUSADER_ARCHON`), already on disk. **0
vendor calls.** Streams parsed once with all seven flags; the referee numbers
come from `--census-entities=CDOTA_Data`, which prints the last value each
per-player counter held.

Counts first, because they are the cheapest thing to get wrong: **28,098 damage
entries and 15,856 modifier entries (add 5,303 / remove 5,277 / stack 5,276)** —
each exactly the census count for its type, so nothing was filtered and nothing
was double-counted.

### What `value` is

**Radiant tower damage reproduces EXACTLY.** `Σ value` over entries whose target
is a building and whose attacker the log calls a hero: **634 against Valve's
`m_flTowerDamage` of 634 — 100.0%.**

**And so does per-hero damage, on 7 of the 10 heroes.**
_[This paragraph replaces a team-level reading that was written first and was
WRONG in its main term — kept as a correction rather than a rewrite, because the
way it was wrong is the point. Summed per TEAM, hero damage read 101.9% and
88.0%, and the obvious explanation — Valve credits a hero for their summons —
was recorded as the explanation. It is one of three terms and not the largest.
A team aggregate hid a single hero at +120%.]_

Joining `m_nSelectedHeroID` (slot order) to `m_vecDataTeam` and comparing per
hero, with two exclusions the wire itself supports — illusion targets and
**self-damage** — gives:

| hero               |   ours | Valve `m_flHeroDamage` |   diff |
| ------------------ | -----: | ---------------------: | -----: |
| Bristleback (99)   | 13,963 |                 13,963 |      0 |
| Mirana (9)         |  5,729 |                  5,729 |      0 |
| Lion (26)          |  4,619 |                  4,619 |      0 |
| Faceless Void (41) |  6,466 |                  6,466 |      0 |
| Pudge (14)         |  7,833 |                  7,833 |      0 |
| Axe (2)            | 14,107 |                 14,107 |      0 |
| Ember Spirit (106) | 28,843 |                 28,843 |      0 |
| Jakiro (64)        | 10,744 |                  9,950 |   +794 |
| Spectre (67)       | 15,772 |                 15,891 |   −119 |
| Shadow Shaman (27) |  3,843 |                  6,640 | −2,797 |

**Self-damage was the load-bearing exclusion.** Pudge's Rot damages Pudge, and
counting it put him at **120.5%** of Valve's number; `target_is_self` — banked
because §A.1 banks the whole wire — takes him to zero difference. Axe's 225 is
the same effect, smaller. Nothing about this could have been seen from a team
total.

**The three that remain are named, not smoothed.** Shadow Shaman's −2,797 IS the
summon term: his serpent wards deal 24,649 damage in this match under their own
unit names, and Valve credits it to him. Jakiro's +794 and Spectre's −119 are
**unexplained**, and stay that way until somebody measures them rather than
guesses.

**So `value` is the damage that landed** — seven exact hero matches and one
exact building match is not a coincidence — **and the ATTRIBUTION differs from
Valve's by exactly one rule this spec chose not to implement:** ownership of
summoned units. That is a computation, it belongs to a consumer, and it now has
a measured price on a named hero instead of a hypothesis.

### What `m_fStuns` is not

Neither reading reproduces it. `Σ stunDuration` on `add` entries by source team:
**Radiant 129.53 against 115.90 (111.8%)**, **Dire 215.00 against 196.97
(109.2%)**. Summing `modifierElapsedDuration` over `remove` entries that carry a
stun instead gives **Radiant 152.37 (worse)** and **Dire 184.97 (93.9%)** —
opposite directions on the two teams, so it is not a systematic offset either.

Nothing is concluded from that here. It is recorded as a §C question with its
numbers attached: a stun's NOMINAL duration, its ELAPSED duration and Valve's
own `m_fStuns` are three different quantities, and step 3 has to say which one
its finding means before it says anything to a player.

### Encoding, checked on real bytes rather than on a fixture

- **0 entries carry a hero id of 0.** 22,008 of 28,098 resolve an attacker hero;
  the other 6,090 keep their unit name across 74 distinct non-hero attackers
  (lane creeps, towers, neutrals, summons).
- **`inflictor` present on exactly 18,608** entries — the census count, so plain
  attacks and ability damage stay distinguishable.
- **`is_visible_*` is never sent as `false`** in this match: `visibleToRadiant`
  appears on 23,383 entries and is `true` on all 23,383. See §A.3 — absence is
  currently the only way «not visible» is expressed.
- **Every name-table index resolved.** Zero `<unresolved N>` strings across
  `modifierAbility`, `modifierPurgeAbility` and `modifierPurgeNpc` — the purge
  fields read e.g. `item_lotus_orb / npc_dota_hero_bristleback`, which is what a
  dispel actually looks like.
- **`modifierElapsedDuration` on 5,277 of 5,277** remove entries.

### What it costs

Raw JSONL for this match: **damage 13.57 MB, modifiers 7.22 MB**, against 1.60
MB for all five earlier streams together. As a banked `jsonb` row, measured with
`pg_column_size` on a real Postgres:

- before this spec: **0.41 MB** (0.47 MB on disk including TOAST);
- with both streams: **2.73 MB** (2.88 MB on disk).

So the row grows **6.7×**, not the ~2.5–3× estimated when the «bank everything
verbatim» decision was taken — the estimate was wrong and the measurement
replaces it. Postgres compresses the two streams roughly 8-fold, which is why
the on-disk cost is far below the 13× the raw JSONL implies.

**Against the budget:** `DOTACOACH_DATA_BUDGET_GB` is 20 and the database is
currently 623 MB of 1.83 GB used. At ~2.9 MB per parsed match this is ~290 MB
per 100 matches — and `db:backup` keeps 7 dumps (`BACKUP_KEEP`), so a corpus of
1,000 parsed matches would be ~2.9 GB live plus backups that carry it. The
budget holds for the near term and this is the number to re-check before any
wave that would parse thousands of matches, not a reason to narrow the stream
now.

## §C probe report — the state at death (2026-08-11)

`pnpm probe:death-state`, **0 vendor calls**, over the 16 banked matches that
carry the modifier stream: **1,474 hero deaths**.

**The kill rule fires. Step 3 ships no detector on this evidence, and this
measurement is the deliverable** — which is what §C committed to before any of
these numbers existed.

### Question 1 — was the victim disabled? Yes, and that is the problem

| window before death | deaths under a stun / root / silence / motion effect |
| ------------------- | ---------------------------------------------------: |
| 3 s                 |                                      836 — **56.7%** |
| 5 s                 |                                    1,027 — **69.7%** |
| 10 s                |                                    1,197 — **81.2%** |

By kind in the 5 s window: stun 1,510, motion 413, silence 314, root 3 (one
death can carry several).

**What that measurement actually asks, stated because the numbers above are
driving a roadmap decision** (found in review, 2026-08-11): it tests whether a
disabling modifier's `add` entry falls inside the window — **not** whether the
modifier was ACTIVE across it. A stun that began 8 s before the death and ran
6 s covers the 5 s window and is NOT counted here. So these shares are a LOWER
BOUND, which cuts in the safe direction for the conclusion below — the true
rate is higher, and 69.7% is already too high to teach from. A detector spec
would have to measure «active during the window» through the add→remove
interval or `modifierElapsedDuration`, which is the re-framing named in «What
this changes» point 2.

**A base rate of 69.7% is not a finding, it is the game.** «You died while
stunned» reduces to «you died in a fight», which is the banal filler
`analysis-quality.md` names as a defect — and a prescription built on it would
be the canonical «died 3 times → die less» in a costume. Damage confirms the
same shape: 99.7% of deaths have incoming damage logged in the 5 s before them,
median 1,119 from a median of 2 distinct attackers.

### Question 7 — the item half, which is where it got interesting and then died

- Deaths where the victim **had bought a BKB** before dying: **112**.
- Of those, **had not used it in the 10 s before dying: 75 (67.0%)**.

That looked like a mechanism. It mostly is not, and the control is why:

| assumed cooldown | of the 75, had used BKB within it | left standing |
| ---------------- | --------------------------------: | ------------: |
| 60 s             |                        40 (53.3%) |            35 |
| 75 s             |                        45 (60.0%) |            30 |
| 90 s             |                        49 (65.3%) |            26 |

**Between a half and two thirds of them were on cooldown**, i.e. the player had
already used the item and died anyway — which is not a mistake and would have
been told to them as one. What survives is **26–35 deaths of 1,474 (1.8–2.4%)**,
and even that residue is not evidence of an error: BKB does not stop physical
damage, the victim may have been bursted before they could react, and some
disables pierce it. A detector here would be a confident counterfactual on a 2%
tail, which is the trust-destroying failure the insight ladder is written
against.

### What this changes

1. **No detector is specced from this.** §C said the measurement would be the
   deliverable if no mechanism showed, and it is.
2. **The BKB direction is not dead, it is under-powered.** 16 matches of ONE
   bracket cannot support the comparison that would make it a lesson — «players
   a bracket above you use it before dying more often». That is an ADR-0017
   own-corpus comparison and it needs coverage this stream will not have for
   months.
3. **The cooldown control is the reusable part.** Any future item finding of the
   shape «owned X and did not use it» has to run it, because on the first item
   we tried it removed two thirds of the population.
