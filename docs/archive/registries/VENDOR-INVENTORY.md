> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# What the vendors actually return — and what we read

_Censused 2026-08-11 with a handful of free, sequential calls (counts stated
per section). Sibling of `REPLAY-INVENTORY.md`: that file censused the `.dem`,
this one censuses every vendor feed we call. `EVENT-SOURCES.md` stays the
inventory of what is BANKED; the gap between available and banked is the point
of all three._

## Why this exists

Our zod schemas at the boundary STRIP every key they do not name. That is the
correct safety design and it has a cost nobody priced: a discarded field is not
logged, not counted and not visible anywhere in our own code, so **«we do not
have X» is indistinguishable from «we never asked for X»**. The replay got its
census; no vendor feed ever had one.

The proof it pays, measured the day before this file was written: `name_loc`
sat in the same JSON object we have been parsing for months, one field away
from the `desc_loc` we DO read — while a spec declared no verified display-name
source existed (SPEC-0046 §B.2, corrected the same day).

## Method, stated once

- **REST feeds (Valve datafeed, OpenDota):** one raw payload per endpoint,
  captured BEFORE zod. Every field listed with a dotted path, a short sample
  and the mark **READ** (named in a zod schema / consumed in our client) or
  «—» (arrives and is stripped).
- **GraphQL (STRATZ):** the response mirrors the selection, so a «raw payload»
  cannot show what we never asked for. The census unit is therefore the SCHEMA
  TYPE against our SELECTION, per query — the ADR-0012 precedent
  («MatchPlayerStatsType has 37 fields, we select 3») applied to every type we
  touch.
- **The GC salt route:** documented from code, deliberately NOT called — the
  12/day cap is insurance, and a census is not worth spending it.
- **Nothing is interpreted.** A name is not a meaning (`REPLAY-INVENTORY`
  standing rule). Fields that LOOK like answers to open questions are listed
  separately in Part 5, marked unverified, and each becomes a backlog line —
  never a claim in this file.

One sample payload is one payload: field SETS are what this file asserts;
values vary per match/item/hero and are samples, not statements.

## Part 1 — Valve datafeed (REST)

Six endpoints, all under `https://www.dota2.com/datafeed`. Censused with 6
sequential calls (2 + 4), raw JSON captured before zod. READ = named in
`abilitySchema`/`specialValueSchema`/`patchListSchema`/`patchNotesSchema` or
otherwise consumed in `packages/dota-client/src/valve/client.ts`.

| endpoint                        | leaf fields | read |
| ------------------------------- | ----------: | ---: |
| `itemdata?language=&item_id=`   |          51 |   15 |
| `herodata?language=&hero_id=`   |         135 |   15 |
| `patchnoteslist?language=`      |           6 |    2 |
| `patchnotes?version=&language=` |          30 |    7 |
| `herolist?language=`            |           6 |    1 |
| `itemlist?language=`            |          10 |    1 |

### `itemdata?language=english&item_id=1` — 51 leaf fields, we read 15

_Seven of those fifteen were flipped from «—» to READ by SPEC-0047
(2026-08-11): `name_loc`, `cooldowns`, `mana_costs`, `gold_costs`,
`health_costs`, `item_cost`, `item_initial_charges`. They were the census's
own headline find and they were banked within a day of being written down —
which is the argument for this file._

| field path                                                   | sample                                     | read? |
| ------------------------------------------------------------ | ------------------------------------------ | ----- |
| `result.data.items[].id`                                     | `1`                                        | READ  |
| `result.data.items[].name`                                   | `"item_blink"`                             | READ  |
| `result.data.items[].name_loc`                               | `"Blink Dagger"`                           | READ  |
| `result.data.items[].desc_loc`                               | `"<h1>Active: Blink</h1> Teleport…"`       | READ  |
| `result.data.items[].lore_loc`                               | `"The fabled dagger used by the fastest…"` | —     |
| `result.data.items[].notes_loc[]`                            | array of 1 string                          | —     |
| `result.data.items[].shard_loc`                              | `""`                                       | —     |
| `result.data.items[].scepter_loc`                            | `""`                                       | —     |
| `result.data.items[].facets_loc`                             | `[]`                                       | —     |
| `result.data.items[].type`                                   | `0`                                        | —     |
| `result.data.items[].behavior`                               | `"274878432272"`                           | READ  |
| `result.data.items[].target_team`                            | `0`                                        | —     |
| `result.data.items[].target_type`                            | `0`                                        | —     |
| `result.data.items[].flags`                                  | `0`                                        | —     |
| `result.data.items[].damage`                                 | `0`                                        | —     |
| `result.data.items[].immunity`                               | `0`                                        | READ  |
| `result.data.items[].dispellable`                            | `0`                                        | READ  |
| `result.data.items[].max_level`                              | `0`                                        | —     |
| `result.data.items[].cast_ranges[]`                          | `[1200]`                                   | —     |
| `result.data.items[].cast_points[]`                          | `[0]`                                      | —     |
| `result.data.items[].channel_times[]`                        | `[0]`                                      | —     |
| `result.data.items[].cooldowns[]`                            | `[15]`                                     | READ  |
| `result.data.items[].durations[]`                            | `[0]`                                      | —     |
| `result.data.items[].damages[]`                              | `[0,0,0,0]`                                | —     |
| `result.data.items[].mana_costs[]`                           | `[0]`                                      | READ  |
| `result.data.items[].gold_costs`                             | `[]`                                       | READ  |
| `result.data.items[].health_costs`                           | `[]`                                       | READ  |
| `result.data.items[].special_values[].name`                  | `"blink_range"`                            | READ  |
| `result.data.items[].special_values[].values_float[]`        | `[1200]`                                   | READ  |
| `result.data.items[].special_values[].is_percentage`         | `false`                                    | —     |
| `result.data.items[].special_values[].heading_loc`           | `""`                                       | —     |
| `result.data.items[].special_values[].bonuses`               | `[]`                                       | —     |
| `result.data.items[].special_values[].values_shard`          | `[]`                                       | —     |
| `result.data.items[].special_values[].values_scepter`        | `[]`                                       | —     |
| `result.data.items[].special_values[].facet_bonus.name`      | `""`                                       | —     |
| `result.data.items[].special_values[].facet_bonus.values`    | `[]`                                       | —     |
| `result.data.items[].special_values[].facet_bonus.operation` | `0`                                        | —     |
| `result.data.items[].special_values[].required_facet`        | `""`                                       | —     |
| `result.data.items[].is_item`                                | `true`                                     | —     |
| `result.data.items[].ability_has_scepter`                    | `false`                                    | —     |
| `result.data.items[].ability_has_shard`                      | `false`                                    | —     |
| `result.data.items[].ability_is_granted_by_scepter`          | `false`                                    | —     |
| `result.data.items[].ability_is_granted_by_shard`            | `false`                                    | —     |
| `result.data.items[].ability_is_innate`                      | `false`                                    | —     |
| `result.data.items[].item_cost`                              | `2250`                                     | READ  |
| `result.data.items[].item_initial_charges`                   | `0`                                        | READ  |
| `result.data.items[].item_neutral_tier`                      | `4294967295`                               | —     |
| `result.data.items[].item_stock_max`                         | `0`                                        | —     |
| `result.data.items[].item_stock_time`                        | `0`                                        | —     |
| `result.data.items[].item_quality`                           | `1`                                        | —     |
| `result.status`                                              | `1`                                        | —     |

