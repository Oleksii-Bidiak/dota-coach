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
| `DAMAGE`               |  28,098 | ✅    | attacker, target, `value`, `damage_type` + `damage_category` (both enums **still numbers** — decode attempted and failed, see below), target `health` after, `networth`, `inflictor_name` on 18,608 (the rest are attacks), `is_ultimate_ability`, `at_night_time`                    |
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

### `damage_source_name` is the OWNER, and it is on every entry (2026-08-13)

The `DAMAGE` row above lists «attacker, target» as if the entry named two
sides. It names **three**, and the third is the one this repo spent SPEC-0041,
SPEC-0048 and SPEC-0055 trying to reconstruct from elsewhere:
`damage_source_name`, banked as `damageSource` since SPEC-0045 and read by
nothing until the founder asked how the game itself counts damage.

| entry                                             | `attacker_name`                 | `damage_source_name`          |
| ------------------------------------------------- | ------------------------------- | ----------------------------- |
| a serpent ward hitting a hero (8916184791)        | `npc_dota_shadow_shaman_ward_1` | `npc_dota_hero_shadow_shaman` |
| a hero hitting a hero                             | `npc_dota_hero_axe`             | `npc_dota_hero_axe`           |
| Dark Seer's replica OF Axe hitting a hero (…4844) | `npc_dota_hero_axe`             | `npc_dota_hero_dark_seer`     |

It agrees with the attacker on 96.2% of entries (8916184791) and 99.0%
(8916184844); where it differs, it names the hero on whose behalf the damage
happened. The two serpent-ward rows sum to **2,797 to heroes — the exact figure
SPEC-0048 built an entire join to reach**, here with no join at all.

**Read the third row twice.** An illusion carries the identity of the hero it
copies and the ownership of the hero who made it, and only this field can tell
them apart: Dark Seer's Wall of Replica and Grimstroke's portrait produce
Axe-shaped damage that Valve credits to Dark Seer and Grimstroke. Measured on
8916184844: 4,912 + 2,485 = 7,397 of «Axe» damage sourced elsewhere, which is
exactly the amount by which our own total exceeded Valve's for Axe.

Corpus check (`pnpm probe:damage-source -- --all`, 0 vendor calls): crediting
by this field takes hero rows that land EXACTLY on `m_flHeroDamage` from
**112/160 to 123/160** over the 16 replays on disk, and no match gets worse.

**Shipped by SPEC-0058 (2026-08-13).** The damage view credits by this field
now; the kill-edge join is retired to the probe. Verified by hand: Shadow
Shaman 6,640 = 3,843 own hand + 2,797 through his wards, and on 8916184844 the
four illusion-flip heroes land on Valve's counter exactly — Axe 70,381,
Phantom Lancer 31,429, Dark Seer 43,250, Grimstroke 39,174. The one field
banked beside it, `targetSource`, is still read by nothing; it is named in
SPEC-0058's non-goals so it cannot become a second surprise.

### The two damage enums — decode attempted 2026-08-13, FAILED at the 99% bar

`pnpm probe:damage-enum` (SPEC-0056), 0 vendor calls, over all **192** banked
rows carrying a damage stream — **6,236,597** entries. The bar and the
kill-rule were written into the approved spec before any of these numbers
existed: a value earns a name only at ≥99% agreement with a hard referee, or
it stays a number. **Neither enum earned one.** Both are still printed as
integers everywhere, exactly like `gold_reason`.

What exists at all:

| enum             | distinct values | the big ones                                 | tail                                            |
| ---------------- | --------------: | -------------------------------------------- | ----------------------------------------------- |
| `damageType`     |           **4** | 2 (48.81%), 1 (47.14%), 0 (2.13%), 4 (1.91%) | none                                            |
| `damageCategory` |         **382** | 0 (61.58%), 1 (38.21%)                       | 380 values totalling ~0.21%, largest 597 events |

What the referees said:

