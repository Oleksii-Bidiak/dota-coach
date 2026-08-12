# What a `.dem` actually contains — and what we read

_Measured 2026-08-11 on replays already on disk, 0 vendor calls. This is the
inventory of what is AVAILABLE. `docs/EVENT-SOURCES.md` is the inventory of what
is BANKED, and the gap between the two documents is the point of this one._

## Why this exists

`EVENT-SOURCES.md` opens by asking "which discrete events do we already bank,
and which of them has nobody built on?" — a good question that assumes the list
of candidates is known. It was not. Nobody had ever asked what is in the file.

The consequence is measurable in both halves of the replay:

- **The combat log carries 18–19 entry types and the parser reads 3.** The two
  largest unread ones — `DAMAGE` (~28,000 per match) and the `MODIFIER` family
  (~15,900) — appear in no spec, no ADR, no backlog line and no inventory. They
  were never rejected. No list of them existed to reject them from.
  _[Both were banked the same day this file was written, by SPEC-0045 — the
  parser now reads **7**, and the ✅ column below says which. The sentence stays
  as written because the point of this file is the gap it found, not the score.]_
- **`Dump` is a filtered dump** (`internal/parse/positions.go`): five needles
  across three classes, stopping at first sighting. It answers "do the five
  properties the extractor uses still exist under those names" and it answers
  that well. It cannot answer the open question, and the open question had never
  been put.

Reproduce with:

```bash
go run ./cmd/replay-parser <file.dem.bz2> --census-entities[=ClassSubstring]
go run ./cmd/replay-parser <file.dem.bz2> --census-combatlog
```

Neither interprets anything. Both print what is on the wire with its type and a
sample, and no field is given a meaning here. That rule is not caution for its
own sake — this parser has twice read a field as the thing its name suggested
and been wrong (`value` on a death entry is not gold: 1.1% agreement on 1,415
aligned events; `is_target_hero` is false on a purchase whose target IS the
buying hero). A census that guessed would manufacture that mistake at scale.

## Part 1 — the combat log

Counts from match **8916184791**, a single replay — say so rather than imply a
sample. Per-match VOLUME clearly varies, and so does the presence of the rarest
types: 8916184747 carried 19 types, this one 18 (`GAME_STATE` is the
difference). The FIELD SETS below were confirmed on a second match; the entity
half was swept across all 16 replays on disk (see Part 2).