### `herodata?language=english&hero_id=1` — 135 leaf fields, we read 15

The hero-level block — **every row unread**:

| field path                               | sample                        | read? |
| ---------------------------------------- | ----------------------------- | ----- |
| `result.data.heroes[].id`                | `1`                           | —     |
| `result.data.heroes[].name`              | `"npc_dota_hero_antimage"`    | —     |
| `result.data.heroes[].order_id`          | `1`                           | —     |
| `result.data.heroes[].name_loc`          | `"Anti-Mage"`                 | —     |
| `result.data.heroes[].bio_loc`           | `"The monks of Turstarkuri…"` | —     |
| `result.data.heroes[].hype_loc`          | `"Should Anti-Mage have…"`    | —     |
| `result.data.heroes[].npe_desc_loc`      | `"Slashes his foes with…"`    | —     |
| `result.data.heroes[].facets`            | `[]`                          | —     |
| `result.data.heroes[].str_base`          | `21`                          | —     |
| `result.data.heroes[].str_gain`          | `1.6`                         | —     |
| `result.data.heroes[].agi_base`          | `25`                          | —     |
| `result.data.heroes[].agi_gain`          | `2.8`                         | —     |
| `result.data.heroes[].int_base`          | `12`                          | —     |
| `result.data.heroes[].int_gain`          | `1.8`                         | —     |
| `result.data.heroes[].primary_attr`      | `1`                           | —     |
| `result.data.heroes[].complexity`        | `1`                           | —     |
| `result.data.heroes[].attack_capability` | `1`                           | —     |
| `result.data.heroes[].role_levels[]`     | array of 9 numbers            | —     |
| `result.data.heroes[].damage_min`        | `54`                          | —     |
| `result.data.heroes[].damage_max`        | `58`                          | —     |
| `result.data.heroes[].attack_rate`       | `1.4`                         | —     |
| `result.data.heroes[].attack_range`      | `150`                         | —     |
| `result.data.heroes[].projectile_speed`  | `0`                           | —     |
| `result.data.heroes[].armor`             | `6.166667`                    | —     |
| `result.data.heroes[].magic_resistance`  | `25`                          | —     |
| `result.data.heroes[].movement_speed`    | `315`                         | —     |
| `result.data.heroes[].turn_rate`         | `0.6`                         | —     |
| `result.data.heroes[].sight_range_day`   | `1800`                        | —     |
| `result.data.heroes[].sight_range_night` | `800`                         | —     |
| `result.data.heroes[].max_health`        | `582`                         | —     |
| `result.data.heroes[].health_regen`      | `3.6000001`                   | —     |
| `result.data.heroes[].max_mana`          | `219`                         | —     |
| `result.data.heroes[].mana_regen`        | `0.6`                         | —     |
| `result.data.heroes[].facet_abilities`   | `[]`                          | —     |

`abilities[]` (5 elements), `talents[]` (8) and itemdata's `items[]` carry the
**identical 40-key element shape** censused in the itemdata table above
(including `item_cost`/`item_quality` on abilities and `ability_has_scepter`
on items; `is_item` distinguishes them). Per-array READ marks:

- `abilities[]`: `id`, `name`, `name_loc`, `desc_loc`, `behavior`, `immunity`,
  `dispellable`, `cooldowns`, `mana_costs`, `gold_costs`, `health_costs`,
  `item_cost`, `item_initial_charges`, `special_values[].name`,
  `special_values[].values_float[]` — the same 15 as itemdata, since one zod
  schema serves both feeds. `name_loc` here is `"Mana Break"`; SPEC-0047 banks
  it, and hero abilities are 734/734 named.
- `talents[]`: **zero fields read** — `parseAbilities` consumes only the
  `abilities` container. `name_loc` sample: `"+{s:value} Health Regen"`.

### `patchnoteslist?language=english` — 117 rows, 6 leaf fields, we read 2

| field path                       | sample                            | read? |
| -------------------------------- | --------------------------------- | ----- |
| `patches[].patch_number`         | `"7.08"`                          | READ  |
| `patches[].patch_name`           | `"7.08"`                          | —     |
| `patches[].patch_timestamp`      | `1517472000`                      | READ  |
| `patches[].patch_website`        | `"720"` — present on 6 of 117     | —     |
| `patches[].patch_website_anchor` | `"General"` — present on 4 of 117 | —     |
| `success`                        | `true`                            | —     |

### `patchnotes?version=7.41e&language=english` — 30 leaf fields, we read 7

Top level: `patch_number` READ, `patch_name` —, `patch_timestamp` READ,
`general_notes` (2) READ, `items` (26) READ, `neutral_items` (8) —,
`heroes` (57) READ, `success` —.