| referee                                 | population | `damageType`         | `damageCategory`  |
| --------------------------------------- | ---------: | -------------------- | ----------------- |
| 1 — plain attacks (no inflictor)        |  2,302,225 | 1 at **98.00%** ✗    | 1 at **97.38%** ✗ |
| 2 — the same attacks, but on buildings  |    437,137 | 1 at 99.92%          | 1 at 100.00%      |
| 3 — inside a BKB window (1,673 windows) |     43,029 | no vanish (best 48%) | not applicable    |

Read the last cell exactly: referee 3 is **not a referee for `damageCategory`
at all**, and that is a different answer from «it was run and found nothing».
The BKB desc talks about magic resistance and pure damage — damage TYPES — so
it yields no prediction for a category enum, and a number with no prediction
behind it cannot name anything. The probe still prints the category's
inside/outside split, labelled context.

**Referee 2 clears the bar and still names nothing** (founder decision,
2026-08-13). Its population is a SUBSET of referee 1's, and it is a subset that
happens to exclude precisely the entries that break referee 1 — so a name taken
there would be the flattering half of a pair, not a second opinion. §B.2 in the
spec defines referee 2 as a check on referee 1's value, and referee 1 has no
value to check.

Three things the run settled that no amount of reading could:

- **`spell_generated_attack` is never sent as `false`.** It is present on
  exactly the 3,934,372 entries that carry an inflictor, and absent on every
  other. So «no inflictor» and «not spell-generated» are one condition, not
  two, and absence is the only false this field has.
- **Referee 1's 2% residue is a structure, not noise.** `damageType` 0 is
  41,521 entries, 44.24% of them dealt by ILLUSIONS and led by
  `npc_dota_hero_phantom_lancer` (15,169); `damageType` 4 is 3,537 entries of
  which 3,537 — all of them — are `npc_dota_witch_doctor_death_ward`. Barely
  any of it lands on a building, which is the whole reason referee 2's subset
  looks clean.
- **BKB on 7.41e is 60% magic RESISTANCE, not immunity.** Read from
  `data/mechanics-snapshot.json`, not from memory: _«Grants %spell_reduce%%%
  magic resistance and immunity to reflected and pure damage»_ with
  `spell_reduce = 60`. Per SPEC-0056 §B.3 a resistance form is supporting
  evidence at best and may not name a value — and it did not even reach that:
  `damageType` 2's share RISES inside a window (−44.21% suppression, per-event
  ratio 0.71 rather than the 0.40 a 60% reduction predicts), which is the
  «enemies fight the BKB carrier» confound rather than a mechanic.

The join behind referee 3 is clean, so its silence is a real silence: the
modifier was DISCOVERED from the wire (`modifier_black_king_bar_immune`, via
`modifierAbility = item_black_king_bar`), 1,673 adds paired 1,673 times, zero
open-ended, zero orphans, worst pairing residual 0.000 s, 12,122 s of uptime
across 83 bearers.

**What would move this**, for whoever picks it up: a referee that is not a
subset of «attacks» — an inflictor whose damage type is stated by Valve's own
datafeed, or a patch where BKB's desc yields a vanish. Not a narrower
population: dropping illusions and summons from referee 1 until it clears is
the post-hoc move `analysis-quality.md` bans, and it was declined on 2026-08-13
rather than not thought of.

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

The extractor reads **5 hero keys of ~253**, 4 `PlayerResource` keys of 856
— `m_iRankTier` joined the other three on 2026-08-12 (SPEC-0050) — and, since
2026-08-15, **one key of the ~1,285 on `CDOTA_Data*`**: `m_iGoldLostToDeath`
(SPEC-0067). That one is the first evidence any of this class's counters is
sound: 1,289 of 1,299 banked steps pair with a hero death of the same hero at a
residual of 0.000 s p50, which is a very different standing from
`m_iTPScrollsPurchased` two sections below.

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