| type                   | entries | read? | what the fields carry                                                                                                                                                                                                                                                                 |
| ---------------------- | ------: | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DAMAGE`               |  28,098 | ✅    | attacker, target, `value`, `damage_type`, `damage_category`, target `health` after, `networth`, `inflictor_name` on 18,608 (the rest are attacks), `is_ultimate_ability`, `at_night_time`                                                                                             |
| `MODIFIER_ADD`         |   5,303 | ✅    | `inflictor_name` (the modifier), `modifier_ability`, `modifier_duration` (2,609), `stun_duration` (201), `slow_duration` (290), and typed flags: `silence_modifier`, `root_modifier`, `invisibility_modifier`, `armor_debuff_modifier`, `motion_controller_modifier`, `aura_modifier` |
| `MODIFIER_REMOVE`      |   5,277 | ✅    | the closing half of the pair above                                                                                                                                                                                                                                                    |
| `MODIFIER_STACK_EVENT` |   5,276 | ✅    | `stack_count` over time                                                                                                                                                                                                                                                               |
| `HEAL`                 |   3,418 | —     | healer, target, amount, `inflictor_name`                                                                                                                                                                                                                                              |
| `XP`                   |   2,636 | —     | recipient, amount, **`location_x/y`**                                                                                                                                                                                                                                                 |
| `DEATH`                |   2,277 | ✅    | both death streams (SPEC-0037 §F, SPEC-0041)                                                                                                                                                                                                                                          |
| `GOLD`                 |   1,689 | —     | recipient, amount, `gold_reason` (enum NOT decoded), **`location_x/y`**                                                                                                                                                                                                               |
| `ABILITY`              |   1,141 | —     | caster, `inflictor_name`, `ability_level`, `target_name` on 406, `is_ability_toggle_off`                                                                                                                                                                                              |
| `ITEM`                 |     697 | ✅    | SPEC-0044 (shipped 2026-08-11). **Includes attribute TOGGLES, measured 2026-08-12** — see the note below the table                                                                                                                                                                    |
| `PURCHASE`             |     355 | ✅    | SPEC-0042                                                                                                                                                                                                                                                                             |
| `PLAYERSTATS`          |     206 | —     | periodic per-player snapshot: `networth`, `last_hits`, `obs_wards_placed`, `stun_duration`, `slow_duration`                                                                                                                                                                           |
| `ABILITY_TRIGGER`      |      71 | —     | procs                                                                                                                                                                                                                                                                                 |
| `TEAM_BUILDING_KILL`   |      25 | —     | towers / racks                                                                                                                                                                                                                                                                        |
| `KILLSTREAK`           |      22 | —     |                                                                                                                                                                                                                                                                                       |
| `GAME_STATE`           |      10 | —     | phase transitions                                                                                                                                                                                                                                                                     |
| `MULTIKILL`            |       7 | —     |                                                                                                                                                                                                                                                                                       |
| `FIRST_BLOOD`          |       1 | —     |                                                                                                                                                                                                                                                                                       |

### An `ITEM` entry is not a use — toggles are in there (measured 2026-08-12)

`pnpm probe:item-matchup` (SPEC-0053 §A.1), 0 vendor calls, over the 192 rows
carrying both item streams. Per OWNER-MATCH — one hero, one match:

| item                  | owner-matches | zero uses   | p50 | p90 |     max |
| --------------------- | ------------: | ----------- | --: | --: | ------: |
| `item_power_treads`   |           596 | 195 (32.7%) |   4 |  81 | **420** |
| `item_black_king_bar` |           464 | 27 (5.8%)   |   3 |   7 |      14 |
| `item_tpscroll`       |         1,351 | 0 (0.0%)    |   9 |  13 |      33 |

The controls bound what real activation looks like: an activated item tops out
at **14** entries and a consumable at **33**, so treads' p90 of 81 and maximum
of 420 can only be attribute toggling. **Nothing may read a use COUNT for a
toggle item as activation**, and the count does not even measure «does this
player toggle» — 32.7% of treads owners emit none at all. The modifier stream
is no help: **0** entries carry `modifierAbility = item_power_treads`.

The companion fact, same run: of the 219 bought keys with ≥30 owners, **156
are never activated by anybody**, and every one of them carries `behavior` 0
(recipes), 2 (components and passives) or `35184372088834` (`item_orb_of_venom`,
`item_mage_slayer`). One row contradicts the converse — `item_ultimate_scepter`
is `behavior = 2` with 2 activations in 644 owners. That is a cross-check the
future bit decode can be held against, not a decode.

### Correction: the combat log is not position-less

SPEC-0037 §F recorded that `location_x`/`location_y` "are 0.0 on every combat
log entry (measured 2026-08-05)" and the whole design of the creep stream
followed from it — the (time, position, owner) join was declared impossible and
replaced.

**That measurement was taken on DEATH entries and generalised to the log.** On
a DEATH entry the fields are not zero, they are **not set at all**. On `GOLD`
and `XP` entries they are set on every entry and carry real world coordinates
(e.g. `-6700.0, -6700.004`, inside the map's own range; the parser's
`world/128 + 127` transform puts that at grid 74.6, inside the 60..196 playable
band).

A creep kill produces a positioned `XP`/`GOLD` entry. So `CsEvent.x/y` and
`mapLocation` — declared unreachable — have a candidate source. Nothing is
claimed beyond that until a join is measured.

## Part 2 — the entities

**385 entity classes.** Every ability and every item is its own entity (54 and
101 keys respectively). The classes that matter:

| class                                  |   entities |   keys | note                                               |
| -------------------------------------- | ---------: | -----: | -------------------------------------------------- |
| `CDOTA_DataDire` / `CDOTA_DataRadiant` |     1 each | ~1,285 | per-player economy and counters, sampled all match |
| `CDOTA_PlayerResource`                 |          1 |    856 | identity, rank, per-player match state             |
| `CDOTA_Unit_Hero_*`                    |     1 each |   ~253 | position, `m_hItems`, mana/health/regen            |
| `CDOTA_BaseNPC`                        |        138 |    202 |                                                    |
| `CDOTAPlayerPawn`                      |         11 |    148 |                                                    |
| `CDOTA_Item_*`                         | 1 per item |    101 |                                                    |

The extractor reads **5 hero keys of ~253**, and 4 `PlayerResource` keys of 856
— `m_iRankTier` joined the other three on 2026-08-12 (SPEC-0050).

### `CDOTA_PlayerResource` — the rank is in the replay

```
m_vecPlayerData.NNNN.m_iRankTier        = 24, 31, 21, 24, 24, 32 …
m_vecPlayerData.NNNN.m_iLeaderboardRank = -1 (this match has no Immortal)
m_vecPlayerData.NNNN.m_iPlayerSteamID   = 76561198…
```

`m_iRankTier` is the two-digit medal×10 + stars encoding that
`bracketFromRankTier` (`packages/core/src/domain/player.ts`) already accepts
from OpenDota and STRATZ. This replay is from the `public:CRUSADER_ARCHON`
cohort and the values land in 21–32, which is Guardian–Crusader — consistent.

**Confirmed across all 16 replays on disk** (2026-08-11): `m_iRankTier` is
present in every one, and so are `m_iGoldLostToDeath`, `m_fStuns` and
`m_iStartingPosition` for all five players of the sampled team. Two facts the
sweep turned up that a reader would otherwise be bitten by:

- **The player-data array has 11 slots, not 10.** Index `0010` exists and reads 0. Anything mapping the roster by index must not assume ten.
  _[narrowed 2026-08-12 by the SPEC-0050 extraction, which reads every slot the
  wire names rather than a fixed count: across the same 16 replays, slot `0010`
  is on the wire in **2 of 16**, and reads 0 in both. So «it exists» is true and
  «it is always there» is not — an extractor that assumed eleven and padded the
  rest with 0 would have invented 14 uncalibrated players.]_
- **`m_iRankTier = 0` happens to REAL players**, not only to the empty slot —
  match 8916184747 has it at index `0006` among the ten. So 0 means "no rank on
  record", never a medal. `bracketFromRankTier` already returns `undefined` for
  it (`medal < 1`), which was checked rather than assumed.

**Both facts reproduced by the production extractor on 2026-08-12** (SPEC-0050
§A), on that same match: eleven rows, `slot 6 → 0` among the ten and
`slot 10 → 0`. The stream banks what the wire says per slot and takes no
position on which of those two zeros is the empty seat — telling them apart
needs an index join to `m_vecPlayerTeamData` that nobody has measured.
`m_iPlayerSteamID` and `m_iLeaderboardRank` stay unread (SPEC-0050 non-goals).

`m_vecPlayerTeamData` additionally carries `m_iKills` / `m_iDeaths` /
`m_iAssists` / `m_iLevel`, `m_iRespawnSeconds`, `m_flLastBuybackTime`,
`m_flTeamFightParticipation`, `m_iBountyRunes` / `m_iPowerRunes` /
`m_iWaterRunes`, `m_iOutpostsCaptured`, `m_unPickOrder`, `m_eLaneSelectionFlags`,
`m_bAFK`, `m_nSelectedHeroFacet`.

### `CDOTA_DataRadiant` / `CDOTA_DataDire` — the largest find

One entity per team, ~1,285 keys, indexed per player, updated all match (21–25k
updates), so every counter below is available as a **time series**, not only as
a final total:

- **gold by source** — `m_iCreepKillGold`, `m_iHeroKillGold`, `m_iNeutralKillGold`,
  `m_iBountyGold`, `m_iBuildingGold`, `m_iRoshanGold`, `m_iCourierGold`,
  `m_iSharedGold`, `m_iComebackGold`, `m_iWardKillGold`, `m_iCreepDenyGold`,
  `m_iAbilityGold`, `m_iSummonKillGold`, `m_iIncomeGold`, `m_iOtherGold`
- **gold by sink** — `m_iGoldSpentOnItems`, `m_iGoldSpentOnConsumables`,
  `m_iGoldSpentOnSupport`, `m_iGoldSpentOnBuybacks`, **`m_iGoldLostToDeath`**
- **totals** — `m_iNetWorth`, `m_iTotalEarnedGold`, `m_iTotalEarnedXP`,
  `m_iReliableGold`, `m_iUnreliableGold`
- **actions** — `m_iLastHitCount`, `m_iDenyCount`, `m_iLastHitStreak`,
  `m_iMissCount`, `m_iClaimedDenyCount`, `m_iClaimedMissCount`,
  `m_iNearbyCreepDeathCount`, `m_iCommandsIssued`
- **map objectives** — `m_iCampsStacked`, `m_iCreepsStacked`, `m_iRunePickups`,
  `m_iLotusesTaken`, `m_iWatchersTaken`, `m_iTowerKills`, `m_iRoshanKills`,
  `m_iTormentorKills`, `m_iCourierKills`, `m_iNeutralTokensFound`,
  `m_nCurrentMadstone` / `m_nAcquiredMadstone`
- **vision** — `m_iObserverWardsPlaced`, `m_iSentryWardsPlaced`,
  `m_iWardsPurchased`, `m_iWardsDestroyed`
- **combat** — `m_flHeroDamage`, `m_flTowerDamage`, `m_fHealing`,
  `m_fRegeneratedHealth`, **`m_fStuns`**
- **role and items** — **`m_iStartingPosition`**, `m_iTPScrollsPurchased`,
  `m_iSmokesUsed`, `m_hCourier`, `m_eFSMShop`

### Traps measured in the same run, before anyone built on them

The census exists to find candidates. It also finds corpses, and the corpses are
worth more, because a plausible name on an unmaintained field is how
`buyBackEvents.cost` (0 on all 677 events) reached a spec.

- **`m_iTPScrollsPurchased` does not count TP-scroll purchases.** On match
  8916184791 the combat log records **16 scroll purchases by 8 different
  heroes**, and the counter reads **0 for all ten players**. Whatever it counts,
  it is not that. Anything about TP purchases must come from the `PURCHASE`
  stream, which is measured and shipped (SPEC-0042).
- **`m_iStartingPosition` is 0 for most players** in that match and 2 for one.
  It is a candidate for role detection and it is **not evidence yet**: 0 may be
  "unassigned" rather than "position 0", and a role source that is silent on
  most players fixes nothing. It needs the same treatment `position_est` is
  queued for in Phase B — measured against our own role detection over the
  corpus, not adopted because the name fits.
- **`m_iCampsStacked` reads 0 for every player** in that match. Plausibly true
  (Guardian–Crusader bracket), plausibly dead. One match cannot tell, and a
  detector built on it would not be able to tell either.

The rule these three share: **a counter that agrees with a name is not a
measurement.** Cross-check against a stream we already trust, on a match where
the answer is known, before it enters a spec.

## What this changes

Stated as consequences, each of which is a decision to take rather than a fact
already acted on.

1. **The STRATZ question has an answer.** The replay carries rank
   (`m_iRankTier`), the roster (`m_iPlayerSteamID`), and — per `EVENT-SOURCES`
   and `PLAYBACK_QUERY` — everything the vendor's perishable playback carries,
   including the two things previously thought missing: buybacks
   (`m_flLastBuybackTime`) and runes (the three per-player counters). What
   STRATZ still uniquely holds is IMP, and the Immortal ladder for cohort
   discovery. **History is not a dependency** — the 2,436 cached matches are
   already ours and need no vendor again.
2. **`SKILL-CATALOG` rows marked 🟡 "no source" now have a candidate source**:
   camp stacking (`m_iCampsStacked`), gold management / dying with a full
   pocket (`m_iGoldLostToDeath`, plus `networth` on every DEATH entry), ability
   usage (`ABILITY` entries with `ability_level`), stun duration (`m_fStuns` and
   per-event `stun_duration`, which the catalog records as absent upstream),
   smoke discipline (`m_iSmokesUsed`).
3. **Role detection has a second source.** `report:candidates` skips 203 of
   1,832 reports on `ROLE_UNRESOLVED`, and Phase B queued OpenDota's
   `position_est` as the candidate fix. `m_iStartingPosition` is a SECOND
   candidate, available on any match we can parse — and see the traps above: it
   read 0 for most players on the one match measured, so it is a thing to test
   against `position_est` over the corpus, not a thing to adopt because the
   name fits.
4. **The de-scope of damage analytics was about DASHBOARDS, not about the
   stream.** Dota Plus ships accounting — who dealt how much. `DAMAGE` +
   `MODIFIER_ADD` together answer a different question: what state the player
   was in when the damage landed. Both come from the same events, and only one
   of them is a product Valve already gives away.

## Standing rules for anyone reading this file

- **A name is not a meaning.** Nothing here is decoded. `gold_reason` is an
  enum this repo has not decoded and must not guess (it is not in manta's
  vendored protos — the `npcId` situation again).
- **Availability is not coverage.** Everything here exists only for matches
  whose replay we hold, which dies in under 57 days. The banked corpus is
  unaffected by this document.
- **Re-measure before quoting.** These numbers are one match unless a range is
  given; the field SETS were stable across the sample, the volumes are not.