| field path                                      | sample                                         | read?                    |
| ----------------------------------------------- | ---------------------------------------------- | ------------------------ |
| `general_notes[].title`                         | `"Twin Gates"`                                 | —                        |
| `general_notes[].generic[].indent_level`        | `1`                                            | —                        |
| `general_notes[].generic[].note`                | `"Channeling the Twin Gate can now be…"`       | READ                     |
| `items[].ability_id`                            | `208`                                          | READ (filtered to `> 0`) |
| `items[].postfix_lines`                         | `1` — present on 17 of 26                      | —                        |
| `items[].ability_notes[].indent_level`          | `1`                                            | —                        |
| `items[].ability_notes[].note`                  | `"Strength bonus increased from +26 to +30"`   | —                        |
| `neutral_items[].ability_id`                    | `-1` (alongside real ids)                      | —                        |
| `neutral_items[].title`                         | `"Artifacts"` — 2 of 8                         | —                        |
| `neutral_items[].is_general_note`               | `true` — 2 of 8                                | —                        |
| `neutral_items[].ability_notes[].note`          | `"Forage time decreased from 1s to 0.75s"`     | —                        |
| `neutral_items[].ability_notes[].hide_dot`      | `true` — 3 of 11                               | —                        |
| `neutral_items[].ability_notes[].info`          | `"From 39 to 26 with Dormant Curio"` — 2 of 11 | —                        |
| `heroes[].hero_id`                              | `2`                                            | —                        |
| `heroes[].hero_notes[].note`                    | `"Base Agility decreased from 20 to 18"`       | —                        |
| `heroes[].hero_notes[].icon`                    | `"agility"` (on all 22)                        | —                        |
| `heroes[].abilities[].ability_id`               | `5008`                                         | READ                     |
| `heroes[].abilities[].ability_notes[].note`     | `"Damage per second decreased from…"`          | —                        |
| `heroes[].abilities[].ability_notes[].aghanims` | `"scepter"` — 6 of 77                          | —                        |
| `heroes[].talent_notes[].note`                  | `"Level 25 Talent Shadowraze…"`                | —                        |

### `herolist?language=english` — 127 rows, 6 leaf fields, we read 1

| field path                              | sample                     | read? |
| --------------------------------------- | -------------------------- | ----- |
| `result.data.heroes[].id`               | `1`                        | READ  |
| `result.data.heroes[].name`             | `"npc_dota_hero_antimage"` | —     |
| `result.data.heroes[].name_loc`         | `"Anti-Mage"`              | —     |
| `result.data.heroes[].name_english_loc` | `"Anti-Mage"`              | —     |
| `result.data.heroes[].primary_attr`     | `1`                        | —     |
| `result.data.heroes[].complexity`       | `1`                        | —     |

### `itemlist?language=english` — 544 rows, 10 leaf fields, we read 1

| field path                                           | sample                                                                                | read? |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- | ----- |
| `result.data.itemabilities[].id`                     | `1`                                                                                   | READ  |
| `result.data.itemabilities[].name`                   | `"item_blink"`                                                                        | —     |
| `result.data.itemabilities[].name_loc`               | `"Blink Dagger"`                                                                      | —     |
| `result.data.itemabilities[].name_english_loc`       | `"Blink Dagger"`                                                                      | —     |
| `result.data.itemabilities[].neutral_item_tier`      | `-1` (values −1..4)                                                                   | —     |
| `result.data.itemabilities[].is_pregame_suggested`   | `false`                                                                               | —     |
| `result.data.itemabilities[].is_earlygame_suggested` | `false`                                                                               | —     |
| `result.data.itemabilities[].is_lategame_suggested`  | `true`                                                                                | —     |
| `result.data.itemabilities[].is_innate`              | `false`                                                                               | —     |
| `result.data.itemabilities[].recipes[].items[]`      | `[1,58]` — recipes non-empty on 125 of 544 rows, 133 recipe objects, sole key `items` | —     |

### Mechanical notes (Valve)

- `behavior` arrives as a STRING on both itemdata and herodata in these
  payloads; `immunity`/`dispellable` as numbers. The `numeric` coercion in
  `client.ts:70` accepts both; its comment claims hero-feed values arrive as
  numbers — the observed hero payload says string.
- Wrapper shapes differ: `herodata`/`itemdata` = `result.data` + `result.status: 1`;
  `herolist`/`itemlist` = `result.data` with NO `status`; `patchnoteslist`/`patchnotes`
  = top-level keys + `success: true`.
- `soleArray` keys observed: `heroes` (herolist, herodata), `itemabilities`
  (itemlist), `items` (itemdata). The comment at `client.ts:129` naming
  `itemabilities` matches itemlist, not itemdata; `soleArray` does not depend
  on the key name.
- `patchnoteslist` orders oldest→newest; the last element carried the maximum
  `patch_timestamp` (7.41e).
- On 7.41e, 0 of 26 `items[].ability_id` are ≤ 0, so the code's `> 0` filter
  removed nothing on this payload; `neutral_items` (unread) does contain `-1`.
- Empty-in-sample arrays whose element shape is therefore not censused:
  `facets`, `facet_abilities` (hero), `gold_costs`, `health_costs`,
  `facets_loc` (item), `special_values[].bonuses/values_shard/values_scepter`,
  `facet_bonus.values`.
- Raw captures + scripts live in the session scratchpad, not the repo.

## Part 2 — OpenDota (REST)

Base `https://api.opendota.com/api`. We call three endpoints; censused with 4
sequential GET calls across two samples — an UNPARSED match (8916184791,
`od_data.has_parsed: false`) and a PARSED one (8940713181, `has_parsed: true`)
— because the parsed payload is a strict superset in both diffs. READ = named
in `publicMatchRowSchema`/`replayFactsSchema` or consumed in
`packages/dota-client/src/opendota/client.ts`. `POST /request/{matchId}` was
NOT called (it queues a parse / mints a salt); documented from code+tests.

| payload                                    |                 leaf fields | read |
| ------------------------------------------ | --------------------------: | ---: |
| `/publicMatches` element                   |                          12 |    6 |
| `/matches/{id}` top level (unparsed)       |                          39 |    4 |
| `/matches/{id}` `players[0]` (unparsed)    |                          82 |    0 |
| `/matches/{id}` top level (parsed, NEW)    |                         +13 |    0 |
| `/matches/{id}` `players[0]` (parsed, NEW) | +83 keys (205 leaves total) |    0 |
| `POST /request` response                   |                           2 |    0 |

### `GET /publicMatches` — 12 fields per element, we read 6