**Three shape facts measured by the SPEC-0067 extraction (2026-08-15), because
the next reader of this class will need all three.** The per-player array is
`m_vecDataTeam` and it holds exactly **FIVE** slots — `0000`–`0004`, 91 fields
each — because it is per-TEAM. It is therefore a THIRD array shape in this
replay, after `m_vecPlayerTeamData` (ten, the heroes) and `m_vecPlayerData`
(eleven, the ranks), and any reader needs a team→slot join that neither of the
others does. **That join's direction is now PROVEN rather than assumed** —
Radiant index 0–4 are slots 0–4 — by pairing gold steps against hero deaths at
99.2% where the swapped seating scores 9.4%. And the class prefix is wider than
it looks: `CDOTA_Data` also matches `CDOTA_DataCustomTeam` (8 entities) and
`CDOTA_DataSpectator`, neither of which carries `m_vecDataTeam` at all, and
**none of the four classes carries `m_hOwnerNPC`/`m_hOwnerEntity`**, so taking
them out of the ownership census costs nothing (verified: the audit is
byte-identical at 186,792/188,168).

- **gold by source** — `m_iCreepKillGold`, `m_iHeroKillGold`, `m_iNeutralKillGold`,
  `m_iBountyGold`, `m_iBuildingGold`, `m_iRoshanGold`, `m_iCourierGold`,
  `m_iSharedGold`, `m_iComebackGold`, `m_iWardKillGold`, `m_iCreepDenyGold`,
  `m_iAbilityGold`, `m_iSummonKillGold`, `m_iIncomeGold`, `m_iOtherGold`
- **gold by sink** — `m_iGoldSpentOnItems`, `m_iGoldSpentOnConsumables`,
  `m_iGoldSpentOnSupport`, `m_iGoldSpentOnBuybacks`, **`m_iGoldLostToDeath`
  (EXTRACTED and VALIDATED 2026-08-15, SPEC-0067 — the only one of these read)**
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
  most players fixes nothing. It needs the same treatment `position_est`
  already GOT in SPEC-0064 — measured against our own role detection over the
  corpus, against bars written first, not adopted because the name fits. That
  measurement killed `position_est` on reach, which is what leaves this field
  as the remaining candidate.
- **`m_iCampsStacked` reads 0 for every player** in that match. Plausibly true
  (Guardian–Crusader bracket), plausibly dead. One match cannot tell, and a
  detector built on it would not be able to tell either.

The rule these three share: **a counter that agrees with a name is not a
measurement.** Cross-check against a stream we already trust, on a match where
the answer is known, before it enters a spec.

## Part 3 — the owned-unit census ↔ the combat-log's own names (SPEC-0055 §C)

Measured 2026-08-12 by `pnpm probe:census-exclusion`, 0 vendor calls, over the
**192 banked rows that carry both a damage stream and an `ownedUnits` census**
(the census is on 192 of 192). It holds **44 distinct census classes** against
**155 distinct unattributed combat-log names**.

**This table is EVIDENCE, and nothing may read it as a mapping.** A
hand-written class→name table is the banned source (SPEC-0035) and a
co-occurrence is not an identity — two units that always travel together are
indistinguishable to a co-occurrence, which the traps at the end demonstrate
with real rows rather than with a caution.

### Which classes can name an owner at all

A class that several heroes own INSIDE ONE MATCH cannot say whose unit
something was, however exclusive its name co-occurrence looks. **27 of the 44
are owned by exactly one hero in every match they appear in**; the other 17 are
not, and the top two are the reason SPEC-0055 §B died.

| census class                             | matches | owners in one match | the wire's own label                                             | names an owner? |
| ---------------------------------------- | ------: | ------------------: | ---------------------------------------------------------------- | :-------------- |
| `CDOTA_BaseNPC`                          |     192 |              **10** | —                                                                | no              |
| `CDOTA_NPC_Observer_Ward_TrueSight`      |     192 |              **10** | —                                                                | no              |
| `CDOTA_BaseNPC_Additive`                 |     144 |                   4 | `healing_ward`                                                   | no              |
| `CDOTA_Unit_Poogie`                      |     122 |                   6 | —                                                                | no              |
| `CDOTA_BaseNPC_Creep_Neutral`            |      44 |                   2 | `helm_of_the_dominator_neutral`, `lycan_wolf`, `enchanted_creep` | no              |
| `CDOTA_BaseNPC_ShadowShaman_SerpentWard` |      39 |                   2 | —                                                                | no              |
| `CDOTA_BaseNPC_Creep`                    |      37 |                   3 | `treants`, `necroarcher`, `eidolons`                             | no              |
| `CDOTA_BaseNPC_Invoker_Forged_Spirit`    |      35 |                   2 | `forged_spirits`                                                 | no              |
| `CDOTA_Wisp_Spirit`                      |      35 |                   2 | —                                                                | no              |
| `CDOTA_NPC_WitchDoctor_Ward`             |      29 |                   2 | —                                                                | no              |
| `CDOTA_Unit_Roshans_Banner`              |      26 |                   2 | —                                                                | no              |
| `CDOTA_Unit_Undying_Tombstone`           |      25 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_Undying_Zombie`              |      25 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_ZeusCloud`                   |      23 |                   1 | `zeus_cloud`                                                     | **yes**         |
| `CDOTA_Unit_Underlord_Portal`            |      22 |                   1 | —                                                                | **yes**         |
| `CDOTA_BaseNPC_Creep_Lane`               |      20 |                   1 | `helm_of_the_dominator_neutral`, `enchanted_creep`               | **yes**         |
| `CDOTA_NPC_TechiesMines`                 |      20 |                   1 | `techies_remotemines`                                            | **yes**         |
| `CDOTA_BaseNPC_Venomancer_PlagueWard`    |      17 |                   2 | `plaguewards`                                                    | no              |
| `CDOTA_PhantomAssassin_Gravestone`       |      17 |                   1 | —                                                                | **yes**         |
| `CDOTA_NPC_Lich_Ice_Spire`               |      16 |                   1 | —                                                                | **yes**         |
| `CDOTA_BaseNPC_Warlock_Golem`            |      12 |                   2 | `golem`                                                          | no              |
| `CDOTA_DarkWillow_Creature`              |      12 |                   2 | —                                                                | no              |
| `CODTA_Unit_Warlock_Imp`                 |      12 |                   1 | —                                                                | **yes**         |
| `CDOTA_BaseNPC_Clinkz_Skeleton_Army`     |      10 |                   2 | —                                                                | no              |
| `CDOTA_Unit_LoopingSound`                |       9 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_IngisFatuus`                 |       8 |                   1 | —                                                                | **yes**         |
| `CDOTA_BaseNPC_Largo_Frogling`           |       7 |                   1 | —                                                                | **yes**         |
| `CDOTA_BaseNPC_Tinker_Turret`            |       7 |                   1 | `tinkerturrets`                                                  | **yes**         |
| `CDOTA_Unit_Tidehunter_Anchor`           |       7 |                   2 | —                                                                | no              |
| `CDOTA_NPC_Techies_Minefield_Sign`       |       6 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_Earth_Spirit_Stone`          |       6 |                   1 | —                                                                | **yes**         |
| `CDOTA_BaseNPC_Creep_Siege`              |       5 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_TemplarAssassin_PsionicTrap` |       4 |                   2 | —                                                                | no              |
| `CDOTA_NPC_Treant_EyesInTheForest`       |       3 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_VisageFamiliar`              |       3 |                   1 | `visage_familiars`                                               | **yes**         |
| `CDOTA_Unit_Brewmaster_PrimalEarth`      |       2 |                   1 | `brewmaster_earth`                                               | **yes**         |
| `CDOTA_Unit_Brewmaster_PrimalFire`       |       2 |                   1 | `brewmaster_fire`                                                | **yes**         |
| `CDOTA_Unit_Brewmaster_PrimalStorm`      |       2 |                   1 | `brewmaster_storm`                                               | **yes**         |
| `CDOTA_Unit_Broodmother_Spiderling`      |       2 |                   1 | `spiderling`                                                     | **yes**         |
| `CDOTA_Unit_Broodmother_Web`             |       2 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_Elder_Titan_AncestralSpirit` |       2 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_Side_Gunner`                 |       2 |                   1 | —                                                                | **yes**         |
| `CDOTA_Unit_SpiritBear`                  |       2 |                   1 | `spirit_bear`                                                    | **yes**         |
| `CDOTA_Muerta_Revenant`                  |       1 |                   1 | —                                                                | **yes**         |