| field            | sample       | read?                           |
| ---------------- | ------------ | ------------------------------- |
| `match_id`       | `8940746042` | READ                            |
| `match_seq_num`  | `7515803537` | —                               |
| `radiant_win`    | `false`      | —                               |
| `start_time`     | `1786465627` | READ                            |
| `duration`       | `0`          | READ                            |
| `lobby_type`     | `4`          | READ                            |
| `game_mode`      | `1`          | READ                            |
| `avg_rank_tier`  | `12`         | READ (`null` → `0` client-side) |
| `num_rank_tier`  | `1`          | —                               |
| `cluster`        | `213`        | —                               |
| `radiant_team[]` | 5 numbers    | —                               |
| `dire_team[]`    | 5 numbers    | —                               |

Query params our code writes: `min_rank`, `max_rank`, `less_than_match_id`.
Mechanical: 100 rows, identical key set on all 100; `duration === 0` on 26 of
100 rows.

### `GET /matches/{id}` — top level, we read 4 of 39 leaves

READ: `replay_salt`, `cluster`, `replay_url`, `od_data.has_gcdata`. Unread:
`match_id, players (stripped whole), series_id, series_type, radiant_win,
duration, pre_game_duration, start_time, match_seq_num,
tower_status_radiant/dire, barracks_status_radiant/dire, first_blood_time,
lobby_type, human_players, leagueid, game_mode, flags, engine, radiant_score,
dire_score, picks_bans[] (is_pick/hero_id/team/order), od_data.has_api,
od_data.has_parsed, od_data.has_archive, metadata, patch, region`.

Parsed matches add 13 top-level fields, all unread: `version`,
`teamfights[]` (start/end/last_death/deaths + per-player
deaths_pos/ability_uses/ability_targets/item_uses/killed/deaths/buybacks/
damage/healing/gold_delta/xp_delta/xp_start/xp_end), `pauses[]`,
`objectives[]` (time/type/key/slot/player_slot/unit), `chat[]`,
`radiant_gold_adv[]` (per-minute numbers), `radiant_xp_adv[]`, `cosmetics`,
`draft_timings[]`, `all_word_counts`, `my_word_counts`, `comeback`, `stomp`.

### `GET /matches/{id}` — `players[]`, we read 0 of 82 (unparsed) / 0 of 205 (parsed)

Unparsed shape (82 leaves, every one stripped by `replayFactsSchema`):
`account_id, player_slot, party_id, permanent_buffs[]
(permanent_buff/stack_count/grant_time), party_size, team_number, team_slot,
hero_id, hero_variant, item_0…item_5, backpack_0…backpack_2, item_neutral,
item_neutral2, kills, deaths, assists, leaver_status, last_hits, denies,
gold_per_min, xp_per_min, level, net_worth, aghanims_scepter, aghanims_shard,
moonshard, hero_damage, tower_damage, hero_healing, gold, gold_spent,
ability_upgrades_arr[], personaname, name, last_login, rank_tier,
computed_mmr, is_subscriber, radiant_win, start_time, duration, cluster,
lobby_type, game_mode, is_contributor, patch, region, isRadiant, win, lose,
total_gold, total_xp, kills_per_min, kda, abandons, benchmarks.{gold_per_min,
xp_per_min, kills_per_min, deaths_per_min, assists_per_min,
last_hits_per_min, denies_per_min, hero_damage_per_min,
hero_healing_per_min, tower_damage}.{raw,pct}`.

Parsed matches add **83 player keys**, all unread — the full list, samples in
the census record:
`obs_placed, sen_placed, creeps_stacked, camps_stacked, rune_pickups,
firstblood_claimed, teamfight_participation, towers_killed, roshans_killed,
observers_placed, stuns (24.266527), max_hero_hit{…}, times[], gold_t[],
lh_t[], dn_t[], xp_t[], obs_log[] (time/key/x/y/z/entityleft/ehandle),
sen_log[], obs_left_log[] (+attackername), sen_left_log[], purchase_log[]
({"time":-50,"key":"quelling_blade"}), kills_log[], buyback_log[],
runes_log[], connection_log[], lane_pos{…}, obs{…}, sen{…}, actions{…},
pings, purchase{…}, gold_reasons{…}, xp_reasons{…}, killed{…}, item_uses
({"tpscroll": 7}), ability_uses{…}, ability_targets{…}, damage_targets{…},
hero_hits{…}, damage{…}, damage_taken{…}, damage_inflictor{…}, runes{…},
killed_by{…}, kill_streaks{…}, multi_kills{…}, life_state{…}, healing{…},
damage_inflictor_received{…}, randomed, pred_vict, neutral_tokens_log[],
neutral_item_history[] (item_neutral/time/item_neutral_enhancement),
neutral_kills, tower_kills, courier_kills, lane_kills, hero_kills,
observer_kills, sentry_kills, roshan_kills, necronomicon_kills,
ancient_kills, buyback_count, observer_uses, sentry_uses, lane_efficiency,
lane_efficiency_pct, lane (2), lane_role (2), is_roaming (false),
purchase_time{…}, first_purchase_time{…} ({"quelling_blade": -50}),
item_win{…}, item_usage{…}, actions_per_min, life_state_dead, cosmetics[],
position_est (2), purchase_tpscroll (absent on 2/10 players),
purchase_ward_observer (absent 6/10), purchase_ward_sentry (absent 5/10)`.

### `GET /parsedMatches` — 1 field per element, not called by our code

`match_id` only. (Censused because it is the cheap index of the parsed shape;
`client.ts` never calls it.)

### `POST /request/{matchId}` — from code, NOT called

Request: POST with `accept: application/json`, no body. Response fixture:
`{ "job": { "jobId": 7 } }`; the code consumes only `response.ok` — the body,
including the job id, is deliberately unparsed (`client.ts:189-198`).
**Mechanical note, stated because it links two things this repo treats
separately:** this endpoint both mints the salt AND queues an OpenDota parse
of the same match — it is the call our acquisition route already makes.

### Mechanical notes (OpenDota)

- In this sample pair both diffs are strict supersets: nothing in the
  unparsed payload is absent from the parsed one.
- `players[].name` and `last_login` were `null` for all 10 players in the
  unparsed sample; `kills_per_min` absent on the one player with 0 kills.
- `damage_targets`, `hero_hits`, `damage_inflictor`,
  `damage_inflictor_received` each contain the literal string key `"null"`.
- `obs_log`/`sen_log`/`obs`/`sen` empty on players[0], non-empty on a support
  slot — samples taken from the non-empty player, as the census rules allow.
- Client-side value handling (code facts): `avg_rank_tier: null` → `0`;
  `replay_salt`/`cluster` ≤ 0 → `undefined`; `replay_url: null` → `undefined`;
  `od_data` absent → `hasGcData: undefined`.

## Part 3 — STRATZ (GraphQL): schema vs selection

_Live introspection against the schema root, 5 aliased `__type` calls
(reusing the `probe-stratz-stats.ts` pattern). Every type below was reached.
selected? is read strictly off `queries.ts`. No local schema dump exists in
the repo — this section is the record._

Two type-name traps, stated before the tables so nobody joins by analogy:

- `MatchType.playbackData` resolves to `MatchPlaybackDataType` (match-wide,
  never selected by us). `MatchPlayerType.playbackData` resolves to the
  DIFFERENT `MatchPlayerPlaybackDataType` (25 fields) — the one
  `PLAYBACK_QUERY` uses.
- `MATCH_FOR_REPORT_QUERY`'s `stats.itemPurchases` uses
  `MatchPlayerItemPurchaseEventType`; `PLAYBACK_QUERY`'s
  `playbackData.purchaseEvents` uses the distinct `ItemPurchaseType` — same
  two field names, different GraphQL types.

### Selection counts, the headline of this part

| type (query)                                  | fields | we select |
| --------------------------------------------- | -----: | --------: |
| `PlayerType` (recent/history)                 |     27 |         1 |
| `MatchType` (recent)                          |     56 |         5 |
| `MatchType` (report)                          |     56 |        30 |
| `MatchType` (playback)                        |     56 |         3 |
| `MatchPlayerType` (recent)                    |     55 |         5 |
| `MatchPlayerType` (report)                    |     55 |        40 |
| `MatchPlayerType` (playback)                  |     55 |         4 |
| `MatchPlayerType` (history)                   |     55 |         8 |
| `MatchPlayerStatsType`                        |     37 |        12 |
| `MatchPlayerStatsDeathEventType`              |     19 |         5 |
| `MatchPlayerStatsKillEventType`               |     14 |        14 |
| `MatchPlayerPlaybackDataType`                 |     25 |         5 |
| `LastHitDetailType` (`csEvents`)              |     14 |        11 |
| `HeroStatsQuery`                              |     19 |         1 |
| `HeroPositionTimeDetailType` (benchmark row)  |     74 |         6 |
| `SteamAccountSeasonActiveLeaderboardRankType` |     14 |         1 |

(The 69-field count for the benchmark row in `query-patterns.md`, noted
2026-07-28, is stale — live introspection shows 74.)

### `MatchPlayerStatsType` — 37 fields, we select 12

Selected: `killEvents, deathEvents, lastHitsPerMinute, goldPerMinute,
experiencePerMinute, wards, itemPurchases, actionsPerMinute,
networthPerMinute, campStack, deniesPerMinute, wardDestruction`.
Not selected (25): `matchId, steamAccountId, gameVersionId, level,
assistEvents, healPerMinute, heroDamagePerMinute, towerDamagePerMinute,
towerDamageReport, courierKills, itemUsed, allTalks, chatWheels,
actionReport, locationReport, farmDistributionReport, runes,
abilityCastReport, heroDamageReport, inventoryReport, matchPlayerBuffEvent,
impPerMinute, tripsFountainPerMinute, spiritBearInventoryReport,
heroDamageReceivedPerMinute`.

### `MatchPlayerStatsDeathEventType` — 19 fields, we select 5

Selected: `time, attacker, positionX, positionY, assist`.
Not selected (14): `target, byAbility, byItem, goldFed, xpFed, timeDead,
goldLost, isWardWalkThrough, isAttemptTpOut, isDieBack, isBurst,
isEngagedOnDeath, hasHealAvailable, isTracked`.

### `MatchPlayerStatsKillEventType` — 14 fields, we select all 14

`time, target, byAbility, byItem, gold, xp, positionX, positionY, assist,
isSolo, isGank, isInvisible, isSmoke, isTpRecently`.

### `MatchType` — 56 fields

Selected by the REPORT query (30): `id, didRadiantWin, durationSeconds,
startDateTime, endDateTime, lobbyType, gameMode, rank, bracket, regionId,
numHumanPlayers, firstBloodTime, analysisOutcome, gameVersionId,
towerStatusRadiant, towerStatusDire, barracksStatusRadiant,
barracksStatusDire, topLaneOutcome, midLaneOutcome, bottomLaneOutcome,
radiantNetworthLeads, radiantExperienceLeads, radiantKills, direKills,
pickBans, towerDeaths, towerStatus, laneReport, players`.
Never selected by ANY query (the remainder): `averageImp` (dropped 2026-08-12
by SPEC-0051 — see `MatchPlayerType.imp` below), `clusterId, replaySalt,
isStats, tournamentId, tournamentRound, actualRank, averageRank, parsedDateTime,
statsDateTime, leagueId, league, radiantTeamId, radiantTeam, direTeamId,
direTeam, seriesId, series, sequenceNum, predictedOutcomeWeight, winRates,
predictedWinRates, chatEvents, playbackData, spectators, didRequestDownload`.

### `MatchPlayerType` — 55 fields

Selected by the REPORT query (40): `steamAccountId, heroId, isRadiant,
isVictory, position, lane, role, roleBasic, leaverStatus, kills, deaths,
assists, goldPerMinute, experiencePerMinute, numLastHits, numDenies,
networth, heroDamage, heroHealing, towerDamage, level, gold, goldSpent,
isRandom, award, behavior, playerSlot, invisibleSeconds, intentionalFeeding,
item0Id…item5Id, backpack0Id…backpack2Id, neutral0Id, stats`.
Never selected by any query (15): `imp` (dropped 2026-08-12 by SPEC-0051,
ADR-0019 gate 5 — the one number STRATZ uniquely computes, and the product was
forbidden to act on it), `matchId, match, steamAccount,
gameVersionId, hero, partyId*, streakPrediction, playbackData*, heroAverage,
additionalUnit, dotaPlus, abilities, dotaPlusHeroXp, variant`
(*`partyId` is selected by the HISTORY query; `playbackData` by the PLAYBACK
query — the list above is relative to the report query, the counts table is
per query).