Three things in that table are worth reading twice:

- **`CDOTA_BaseNPC` and `CDOTA_NPC_Observer_Ward_TrueSight` are in every match
  under ten owners each.** Every hero owns something in every game, so «which
  heroes does the census propose» answers «all of them» — the fact that killed
  the SPEC-0055 §B exclusion, and it is a property of the CENSUS, visible here
  without any replay on disk.
- **`CODTA_Unit_Warlock_Imp` is Valve's own typo**, on the wire, in 12 matches.
  It is copied verbatim: this file records what the wire says.
- **The label is the only thing separating a generic class**, and it earns its
  place — `CDOTA_BaseNPC_Creep_Neutral` carries `helm_of_the_dominator_neutral`,
  `lycan_wolf` and `enchanted_creep` under one class name.

### The evidence — pairs where the name never appears without the class

72 pairs qualify over single-owner classes. The strongest ones — where the
implication holds BOTH ways in every match — are the ones a future branch would
start from:

| census class                        | owner                 | combat-log name                      | matches |
| ----------------------------------- | --------------------- | ------------------------------------ | ------: |
| `CDOTA_Unit_Undying_Zombie`         | Undying (85)          | `npc_dota_unit_undying_zombie`       |      25 |
| `CDOTA_Unit_Undying_Zombie`         | Undying (85)          | `npc_dota_unit_undying_zombie_torso` |      25 |
| `CDOTA_Unit_ZeusCloud`              | Zeus (22)             | `npc_dota_zeus_cloud`                |      23 |
| `CDOTA_Unit_Underlord_Portal`       | Underlord (108)       | `npc_dota_unit_underlord_portal`     |      22 |
| `CDOTA_NPC_TechiesMines`            | Techies (105)         | `npc_dota_techies_land_mine`         |      20 |
| `CODTA_Unit_Warlock_Imp`            | Warlock (37)          | `npc_dota_warlock_minor_imp`         |      12 |
| `CDOTA_NPC_Treant_EyesInTheForest`  | Treant Protector (83) | `npc_dota_treant_eyes`               |       3 |
| `CDOTA_Unit_VisageFamiliar`         | Visage (92)           | `npc_dota_visage_familiar1`          |       3 |
| `CDOTA_Unit_VisageFamiliar`         | Visage (92)           | `npc_dota_visage_familiar2`          |       3 |
| `CDOTA_Unit_Broodmother_Spiderling` | Broodmother (61)      | `npc_dota_broodmother_spiderling`    |       2 |
| `CDOTA_Unit_SpiritBear`             | Lone Druid (80)       | `npc_dota_lone_druid_bear1`          |       2 |

**And the traps in the same table, which is why it stays evidence.**
`CODTA_Unit_Warlock_Imp` is equally «exclusive» with `npc_dota_warlock_golem`
— the imp class and the golem name co-occur perfectly, and they are different
units. `CDOTA_Unit_Undying_Tombstone` is «exclusive» with `npc_dota_centaur_cart`
on one match. Co-occurrence measures what shared a game, not what shared an
identity, and the count column is the only defence: a pair seen in one match is
noise, and the probe prints both counts so nobody has to take that on trust.

### The teaching material — Chen, Enchantress, Doom

The heroes the founder named are **present but thin**, and this is the corpus
speaking, not the game:

| hero             | matches with a census row | ids                                                                                            |
| ---------------- | ------------------------: | ---------------------------------------------------------------------------------------------- |
| Chen (66)        |                   2 / 192 | 8941414629, 8941414438                                                                         |
| Enchantress (58) |                   2 / 192 | 8941413979, 8941414592                                                                         |
| Doom (69)        |                   8 / 192 | 8941414363, 8941413859, 8941413911, 8941414668, 8941414585, 8941414219, 8941414242, 8941414217 |