### `MatchPlayerPlaybackDataType` — 25 fields, we select 5

Selected: `playerUpdatePositionEvents, csEvents, buyBackEvents,
purchaseEvents, runeEvents`.
Not selected (20): `abilityLearnEvents, abilityUsedEvents,
abilityActiveLists, itemUsedEvents, playerUpdateGoldEvents,
playerUpdateAttributeEvents, playerUpdateLevelEvents,
playerUpdateHealthEvents, playerUpdateBattleEvents, killEvents, deathEvents,
assistEvents, goldEvents, experienceEvents, healEvents, heroDamageEvents,
towerDamageEvents, inventoryEvents, streakEvents,
spiritBearInventoryEvents`.

Event-type detail where we DO select: `LastHitDetailType` (`csEvents`) has 14
fields, we select 11 — not selected: `isFromIllusion, byAbility, byItem`.
`PlayerUpdatePositionDetailType` 3/3, `BuyBackDetailType` 4/4,
`PlayerRuneDetailType` 6/6, `ItemPurchaseType` 2/2.

### `HeroStatsQuery` — 19 fields, we select 1

Selected: `stats` (aliased `byRole` and `pooled`).
Not selected (18): `matchUp, itemFullPurchase, itemStartingPurchase,
itemBootPurchase, itemNeutral, laneOutcome, heroVsHeroMatchup, talent,
winHour, winDay, winWeek, winMonth, winGameVersion, guide, rampages,
abilityMinLevel, abilityMaxLevel, banDay`.

### `HeroPositionTimeDetailType` (benchmark row) — 74 fields, we select 6

Selected: `heroId, time, position (byRole only), matchCount, deaths, cs`.
Not selected (68): `week, bracketBasicIds, remainingMatchCount, winCount,
mvp, topCore, topSupport, courierKills, apm, casts, abilityCasts, kills,
assists, networth, xp, dn, neutrals, heroDamage, towerDamage,
physicalDamage, magicalDamage, physicalDamageReceived,
magicalDamageReceived, tripleKill, ultraKill, rampage, godLike,
goldPerMinute, disableCount, disableDuration, stunCount, stunDuration,
slowCount, slowDuration, healingSelf, healingAllies, invisibleCount,
runePower, runeBounty, level, campsStacked, supportGold, purgeModifiers,
ancients, teamKills, goldLost, goldFed, buybackCount, weakenCount,
weakenDuration, physicalItemDamage, magicalItemDamage, healingItemSelf,
healingItemAllies, xpFed, pureDamageReceived, attackDamage, attackCount,
castDamage, damageReceived, damage, pureDamage, kDAAverage,
killContributionAverage, stompWon, stompLost, comeBackWon, comeBackLost`.

### Leaderboard (`LEADERBOARD_SEASON_QUERY`)

`LeaderboardQuery`: 9 fields, we select `season`.
`SteamAccountSeasonActiveLeaderboardType`: 6 fields, we select
`playerCount, players`.
`SteamAccountSeasonActiveLeaderboardRankType` (row): 14 fields, we select
`steamAccountId` only — not selected: `steamAccount, avgImp, divisionId,
lastUpdateDateTime, matchCount, position, positionValue, rank, rankShift,
topHeroOne, topHeroTwo, topHeroThree, winRate`. (`query-patterns.md` shows an
example selecting `rank`/`matchCount`; the code does not — this census
follows the code.)

### `PlayerType` — 27 fields, we select 1 (`matches`)

Not selected (26): `steamAccountId, identity, steamAccount, matchCount,
winCount, imp, firstMatchDate, lastMatchDate, lastMatchRegionId, ranks,
leaderboardRanks, badges, names, behaviorScore, team, guildMember, activity,
isFollowed, simpleSummary, performance, heroPerformance, heroesPerformance,
matchesGroupBy, dotaPlus, heroStreaks, feats`.

## Part 4 — the GC salt route (from code, not called)

Documented from `services/replay-parser/cmd/salt/main.go` and
`apps/api/src/scripts/gcSaltProbe.ts`; deliberately NOT called — the 12/day
cap is insurance and a census is not worth spending it.

| direction                     | shape                                           | read                                             |
| ----------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| request (stdin to `salt.exe`) | `{ username, password, matchIds[] }`            | —                                                |
| response (stdout JSON lines)  | `{ matchId, salt?, cluster?, result?, error? }` | all five (this is our own envelope, not Valve's) |

Valve's actual GC response (`RequestMatchDetails`) carries a full
match-details message — `resp.GetMatch()` — from which the Go code reads
exactly `GetReplaySalt()` and `GetCluster()`, plus the top-level
`GetResult()`. **The remaining fields of that message were NOT enumerated
here** (that needs proto introspection, not a live call) — recorded as
un-censused rather than absent. If a GC census is ever wanted, it is a
reading exercise over the vendored protos, zero calls.

## Part 5 — matches with open questions (NOT verified)

_Every row here is a COINCIDENCE OF NAMES, not a finding: «field X looks like
open question Y». Verification is a backlog line per row; nothing may be built
on this table directly._

| #   | field (source)                                                                                                       | open question it RESEMBLES                                                                             | verification (the backlog line)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `position_est`, `lane_role`, `lane`, `is_roaming` (OD parsed players[])                                              | `ROLE_UNRESOLVED` — 203 skipped reports; Phase B ④ already queues `position_est`                       | **ANSWERED 2026-08-13, SPEC-0064, 263 calls.** `position_est` agrees with our label **136/140 (97.1%)** and the confusion matrix is diagonal, so `n → posN` is the vocabulary — but it reaches only **20 of the 203** (9.9%): `has_parsed:false` on **184 of 203**, and **455 of 600** confident rows carried no value at all, every one on an unparsed match. Killed by its own bars; nothing adopted. NB `has_parsed` is not a guarantee — one match served the fields with the flag false |
| 2   | `purchase_log` (times < 0: `quelling_blade` at −50), `first_purchase_time` (OD parsed)                               | STARTING ITEMS (blocked on the 7/10 hole) and the SPEC-0042 §D strategy window                         | three-way compare vs our `PURCHASE` stream and STRATZ `stats.itemPurchases` on shared matches                                                                                                                                                                                                                                                                                                                                                                                                |
| 3   | `stuns` = `24.266527` (OD parsed players[])                                                                          | «what does `m_fStuns` actually count» — a FOURTH quantity beside nominal / elapsed / `m_fStuns`        | same-match comparison of all four                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4   | `item_uses` (`{"tpscroll": 7}`) (OD parsed)                                                                          | SPEC-0044 uses-stream referee; TP rung 2                                                               | count agreement vs our `DOTA_COMBATLOG_ITEM` stream on shared matches                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 5   | `gold_reasons` / `xp_reasons` (numeric keys) (OD parsed)                                                             | the undecoded `gold_reason` enum                                                                       | cross-vendor referee only — NOT a decode; amounts-by-reason vs our GOLD entries                                                                                                                                                                                                                                                                                                                                                                                                              |
| 6   | `camps_stacked`, `creeps_stacked`, `rune_pickups`, `buyback_log`, `obs_log`/`sen_log` (OD parsed)                    | tier-1 leftovers (campsStacked, buybackCount) and ward telemetry cross-checks                          | per-counter agreement vs replay `CDOTA_Data*` counters                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 7   | `teamfights[]` (OD parsed top level)                                                                                 | per-fight grouping (SPEC-0046 non-goal)                                                                | shape read + boundary agreement vs our damage stream clusters                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 8   | `radiant_gold_adv[]` (OD parsed top level)                                                                           | C6 networth-lead curve cross-check                                                                     | per-minute agreement vs STRATZ `radiantNetworthLeads` on shared matches                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 9   | `players[].rank_tier`, `computed_mmr` (OD, UNPARSED already)                                                         | gate 2/6 bracket labels — a second vendor's per-player rank                                            | rides the gate-2 agreement measurement                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 10  | `isAttemptTpOut`, `isWardWalkThrough`, `hasHealAvailable`, `timeDead`, `goldLost` (STRATZ `deathEvents`, unselected) | death-context detectors (TP rung 2, the «owned X unused» family)                                       | ⚠ NOT in our cache — GraphQL never fetched them; using them = new per-match fetches, against the ADR-0019 direction. Recorded as coincidence only                                                                                                                                                                                                                                                                                                                                            |
| 11  | `disableCount/Duration`, `stunCount/Duration` (STRATZ benchmark row, unselected)                                     | the `m_fStuns` question; the «bracket above uses it before dying» comparison (SPEC-0045 §C reopener ①) | benchmark-level (aggregate) — does not touch the per-match retirement; selection change + warm                                                                                                                                                                                                                                                                                                                                                                                               |
| 12  | `itemStartingPurchase`, `itemFullPurchase`, `itemBootPurchase` (STRATZ `heroStats`)                                  | starting items; item-timing comparison axis                                                            | ADR-0017 chose own-corpus benchmarks — coincidence recorded, decision unchanged                                                                                                                                                                                                                                                                                                                                                                                                              |
| 13  | `buybackCount` (STRATZ benchmark row)                                                                                | backlog records buybackCount as «sourceless (ADR-0012)»                                                | correct the record: benchmark-level source exists; per-match still replay-side                                                                                                                                                                                                                                                                                                                                                                                                               |
| 14  | `physicalDamageReceived`, `magicalDamageReceived` (STRATZ benchmark row)                                             | damage mitigation (gated on the founder's OS switch)                                                   | benchmark-level referee for the computed value, if ever computed                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 15  | `herolist`/`itemlist` `name_loc` — ALL 127 heroes / 544 items in ONE call each (Valve)                               | the display-name mapper (beta blocker)                                                                 | **CLOSED 2026-08-11 (SPEC-0047)** — banked via the EXISTING per-id sweep, not the 2 list calls; the cheaper route stays an unspent optimization                                                                                                                                                                                                                                                                                                                                              |
| 16  | `item_cost` (Valve itemdata)                                                                                         | A3 — «a use event has no cost field»                                                                   | **BANKED 2026-08-11 (SPEC-0047)** — in `MechanicFacts.itemCost`; no consumer yet, A3 is still open                                                                                                                                                                                                                                                                                                                                                                                           |
| 17  | `cooldowns[]` (Valve itemdata)                                                                                       | the BKB cooldown the death probe swept as 60/75/90                                                     | **BANKED 2026-08-11 (SPEC-0047): BKB is 95 on 7.41e — none of the three swept values.** CONSUMED 2026-08-11 (SPEC-0049): the control re-run at 95 s removes 72.0% of the population against 53–65% for the guesses, residue 1.4% of deaths → direction closed                                                                                                                                                                                                                                |
| 18  | `behavior` bitmask (Valve, ALREADY READ)                                                                             | A1 — «is the item activatable at all»                                                                  | verified source already parsed; the decode of the bit positions is the open half                                                                                                                                                                                                                                                                                                                                                                                                             |
| 19  | `recipes[].items[]` (Valve itemlist)                                                                                 | the component graph SPEC-0042 §D says the vendor never models                                          | shape read; join vs our component purchases                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 20  | hero-level numbers: `attack_range`, `movement_speed`, `magic_resistance`, sight ranges (Valve herodata)              | curriculum patch-volatile numbers; mitigation constants                                                | verified-source citations for content; nothing banked until a consumer exists                                                                                                                                                                                                                                                                                                                                                                                                                |
| 21  | `POST /request` queues an OpenDota PARSE (code fact)                                                                 | parsed-shape coverage of matches we already acquired may exist as a side effect of our own salt calls  | **MEASURED 2026-08-11 (sampled)** — see the note below this table                                                                                                                                                                                                                                                                                                                                                                                                                            |

**Row 21, measured 2026-08-11** (stratified sample, 60 clean calls of 76 —
the last 16 hit the vendor's minute rate limit and are void; a follow-up call
65 s later was still 429, so the penalty window outlives a minute and any
re-run needs ≥2.5 s spacing or smaller batches). Population at run time: 990
derived rows, 258 acquisition-attempt rows. Of 12 sampled per cohort
(6 oldest + 6 newest), `od_data.has_parsed` was true on: account 6,
CRUSADER_ARCHON 2, HERALD_GUARDIAN 4, LEGEND_ANCIENT 7, DIVINE 7 — **26 of 60
(43%) overall; `has_gcdata` true on 60 of 60.** So a large minority of our
acquired matches already carries OpenDota's parsed shape (205 players[]
leaves each), free to fetch as a REFEREE for rows 3–6 — attribution of WHO
queued each parse is not measurable and not claimed. The `attempt/*` half of
the question (are matches WE could not download parsed on their side?) stayed
UNMEASURED because of the rate limit — retry rides any later session, ~16
slow calls.

## Part 6 — `PLAYBACK_QUERY` parity table (ADR-0019 gate 3)

Field by field: what the vendor's perishable playback carries against what the
replay carries. Legend: ✅ measured equivalent exists · 🟡 candidate named,
join/derivation NOT measured · ❌ no replay-side source known today. A 🟡 is
not a gap closed — it is a gap with a named candidate.

**Match / roster level**

| vendor field             | replay source                                          | status                                                        |
| ------------------------ | ------------------------------------------------------ | ------------------------------------------------------------- |
| `match.id`               | discovery names the file; the id is in the URL/name    | ✅ (discovery itself stays OpenDota/STRATZ — ADR-0019 gate 4) |
| `durationSeconds`        | game clock (parser already stamps `clockSeconds`)      | ✅                                                            |
| `players.steamAccountId` | `m_iPlayerSteamID` (64-bit; 32-bit conversion needed)  | ✅                                                            |
| `players.heroId`         | `m_nSelectedHeroID` (used by the SPEC-0045 probe join) | ✅                                                            |
| `players.isRadiant`      | team split (`CDOTA_DataRadiant`/`Dire` indexing)       | ✅                                                            |

**`playerUpdatePositionEvents { time, x, y }`**

| vendor field | replay source                                                                 | status                                                                                      |
| ------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| all three    | the parser's own position stream (banked, SPEC-0037; episode reconstructions run on it) | ✅ — sampling cadence differs and has never been compared side-by-side; noted, not measured |

**`csEvents`**

| vendor field                  | replay source                                                                                                                                                                                          | status                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `time`                        | `DEATH` entry timestamp (banked `creepDeaths`)                                                                                                                                                         | ✅                                       |
| `attacker`                    | `DEATH` attacker fields (incl. `is_attacker_hero`)                                                                                                                                                     | ✅                                       |
| `npcId`                       | replay names units by STRING; vendor int is opaque (ADR-0015). Identity proven (SPEC-0035: 150/150 payload booleans), translation deliberately not committed                                           | 🟡 different encodings, no committed map |
| `gold`                        | `GOLD` entries carry recipient+amount+reason, but the per-EVENT join to a creep death FAILED by clock (chance-level at ±2 s, flat offset sweep 2026-08-10); order-per-hero join is the named next step | 🟡 candidate, join unmeasured            |
| `xp`                          | `XP` entries (same join question)                                                                                                                                                                      | 🟡                                       |
| `positionX/Y`                 | `DEATH` entries carry no position; `GOLD`/`XP` entries DO (`location_x/y`, real world coords) — the sibling-join is the Phase B backlog line                                                           | 🟡 candidate, join unmeasured            |
| `isCreep/isNeutral/isAncient` | the replay carries the unit NAME; a boolean classification rule over names has not been written or measured                                                                                            | 🟡                                       |
| `mapLocation`                 | ours is computable from coordinates via the shipped `regions.ts` polygons — a different vocabulary, not a reproduction of the vendor enum                                                              | ✅ (own vocabulary)                      |

**`buyBackEvents`**

| vendor field         | replay source                                                                                          | status                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| `time`               | `m_flLastBuybackTime` is sampled all match — its CHANGES are candidate events                          | 🟡 series-diff, unmeasured                           |
| `heroId`             | player index                                                                                           | ✅                                                   |
| `deathTimeRemaining` | `m_iRespawnSeconds` (sampled)                                                                          | 🟡 sampled, not per-event                            |
| `cost`               | vendor side is a measured corpse (0 on all 677 events); replay has cumulative `m_iGoldSpentOnBuybacks` | 🟡 — and there is nothing on the vendor side to lose |

**`runeEvents`**

| vendor field   | replay source                                                                                                                      | status                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `time`, `rune` | three per-player counters (`m_iBountyRunes`/`m_iPowerRunes`/`m_iWaterRunes`) + `m_iRunePickups`; series CHANGES give (time, class) | 🟡 series-diff, unmeasured; bottling/`action` distinction unknown |
| `action`       | no named replay source                                                                                                             | ❌ today                                                          |
| `gold`         | `m_iBountyGold` (cumulative, by-source ledger)                                                                                     | 🟡                                                                |
| `positionX/Y`  | no named replay source (counters carry no position)                                                                                | ❌ today                                                          |

**`purchaseEvents { time, itemId }`**

| vendor field | replay source                                                                              | status                                                                                                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| both         | `DOTA_COMBATLOG_PURCHASE` (SPEC-0042, shipped); id↔name via `data/mechanics-snapshot.json` | ✅ — with the SPEC-0042 §D caveat both directions: the two streams are DIFFERENT QUANTITIES (replay logs components/recipes the vendor never models; the vendor holds a strategy window the replay lacks for 7 of 10 players) |

**What this table says for the gates.** Gate 3 OPENS — the table exists. It
does not open the playback retirement: ADR-0019's trigger is «reach ≥ playback
coverage AND no field lost», and the 🟡/❌ rows above are exactly the fields
that would be lost today — per-event cs gold/xp/position joins (candidates,
unmeasured), rune event actions and positions (no source), per-event buyback
times (series-diff, unmeasured). Weekly `playback:capture` therefore stays, per
the founder's 2026-08-11 confirmation, until those rows change status by
measurement.

## Standing rules for anyone reading this file

- **A name is not a meaning.** Nothing here is decoded; Part 5 rows are
  coincidences of names, each needing its own measurement.
- **READ marks describe TODAY's boundary schemas.** Adding a field to a schema
  moves the mark; this file records the state at census date and is re-swept,
  not patched, after boundary changes.
- **Re-measure before quoting.** Samples are one payload each; field sets are
  the assertion, values are not.