All three own `CDOTA_BaseNPC_Creep_Neutral` — the dominated-creep class, whose
labels (`helm_of_the_dominator_neutral`, `enchanted_creep`) are the wire's own
words for what these heroes do.

**The neutral roster the damage stream actually names**, which is the list a
Chen or Doom player has to know by sight — 45 names, every one of them read off
banked matches rather than typed from memory. Present in all or nearly all 192:

`forest_troll_berserker` · `forest_troll_high_priest` · `satyr_trickster` ·
`satyr_soulstealer` · `satyr_hellcaller` · `centaur_outrunner` ·
`centaur_khan` · `mud_golem` · `mud_golem_split` · `rock_golem` ·
`granite_golem` · `frostbitten_golem` · `wildkin` · `enraged_wildkin` ·
`warpine_raider` · `ogre_magi` · `ogre_mauler` · `alpha_wolf` · `giant_wolf` ·
`gnoll_assassin` · `kobold` · `kobold_taskmaster` · `kobold_tunneler` ·
`dark_troll` · `dark_troll_warlord` · `harpy_scout` · `harpy_storm` · `ghost` ·
`fel_beast` · `polar_furbolg_ursa_warrior` · `polar_furbolg_champion` ·
`ice_shaman` · `prowler_acolyte` · `prowler_shaman` · `black_drake` ·
`black_dragon` · `small_thunder_lizard` · `big_thunder_lizard` · `froglet` ·
`froglet_mage` · `grown_frog` · `grown_frog_mage` · `ancient_frog` ·
`ancient_frog_mage` · `tadpole` (128 matches — the only one below 176).

Each carries hero-damage volume in the stream (`centaur_khan` 15,027 events,
`mud_golem_split` 18,866, `satyr_soulstealer` 13,359), so «which neutral hurt
you» is answerable from banked data today. **Whose neutral it was is not** —
that is the edge SPEC-0055 §B failed to build.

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
3. **Role detection has a second source — and the FIRST candidate has now been
   measured and killed.** `report:candidates` skips 203 reports on
   `ROLE_UNRESOLVED`. OpenDota's `position_est` was the queued candidate;
   **SPEC-0064 ran it on 2026-08-13 and its bars killed it**: 97.1% agreement
   where the source speaks, but reach of only 9.9%, because `has_parsed` is
   false on 184 of the 203 — a vendor is silent about a match because nobody
   parsed it, and both vendors are silent about the same matches.
   `m_iStartingPosition` is therefore the **remaining** candidate, available on
   any match we can parse — and see the traps above: it read 0 for most players
   on the one match measured, so it is a thing to measure, not a thing to adopt
   because the name fits. With 16 replays on disk it could only ever REFEREE
   the 203, never resolve them (SPEC-0064 non-goal 4).
4. **The de-scope of damage analytics was about DASHBOARDS, not about the
   stream.** Dota Plus ships accounting — who dealt how much. `DAMAGE` +
   `MODIFIER_ADD` together answer a different question: what state the player
   was in when the damage landed. Both come from the same events, and only one
   of them is a product Valve already gives away.

## Standing rules for anyone reading this file

- **A name is not a meaning.** Nothing here is decoded. `gold_reason` is an
  enum this repo has not decoded and must not guess (it is not in manta's
  vendored protos — the `npcId` situation again). The two damage enums were
  the first to be put to a measured decode (SPEC-0056, 2026-08-13) and they
  came back opaque as well — which is what this rule looks like when it is
  actually exercised, rather than merely stated.
- **Availability is not coverage.** Everything here exists only for matches
  whose replay we hold, which dies in under 57 days. The banked corpus is
  unaffected by this document.
- **Re-measure before quoting.** These numbers are one match unless a range is
  given; the field SETS were stable across the sample, the volumes are not.
