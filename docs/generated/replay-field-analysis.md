# Replay field analysis

> **GENERATED.** Do not hand-edit this file — regenerate with `pnpm replay:field-table`. Diff it like any other generated artifact in `docs/generated/`; a stale copy is caught by `pnpm replay:field-table -- --check`.
>
> Generated: 2026-08-31
> Sources: `docs/generated/replay-field-descriptions.json`, `docs/generated/replay-inventory-combatlog.json`, `docs/generated/replay-inventory-entities.json`, `docs/REPLAY-FIELD-BARS.md`

## Summary

### By layer

| layer | names | described | undecidable | no route (with reason) |
| --- | ---: | ---: | ---: | ---: |
| combatLog | 127 | 127/127 | 69/127 | 97/127 |
| entities | 930 | 511/930 | 202/930 | 432/930 |
| messages (excluded) | 0 | — | — | — |

> `messages` is excluded from this table: layer 3's own existence census (docs/generated/replay-inventory-messages.json) reads 63 of 282 declared callbacks observed and 0 read — far behind layers 1/2's own progress; describing content this repo has not yet confirmed it reads would be exactly the guess SPEC-0090 exists to prevent (SPEC-0090 Scope)

### By subject

Answers `docs/PRODUCT.md` § 1's «не лише про себе» question — how many names speak about someone OTHER than the player — readable without running anything.

| subject | names |
| --- | ---: |
| player | 8/1057 |
| ally | 52/1057 |
| enemy | 114/1057 |
| pair | 33/1057 |
| team | 18/1057 |
| neutral | 323/1057 |
| not yet graded | 509/1057 |

### By tier

| tier | names |
| --- | ---: |
| 1 | 2/1057 |
| 2 | 2/1057 |
| 3 | 15/1057 |
| 4 | 0/1057 |
| tier-4 routes carrying a named rule | 0/0 |

## Fields

### combatLog

#### `declaredOnly` — 39 members — covered since `01.7-07`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `assist_player0` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `assist_player0` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `assist_player1` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `assist_player1` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `assist_player2` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `assist_player2` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `assist_player3` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `assist_player3` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `attacker_hero_level` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `attacker_hero_level` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `gpm` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `gpm` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `is_heal_save` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `is_heal_save` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `kill_eater_event` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `kill_eater_event` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `regenerated_health` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `regenerated_health` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `rune_type` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `rune_type` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `spell_evaded` | `declaredOnly` | yes | no | yes | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `spell_evaded` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `target_hero_level` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `target_hero_level` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `tracked_stat_id` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `tracked_stat_id` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_AEGIS_TAKEN` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_AEGIS_TAKEN`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_ALLIED_GOLD` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_ALLIED_GOLD`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_ATTACK_EVADE` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_ATTACK_EVADE`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_BLOODSTONE_CHARGE` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_BLOODSTONE_CHARGE`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_BOTTLE_HEAL_ALLY` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_BOTTLE_HEAL_ALLY`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_END_KILLSTREAK` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_END_KILLSTREAK`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_ENDGAME_STATS` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_ENDGAME_STATS`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_HERO_LEVELUP` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_HERO_LEVELUP`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_HERO_SAVED` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_HERO_SAVED`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_INTERRUPT_CHANNEL` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_INTERRUPT_CHANNEL`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_KILL_EATER_EVENT` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_KILL_EATER_EVENT`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_LOCATION` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_LOCATION`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_MANA_DAMAGE` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_MANA_DAMAGE`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_MANA_RESTORED` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_MANA_RESTORED`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_NEUTRAL_CAMP_STACK` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_NEUTRAL_CAMP_STACK`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_PICKUP_RUNE` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_PICKUP_RUNE`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_REVEALED_INVISIBLE` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_REVEALED_INVISIBLE`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_SPELL_ABSORB` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_SPELL_ABSORB`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_STAT_TRACKER_PLAYER` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_STAT_TRACKER_PLAYER`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_SUCCESSFUL_SCAN` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_SUCCESSFUL_SCAN`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_TREE_CUT` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_TREE_CUT`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_UNIT_SUMMONED` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_UNIT_SUMMONED`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `type:DOTA_COMBATLOG_UNIT_TELEPORTED` | `declaredOnly` | yes | no | no | undecidable | Declared in the `DOTA_COMBATLOG_TYPES` enum as `DOTA_COMBATLOG_UNIT_TELEPORTED`; never observed by this repo's census — 0 of 143 replays in the current corpus carry an entry of this kind. No content can be described because this event kind has never fired. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |
| `xpm` | `declaredOnly` | yes | no | no | undecidable | Declared in the combat-log wire format; never observed by this repo's census — 0 of 143 replays in the current corpus carry a `xpm` reading. No content can be described because none has ever been seen. | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). | — | neutral | A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11). |

#### `types` — 20 members — covered since `01.7-07`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `type:DOTA_COMBATLOG_ABILITY` | `types` | yes | yes | yes | measured | Feeds the abilityCasts stream — an ability being cast. The banked stream IS the measurement for a type this parser already reads: 298,068 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_ABILITY_TRIGGER` | `types` | yes | yes | yes | measured | Feeds the abilityTriggers stream — a passive/triggered ability firing. The banked stream IS the measurement for a type this parser already reads: 6,593 entries observed across 92/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_BUYBACK` | `types` | yes | yes | yes | measured | Feeds the buybacks stream — a hero buying back. The banked stream IS the measurement for a type this parser already reads: 629 entries observed across 131/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_CRITICAL_DAMAGE` | `types` | yes | yes | yes | measured | Feeds the criticalDamage stream — a critical-strike damage instance. The banked stream IS the measurement for a type this parser already reads: 6,076 entries observed across 134/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_DAMAGE` | `types` | yes | yes | yes | measured | Feeds the damage stream — every damage instance of the match, unfiltered (SPEC-0045 §A.1). The banked stream IS the measurement for a type this parser already reads: 4,463,290 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_DEATH` | `types` | yes | yes | yes | measured | Feeds the heroDeaths, creepDeaths and the ownedUnit census stream — a unit's death — discriminated internally by which reader consumes it (hero-death, creep-death or ownership bookkeeping), never a separate combat-log type per victim kind. The banked stream IS the measurement for a type this parser already reads: 534,807 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_FIRST_BLOOD` | `types` | yes | yes | yes | measured | Feeds the firstBloods stream — the match's own first blood. The banked stream IS the measurement for a type this parser already reads: 143 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_GAME_STATE` | `types` | yes | yes | yes | measured | Feeds the gameStates stream — a game-state transition (e.g. pre-game to in-progress). The banked stream IS the measurement for a type this parser already reads: 1,317 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_GOLD` | `types` | yes | yes | no | measured | NAMED, present in the corpus, and NOTHING reads it — this type does not appear in services/replay-parser/contract.json's reads.combatLogTypes list. 393,473 entries observed across 143/143 replays; the wire carries it, the parser has never consumed it. | gold-reason-decode (tier 2) | 2 | neutral | A structural discriminator naming which combat-log entry kind this row is; observed but unread, so no claim about either side is possible yet. |
| `type:DOTA_COMBATLOG_HEAL` | `types` | yes | yes | yes | measured | Feeds the heals stream — a healing instance. The banked stream IS the measurement for a type this parser already reads: 1,005,370 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_ITEM` | `types` | yes | yes | yes | measured | Feeds the itemUses stream — an item being used (SPEC-0044 §A) — distinct from a purchase. The banked stream IS the measurement for a type this parser already reads: 158,232 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_KILLSTREAK` | `types` | yes | yes | yes | measured | Feeds the killStreaks stream — a hero killstreak announcement. The banked stream IS the measurement for a type this parser already reads: 4,083 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_MODIFIER_ADD` | `types` | yes | yes | yes | measured | Feeds the modifiers (event: "add") stream — a modifier being applied. The banked stream IS the measurement for a type this parser already reads: 1,593,352 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_MODIFIER_REMOVE` | `types` | yes | yes | yes | measured | Feeds the modifiers (event: "remove") stream — a modifier being removed. The banked stream IS the measurement for a type this parser already reads: 1,584,956 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_MODIFIER_STACK_EVENT` | `types` | yes | yes | yes | measured | Feeds the modifiers (event: "stack") stream — a stackable modifier's stack count changing. The banked stream IS the measurement for a type this parser already reads: 1,193,676 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_MULTIKILL` | `types` | yes | yes | yes | measured | Feeds the multiKills stream — a hero multi-kill announcement. The banked stream IS the measurement for a type this parser already reads: 2,006 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_PLAYERSTATS` | `types` | yes | yes | yes | measured | Feeds the playerStats stream — a periodic player-stats snapshot (obsWardsPlaced, stunDuration, slowDuration). The banked stream IS the measurement for a type this parser already reads: 55,912 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_PURCHASE` | `types` | yes | yes | yes | measured | Feeds the itemPurchases stream — an item purchase (SPEC-0042 §A) — distinct from a use. The banked stream IS the measurement for a type this parser already reads: 68,912 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_TEAM_BUILDING_KILL` | `types` | yes | yes | yes | measured | Feeds the teamBuildingKills stream — a tower/rax/ancient kill credited to a team. The banked stream IS the measurement for a type this parser already reads: 3,777 entries observed across 143/143 replays. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `type:DOTA_COMBATLOG_XP` | `types` | yes | yes | no | measured | NAMED, present in the corpus, and NOTHING reads it — this type does not appear in services/replay-parser/contract.json's reads.combatLogTypes list. 590,980 entries observed across 143/143 replays; the wire carries it, the parser has never consumed it. | xp-reason-decode (tier 2) | 2 | neutral | A structural discriminator naming which combat-log entry kind this row is; observed but unread, so no claim about either side is possible yet. |

#### `deathHealAbilityCreep` — 12 members — covered since `01.7-06`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ability_level` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED at 100.0% (273,218/273,219) monotone non-decrease within one hero-times-ability episode. The single decrease found does NOT coincide with a Scepter/Shard purchase within 60s, printed separately per the pre-registered clause rather than folded into the violation count. | The acting hero's own ability progression; a self-consistency floor rather than a route. | — | player | The acting hero's own ability progression; a self-consistency floor rather than a route. |
| `attacker_name` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED at 100.0% (95,501/95,501) — the heroDeath stream's own killerUnit resolves against the corpus's OWN observed DAMAGE-stream unit-name vocabulary (312 distinct names), the SAME identity-field referee class already VERIFIED for damage_source_name/target_name. | Names the killing/using unit — an identity fact about the interaction, not itself a claim about either side alone. | — | pair | Names the killing/using unit — an identity fact about the interaction, not itself a claim about either side alone. |
| `heal_from_lifesteal` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED at 100.0% (571,869/571,869 rows carrying at least one heal-source flag carry exactly one, 0 both true) — mutual-exclusivity self-consistency against its sibling heal_from_regen on the SAME heal entry. | Names one of the heal's two mutually-exclusive named sources; the interaction between the healer and the healed. | — | pair | Names one of the heal's two mutually-exclusive named sources; the interaction between the healer and the healed. |
| `heal_from_regen` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED at 100.0% (571,869/571,869) — the regen-source mirror of heal_from_lifesteal, on the SAME mutual-exclusivity self-consistency test. | Names the other of the heal's two mutually-exclusive named sources. | — | pair | Names the other of the heal's two mutually-exclusive named sources. |
| `health` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED at 100.0% (585,055/585,055) non-negative across heroDeath.health and heal.health — a self-consistency floor, never a claim about maximum health. | The credited unit's own state at the entry; a floor check, not itself a route. | — | pair | The credited unit's own state at the entry; a floor check, not itself a route. |
| `is_ultimate_ability` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED — TRUE-on-witness 96.2% (1,824/1,896), FALSE-on-complement 99.6% (5,481/5,505), against the closed set of ability names cast/triggered ONLY at hero level >=6 corpus-wide. data/mechanics-snapshot.json names NO is-ultimate property at all (resolving Assumptions Log A3), so this is rung 1 against a corpus-derived closed set, cross-referenced with the hero-resource stream's own level field. | ultimate-kill-attribution (tier 3) | 3 | pair | Names what killed the victim, an interaction between the killer's build and the death. |
| `last_hits` | `deathHealAbilityCreep` | yes | yes | yes | measured | VERIFIED at 100.0% (2,423,060/2,423,693) monotone non-decreasing across one hero's own credited kills (creepDeath + heroDeath), sorted by time, within the same match. | Valve's own running counter for the credited unit; a self-consistency floor rather than a route. | — | player | Valve's own running counter for the credited unit; a self-consistency floor rather than a route. |
| `long_range_kill` | `deathHealAbilityCreep` | yes | yes | yes | undecidable | UNDECIDABLE — misses its own derived-threshold bar. TRUE median killer-victim distance 15.7 (n=273), FALSE median 2.6 (n=45,583), derived threshold 9.2: TRUE-above-threshold 98.9% (270/273) clears, but FALSE-below-threshold only 93.5% (42,628/45,583) — short of the 95% bar by 1.5pp. A real but incomplete separation between the two populations, not evidence the flag is meaningless. | A positioning-failure signature between killer and victim; undecided at the derived threshold, so no route is written (D-11). | — | pair | A positioning-failure signature between killer and victim; undecided at the derived threshold, so no route is written (D-11). |
| `neutral_camp_team` | `deathHealAbilityCreep` | yes | yes | yes | undecidable | UNDECIDABLE — UNMEASURABLE on the current corpus. A direct jsonb_path_exists query against the WHOLE 1110-match corpus (bypassing this probe's own read path) confirms ZERO heroDeath entries anywhere carry neutralCampTeam. Does NOT contradict contract.json's own 459/4,265 single-match (8916184747) figure, which never claimed a corpus-wide rate — that one match is an outlier relative to this corpus, not a wrong prior claim. | Would name which side's jungle a camp belongs to; unmeasurable on the current corpus, so no route is written (D-11). | — | team | Would name which side's jungle a camp belongs to; unmeasurable on the current corpus, so no route is written (D-11). |
| `neutral_camp_type` | `deathHealAbilityCreep` | yes | yes | yes | undecidable | UNDECIDABLE — UNMEASURABLE on the current corpus. A direct jsonb_path_exists query against the WHOLE 1110-match corpus confirms ZERO heroDeath entries anywhere carry neutralCampType. Does NOT contradict contract.json's own 459/4,265 single-match (8916184747) figure, which never claimed a corpus-wide rate. | Would name which specific camp, an object without a side; unmeasurable on the current corpus, so no route is written (D-11). | — | neutral | Would name which specific camp, an object without a side; unmeasurable on the current corpus, so no route is written (D-11). |
| `obs_wards_placed` | `deathHealAbilityCreep` | yes | yes | yes | undecidable | UNDECIDABLE — misses its bar substantially. Only 28.0% (5,803/20,742) of playerStats rows agree with the running item_ward_observer use count from the same match's itemUses stream. | Would count observer wards the credited hero placed; undecided at this run's bar, so no route is written (D-11). | — | player | Would count observer wards the credited hero placed; undecided at this run's bar, so no route is written (D-11). |
| `total_unit_death_count` | `deathHealAbilityCreep` | yes | yes | yes | undecidable | UNDECIDABLE — UNMEASURABLE on the current corpus. A direct jsonb_path_exists query against the WHOLE 1110-match corpus confirms ZERO heroDeath entries anywhere carry totalUnitDeathCount. Does NOT contradict contract.json's own 17/4,265 single-match (8916184747) figure, which never claimed a corpus-wide rate. | Would count units beyond the credited hero in the same event; unmeasurable on the current corpus, so no route is written (D-11). | — | neutral | Would count units beyond the credited hero in the same event; unmeasurable on the current corpus, so no route is written (D-11). |

#### `damage.booleans` — 9 members — covered since `01.7-06`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `at_night_time` | `damage.booleans` | yes | yes | yes | measured | VERIFIED against the match's own 600-second day/night cycle (day first, night the second half), computed from the entry's own clockSeconds: TRUE-on-witness 98.9% (4,837,932/4,891,536), FALSE-on-complement 98.6% (5,219,193/5,295,388), both clearing a 95% bar. CORRECTS the prior 'the wire always sends this boolean' framing — the wire OMITS the key when the value is FALSE (DerivedDamageEvent's own doc comment). | environmental-context-at-death (tier 3) | 3 | neutral | A match-clock fact about the game state itself, not about either side of the interaction. |
| `attacker_has_scepter` | `damage.booleans` | yes | yes | yes | measured | VERIFIED against the SAME match's own Aghanim's Scepter purchase timestamp (itemPurchases stream): TRUE-on-witness 98.6% (1,270,507/1,288,318), FALSE-on-complement 100.0% (2,094,037/2,094,037), both clearing a 95% bar. CORRECTS the prior 'the wire always sends this boolean' framing — the wire OMITS the key when FALSE. | scepter-timing-in-fight (tier 3) | 3 | player | Describes the attacking hero's own build/item state at the instant of the hit. |
| `attacker_team` | `damage.booleans` | yes | yes | yes | measured | VERIFIED at 100.0% (8,017,391/8,017,391) against an INDEPENDENT hero-to-team map built from the modifierEvent stream (a different combat-log type from damage) — a genuine identity cross-check, not a heuristic. | A structural identity field used to join team-scoped facts; it carries no insight route of its own. | — | team | A structural identity field used to join team-scoped facts; it carries no insight route of its own. |
| `is_attacker_hero` | `damage.booleans` | yes | yes | yes | measured | VERIFIED against the SAME entry's own attacker-unit-name prefix (npc_dota_hero_*): TRUE-on-witness 100.0% (8,023,721/8,023,721), FALSE-on-complement 99.7% (2,156,874/2,163,203), both clearing a 95% bar. The known trap stands unchanged: a hero's own summon killing something reads is_attacker_hero:false, so this flag is banked as data and consulted NOWHERE in the parser as a filter (cost 76 hero-matches their summon last-hits when it once was). | Classifies the attacker's own unit type; never used as a filter in this parser (the known summon-last-hit trap). | — | player | Classifies the attacker's own unit type; never used as a filter in this parser (the known summon-last-hit trap). |
| `is_attacker_illusion` | `damage.booleans` | yes | yes | yes | undecidable | UNDECIDABLE — UNBUILDABLE at rung 1, no query run. The only illusion-adjacent field on this stream, networth, is verified TARGET-side only (DerivedDamageEvent, contract.json) — no attacker-side same-event witness exists to build. CORRECTS the prior 'measured...never absent' framing — the wire OMITS this key when FALSE, so 'never absent' does not hold. | Would classify the attacker's own identity (real hero vs illusion); undecided, so no route is written (D-11). | — | player | Would classify the attacker's own identity (real hero vs illusion); undecided, so no route is written (D-11). |
| `is_target_building` | `damage.booleans` | yes | yes | yes | measured | VERIFIED against the SAME entry's own target-unit-name pattern (tower/rax/fort naming): TRUE-on-witness 100.0% (693,834/693,834), FALSE-on-complement 99.2% (9,421,085/9,493,090), both clearing a 95% bar. | structure-damage-attribution (tier 3) | 3 | pair | Names whose structure the attacker hit — an interaction between attacker and target. |
| `is_target_illusion` | `damage.booleans` | yes | yes | yes | undecidable | UNDECIDABLE. Hypothesis (an illusion's networth reads exactly 0, since illusions hold no items or gold of their own) is REFUTED: TRUE-on-witness only 3.8% (69,459/1,817,211) against a 95% bar. networth on this stream is most likely player-slot-scoped rather than per-entity, crediting the owning hero's real net worth to their own illusion. CORRECTS the prior 'measured...never absent' framing — the wire OMITS this key when FALSE. | Would describe what the attacker's hit found on the other side; undecided, so no route is written (D-11). | — | pair | Would describe what the attacker's hit found on the other side; undecided, so no route is written (D-11). |
| `target_is_self` | `damage.booleans` | yes | yes | yes | undecidable | UNDECIDABLE, missing its own 99% bar by a hair. Against the SAME entry's own attacker/target name equality: TRUE-on-witness 98.3% (402,437/409,443), FALSE-on-complement 100.0% (9,777,481/9,777,481). CORRECTS the prior 'one of the always-sent booleans' framing — the wire OMITS this key when FALSE. | Inherently relational (self vs not-self); undecided at the pre-registered 99% bar, so no route is written (D-11). | — | pair | Inherently relational (self vs not-self); undecided at the pre-registered 99% bar, so no route is written (D-11). |
| `target_team` | `damage.booleans` | yes | yes | yes | measured | VERIFIED at 100.0% (3,723,364/3,723,364) against the SAME independent modifierEvent-derived hero-to-team map target_team's own sibling attacker_team clears against. | A structural identity field used to join team-scoped facts; it carries no insight route of its own. | — | team | A structural identity field used to join team-scoped facts; it carries no insight route of its own. |

#### `miscellaneous` — 9 members — covered since `01.7-06`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `building_type` | `miscellaneous` | yes | yes | yes | undecidable | UNDECIDABLE — UNBUILDABLE at rung 1 on the heroDeath population: the stream's own target is always the dying HERO, never a building, so no same-entry unit-name witness can discriminate a building-typed reading. Context only: 0/95,501 heroDeath rows carry a value in the current 1110-match corpus (the prior single-match '26/4,265' figure is contract.json's own honestly-scoped measurement on one match, not a corpus-wide rate — one of several such fields (also neutral_camp_team/type, total_unit_death_count) that show zero at corpus scale). | Would name a structure's type, an object without a side; unbuildable on this population, so no route is written (D-11). | — | neutral | Would name a structure's type, an object without a side; unbuildable on this population, so no route is written (D-11). |
| `event_location` | `miscellaneous` | yes | yes | yes | undecidable | UNDECIDABLE — no single shape names the field. Content test over 2,213,276 placeable events (2,206,378 creepDeath + 6,898 heroDeath) across 15 distinct values: only 3.6% of events sit on a camp-tight value (spread <=15, e.g. values 6/7/8/9/11), 18.9% on a clean single-region value (value 2, mid, 98.4%), and 77.5% on values that are neither (e.g. values 0/1/3/4/5 spread 35-94 across a dominant region share of only 39-89%). Coordinate-encoding correlation is weak (r(value,x)=-0.147, r(value,y)=0.193). Correction: DerivedDamageEvent does NOT carry eventLocation at all, contrary to the prior description's 'creepDeath and heroDeath/damage streams all carry it' claim. | An object/area without a side — a mixed enum (some values are camps, some are areas, most localize to neither); undecided, so no route is written (D-11). | — | neutral | An object/area without a side — a mixed enum (some values are camps, some are areas, most localize to neither); undecided, so no route is written (D-11). |
| `inflictor_name` | `miscellaneous` | yes | yes | yes | measured | VERIFIED at 98.9% (7,319/7,401) — the heroDeath stream's own inflictor resolves against data/mechanics-snapshot.json's own ability+item name set, the verified damage_source_name-class identity referee. | Names the ability/item behind the kill — an attribution about the interaction, not either side alone. | — | pair | Names the ability/item behind the kill — an attribution about the interaction, not either side alone. |
| `timestamp` | `miscellaneous` | yes | yes | yes | measured | VERIFIED at 100.0% (2,422,013/2,422,014) — re-confirms the corpus's own two-clock divergence figure (max 1.000s observed) already on record. | A match-clock fact about the game state itself, not about either side. | — | neutral | A match-clock fact about the game state itself, not about either side. |
| `timestamp_raw` | `miscellaneous` | yes | yes | yes | undecidable | UNDECIDABLE — misses its own 99% bar substantially. Only 63.6% (8,301/13,043) of post-horn heroDeath rows agree with the match's own first-observed timestampRaw-minus-timeSeconds offset within 0.05s. | The wire's own unadjusted clock reading; undecided at this run's bar, so no route is written (D-11). | — | neutral | The wire's own unadjusted clock reading; undecided at this run's bar, so no route is written (D-11). |
| `type` | `miscellaneous` | yes | yes | yes | proto | NAMED via a PROTO check, not a corpus decode. manta v1.5.0's own CMsgDOTACombatLogEntry struct declares Type *DOTA_COMBATLOG_TYPES — a genuinely named enum with constants (DOTA_COMBATLOG_DAMAGE=0, and the rest), confirmed by direct inspection of the vendored proto. NOT the same question as damage_type (apps/api/src/corpus/damageTypeTable.ts): type is the entry's own event-kind discriminator, damage_type is the per-hit damage-category enum. | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. | — | neutral | A structural discriminator naming which combat-log entry kind this row is; carries no claim about either side. |
| `uses_charges` | `miscellaneous` | yes | yes | yes | undecidable | UNDECIDABLE — the pre-registered witness (the closed set of charge-based ITEM names from data/mechanics-snapshot.json) never appears as an inflictor on the abilityCast stream at all (0/0 witness rows) — items route through the separate ITEM/itemUses combat-log type, not the ABILITY type usesCharges lives on. FALSE-on-complement clears at 95.8% (285,636/298,068), but the TRUE side has no population to test, so the two-sided bar cannot be cleared either way. Correction: uses_charges lives on DerivedAbilityCast, not DerivedHeroDeath — the prior 'herodeaths.go field-for-field mirror' claim does not hold for this name. | Would mark a charge-consuming ability cast; the pre-registered witness population never intersects the tested stream, so no route is written (D-11). | — | player | Would mark a charge-consuming ability cast; the pre-registered witness population never intersects the tested stream, so no route is written (D-11). |
| `will_reincarnate` | `miscellaneous` | yes | yes | yes | undecidable | UNDECIDABLE — UNBUILDABLE at rung 1: no same-entry field independently states the victim's own Aegis/Reincarnation availability, and the only source that could (itemStates, per-hero inventory) is prohibitively large to read per match (105.7 MB on the measured replay). Context only: 256/95,501 (0.3%) of heroDeath rows carry will_reincarnate=true. | Describes the dying hero's own reincarnation availability; unbuildable at rung 1, so no route is written (D-11). | — | player | Describes the dying hero's own reincarnation availability; unbuildable at rung 1, so no route is written (D-11). |
| `xp_reason` | `miscellaneous` | yes | yes | no | undecidable | UNDECIDABLE — NOT BANKED by this parser at all. Verified directly: no Derived* type in packages/core/src/domain/replayDerived.ts carries xpReason, and no reader in apps/api/src/corpus/readDerivedPlayback.ts parses it. There is no observed value distribution to report; a lowered-bar corpus decode is FORBIDDEN under D-09 and none was opened. | A bare, undeclared enum on an unbanked field; unmeasurable, so no route is written (D-11). | — | neutral | A bare, undeclared enum on an unbanked field; unmeasurable, so no route is written (D-11). |

#### `modifierEvent.purgeAndIdentity` — 8 members — covered since `01.7-05`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `modifier_ability` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | measured | VERIFIED as the internal name of the ability or item that granted this modifier — 96.0% (8,760,564/9,123,358) of non-empty rows resolve to a real name in data/mechanics-snapshot.json's own ability+item set (patch 7.41e). This CORRECTS the prior description, which claimed the field was 'banked as a number' — it is a STRING, and the contract's own `questions` text never claimed otherwise; the wrong claim lived only in this artifact's own prior entry (D-08). | buff-debuff-source-attribution (tier 3) | 3 | pair | Names the ability/item behind an interaction between the modifier's source and its bearer — a build-choice attribution, not itself a claim about either side alone. |
| `modifier_hidden` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | undecidable | MEASURED and it does NOT clear the pre-registered bar: tested (per the founder's 2026-08-31 ruling — the family's shared witness instrument is not refined mid-phase) against modifier_purge_ability presence, TRUE on 100.0% (154/154) of witness rows but FALSE on only 0.0% (0/467,691) of complement rows — this field is essentially ALWAYS true, unrelated to purge state, so the two-sided bar cannot discriminate it. A striking INFORMATIONAL finding from the same run: modifier_hidden agrees with the SIBLING field hidden_modifier (from the modifierEvent.stateBooleans family, 01.7-01) on 100.0% (467,845/467,845) of rows where both are defined — the two fields may encode the same signal, but per this repo's own guard against merging fields by name similarity, this stays a MEASURED OBSERVATION, not a claim that the two ARE the same field; hidden_modifier keeps its own family and its own (also undecidable) verdict. | Describes a hidden-from-UI state on the interaction between the modifier's source and bearer. No route is proposed while the field's own bar is undecidable (D-11) — the modifier_purge_ability witness does not discriminate it, and the field's near-perfect correlation with hidden_modifier (also undecidable, own family) does not by itself settle either field's meaning. | — | pair | Describes a hidden-from-UI state on the interaction between the modifier's source and bearer. No route is proposed while the field's own bar is undecidable (D-11) — the modifier_purge_ability witness does not discriminate it, and the field's near-perfect correlation with hidden_modifier (also undecidable, own family) does not by itself settle either field's meaning. |
| `modifier_purge_ability` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | measured | VERIFIED as the internal name of the ability that purged this modifier — 98.8% (21,937/22,213) of non-empty rows resolve to a real name in data/mechanics-snapshot.json's own ability+item set. This CORRECTS the prior description, which claimed the field was 'banked as a number' (D-08) — the contract's own `questions` text never made that claim. | purge-attribution (tier 3) | 3 | pair | Names the ability that dispelled a modifier — an interaction between the purging unit's ability and the modifier's original bearer. |
| `modifier_purge_npc` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | measured | VERIFIED as the internal name of the unit that purged this modifier — 100.0% (22,213/22,213) of non-empty rows resolve against the corpus's own DAMAGE-stream unit-name vocabulary (312 distinct unit names observed), an INDEPENDENT stream from modifierEvent. This CORRECTS the prior description, which claimed the field was 'banked as a number' (D-08) — the contract's own `questions` text never made that claim. | purge-attribution (tier 3) | 3 | pair | Names the unit that dispelled a modifier — an interaction between the purger and the modifier's original bearer, alongside modifier_purge_ability. |
| `modifier_purged` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | measured | VERIFIED as 'was this modifier removed by an external cleanse (dispel) rather than expiring or being removed normally' — the two-sided test against modifier_purge_ability presence passes on BOTH halves: TRUE on 100.0% (22,213/22,213) of rows whose modifier_purge_ability is set, FALSE on 100.0% (3,513,594/3,513,669) of matched rows where it is empty. | purge-attribution (tier 3) | 3 | pair | States whether a purge/dispel happened to this modifier — an interaction between the (unnamed here) purger and the modifier's bearer, alongside the identity fields. |
| `stack_count` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | undecidable | MEASURED and it does NOT clear the pre-registered self-consistency bar: within a bearer x modifier episode (an ADD through its next REMOVE or the next ADD of the same pair), only 75.9% (126,766/167,061) of episodes carrying >=1 STACK event keep stackCount non-decreasing throughout — under the 95% bar. This does not contradict the field's basic definitional meaning ('how many stacks are active', the modifierEvent stream's own required field, unchanged) but DOES show the field is less orderly than a strict monotonic-within-episode reading assumes — a real mechanic (e.g. a stack that can decay independently of new stacks) or an episode-boundary artifact of this probe's own ADD/REMOVE grouping are both plausible, undistinguished readings. | Counts active stacks of a modifier the source applied on the bearer. No route is proposed while the episode-level monotonicity this phase measured is undecidable (D-11) — a route resting on 'stacks only ever increase within one application' would be unsupported by this run's own number. | — | pair | Counts active stacks of a modifier the source applied on the bearer. No route is proposed while the episode-level monotonicity this phase measured is undecidable (D-11) — a route resting on 'stacks only ever increase within one application' would be unsupported by this run's own number. |
| `target_name` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | measured | VERIFIED as a real unit internal name — 98.0% (9,706,297/9,902,161) of rows (this field equals bearerUnit, a required field, always present) resolve against the corpus's own DAMAGE-stream unit-name vocabulary (312 distinct unit names), an INDEPENDENT stream from modifierEvent. Retains the prior entry's role-swap note: on a DEATH/DAMAGE/HEAL entry this WIRE FIELD NAME is the victim; on a PURCHASE entry it is the buyer; on a modifierEvent entry specifically it is the BEARER (this record's own scope) — the log spells one fact in opposite fields on sibling types. | buff-debuff-source-attribution (tier 3) | 3 | pair | On the modifierEvent stream this names the BEARER of the modifier — the receiving side of an interaction with the modifier's source. |
| `unit_status_label` | `modifierEvent.purgeAndIdentity` | yes | yes | yes | undecidable | MEASURED with a NAMED, CONFIRMED result: the contract's own replay-local-index hypothesis is CONFIRMED. Across 319 replays carrying this field, of the 22 integer values observed in >=2 replays, 15 (68.2%, 15/22) carry a DIFFERENT dominant co-occurring `modifier` name in different replays — a majority disagreement, meaning the same integer does NOT reliably name the same status across replays. This closes the field honestly and permanently, per D-07: a confirmed replay-local index is a RESULT to bank, not a failure to route around. | Attaches an unnamed status label to the interaction between a modifier's source and its bearer. No route is proposed — the replay-local-index hypothesis is CONFIRMED, so no cross-replay meaning exists to route on (D-11). | — | pair | Attaches an unnamed status label to the interaction between a modifier's source and its bearer. No route is proposed — the replay-local-index hypothesis is CONFIRMED, so no cross-replay meaning exists to route on (D-11). |

#### `modifierEvent.stateBooleans` — 8 members — covered since `01.7-01`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `armor_debuff_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 10 armor-reduction abilities/items): TRUE on only 13.0% (5,205/39,946) of its own witness rows against a 95% bar — undecidable, not verified as an armor debuff. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `aura_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 43 aura-carrying abilities/items): TRUE on 26.3% (200,268/762,600) of its own witness rows against a 95% bar — undecidable, not verified as an aura. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `hidden_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | No witness list could be built from data/mechanics-snapshot.json for this state — nothing in the datafeed names which abilities are hidden from the in-game UI, so this is undecidable by construction (0/0 rows). | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `invisibility_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 8 invisibility-granting abilities/items): TRUE on only 2.9% (134/4,590) of its own witness rows against a 95% bar — undecidable, not verified as invisibility-granting. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `motion_controller_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 8 hex/cyclone/toss/leash-text abilities/items): TRUE on 63.4% (1,530/2,413) of its own witness rows — clears neither half of the 95%/95% bar — undecidable, not verified as motion-controller. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `no_physical_damage_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 13 disarm-text abilities/items): TRUE on 0.0% (0/8,428) of its own witness rows against a 95% bar — undecidable, not verified as physical-damage-suppressing. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `root_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 8 root-duration abilities/items): TRUE on 0.0% (0/7,296) of its own witness rows against a 95% bar — undecidable, not verified as root-carrying. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |
| `silence_modifier` | `modifierEvent.stateBooleans` | yes | yes | yes | undecidable | Rung-1 witness test (data/mechanics-snapshot.json, 15 silence-duration abilities/items): TRUE on only 4.8% (276/5,804) of its own witness rows against a 95% bar — undecidable, not verified as silence-carrying. | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). | — | pair | Describes an interaction between the modifier's source and bearer; undecided, so no route is written yet (D-11). |

#### `modifierEvent.durations` — 5 members — covered since `01.7-05`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `modifier_duration` | `modifierEvent.durations` | yes | yes | yes | undecidable | MEASURED against Valve's own per-ability duration data (data/mechanics-snapshot.json, patch 7.41e) and it does NOT clear the pre-registered 95% bar: only 60.3% (1,375,874/2,283,179) of non--1 rows agree with SOME level of the matched ability's own duration-named specialValues, within +/-0.05s. The shuffled-assignment control stays low (55,103/2,283,179, 2.4%), so the witness mapping itself discriminates — the miss reads as a base-value-vs-applied-value gap (talents, Aghanim's Scepter/Shard and other dynamic effects change a modifier's REAL applied duration beyond its static per-level datafeed entry) rather than a meaningless field. 22.7% of matched rows (669,799/2,952,978) carry the contract's own flagged `-1` anomaly, excluded from the agreement rate and dominated by modifier_alchemist_goblins_greed, modifier_axe_counter_helix and similar passive/toggle modifiers on STACK events (520,444 of the -1 rows) — an observation, not a decoded meaning. | Describes how long an effect the modifier's SOURCE applied on its BEARER lasted — an interaction between two units, ally or enemy. No route is proposed while the field's own applied-vs-declared agreement is undecidable (D-11); the ЕФЕКТІ per-hero stun/slow accounting use case is recorded on the sibling stun_duration/slow_duration entries instead, since this field is the modifier's generic declared length rather than a named state. | — | pair | Describes how long an effect the modifier's SOURCE applied on its BEARER lasted — an interaction between two units, ally or enemy. No route is proposed while the field's own applied-vs-declared agreement is undecidable (D-11); the ЕФЕКТІ per-hero stun/slow accounting use case is recorded on the sibling stun_duration/slow_duration entries instead, since this field is the modifier's generic declared length rather than a named state. |
| `modifier_elapsed_duration` | `modifierEvent.durations` | yes | yes | yes | undecidable | MEASURED against the same per-ability duration data and it does NOT clear the 95% bar either, despite being tested on the LENIENT side (<= the matched ability's own highest listed level, +/-0.05s — appropriate because this field is how long the modifier ACTUALLY lasted, which can fall short of but should never exceed the declared length): 84.9% (1,195,002/1,407,024) of rows clear that ceiling. The shuffled control also stays well below the bar (916,672/1,407,024, 65.1%) — closer to the real rate than the other four fields in this family, because a <=-max test is inherently easier to pass by chance than an exact-level test, which is itself part of why this field's own MEASURED verdict cannot be called PASS at 84.9%. No `-1` observed on this field (0/1,407,024) — the contract's flagged anomaly is specific to modifier_duration/slow_duration and this run confirms elapsed duration does not share it. | Describes how long an effect the modifier's SOURCE applied on its BEARER actually ran before it ended — an interaction between two units. No route is proposed while the field's own agreement with the datafeed's declared length is undecidable (D-11). | — | pair | Describes how long an effect the modifier's SOURCE applied on its BEARER actually ran before it ended — an interaction between two units. No route is proposed while the field's own agreement with the datafeed's declared length is undecidable (D-11). |
| `modifier_purged_duration` | `modifierEvent.durations` | yes | yes | yes | undecidable | MEASURED on the same <=-max leniency as modifier_elapsed_duration (this field is how much of the modifier's remaining duration was cut short by a purge, so it too can fall short of but should never exceed the datafeed's declared length): 91.7% (13,687/14,919) of non--1 rows clear the ceiling — closer to the 95% bar than any other member of this family, but still a MISS. The shuffled control (10,006/14,919, 67.1%) stays well below both the real rate and the bar, so the mapping discriminates; the residual 8.3% miss is a small, low-volume field (14,949 matched rows total against millions for its siblings) and the gap could equally be genuine noise at this sample size or the same talent/Scepter dynamic-modification gap the family shares. A small `-1` share (0.2%, 30/14,949) also appears here, though the contract's own $comment does not flag this field for it — recorded as an observation on the same terms as its siblings, not a claim about what it encodes. | Describes how much of a modifier's remaining duration a purge cut short — an interaction between the purger, the modifier's original source, and its bearer. No route is proposed while the field's own agreement with the datafeed is undecidable, and the sample (14,949 matched rows) is small relative to its siblings (D-11). | — | pair | Describes how much of a modifier's remaining duration a purge cut short — an interaction between the purger, the modifier's original source, and its bearer. No route is proposed while the field's own agreement with the datafeed is undecidable, and the sample (14,949 matched rows) is small relative to its siblings (D-11). |
| `slow_duration` | `modifierEvent.durations` | yes | yes | yes | undecidable | MEASURED against the same per-ability duration data and it does NOT clear the 95% bar: 82.7% (449,878/544,307) of non--1 rows agree with SOME level of the matched ability's own duration-named specialValues within +/-0.05s — the closest of the three exact-level fields to the bar, but still a MISS. The shuffled control stays low (7,475/544,307, 1.4%), so the mapping discriminates; the miss reads as the same base-value-vs-applied-value gap the family shares (talents/items that extend or shorten a slow beyond its static per-level datafeed entry). 2.9% of matched rows (16,409/560,716) carry `-1`, the contract's own flagged anomaly for this field, dominated by modifier_axe_battle_hunger_self_movespeed and modifier_techies_sticky_bomb_slow across add/remove/stack events — an observation, not a decoded meaning. This is the field ЕФЕКТІ per-hero slow accounting needs most directly. | per-hero-slow-accounting (tier 3) | 3 | pair | Describes how long a slow the modifier's SOURCE applied impaired its BEARER's movement — an interaction between two units. The ЕФЕКТІ per-hero slow-accounting route is named as a candidate (D-11) but not pre-registered, since the field's own agreement with rung 2 is undecidable today. |
| `stun_duration` | `modifierEvent.durations` | yes | yes | yes | undecidable | MEASURED against the same per-ability duration data and it does NOT clear the 95% bar: 63.7% (61,988/97,271) of non--1 rows agree with SOME level of the matched ability's own duration-named specialValues within +/-0.05s. The shuffled control stays near zero (2,301/97,271, 2.4%), so the witness mapping is sound; the miss reads as the SAME base-value-vs-applied-value gap the family shares — a stun's real applied length can be shortened (e.g. Black King Bar's partial resistances, other duration-reduction talents) or lengthened beyond its static per-level datafeed entry. 3.0% of matched rows (2,977/100,248) carry `-1`, dominated by modifier_pudge_meat_hook, modifier_mars_spear_impale and modifier_tiny_toss, all on ADD events (2,977 of 2,977) — an observation, not a decoded meaning. This is the field ЕФЕКТІ per-hero disable accounting needs most directly. | per-hero-stun-accounting (tier 3) | 3 | pair | Describes how long a stun the modifier's SOURCE applied kept its BEARER disabled — an interaction between two units, most often enemy-on-player. The ЕФЕКТІ per-hero stun-accounting route is named as a candidate (D-11) but not pre-registered, since the field's own agreement with rung 2 is undecidable today. |

#### `assist_players` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `assist_players` | `assist_players` | yes | yes | no | measured | The repeated (array) list of assisting player slots — SPEC-0088's own pre-Plan-10 blind spot, now OBSERVED: 1,734,749 setOn across 143/143 replays (restated 2026-08-31 from the 205,843-setOn/16-replay figure this entry was originally minted against, an 8.4x growth as the corpus grew). Supersedes the four scalar assist_player0..3 slots. | — | — | — | — |

#### `damage_category` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `damage_category` | `damage_category` | yes | yes | yes | datafeed | PARTIAL resolution via the deductive lane (01.7-07): value 0 (ability/item-credited damage) is NAMED — the tiered Dagon family (item_dagon..item_dagon_5), the SAME witness damageType value 2 already verified, clears 459/461 (99.6%) with a clean 0.0% control. Value 1 (uncredited basic-attack damage) was ALSO deductively attempted, against the no-inflictor + already-resolved damageType===1 population, and missed by a hair (98.7% vs the SAME 99% bar, control 1.3%) — a genuine near-miss, not a wrong instrument. The 380-member tail (0.2% of the corpus) was not attempted, per D-09's base-rate clause. | — | — | — | — |

#### `damage_source_name` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `damage_source_name` | `damage_source_name` | yes | yes | yes | measured | Names the OWNING hero on every entry it appears on — an illusion's damage credits its OWNER, not the illusion itself. Verified against Valve's own damage counter: 123 of 160 rows matched exactly (the 37 misses are a separate, unrelated finding — SPEC-0058's `damageSource` read the same field successfully afterward). | — | — | — | — |

#### `damage_type` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `damage_type` | `damage_type` | yes | yes | yes | datafeed | Three of four observed values NAMED via the deductive lane (SPEC-0092/0093, superseding the dead 98%-corpus-percentage-bar framing this entry cited before 2026-08-31): value 0 is pure/reflected (vanishes inside a BKB window, matching item_black_king_bar own immunity clause); value 1 is physical (no named Dota mechanic lets a plain, uncredited attack deal magical or pure damage — a plurality of 97.55% clears the bar outright, 99.77% once already-named type-0 events are excluded); value 2 is magical (the tiered Dagon item family, 86/86 = 100% agreement, corrected 01.4-11 after a literal-tier-1-name witness bug undercounted it). Value 4 stays deliberately unnamed (pudge_meat_hook events split 86.22%/13.78%, under the 99% bar) — see apps/api/src/corpus/damageTypeTable.ts for the full authority per value. | — | — | — | — |

#### `gold_reason` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `gold_reason` | `gold_reason` | yes | yes | no | measured | An undecoded enum — absent from manta's own vendored protos entirely (no `.proto` message names it), so there is no wire type to even start a decode from. | — | — | — | — |

#### `inflictor_is_stolen_ability` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `inflictor_is_stolen_ability` | `inflictor_is_stolen_ability` | yes | yes | no | measured | Whether the inflictor is a stolen ability (e.g. Rubick's Spell Steal) — OBSERVED on 36/143 replays (restated 2026-08-31 from the original figure, one of the corpus's then-sixteen replays — a RARE-to-COMMON-adjacent reclassification, not a cosmetic restatement: 12,869 setOn today vs 290 setOn as originally minted, 44.4x). A field this plan's own must-haves did not name in advance. | — | — | — | — |

#### `is_ability_toggle_off` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `is_ability_toggle_off` | `is_ability_toggle_off` | yes | yes | yes | measured | The OFF-toggle mirror of `is_ability_toggle_on` — same measured toggle-flooding behaviour on attribute items (`item_power_treads`). | — | — | — | — |

#### `is_ability_toggle_on` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `is_ability_toggle_on` | `is_ability_toggle_on` | yes | yes | yes | measured | Whether this ITEM/ABILITY entry is a toggle turning ON rather than a genuine activation — measured directly: `item_power_treads`'s p90 of 81 uses and maximum of 420 (against a real activated item's ceiling of 14) is attribute toggling counted through this same entry type, not real activation. | — | — | — | — |

#### `is_target_hero` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `is_target_hero` | `is_target_hero` | yes | yes | yes | measured | Whether the wire considers the entry's target a hero. **False on a purchase whose target IS the buying hero** — measured on match 8934399513, pinned by `TestPurchasesSurviveTheTargetHeroFlag` in the parser's own test suite. Never filtered on for DEATH/DAMAGE either: the flag is banked as data and consulted nowhere in the parser. | — | — | — | — |

#### `is_visible_dire` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `is_visible_dire` | `is_visible_dire` | yes | yes | yes | measured | Fog state per the DIRE side at the instant of the entry — never sent as an explicit `false`: absence is the ONLY "not visible" reading (a pointer field, not a plain boolean with omitempty). Measured present on 3,910 of 4,265 heroDeath entries and 26,455 of 28,098 damage entries. Post-match use is Green under the founder's own 2026-08-11 test — the Dota client itself lets any replay viewer toggle full fog visibility. | — | — | — | — |

#### `is_visible_radiant` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `is_visible_radiant` | `is_visible_radiant` | yes | yes | yes | measured | Fog state per the RADIANT side at the instant of the entry — the Radiant-side mirror of `is_visible_dire`, same never-false-only-absent reading. Measured present on 3,883 of 4,265 heroDeath entries and 23,383 of 28,098 damage entries. Post-match use is Green under the founder's own 2026-08-11 test. | — | — | — | — |

#### `location_x` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `location_x` | `location_x` | yes | yes | no | measured | Numeric map coordinate — but its presence is entry-type dependent, a correction to an earlier withdrawn finding: on a DEATH entry it is NOT set at all (not zero — absent), while on GOLD and XP entries it IS set on every entry and carries a real world coordinate (e.g. -6700.0, inside the map's own playable range under the parser's world/128+127 transform). | — | — | — | — |

#### `location_y` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `location_y` | `location_y` | yes | yes | no | measured | The Y-axis mirror of `location_x` — same entry-type-dependent presence: absent on DEATH entries, set with a real coordinate on GOLD and XP entries. | — | — | — | — |

#### `networth` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `networth` | `networth` | yes | yes | yes | measured | Banked under the wire's own name. **NOT unspent gold** — the same misreading in its third costume: `value` on a death entry was the first (1.1% agreement), a DAMAGE entry's `networth` field was the second, and this combat-log `networth` field is explicitly flagged as the same trap by SPEC-0067's own note. | — | — | — | — |

#### `spell_generated_attack` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `spell_generated_attack` | `spell_generated_attack` | yes | yes | yes | measured | Whether the entry is an attack generated by a spell rather than an auto-attack — banked, but **never observed explicitly `false`** on this corpus, so it is unclear whether the wire ever sends a negative reading or the field is write-only-on-true. | — | — | — | — |

#### `target_source_name` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `target_source_name` | `target_source_name` | yes | yes | yes | measured | The combat log's OWNER field for the entry's target — the target-side mirror of `damage_source_name`, which is verified to name the owning hero on every entry it appears on. | — | — | — | — |

#### `value` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `value` | `value` | yes | yes | yes | measured | What the entry reports — and its meaning SWAPS by entry type. On a DEATH/CREEP_DEATH entry it is NOT gold: measured at 1.1% agreement against STRATZ's own bounty over 1,415 aligned events, and it varies 4-111 on the SAME unit whose vendor bounty is a steady 38 (SPEC-0042). On a PURCHASE entry it is an index into THIS replay's own name table — our parser reads it as `item`, Valve's own key, never a number (SPEC-0042; emitting the raw int would repeat the DEATH-entry mistake, since replay-local index 43 is `item_branches` while STRATZ's global item id 43 is a sentry ward). On other entry types (HEAL, ABILITY, ABILITY_TRIGGER, BUYBACK, GAME_STATE) it is banked opaque under the wire's own name — no measurement in this repo says what it holds there. | — | — | — | — |

### entities

#### `bClip3DSkyBoxNearToWorldFar` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `bClip3DSkyBoxNearToWorldFar` | `bClip3DSkyBoxNearToWorldFar` | — | no | — | — | — | — | — | — | — |

#### `blend` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `blend` | `blend` | — | no | — | — | — | — | — | — | — |

#### `blendtobackground` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `blendtobackground` | `blendtobackground` | — | no | — | — | — | — | — | — | — |

#### `CBodyComponent.m_angRotation` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_angRotation` | `CBodyComponent.m_angRotation` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_bClientClothCreationSuppressed` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bClientClothCreationSuppressed` | `CBodyComponent.m_bClientClothCreationSuppressed` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_bUseParentRenderBounds` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseParentRenderBounds` | `CBodyComponent.m_bUseParentRenderBounds` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_cellX` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_cellX` | `CBodyComponent.m_cellX` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_cellY` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_cellY` | `CBodyComponent.m_cellY` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_cellZ` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_cellZ` | `CBodyComponent.m_cellZ` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_flPlaybackRate` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPlaybackRate` | `CBodyComponent.m_flPlaybackRate` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_flRootBoneOffset_x` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRootBoneOffset_x` | `CBodyComponent.m_flRootBoneOffset_x` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_flRootBoneOffset_y` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRootBoneOffset_y` | `CBodyComponent.m_flRootBoneOffset_y` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_flRootBoneOffset_z` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRootBoneOffset_z` | `CBodyComponent.m_flRootBoneOffset_z` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_flScale` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flScale` | `CBodyComponent.m_flScale` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_flWeight` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flWeight` | `CBodyComponent.m_flWeight` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_hierarchyAttachName` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hierarchyAttachName` | `CBodyComponent.m_hierarchyAttachName` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_hModel` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hModel` | `CBodyComponent.m_hModel` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_hParent` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hParent` | `CBodyComponent.m_hParent` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_materialGroup` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_materialGroup` | `CBodyComponent.m_materialGroup` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_MeshGroupMask` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_MeshGroupMask` | `CBodyComponent.m_MeshGroupMask` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_name` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_name` | `CBodyComponent.m_name` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nAnimLoopMode` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAnimLoopMode` | `CBodyComponent.m_nAnimLoopMode` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nAnimStateNoInterpSerialNumber` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAnimStateNoInterpSerialNumber` | `CBodyComponent.m_nAnimStateNoInterpSerialNumber` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nIdealMotionType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nIdealMotionType` | `CBodyComponent.m_nIdealMotionType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nNewSequenceParity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nNewSequenceParity` | `CBodyComponent.m_nNewSequenceParity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nOutsideWorld` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nOutsideWorld` | `CBodyComponent.m_nOutsideWorld` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nResetEventsParity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nResetEventsParity` | `CBodyComponent.m_nResetEventsParity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_nRootBoneOffsetResetSerialNumber` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRootBoneOffsetResetSerialNumber` | `CBodyComponent.m_nRootBoneOffsetResetSerialNumber` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_vecX` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecX` | `CBodyComponent.m_vecX` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_vecY` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecY` | `CBodyComponent.m_vecY` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `CBodyComponent.m_vecZ` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecZ` | `CBodyComponent.m_vecZ` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a rendering/animation-state fact (position, rotation, model handle, bone offset). | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. | — | neutral | Rendering/animation-state machinery, not a fact about the controlling player's performance — matching `gameRules`'s own precedent for engine-internal data. |

#### `colorPrimary` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `colorPrimary` | `colorPrimary` | — | no | — | — | — | — | — | — | — |

#### `colorPrimaryLerpTo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `colorPrimaryLerpTo` | `colorPrimaryLerpTo` | — | no | — | — | — | — | — | — | — |

#### `colorSecondary` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `colorSecondary` | `colorSecondary` | — | no | — | — | — | — | — | — | — |

#### `colorSecondaryLerpTo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `colorSecondaryLerpTo` | `colorSecondaryLerpTo` | — | no | — | — | — | — | — | — | — |

#### `dirPrimary` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `dirPrimary` | `dirPrimary` | — | no | — | — | — | — | — | — | — |

#### `duration` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `duration` | `duration` | — | no | — | — | — | — | — | — | — |

#### `enable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `enable` | `enable` | — | no | — | — | — | — | — | — | — |

#### `end` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `end` | `end` | — | no | — | — | — | — | — | — | — |

#### `endLerpTo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `endLerpTo` | `endLerpTo` | — | no | — | — | — | — | — | — | — |

#### `exponent` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `exponent` | `exponent` | — | no | — | — | — | — | — | — | — |

#### `farz` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `farz` | `farz` | — | no | — | — | — | — | — | — | — |

#### `flClip3DSkyBoxNearToWorldFarOffset` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `flClip3DSkyBoxNearToWorldFarOffset` | `flClip3DSkyBoxNearToWorldFarOffset` | — | no | — | — | — | — | — | — | — |

#### `HDRColorScale` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `HDRColorScale` | `HDRColorScale` | — | no | — | — | — | — | — | — | — |

#### `lerptime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lerptime` | `lerptime` | — | no | — | — | — | — | — | — | — |

#### `localBits` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `localBits` | `localBits` | — | no | — | — | — | — | — | — | — |

#### `locallightscale` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `locallightscale` | `locallightscale` | — | no | — | — | — | — | — | — | — |

#### `m_angInitialAngles` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_angInitialAngles` | `m_angInitialAngles` | — | yes | — | — | — | — | — | — | — |

#### `m_anglediff` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_anglediff` | `m_anglediff` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_aPawns` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_aPawns` | `m_aPawns` | — | yes | — | — | — | — | — | — | — |

#### `m_aPlayers` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_aPlayers` | `m_aPlayers` | — | yes | — | — | — | — | — | — | — |

#### `m_bAbilityDraftCurrentPlayerHasPicked` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAbilityDraftCurrentPlayerHasPicked` | `m_bAbilityDraftCurrentPlayerHasPicked` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bActivated` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bActivated` | `m_bActivated` | — | yes | — | inferred | The field's name suggests whether the item/ability is in an activated (toggled-on) state. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bActive` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bActive` | `m_bActive` | — | yes | — | — | — | — | — | — | — |

#### `m_bAlertable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAlertable` | `m_bAlertable` | — | yes | — | — | — | — | — | — | — |

#### `m_bAllDraftRadiantFirst` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAllDraftRadiantFirst` | `m_bAllDraftRadiantFirst` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {false=2301, true=844}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bAllowOverrideVPK` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAllowOverrideVPK` | `m_bAllowOverrideVPK` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bAllRequiredPlaytestHeroesPicked` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAllRequiredPlaytestHeroesPicked` | `m_bAllRequiredPlaytestHeroesPicked` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bAltCastState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAltCastState` | `m_bAltCastState` | — | yes | — | inferred | The field's name suggests whether the ability is being cast via its alternate-cast binding. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bAlternateHeroGridsEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAlternateHeroGridsEnabled` | `m_bAlternateHeroGridsEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bAnimatedEveryTick` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAnimatedEveryTick` | `m_bAnimatedEveryTick` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bAnimateDuringGameplayPause` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAnimateDuringGameplayPause` | `m_bAnimateDuringGameplayPause` | — | yes | — | — | — | — | — | — | — |

#### `m_bArcanaKillstreakRecordBroken` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bArcanaKillstreakRecordBroken` | `m_bArcanaKillstreakRecordBroken` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 556 samples across 2 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bAutoCastState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAutoCastState` | `m_bAutoCastState` | — | yes | — | inferred | The field's name suggests whether the ability's auto-cast toggle is currently on. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bAutoCourierAutoBurst` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAutoCourierAutoBurst` | `m_bAutoCourierAutoBurst` | — | yes | — | — | — | — | — | — | — |

#### `m_bAutoCourierAutoDeliver` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAutoCourierAutoDeliver` | `m_bAutoCourierAutoDeliver` | — | yes | — | — | — | — | — | — | — |

#### `m_bAutoMarkForBuy` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAutoMarkForBuy` | `m_bAutoMarkForBuy` | — | yes | — | — | — | — | — | — | — |

#### `m_bBattleCup` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bBattleCup` | `m_bBattleCup` | — | yes | — | — | — | — | — | — | — |

#### `m_bBuybackProtectionEnabled` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bBuybackProtectionEnabled` | `m_bBuybackProtectionEnabled` | — | yes | — | — | — | — | — | — | — |

#### `m_bCanApplyTreeCostume` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanApplyTreeCostume` | `m_bCanApplyTreeCostume` | — | yes | — | — | — | — | — | — | — |

#### `m_bCanBeConsumed` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanBeConsumed` | `m_bCanBeConsumed` | — | yes | — | — | — | — | — | — | — |

#### `m_bCanBeDominated` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanBeDominated` | `m_bCanBeDominated` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_bCanBeUsedOutOfInventory` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanBeUsedOutOfInventory` | `m_bCanBeUsedOutOfInventory` | — | yes | — | — | — | — | — | — | — |

#### `m_bCanRespawn` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanRespawn` | `m_bCanRespawn` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bCanUseAllItems` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanUseAllItems` | `m_bCanUseAllItems` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bCanUseWards` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanUseWards` | `m_bCanUseWards` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bCastOnPickup` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCastOnPickup` | `m_bCastOnPickup` | — | yes | — | — | — | — | — | — | — |

#### `m_bCombinable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCombinable` | `m_bCombinable` | — | yes | — | — | — | — | — | — | — |

#### `m_bCombineLocked` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCombineLocked` | `m_bCombineLocked` | — | yes | — | — | — | — | — | — | — |

#### `m_bCreepHeroPickup` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCreepHeroPickup` | `m_bCreepHeroPickup` | — | yes | — | — | — | — | — | — | — |

#### `m_bCreepSpawningEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCreepSpawningEnabled` | `m_bCreepSpawningEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameAllowBattleMusic` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameAllowBattleMusic` | `m_bCustomGameAllowBattleMusic` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameAllowHeroPickMusic` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameAllowHeroPickMusic` | `m_bCustomGameAllowHeroPickMusic` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameAllowMusicAtGameStart` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameAllowMusicAtGameStart` | `m_bCustomGameAllowMusicAtGameStart` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameAllowSecondaryAbilitiesOnOtherUnits` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameAllowSecondaryAbilitiesOnOtherUnits` | `m_bCustomGameAllowSecondaryAbilitiesOnOtherUnits` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameDisableIK` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameDisableIK` | `m_bCustomGameDisableIK` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameEnablePickRules` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameEnablePickRules` | `m_bCustomGameEnablePickRules` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameSetupAutoLaunchEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameSetupAutoLaunchEnabled` | `m_bCustomGameSetupAutoLaunchEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomGameTeamSelectionLocked` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomGameTeamSelectionLocked` | `m_bCustomGameTeamSelectionLocked` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bCustomKillEffect` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCustomKillEffect` | `m_bCustomKillEffect` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bDataStringLocalized` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDataStringLocalized` | `m_bDataStringLocalized` | — | yes | — | — | — | — | — | — | — |

#### `m_bDeliverWhileVisibleOnly` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDeliverWhileVisibleOnly` | `m_bDeliverWhileVisibleOnly` | — | yes | — | — | — | — | — | — | — |

#### `m_bDisabled` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDisabled` | `m_bDisabled` | — | yes | — | — | — | — | — | — | — |

#### `m_bDisableWearables` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDisableWearables` | `m_bDisableWearables` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bDisassemblable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDisassemblable` | `m_bDisassemblable` | — | yes | — | — | — | — | — | — | — |

#### `m_bDisplayOwnership` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDisplayOwnership` | `m_bDisplayOwnership` | — | yes | — | — | — | — | — | — | — |

#### `m_bDroppable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bDroppable` | `m_bDroppable` | — | yes | — | — | — | — | — | — | — |

#### `m_bEntitiesSpawned` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bEntitiesSpawned` | `m_bEntitiesSpawned` | — | yes | — | — | — | — | — | — | — |

#### `m_bExperimentalGameplay` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bExperimentalGameplay` | `m_bExperimentalGameplay` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bFlashing` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFlashing` | `m_bFlashing` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bFlyingCourier` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFlyingCourier` | `m_bFlyingCourier` | — | yes | — | — | — | — | — | — | — |

#### `m_bForceUnsellable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bForceUnsellable` | `m_bForceUnsellable` | — | yes | — | — | — | — | — | — | — |

#### `m_bFreeCourierMode` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFreeCourierMode` | `m_bFreeCourierMode` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bFrozen` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFrozen` | `m_bFrozen` | — | yes | — | — | — | — | — | — | — |

#### `m_bFrozenCooldown` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFrozenCooldown` | `m_bFrozenCooldown` | — | yes | — | measured | Whether the entity's cooldown is currently frozen (e.g. by a cooldown-pausing effect) — one of the six keys read off every item and ability entity, and one of the `opt*` fields SPEC-0080 §A found necessary to marshal ABSENCE as an explicit null rather than collapsing it into a zero. | — | — | — | — |

#### `m_bFSMStashAfter` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFSMStashAfter` | `m_bFSMStashAfter` | — | yes | — | — | — | — | — | — | — |

#### `m_bGamePaused` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bGamePaused` | `m_bGamePaused` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {false=3144, true=1}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bGGCalled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bGGCalled` | `m_bGGCalled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bGloballyCombinable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bGloballyCombinable` | `m_bGloballyCombinable` | — | yes | — | — | — | — | — | — | — |

#### `m_bGoldenRoshan` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bGoldenRoshan` | `m_bGoldenRoshan` | — | yes | — | — | — | — | — | — | — |

#### `m_bGrantedByFacet` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bGrantedByFacet` | `m_bGrantedByFacet` | — | yes | — | inferred | The field's name suggests whether this ability was granted by the hero's selected facet rather than being present on every facet. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bGravityDisabled` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bGravityDisabled` | `m_bGravityDisabled` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bHasUpgradeableAbilities` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHasUpgradeableAbilities` | `m_bHasUpgradeableAbilities` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bHeroRespawnEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHeroRespawnEnabled` | `m_bHeroRespawnEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bHeroStatue` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHeroStatue` | `m_bHeroStatue` | — | yes | — | — | — | — | — | — | — |

#### `m_bHidden` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHidden` | `m_bHidden` | — | yes | — | inferred | The field's name suggests whether this ability is hidden from the ability bar / UI. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bHideBlacklistedHeroes` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHideBlacklistedHeroes` | `m_bHideBlacklistedHeroes` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bHideKillMessageHeaders` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHideKillMessageHeaders` | `m_bHideKillMessageHeaders` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bHideWearableButDrawAdditionalWearables` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHideWearableButDrawAdditionalWearables` | `m_bHideWearableButDrawAdditionalWearables` | — | yes | — | — | — | — | — | — | — |

#### `m_bHUDTimerTutorialMode` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHUDTimerTutorialMode` | `m_bHUDTimerTutorialMode` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIllusionHasTree` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIllusionHasTree` | `m_bIllusionHasTree` | — | yes | — | — | — | — | — | — | — |

#### `m_bInAbilityPhase` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bInAbilityPhase` | `m_bInAbilityPhase` | — | yes | — | — | — | — | — | — | — |

#### `m_bInIndefiniteCooldown` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bInIndefiniteCooldown` | `m_bInIndefiniteCooldown` | — | yes | — | measured | Whether the entity is in an indefinite (never-expiring until a trigger) cooldown state — one of the six keys read off every item and ability entity. | — | — | — | — |

#### `m_bInitialized` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bInitialized` | `m_bInitialized` | — | yes | — | — | — | — | — | — | — |

#### `m_bInitiallyPopulateInterpHistory` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bInitiallyPopulateInterpHistory` | `m_bInitiallyPopulateInterpHistory` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bInitiallySellable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bInitiallySellable` | `m_bInitiallySellable` | — | yes | — | — | — | — | — | — | — |

#### `m_bInShowCaseMode` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bInShowCaseMode` | `m_bInShowCaseMode` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsAncient` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsAncient` | `m_bIsAncient` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bIsBossCreature` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsBossCreature` | `m_bIsBossCreature` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bIsClone` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsClone` | `m_bIsClone` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bIsGeneratingEconItem` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsGeneratingEconItem` | `m_bIsGeneratingEconItem` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsGuidePlayer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsGuidePlayer` | `m_bIsGuidePlayer` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsInCinematicMode` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsInCinematicMode` | `m_bIsInCinematicMode` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsItemVisibleOnGeneratedEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsItemVisibleOnGeneratedEntity` | `m_bIsItemVisibleOnGeneratedEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsLoadingScenario` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsLoadingScenario` | `m_bIsLoadingScenario` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsLowPriorityHoverItem` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsLowPriorityHoverItem` | `m_bIsLowPriorityHoverItem` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsMangoTree` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsMangoTree` | `m_bIsMangoTree` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsMoving` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsMoving` | `m_bIsMoving` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bIsNeutralActiveDrop` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsNeutralActiveDrop` | `m_bIsNeutralActiveDrop` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsNeutralPassiveDrop` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsNeutralPassiveDrop` | `m_bIsNeutralPassiveDrop` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsNeutralUnitType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsNeutralUnitType` | `m_bIsNeutralUnitType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bIsNewPlayer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsNewPlayer` | `m_bIsNewPlayer` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsNightstalkerNight` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsNightstalkerNight` | `m_bIsNightstalkerNight` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsOutpost` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsOutpost` | `m_bIsOutpost` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsPartOfFowSystem` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsPartOfFowSystem` | `m_bIsPartOfFowSystem` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsPhantom` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsPhantom` | `m_bIsPhantom` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bIsPlayerDraft` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsPlayerDraft` | `m_bIsPlayerDraft` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsRandomingEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsRandomingEnabled` | `m_bIsRandomingEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {false=999, true=2146}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsSummoned` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsSummoned` | `m_bIsSummoned` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bIsTemporaryDay` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsTemporaryDay` | `m_bIsTemporaryDay` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsTemporaryNight` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsTemporaryNight` | `m_bIsTemporaryNight` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {false=3141, true=4}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bIsUpgradeable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsUpgradeable` | `m_bIsUpgradeable` | — | yes | — | — | — | — | — | — | — |

#### `m_bIsWaitingToSpawn` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsWaitingToSpawn` | `m_bIsWaitingToSpawn` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bItemEnabled` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bItemEnabled` | `m_bItemEnabled` | — | yes | — | — | — | — | — | — | — |

#### `m_bKillable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bKillable` | `m_bKillable` | — | yes | — | — | — | — | — | — | — |

#### `m_bKnownTeamMismatch` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bKnownTeamMismatch` | `m_bKnownTeamMismatch` | — | yes | — | — | — | — | — | — | — |

#### `m_bManualRequest` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bManualRequest` | `m_bManualRequest` | — | yes | — | — | — | — | — | — | — |

#### `m_bMarkForSell` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bMarkForSell` | `m_bMarkForSell` | — | yes | — | — | — | — | — | — | — |

#### `m_bMatchSignoutComplete` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bMatchSignoutComplete` | `m_bMatchSignoutComplete` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {false=3099, true=46}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bMeleeBarracksDestroyed` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bMeleeBarracksDestroyed` | `m_bMeleeBarracksDestroyed` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bNeverDisassemble` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNeverDisassemble` | `m_bNeverDisassemble` | — | yes | — | — | — | — | — | — | — |

#### `m_bNextRuneIsWater` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNextRuneIsWater` | `m_bNextRuneIsWater` | — | yes | — | — | — | — | — | — | — |

#### `m_bNoClipEnabled` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNoClipEnabled` | `m_bNoClipEnabled` | — | yes | — | — | — | — | — | — | — |

#### `m_bNoFreeze` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNoFreeze` | `m_bNoFreeze` | — | yes | — | — | — | — | — | — | — |

#### `m_bNoInterpolate` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNoInterpolate` | `m_bNoInterpolate` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bNoRamp` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNoRamp` | `m_bNoRamp` | — | yes | — | — | — | — | — | — | — |

#### `m_bNoSave` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNoSave` | `m_bNoSave` | — | yes | — | — | — | — | — | — | — |

#### `m_bNPCVisibleState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bNPCVisibleState` | `m_bNPCVisibleState` | — | yes | — | — | — | — | — | — | — |

#### `m_bObstructedVision` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bObstructedVision` | `m_bObstructedVision` | — | yes | — | — | — | — | — | — | — |

#### `m_bOfrendaEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bOfrendaEnabled` | `m_bOfrendaEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bOnlyPlayerHeroPickup` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bOnlyPlayerHeroPickup` | `m_bOnlyPlayerHeroPickup` | — | yes | — | — | — | — | — | — | — |

#### `m_bOwnerModelChanged` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bOwnerModelChanged` | `m_bOwnerModelChanged` | — | yes | — | — | — | — | — | — | — |

#### `m_bPermanent` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bPermanent` | `m_bPermanent` | — | yes | — | — | — | — | — | — | — |

#### `m_bPurchasable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bPurchasable` | `m_bPurchasable` | — | yes | — | — | — | — | — | — | — |

#### `m_bPurchasedWhileDead` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bPurchasedWhileDead` | `m_bPurchasedWhileDead` | — | yes | — | — | — | — | — | — | — |

#### `m_bRecipe` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bRecipe` | `m_bRecipe` | — | yes | — | inferred | The field's name suggests whether this item entity is a recipe component rather than a finished item. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bRecipeConsumesCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bRecipeConsumesCharges` | `m_bRecipeConsumesCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_bRefCountsModifiers` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bRefCountsModifiers` | `m_bRefCountsModifiers` | — | yes | — | — | — | — | — | — | — |

#### `m_bReflection` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bReflection` | `m_bReflection` | — | yes | — | — | — | — | — | — | — |

#### `m_bReincarnating` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bReincarnating` | `m_bReincarnating` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_bRenderToCubemaps` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bRenderToCubemaps` | `m_bRenderToCubemaps` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bReplicated` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bReplicated` | `m_bReplicated` | — | yes | — | — | — | — | — | — | — |

#### `m_bRequiresCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bRequiresCharges` | `m_bRequiresCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_bSameHeroSelectionEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bSameHeroSelectionEnabled` | `m_bSameHeroSelectionEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bScriptDisableRespawns` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bScriptDisableRespawns` | `m_bScriptDisableRespawns` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bSelectionRingVisible` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bSelectionRingVisible` | `m_bSelectionRingVisible` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bSellable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bSellable` | `m_bSellable` | — | yes | — | — | — | — | — | — | — |

#### `m_bShouldAnimateDuringGameplayPause` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bShouldAnimateDuringGameplayPause` | `m_bShouldAnimateDuringGameplayPause` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bShouldDoFlyHeightVisual` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bShouldDoFlyHeightVisual` | `m_bShouldDoFlyHeightVisual` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_bShowDroppedItemTooltip` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bShowDroppedItemTooltip` | `m_bShowDroppedItemTooltip` | — | yes | — | — | — | — | — | — | — |

#### `m_bShowOnMinimap` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bShowOnMinimap` | `m_bShowOnMinimap` | — | yes | — | — | — | — | — | — | — |

#### `m_bStackable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bStackable` | `m_bStackable` | — | yes | — | — | — | — | — | — | — |

#### `m_bStashEnabled` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bStashEnabled` | `m_bStashEnabled` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_bStealable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bStealable` | `m_bStealable` | — | yes | — | inferred | The field's name suggests whether this ability CAN be stolen by an effect like Rubick's Spell Steal. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bStolen` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bStolen` | `m_bStolen` | — | yes | — | inferred | The field's name suggests whether this ability was acquired via a steal effect (e.g. Rubick's Spell Steal) rather than being the unit's own native ability. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bStolenScepter` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bStolenScepter` | `m_bStolenScepter` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_bSuggestedLaneJungle` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bSuggestedLaneJungle` | `m_bSuggestedLaneJungle` | — | yes | — | — | — | — | — | — | — |

#### `m_bSuggestedLaneRoam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bSuggestedLaneRoam` | `m_bSuggestedLaneRoam` | — | yes | — | — | — | — | — | — | — |

#### `m_bTakesDamage` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTakesDamage` | `m_bTakesDamage` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_bTeamCanSeeExactRoshanTimer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTeamCanSeeExactRoshanTimer` | `m_bTeamCanSeeExactRoshanTimer` | — | yes | — | — | — | — | — | — | — |

#### `m_bTeamCanSeeNextPowerRune` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTeamCanSeeNextPowerRune` | `m_bTeamCanSeeNextPowerRune` | — | yes | — | — | — | — | — | — | — |

#### `m_bTeamComplete` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTeamComplete` | `m_bTeamComplete` | — | yes | — | — | — | — | — | — | — |

#### `m_bTeamIsHomeTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTeamIsHomeTeam` | `m_bTeamIsHomeTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_bTier1TowerDestroyed` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTier1TowerDestroyed` | `m_bTier1TowerDestroyed` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bTier2TowerDestroyed` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTier2TowerDestroyed` | `m_bTier2TowerDestroyed` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bTier3TowerDestroyed` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bTier3TowerDestroyed` | `m_bTier3TowerDestroyed` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bToggleState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bToggleState` | `m_bToggleState` | — | yes | — | inferred | The field's name suggests the current on/off state of a toggleable item or ability — the same shape `is_ability_toggle_on`/`is_ability_toggle_off` name on the combat log, but this is a DIFFERENT (entity-state) field with no cross-check performed between the two. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bUpgradedWithTome` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUpgradedWithTome` | `m_bUpgradedWithTome` | — | yes | — | inferred | The field's name suggests whether this ability's level was raised using a Tome of Knowledge rather than a normal skill point. No source among the four permitted inputs states this; the reading is unverified. | — | — | — | — |

#### `m_bUpgradeRecommended` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUpgradeRecommended` | `m_bUpgradeRecommended` | — | yes | — | — | — | — | — | — | — |

#### `m_bUseAnimGraph` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseAnimGraph` | `m_bUseAnimGraph` | — | yes | — | — | — | — | — | — | — |

#### `m_bUseBaseGoldBountyOnHeroes` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseBaseGoldBountyOnHeroes` | `m_bUseBaseGoldBountyOnHeroes` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bUseCustomHeroXPValue` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseCustomHeroXPValue` | `m_bUseCustomHeroXPValue` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bUseHitboxesForRenderBox` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseHitboxesForRenderBox` | `m_bUseHitboxesForRenderBox` | — | yes | — | — | — | — | — | — | — |

#### `m_bUseNewLogic` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseNewLogic` | `m_bUseNewLogic` | — | yes | — | — | — | — | — | — | — |

#### `m_bUseUniversalShopMode` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUseUniversalShopMode` | `m_bUseUniversalShopMode` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bUsingAssistedCameraOperator` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUsingAssistedCameraOperator` | `m_bUsingAssistedCameraOperator` | — | yes | — | — | — | — | — | — | — |

#### `m_bUsingCameraMan` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bUsingCameraMan` | `m_bUsingCameraMan` | — | yes | — | — | — | — | — | — | — |

#### `m_bValid` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bValid` | `m_bValid` | — | yes | — | — | — | — | — | — | — |

#### `m_bvDisabledHitGroups.N` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bvDisabledHitGroups` | `m_bvDisabledHitGroups.N` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_bWhiteListEnabled` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bWhiteListEnabled` | `m_bWhiteListEnabled` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a raw engine boolean (match pause, game-mode toggle, tower-destroyed marker) — the underlying EVENTS these flags mirror (a pause, a tower kill) are already reachable through the combat-log layer with a real referee; a duplicate route on the config mirror would add no teaching value. |

#### `m_bWorldLayerVisible` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bWorldLayerVisible` | `m_bWorldLayerVisible` | — | yes | — | — | — | — | — | — | — |

#### `m_bWorldTreeState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bWorldTreeState` | `m_bWorldTreeState` | — | yes | — | — | — | — | — | — | — |

#### `m_clrRender` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_clrRender` | `m_clrRender` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_CollisionGroup` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CollisionGroup` | `m_CollisionGroup` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_CompendiumChallengeCoinReward` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeCoinReward` | `m_CompendiumChallengeCoinReward` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeCoinSplash` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeCoinSplash` | `m_CompendiumChallengeCoinSplash` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeCompleted` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeCompleted` | `m_CompendiumChallengeCompleted` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeEventID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeEventID` | `m_CompendiumChallengeEventID` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeFailed` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeFailed` | `m_CompendiumChallengeFailed` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeInfo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeInfo` | `m_CompendiumChallengeInfo` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengePointReward` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengePointReward` | `m_CompendiumChallengePointReward` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeProgress` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeProgress` | `m_CompendiumChallengeProgress` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumChallengeSequenceID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumChallengeSequenceID` | `m_CompendiumChallengeSequenceID` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumCoinWager` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumCoinWager` | `m_CompendiumCoinWager` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumCoinWagerResults` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumCoinWagerResults` | `m_CompendiumCoinWagerResults` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumRankWagers` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumRankWagers` | `m_CompendiumRankWagers` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumTokenWagerItemID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumTokenWagerItemID` | `m_CompendiumTokenWagerItemID` | — | yes | — | — | — | — | — | — | — |

#### `m_CompendiumWagerTokenBonusPct` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CompendiumWagerTokenBonusPct` | `m_CompendiumWagerTokenBonusPct` | — | yes | — | — | — | — | — | — | — |

#### `m_CustomHealthbarColor` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CustomHealthbarColor` | `m_CustomHealthbarColor` | — | yes | — | — | — | — | — | — | — |

#### `m_CustomHealthLabel` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CustomHealthLabel` | `m_CustomHealthLabel` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_CustomHealthLabelColor` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CustomHealthLabelColor` | `m_CustomHealthLabelColor` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_CustomVictoryMessage` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CustomVictoryMessage` | `m_CustomVictoryMessage` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_eFSMShop` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eFSMShop` | `m_eFSMShop` | — | yes | — | — | — | — | — | — | — |

#### `m_eFSMState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eFSMState` | `m_eFSMState` | — | yes | — | — | — | — | — | — | — |

#### `m_ePlayerDraftState` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ePlayerDraftState` | `m_ePlayerDraftState` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_eRoshanPhase` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eRoshanPhase` | `m_eRoshanPhase` | — | yes | — | — | — | — | — | — | — |

#### `m_eTormentorLocation` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eTormentorLocation` | `m_eTormentorLocation` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {0=206, 1=2939}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_eTormentorSpawnPhase` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eTormentorSpawnPhase` | `m_eTormentorSpawnPhase` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {0=2675, 1=470}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_eventID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eventID` | `m_eventID` | — | yes | — | — | — | — | — | — | — |

#### `m_fAbilityChargeRestoreTimeRemaining` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fAbilityChargeRestoreTimeRemaining` | `m_fAbilityChargeRestoreTimeRemaining` | — | yes | — | — | — | — | — | — | — |

#### `m_fadeMaxDist` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fadeMaxDist` | `m_fadeMaxDist` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_fadeMinDist` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fadeMinDist` | `m_fadeMinDist` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_fBadGlyphCooldown` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fBadGlyphCooldown` | `m_fBadGlyphCooldown` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=37); an exact median is not computable from a partial set), max 3198.533447265625] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_fBadRadarCooldown` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fBadRadarCooldown` | `m_fBadRadarCooldown` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=33); an exact median is not computable from a partial set), max 3178.900146484375] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_fCooldown` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fCooldown` | `m_fCooldown` | — | yes | — | measured | One of six keys read off every item and ability entity. VERIFIED as seconds REMAINING (SPEC-0080 §A): 96.6% agreement (2,604/2,696) against a ready-tick referee where the two named alternatives (absolute-ready-tick, elapsed-since-use) are dead at ZERO agreement. Recorded OPAQUE here per SPEC-0090 §D regardless of that verified reading, as the pair's retirement path: `m_flCooldownLength`'s own meaning is NOT settled the same way, and describing the pair together risks the pair being read as equally solved. `m_fCooldown`'s own reading may be cited from the SPEC-0080 verdict directly. | — | — | — | — |

#### `m_fEffects` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fEffects` | `m_fEffects` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_fFlags` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fFlags` | `m_fFlags` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_fGoodGlyphCooldown` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fGoodGlyphCooldown` | `m_fGoodGlyphCooldown` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=35); an exact median is not computable from a partial set), max 3793.43359375] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_fGoodRadarCooldown` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fGoodRadarCooldown` | `m_fGoodRadarCooldown` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=39); an exact median is not computable from a partial set), max 3666.400146484375] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_fHealing` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fHealing` | `m_fHealing` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's combat keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_fHeroStatueCycle` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fHeroStatueCycle` | `m_fHeroStatueCycle` | — | yes | — | — | — | — | — | — | — |

#### `m_flAbilityMuteDuration` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAbilityMuteDuration` | `m_flAbilityMuteDuration` | — | yes | — | — | — | — | — | — | — |

#### `m_flAgility` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAgility` | `m_flAgility` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flAgilityTotal` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAgilityTotal` | `m_flAgilityTotal` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flAim` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAim` | `m_flAim` | — | yes | — | — | — | — | — | — | — |

#### `m_flAnimTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAnimTime` | `m_flAnimTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flAspectRatio` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAspectRatio` | `m_flAspectRatio` | — | yes | — | — | — | — | — | — | — |

#### `m_flAssembledTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAssembledTime` | `m_flAssembledTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flAutoExposureMax` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAutoExposureMax` | `m_flAutoExposureMax` | — | yes | — | — | — | — | — | — | — |

#### `m_flAutoExposureMin` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flAutoExposureMin` | `m_flAutoExposureMin` | — | yes | — | — | — | — | — | — | — |

#### `m_flBaseAttackTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flBaseAttackTime` | `m_flBaseAttackTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flBuybackCooldownTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flBuybackCooldownTime` | `m_flBuybackCooldownTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flBuybackCostTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flBuybackCostTime` | `m_flBuybackCostTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flBuybackGoldLimitTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flBuybackGoldLimitTime` | `m_flBuybackGoldLimitTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flCameraZoomAmount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCameraZoomAmount` | `m_flCameraZoomAmount` | — | yes | — | — | — | — | — | — | — |

#### `m_flCapsuleRadius` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCapsuleRadius` | `m_flCapsuleRadius` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flCastStartTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCastStartTime` | `m_flCastStartTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flChannelStartTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flChannelStartTime` | `m_flChannelStartTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flCooldownLength` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCooldownLength` | `m_flCooldownLength` | — | yes | — | measured | The cooldown's total duration — but a wire `0` here is a READING, never "no cooldown": SPEC-0080 §A2b measured that 98.5% of its ceiling misses sat against a wire-0 length, and this build's own parse found 64 slot-seconds carrying a literal `cooldownLength: 0` while `cooldown` (the REMAINING side) was above 50 s. §A2b's own reading MISSED its 0.99 threshold at 94.0% (6,684,278/7,108,050). The BKB-specific referee anchors it at 95 s (`data/mechanics-snapshot.json`, patch 7.41e, 2026-07-30) — the retirement path this pair still owes: whether the value is remaining-time, absolute-ready-time or last-started must be refereed against that known case before either of this pair enters any future spec as a settled meaning. | — | — | — | — |

#### `m_flCreateTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCreateTime` | `m_flCreateTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flCreepMinimapIconScale` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCreepMinimapIconScale` | `m_flCreepMinimapIconScale` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flCustomBuybackCooldown` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCustomBuybackCooldown` | `m_flCustomBuybackCooldown` | — | yes | — | — | — | — | — | — | — |

#### `m_flCustomGameEndDelay` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCustomGameEndDelay` | `m_flCustomGameEndDelay` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flCustomGameSetupAutoLaunchDelay` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCustomGameSetupAutoLaunchDelay` | `m_flCustomGameSetupAutoLaunchDelay` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `30` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flCustomGameSetupTimeout` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCustomGameSetupTimeout` | `m_flCustomGameSetupTimeout` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flCustomStats` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCustomStats` | `m_flCustomStats` | — | yes | — | — | — | — | — | — | — |

#### `m_flCustomVictoryMessageDuration` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCustomVictoryMessageDuration` | `m_flCustomVictoryMessageDuration` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flCycle` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flCycle` | `m_flCycle` | — | yes | — | — | — | — | — | — | — |

#### `m_flDaytimeStart` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flDaytimeStart` | `m_flDaytimeStart` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0.25` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flDeathTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flDeathTime` | `m_flDeathTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flDuration` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flDuration` | `m_flDuration` | — | yes | — | — | — | — | — | — | — |

#### `m_flElasticity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flElasticity` | `m_flElasticity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flEnableTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flEnableTime` | `m_flEnableTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flExposureAdaptationSpeedDown` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flExposureAdaptationSpeedDown` | `m_flExposureAdaptationSpeedDown` | — | yes | — | — | — | — | — | — | — |

#### `m_flExposureAdaptationSpeedUp` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flExposureAdaptationSpeedUp` | `m_flExposureAdaptationSpeedUp` | — | yes | — | — | — | — | — | — | — |

#### `m_flFadeScale` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flFadeScale` | `m_flFadeScale` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flFreezeTransitionDuration` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flFreezeTransitionDuration` | `m_flFreezeTransitionDuration` | — | yes | — | — | — | — | — | — | — |

#### `m_flFriction` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flFriction` | `m_flFriction` | — | yes | — | — | — | — | — | — | — |

#### `m_flGameEndTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGameEndTime` | `m_flGameEndTime` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 12 distinct values across 3145 banked samples (11 replays): {0=3099, 2027.9668=4, 2035.4001=4, 2278.1667=4, 2366.9668=5, 2421.3=4, 2809.6=4, 2985.8667=4, 2999.2002=4, 3092.2002=5, 3491.8335=4, 3531.067=4}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flGameLoadTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGameLoadTime` | `m_flGameLoadTime` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flGameStartTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGameStartTime` | `m_flGameStartTime` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 12 distinct values across 3145 banked samples (11 replays): {0=2279, 220.36668=102, 225.63335=70, 227.56668=58, 229.06668=88, 232.86668=58, 244.80002=68, 251.53334=87, 255.80002=80, 263.53336=102, 270.86667=65, 301.00003=88}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flGGEndsAtTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGGEndsAtTime` | `m_flGGEndsAtTime` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flGlowBackfaceMult` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGlowBackfaceMult` | `m_flGlowBackfaceMult` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flGlowStartTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGlowStartTime` | `m_flGlowStartTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flGlowTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGlowTime` | `m_flGlowTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flGravityScale` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flGravityScale` | `m_flGravityScale` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flHealthRegen` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flHealthRegen` | `m_flHealthRegen` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_flHealthThinkRegen` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flHealthThinkRegen` | `m_flHealthThinkRegen` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_flHeroDamage` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flHeroDamage` | `m_flHeroDamage` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's combat keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_flHeroMinimapIconScale` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flHeroMinimapIconScale` | `m_flHeroMinimapIconScale` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flHeroPickStateTransitionTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flHeroPickStateTransitionTime` | `m_flHeroPickStateTransitionTime` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 41.66666793823242, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=37); an exact median is not computable from a partial set), max 163.1666717529297] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flHeroSelectPenaltyTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flHeroSelectPenaltyTime` | `m_flHeroSelectPenaltyTime` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `30` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flIntellect` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flIntellect` | `m_flIntellect` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flIntellectTotal` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flIntellectTotal` | `m_flIntellectTotal` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flLastAttackTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastAttackTime` | `m_flLastAttackTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flLastDamageTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastDamageTime` | `m_flLastDamageTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flLastDealtDamageTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastDealtDamageTime` | `m_flLastDealtDamageTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flLastDispellTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastDispellTime` | `m_flLastDispellTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flLastReportedMissedSnapshotRate` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastReportedMissedSnapshotRate` | `m_flLastReportedMissedSnapshotRate` | — | yes | — | — | — | — | — | — | — |

#### `m_flLastSpawnTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastSpawnTime` | `m_flLastSpawnTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flLongestGazeDuration` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLongestGazeDuration` | `m_flLongestGazeDuration` | — | yes | — | — | — | — | — | — | — |

#### `m_flLongestShackleDuration` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLongestShackleDuration` | `m_flLongestShackleDuration` | — | yes | — | — | — | — | — | — | — |

#### `m_flMagicalResistanceValue` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flMagicalResistanceValue` | `m_flMagicalResistanceValue` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. The pair `01.2-04` deferred and «хто і як резистив» needs. How the value moves across a match is NOT measurable from this artifact (no per-tick timestamp axis survives the merge). No rung-2 tie is buildable: `data/mechanics-snapshot.json` carries exactly two top-level data groups (`abilities`, `items`) and no per-hero base-stat table. No rung-1 tie is buildable either (no joint co-occurrence with a damage event at the same tick survives the census merge). | hero-resistance-mitigation-view (tier 3) | 3 | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flMana` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flMana` | `m_flMana` | — | yes | — | measured | The hero's own current mana, sampled once per second while alive. In bounds on 100.0% of 373,119 rows (`mana == 0` a real reading on 1.7%), but a CORPSE for the one job it was wanted for: as a referee for a KNOWN item-use expenditure it fired its own pre-registered kill rule — the mana drop after a logged use only clears its datafeed cost on 64.8% (1,962/3,026) of qualifying uses against a 0.75 bar. By SPEC-0080's silence rule this closes the whole "he had a stun, it was up, and he had the mana" shape, not just the mana half. | Describes the hero's own live mana state — `enemy` per the individual-identity default (never a blanket `player`, D-13). Cited as a CORPSE for the mana-expenditure referee job (64.8% vs a 0.75 bar) — the citation carries that limit forward, never softened. | — | enemy | Describes the hero's own live mana state — `enemy` per the individual-identity default (never a blanket `player`, D-13). Cited as a CORPSE for the mana-expenditure referee job (64.8% vs a 0.75 bar) — the citation carries that limit forward, never softened. |

#### `m_flManaRegen` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flManaRegen` | `m_flManaRegen` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_flManaThinkRegen` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flManaThinkRegen` | `m_flManaThinkRegen` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_flMaxMana` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flMaxMana` | `m_flMaxMana` | — | yes | — | measured | The hero's own maximum mana at the sampled second — the denominator for `m_flMana`, same 100.0% in-bounds standing over 373,119 rows. | The denominator for `m_flMana`'s fraction — same subject reasoning as `m_flMana`. | — | enemy | The denominator for `m_flMana`'s fraction — same subject reasoning as `m_flMana`. |

#### `m_flMaxspeed` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flMaxspeed` | `m_flMaxspeed` | — | yes | — | — | — | — | — | — | — |

#### `m_flMinimapIconSize` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flMinimapIconSize` | `m_flMinimapIconSize` | — | yes | — | — | — | — | — | — | — |

#### `m_flMusicOperatorVals` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flMusicOperatorVals` | `m_flMusicOperatorVals` | — | yes | — | — | — | — | — | — | — |

#### `m_flNavIgnoreUntilTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flNavIgnoreUntilTime` | `m_flNavIgnoreUntilTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flNeutralInitialSpawnOffset` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flNeutralInitialSpawnOffset` | `m_flNeutralInitialSpawnOffset` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_flNextSpawnTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flNextSpawnTime` | `m_flNextSpawnTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flNighttimeStart` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flNighttimeStart` | `m_flNighttimeStart` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0.75` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flOverride_dota_hero_selection_time` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverride_dota_hero_selection_time` | `m_flOverride_dota_hero_selection_time` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flOverride_dota_postgame_time` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverride_dota_postgame_time` | `m_flOverride_dota_postgame_time` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flOverride_dota_pregame_time` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverride_dota_pregame_time` | `m_flOverride_dota_pregame_time` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flOverride_dota_rune_spawn_time` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverride_dota_rune_spawn_time` | `m_flOverride_dota_rune_spawn_time` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flOverride_dota_strategy_time` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverride_dota_strategy_time` | `m_flOverride_dota_strategy_time` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flOverride_dota_team_showcase_duration` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverride_dota_team_showcase_duration` | `m_flOverride_dota_team_showcase_duration` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flOverrideCastPoint` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flOverrideCastPoint` | `m_flOverrideCastPoint` | — | yes | — | — | — | — | — | — | — |

#### `m_flPhysicalArmorValue` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPhysicalArmorValue` | `m_flPhysicalArmorValue` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. The pair `01.2-04` deferred and «хто і як резистив» needs. How the value moves across a match is NOT measurable from this artifact (no per-tick timestamp axis survives the merge). No rung-2 tie is buildable: `data/mechanics-snapshot.json` carries exactly two top-level data groups (`abilities`, `items`) and no per-hero base-stat table. No rung-1 tie is buildable either (no joint co-occurrence with a damage event at the same tick survives the census merge). | hero-resistance-mitigation-view (tier 3) | 3 | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flPlayerBountyTimestamp` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPlayerBountyTimestamp` | `m_flPlayerBountyTimestamp` | — | yes | — | — | — | — | — | — | — |

#### `m_flPreGameStartTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPreGameStartTime` | `m_flPreGameStartTime` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 12 distinct values across 3145 banked samples (11 replays): {0=2249, 130.33334=105, 135.6=73, 137.53334=61, 139.03334=90, 142.86667=61, 154.8=71, 161.50002=89, 165.8=83, 173.50002=105, 180.83334=67, 210.96667=91}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flPreSimTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPreSimTime` | `m_flPreSimTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flPrevCycle` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPrevCycle` | `m_flPrevCycle` | — | yes | — | — | — | — | — | — | — |

#### `m_flPurchaseTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flPurchaseTime` | `m_flPurchaseTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flReclaimTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flReclaimTime` | `m_flReclaimTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flRefresherLastCooldown` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRefresherLastCooldown` | `m_flRefresherLastCooldown` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flRefresherUseTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRefresherUseTime` | `m_flRefresherUseTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flRespawnTime` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRespawnTime` | `m_flRespawnTime` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flRespawnTimePenalty` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRespawnTimePenalty` | `m_flRespawnTimePenalty` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flRoshanPhaseEndTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRoshanPhaseEndTime` | `m_flRoshanPhaseEndTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flRoshanPhaseStartTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRoshanPhaseStartTime` | `m_flRoshanPhaseStartTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flRuneMinimapIconScale` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRuneMinimapIconScale` | `m_flRuneMinimapIconScale` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_flRuneTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flRuneTime` | `m_flRuneTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flShadowStrength` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flShadowStrength` | `m_flShadowStrength` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flSimulationTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flSimulationTime` | `m_flSimulationTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flSpawnedAt` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flSpawnedAt` | `m_flSpawnedAt` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flStartSequenceCycle` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flStartSequenceCycle` | `m_flStartSequenceCycle` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_flStartTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flStartTime` | `m_flStartTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flStateTransitionTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flStateTransitionTime` | `m_flStateTransitionTime` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 1, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=33); an exact median is not computable from a partial set), max 3891.06689453125] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flStrength` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flStrength` | `m_flStrength` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flStrengthTotal` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flStrengthTotal` | `m_flStrengthTotal` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_flSuggestedWardWeights` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flSuggestedWardWeights` | `m_flSuggestedWardWeights` | — | yes | — | — | — | — | — | — | — |

#### `m_flTauntCooldown` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTauntCooldown` | `m_flTauntCooldown` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flTauntCooldown2` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTauntCooldown2` | `m_flTauntCooldown2` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_flTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTime` | `m_flTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flTimeScale` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTimeScale` | `m_flTimeScale` | — | yes | — | — | — | — | — | — | — |

#### `m_flTonemapEVSmoothingRange` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTonemapEVSmoothingRange` | `m_flTonemapEVSmoothingRange` | — | yes | — | — | — | — | — | — | — |

#### `m_flTormentorPhaseEndTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTormentorPhaseEndTime` | `m_flTormentorPhaseEndTime` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {0=2719, 1200=426}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flTormentorPhaseStartTime` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTormentorPhaseStartTime` | `m_flTormentorPhaseStartTime` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 4 distinct values across 3145 banked samples (11 replays): {0=2675, 1200.0333=95, 1200.0334=277, 1200.0667=98}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_flTotalEarnedGoldEndTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTotalEarnedGoldEndTime` | `m_flTotalEarnedGoldEndTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flTotalEarnedGoldStartTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTotalEarnedGoldStartTime` | `m_flTotalEarnedGoldStartTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flTotalExtendedChannelTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTotalExtendedChannelTime` | `m_flTotalExtendedChannelTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flTowerDamage` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTowerDamage` | `m_flTowerDamage` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's combat keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_flUnfilteredFrameTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flUnfilteredFrameTime` | `m_flUnfilteredFrameTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flWagerEndTime` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flWagerEndTime` | `m_flWagerEndTime` | — | yes | — | — | — | — | — | — | — |

#### `m_flWagerTimer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flWagerTimer` | `m_flWagerTimer` | — | yes | — | — | — | — | — | — | — |

#### `m_flWaterLevel` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flWaterLevel` | `m_flWaterLevel` | — | yes | — | — | — | — | — | — | — |

#### `m_FoWTempViewerVersion` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_FoWTempViewerVersion` | `m_FoWTempViewerVersion` | — | yes | — | — | — | — | — | — | — |

#### `m_fRadiantWinProbability` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fRadiantWinProbability` | `m_fRadiantWinProbability` | — | yes | — | — | — | — | — | — | — |

#### `m_fRegeneratedHealth` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fRegeneratedHealth` | `m_fRegeneratedHealth` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's combat keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_fRevealRadius` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fRevealRadius` | `m_fRevealRadius` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_fStuns` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_fStuns` | `m_fStuns` | — | yes | — | measured | A per-player stun-duration accumulator on CDOTA_DataRadiant/Dire — confirmed PRESENT on all five sampled players across all 16 replays on disk, but its content beyond presence has not been independently measured against a known stun total. | — | — | — | — |

#### `m_glowColorOverride` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_glowColorOverride` | `m_glowColorOverride` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_GoalForQueryID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_GoalForQueryID` | `m_GoalForQueryID` | — | yes | — | — | — | — | — | — | — |

#### `m_hAbilitySoulEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAbilitySoulEntity` | `m_hAbilitySoulEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_hAdditionalWearable` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAdditionalWearable` | `m_hAdditionalWearable` | — | yes | — | — | — | — | — | — | — |

#### `m_hAnnouncerBad` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAnnouncerBad` | `m_hAnnouncerBad` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 10 distinct values across 3145 banked samples (11 replays): {11976859=294, 12140699=275, 14647451=265, 15696027=288, 16580763=294, 2293915=309, 2982043=297, 409755=277, 6406299=581, 7159963=265}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hAnnouncerBad_KillingSpree` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAnnouncerBad_KillingSpree` | `m_hAnnouncerBad_KillingSpree` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct values across 3145 banked samples (11 replays): {11501726=297, 14024862=309, 2506910=294, 2605214=309, 3162270=277, 3227806=288, 4423838=294, 5177502=265, 8061086=275, 835742=272, 8405150=265}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hAnnouncerGood` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAnnouncerGood` | `m_hAnnouncerGood` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct values across 3145 banked samples (11 replays): {10633370=272, 13123738=265, 15827098=309, 16203930=277, 2556058=294, 295066=309, 3211418=288, 4341914=275, 622746=265, 802970=297, 8503450=294}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hAnnouncerGood_KillingSpree` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAnnouncerGood_KillingSpree` | `m_hAnnouncerGood_KillingSpree` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct values across 3145 banked samples (11 replays): {11026589=275, 11092125=288, 11174045=294, 1376413=309, 15532189=265, 1556637=309, 15958173=297, 2441373=272, 5243037=265, 5800093=277, 8503453=294}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hAnnouncerSpectator` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAnnouncerSpectator` | `m_hAnnouncerSpectator` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct values across 3145 banked samples (11 replays): {11731100=275, 16760988=297, 1736860=277, 3244188=272, 3866780=294, 4604060=309, 5177500=265, 5537948=265, 5603484=309, 6848668=294, 9175196=288}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hAnnouncerSpectator_KillingSpree` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAnnouncerSpectator_KillingSpree` | `m_hAnnouncerSpectator_KillingSpree` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct values across 3145 banked samples (11 replays): {11878559=265, 11944095=297, 12599455=272, 2195615=309, 376991=277, 4194463=288, 5013663=294, 5406879=309, 852127=275, 8945823=294, 934047=265}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hAssignedHero` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hAssignedHero` | `m_hAssignedHero` | — | yes | — | — | — | — | — | — | — |

#### `m_hBountyRune_1` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hBountyRune_1` | `m_hBountyRune_1` | — | yes | — | — | — | — | — | — | — |

#### `m_hBountyRune_2` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hBountyRune_2` | `m_hBountyRune_2` | — | yes | — | — | — | — | — | — | — |

#### `m_hBountyRune_3` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hBountyRune_3` | `m_hBountyRune_3` | — | yes | — | — | — | — | — | — | — |

#### `m_hBountyRune_4` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hBountyRune_4` | `m_hBountyRune_4` | — | yes | — | — | — | — | — | — | — |

#### `m_hCameraTarget` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hCameraTarget` | `m_hCameraTarget` | — | yes | — | — | — | — | — | — | — |

#### `m_hColorCorrectionCtrl` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hColorCorrectionCtrl` | `m_hColorCorrectionCtrl` | — | yes | — | — | — | — | — | — | — |

#### `m_hConstantLayerSequence` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hConstantLayerSequence` | `m_hConstantLayerSequence` | — | yes | — | — | — | — | — | — | — |

#### `m_hController` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hController` | `m_hController` | — | yes | — | — | — | — | — | — | — |

#### `m_hControlPointEnts` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hControlPointEnts` | `m_hControlPointEnts` | — | yes | — | — | — | — | — | — | — |

#### `m_hCourier` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hCourier` | `m_hCourier` | — | yes | — | measured | A handle to the player's own courier entity — listed among the "role and items" group, not read by our parser. | — | — | — | — |

#### `m_hCourierStateEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hCourierStateEntity` | `m_hCourierStateEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_hCtrl` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hCtrl` | `m_hCtrl` | — | yes | — | — | — | — | — | — | — |

#### `m_hCustomHeroPickRulesEntity` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hCustomHeroPickRulesEntity` | `m_hCustomHeroPickRulesEntity` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `16777215` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hDefaultController` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hDefaultController` | `m_hDefaultController` | — | yes | — | — | — | — | — | — | — |

#### `m_hDoubles` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hDoubles` | `m_hDoubles` | — | yes | — | — | — | — | — | — | — |

#### `m_hEffectEntity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hEffectEntity` | `m_hEffectEntity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hEndGameCinematicEntity` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hEndGameCinematicEntity` | `m_hEndGameCinematicEntity` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 12 distinct values across 3145 banked samples (11 replays): {1032892=4, 10961590=4, 11715255=4, 15401657=4, 15663798=4, 16777215=3099, 3244721=4, 5636786=4, 5685944=5, 5997242=4, 7570112=5, 9568947=4}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_HeroStatueInscription` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_HeroStatueInscription` | `m_HeroStatueInscription` | — | yes | — | — | — | — | — | — | — |

#### `m_hFSMUnit` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hFSMUnit` | `m_hFSMUnit` | — | yes | — | — | — | — | — | — | — |

#### `m_hGameModeEntity` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hGameModeEntity` | `m_hGameModeEntity` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `16777215` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_hGoalEntity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hGoalEntity` | `m_hGoalEntity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hGroundEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hGroundEntity` | `m_hGroundEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_hHeroStatueSequence` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hHeroStatueSequence` | `m_hHeroStatueSequence` | — | yes | — | — | — | — | — | — | — |

#### `m_hHiddenAbilityForDisplay` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hHiddenAbilityForDisplay` | `m_hHiddenAbilityForDisplay` | — | yes | — | — | — | — | — | — | — |

#### `m_hIllusionOwner` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hIllusionOwner` | `m_hIllusionOwner` | — | yes | — | — | — | — | — | — | — |

#### `m_hItem` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hItem` | `m_hItem` | — | yes | — | — | — | — | — | — | — |

#### `m_hItems.N` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hItems` | `m_hItems.N` | — | yes | — | measured | A hero's item inventory as 25 handle slots (`m_hItems.0000`..`0024`, fixed arity across all ten hero classes of the probe replay). PROVEN (not merely resolved) as a possession join: the handle's resolution agrees with the item entity's own `GetSerial()` on 100.0% (537,028/537,028), AND the item entity's own `m_iPlayerOwnerID` independently agrees with the hero slot on 99.8% (137,284/137,556) — two derivations sharing no arithmetic, unlike SPEC-0055's control. `16777215` marks an empty slot. | A hero's own item inventory — `enemy` per the individual-identity default (never a blanket `player`, D-13); build/loadout awareness about an opponent is a coaching-relevant read. The PROVEN possession join is cited, never re-measured. | — | enemy | A hero's own item inventory — `enemy` per the individual-identity default (never a blanket `player`, D-13); build/loadout awareness about an opponent is a coaching-relevant read. The PROVEN possession join is cited, never re-measured. |

#### `m_hKillCamUnit` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hKillCamUnit` | `m_hKillCamUnit` | — | yes | — | — | — | — | — | — | — |

#### `m_hMyWearables` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hMyWearables` | `m_hMyWearables` | — | yes | — | — | — | — | — | — | — |

#### `m_hNeutralSpawner` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hNeutralSpawner` | `m_hNeutralSpawner` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hNPC` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hNPC` | `m_hNPC` | — | yes | — | — | — | — | — | — | — |

#### `m_hOverlayHealthBarUnit` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hOverlayHealthBarUnit` | `m_hOverlayHealthBarUnit` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `16777215` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hOverrideSelectionEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hOverrideSelectionEntity` | `m_hOverrideSelectionEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_hOwnerEntity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hOwnerEntity` | `m_hOwnerEntity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hOwnerNPC` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hOwnerNPC` | `m_hOwnerNPC` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hPawn` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hPawn` | `m_hPawn` | — | yes | — | — | — | — | — | — | — |

#### `m_hPowerupRune_1` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hPowerupRune_1` | `m_hPowerupRune_1` | — | yes | — | — | — | — | — | — | — |

#### `m_hPowerupRune_2` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hPowerupRune_2` | `m_hPowerupRune_2` | — | yes | — | — | — | — | — | — | — |

#### `m_hReplicatingOtherHeroModel` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hReplicatingOtherHeroModel` | `m_hReplicatingOtherHeroModel` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hRoshan` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hRoshan` | `m_hRoshan` | — | yes | — | — | — | — | — | — | — |

#### `m_hScepterIllusion` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hScepterIllusion` | `m_hScepterIllusion` | — | yes | — | — | — | — | — | — | — |

#### `m_hSecretShop1` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSecretShop1` | `m_hSecretShop1` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 12 distinct values across 3145 banked samples (11 replays): {10224634=83, 13845502=105, 14582781=61, 16777215=2249, 17412=91, 2868228=61, 5784575=73, 6226939=67, 8307706=90, 8324085=105, 9929728=71, 9995258=89}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hSecretShop2` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSecretShop2` | `m_hSecretShop2` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 12 distinct values across 3145 banked samples (11 replays): {10912769=83, 11076610=67, 13435910=73, 15254533=105, 15320060=105, 16303111=71, 16368641=90, 16777215=2249, 2180100=61, 410625=89, 5407755=61, 6767627=91}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hSequence` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSequence` | `m_hSequence` | — | yes | — | — | — | — | — | — | — |

#### `m_hSideShop1` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSideShop1` | `m_hSideShop1` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `16777215` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hSideShop2` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSideShop2` | `m_hSideShop2` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `16777215` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_hSpectatorQueryUnit` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSpectatorQueryUnit` | `m_hSpectatorQueryUnit` | — | yes | — | — | — | — | — | — | — |

#### `m_hTarget` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hTarget` | `m_hTarget` | — | yes | — | — | — | — | — | — | — |

#### `m_hThinker` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hThinker` | `m_hThinker` | — | yes | — | — | — | — | — | — | — |

#### `m_hTonemapController` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hTonemapController` | `m_hTonemapController` | — | yes | — | — | — | — | — | — | — |

#### `m_hTowerAttackTarget` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hTowerAttackTarget` | `m_hTowerAttackTarget` | — | yes | — | — | — | — | — | — | — |

#### `m_hTowerHighFiveTarget` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hTowerHighFiveTarget` | `m_hTowerHighFiveTarget` | — | yes | — | — | — | — | — | — | — |

#### `m_hTransientCastItem` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hTransientCastItem` | `m_hTransientCastItem` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. | — | neutral | Pure entity-graph wiring — a reference to another entity the engine needs to render/simulate this one, never a player-facing fact. |

#### `m_hVictim` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hVictim` | `m_hVictim` | — | yes | — | — | — | — | — | — | — |

#### `m_hViewEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hViewEntity` | `m_hViewEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_hWard` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hWard` | `m_hWard` | — | yes | — | — | — | — | — | — | — |

#### `m_hXPRune_1` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hXPRune_1` | `m_hXPRune_1` | — | yes | — | — | — | — | — | — | — |

#### `m_hXPRune_2` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hXPRune_2` | `m_hXPRune_2` | — | yes | — | — | — | — | — | — | — |

#### `m_iAbilityGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAbilityGold` | `m_iAbilityGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iAbilityPoints` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAbilityPoints` | `m_iAbilityPoints` | — | yes | — | measured | Skill points EARNED and not yet SPENT — the one field in the level group that is a CHOICE rather than a proxy for match state. It separates a death from a random alive second of the same victim by 6.1 pp (19.4% vs 13.3%, re-measured on 742 evaluable deaths). Licensed to be measured and reported as a fact; NOT licensed as a prescription (the level group's own control is unreadable). | Skill points earned and not yet spent — `enemy` per the individual-identity default (never a blanket `player`, D-13); the cited 6.1 pp separation was measured on the VICTIM side of a death. | — | enemy | Skill points earned and not yet spent — `enemy` per the individual-identity default (never a blanket `player`, D-13); the cited 6.1 pp separation was measured on the VICTIM side of a death. |

#### `m_iAccountID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAccountID` | `m_iAccountID` | — | yes | — | — | — | — | — | — | — |

#### `m_iActiveTeam` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iActiveTeam` | `m_iActiveTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iAeonChargesUsed` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAeonChargesUsed` | `m_iAeonChargesUsed` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iAghanimsAbilityPoints` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAghanimsAbilityPoints` | `m_iAghanimsAbilityPoints` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_iAttackCapabilities` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAttackCapabilities` | `m_iAttackCapabilities` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iAttackRange` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAttackRange` | `m_iAttackRange` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iBadRadarCharges` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBadRadarCharges` | `m_iBadRadarCharges` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 3 distinct values across 3145 banked samples (11 replays): {0=2339, 1=142, 2=664}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_iBadTomeCount` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBadTomeCount` | `m_iBadTomeCount` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_iBarracksKills` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBarracksKills` | `m_iBarracksKills` | — | yes | — | — | — | — | — | — | — |

#### `m_iBaseDamageMax` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBaseDamageMax` | `m_iBaseDamageMax` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iBaseDamageMin` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBaseDamageMin` | `m_iBaseDamageMin` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iBKBChargesUsed` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBKBChargesUsed` | `m_iBKBChargesUsed` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iBotDebugData` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBotDebugData` | `m_iBotDebugData` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_iBountyGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBountyGold` | `m_iBountyGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iBuildingGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBuildingGold` | `m_iBuildingGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCampsStacked` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCampsStacked` | `m_iCampsStacked` | — | yes | — | measured | Reads 0 for every player on the one match measured — plausibly true for that match's bracket (Guardian-Crusader), plausibly dead. One match cannot tell either way. | — | — | — | — |

#### `m_iCDModePickBanOrder` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCDModePickBanOrder` | `m_iCDModePickBanOrder` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iClaimedDenyCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iClaimedDenyCount` | `m_iClaimedDenyCount` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iClaimedMissCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iClaimedMissCount` | `m_iClaimedMissCount` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCMModePickBanOrder` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCMModePickBanOrder` | `m_iCMModePickBanOrder` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `11` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iComebackGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iComebackGold` | `m_iComebackGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCommandsIssued` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCommandsIssued` | `m_iCommandsIssued` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iConnected` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iConnected` | `m_iConnected` | — | yes | — | — | — | — | — | — | — |

#### `m_iCourierGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCourierGold` | `m_iCourierGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCourierKills` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCourierKills` | `m_iCourierKills` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCreepDenyGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCreepDenyGold` | `m_iCreepDenyGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCreepKillGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCreepKillGold` | `m_iCreepKillGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCreepsStacked` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCreepsStacked` | `m_iCreepsStacked` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iCurrentCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCurrentCharges` | `m_iCurrentCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_iCurrentLevel` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCurrentLevel` | `m_iCurrentLevel` | — | yes | — | measured | **Ambiguous by class — this leaf name means TWO different things.** On a `CDOTA_Unit_Hero_*` class it is the hero's current EXPERIENCE LEVEL, VERIFIED on the one axis that could have falsified it cheaply: within a hero, a level never drops (372,959/372,959, 100.0%, over consecutive same-hero pairs; range 1-30, 0 of 25,778 rows carry level 0). What this verdict does NOT license is a lesson — the control that would referee "outlevelled by the enemy" could not be read at all (0/742 in either stratum, D3 unreadable). | Describes the hero's own current experience level — `enemy` per the individual-identity default (never a blanket `player`, D-13). The cited verdict does NOT license a lesson (the level-investment control could not be read) — the citation carries that limit forward. | — | enemy | Describes the hero's own current experience level — `enemy` per the individual-identity default (never a blanket `player`, D-13). The cited verdict does NOT license a lesson (the level-investment control could not be read) — the citation carries that limit forward. |

#### `m_iCurrentMaxRagdollCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCurrentMaxRagdollCount` | `m_iCurrentMaxRagdollCount` | — | yes | — | — | — | — | — | — | — |

#### `m_iCurrentXP` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCurrentXP` | `m_iCurrentXP` | — | yes | — | measured | The hero's current experience total, sampled alongside `m_iCurrentLevel`. VERIFIED the same way: experience never falls within a hero (372,959/372,959, 100.0%); range 0-64,400 on the probe replay. | Sampled alongside `m_iCurrentLevel` — same subject reasoning and the same non-lesson limit. | — | enemy | Sampled alongside `m_iCurrentLevel` — same subject reasoning and the same non-lesson limit. |

#### `m_iCurShop` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCurShop` | `m_iCurShop` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_iCursor` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCursor` | `m_iCursor` | — | yes | — | — | — | — | — | — | — |

#### `m_ID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ID` | `m_ID` | — | yes | — | — | — | — | — | — | — |

#### `m_iDamageBonus` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDamageBonus` | `m_iDamageBonus` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iDamageLevel` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDamageLevel` | `m_iDamageLevel` | — | yes | — | — | — | — | — | — | — |

#### `m_iDamageMax` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDamageMax` | `m_iDamageMax` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iDamageMin` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDamageMin` | `m_iDamageMin` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iDayTimeVisionRange` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDayTimeVisionRange` | `m_iDayTimeVisionRange` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_iDenyCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDenyCount` | `m_iDenyCount` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iDesiredFOV` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDesiredFOV` | `m_iDesiredFOV` | — | yes | — | — | — | — | — | — | — |

#### `m_iDirtyButtons` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDirtyButtons` | `m_iDirtyButtons` | — | yes | — | — | — | — | — | — | — |

#### `m_iEconSpecifyingPlayerID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iEconSpecifyingPlayerID` | `m_iEconSpecifyingPlayerID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_iEffectIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iEffectIndex` | `m_iEffectIndex` | — | yes | — | — | — | — | — | — | — |

#### `m_iEntityLevel` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iEntityLevel` | `m_iEntityLevel` | — | yes | — | — | — | — | — | — | — |

#### `m_iEntityQuality` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iEntityQuality` | `m_iEntityQuality` | — | yes | — | — | — | — | — | — | — |

#### `m_iExperimental2Gold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iExperimental2Gold` | `m_iExperimental2Gold` | — | yes | — | — | — | — | — | — | — |

#### `m_iExperimentalGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iExperimentalGold` | `m_iExperimentalGold` | — | yes | — | — | — | — | — | — | — |

#### `m_iFirstPlayer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iFirstPlayer` | `m_iFirstPlayer` | — | yes | — | — | — | — | — | — | — |

#### `m_iFoWFrameNumber` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iFoWFrameNumber` | `m_iFoWFrameNumber` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median 8, max 15] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iGameMode` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGameMode` | `m_iGameMode` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `22` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_iGlowTeam` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGlowTeam` | `m_iGlowTeam` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_iGlowType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGlowType` | `m_iGlowType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_iGoldBountyMax` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldBountyMax` | `m_iGoldBountyMax` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_iGoldBountyMin` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldBountyMin` | `m_iGoldBountyMin` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_iGoldLostToDeath` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldLostToDeath` | `m_iGoldLostToDeath` | — | yes | — | measured | The gold a death cost, Valve's own accounting on `CDOTA_DataRadiant`/`CDOTA_DataDire`. VERIFIED: steps pair with hero deaths of the SAME hero, seating proven by swap (99.2%, 1,289/1,299 vs the swapped seating's 9.4%), residual 0.000 s p50. The only one of ~1,285 keys on this class this repo has independently validated. | — | — | — | — |

#### `m_iGoldSpentOnBuybacks` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldSpentOnBuybacks` | `m_iGoldSpentOnBuybacks` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-sink keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iGoldSpentOnConsumables` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldSpentOnConsumables` | `m_iGoldSpentOnConsumables` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-sink keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iGoldSpentOnItems` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldSpentOnItems` | `m_iGoldSpentOnItems` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-sink keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iGoldSpentOnSupport` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoldSpentOnSupport` | `m_iGoldSpentOnSupport` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-sink keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iGoodRadarCharges` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoodRadarCharges` | `m_iGoodRadarCharges` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 3 distinct values across 3145 banked samples (11 replays): {0=2349, 1=264, 2=532}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_iGoodTomeCount` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iGoodTomeCount` | `m_iGoodTomeCount` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_iHealth` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHealth` | `m_iHealth` | — | yes | — | measured | The hero's own current health, sampled once per second while the hero is alive. VERIFIED (SPEC-0080 §B): every one of 373,119 banked rows satisfies 0 <= health <= maxHealth (100.0%), and the health fraction at a victim's last living sample separates from a randomly drawn ALIVE second of the same hero in the same match by 88.0 pp ±1.1 pp — a strong death-STATE signal. That SAME near-constancy also DISQUALIFIES it as a between-deaths discriminator: 96.3% of deaths sit at or under half the bar, so it separates "dead" from "alive" far better than it separates one death from another. | Describes the hero's own live health state — `enemy` per the individual-identity default (never a blanket `player`, D-13): most coaching-relevant checked about an opponent, and the DATA-VERDICTS row this record cites was itself measured on the VICTIM (an opponent's own death state). | — | enemy | Describes the hero's own live health state — `enemy` per the individual-identity default (never a blanket `player`, D-13): most coaching-relevant checked about an opponent, and the DATA-VERDICTS row this record cites was itself measured on the VICTIM (an opponent's own death state). |

#### `m_iHeroFacetKey` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHeroFacetKey` | `m_iHeroFacetKey` | — | yes | — | measured | Present on all ten hero classes, one distinct value per hero, banked as the decimal DIGITS of the uint64 (never as a JS number — SPEC-0066's BigInt lesson applied before it cost anything). **It names NOTHING**: the 7.41e datafeed carries zero `special_bonus_*` entries and the dump's twelve `CDOTA_Ability_Special_Bonus_*` classes are all generic, so no key->facet-name correspondence exists to write down, and a hand-written one is banned (ADR-0015). The mechanical shape classifier's `bitmaskCandidate` suggestion for this field is a KNOWN misfire on this small a corpus — a handful of large, essentially arbitrary uint64 keys will often show SOME bit co-occurrence by chance; this entry's real content is OPAQUE-by-design, not a decoded flag structure. | Present on every hero class, one distinct value per hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). Cited as naming NOTHING (no key-to-facet-name correspondence exists at 7.41e) — the citation carries that limit forward. | — | enemy | Present on every hero class, one distinct value per hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). Cited as naming NOTHING (no key-to-facet-name correspondence exists at 7.41e) — the citation carries that limit forward. |

#### `m_iHeroKillGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHeroKillGold` | `m_iHeroKillGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iHeroKills` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHeroKills` | `m_iHeroKills` | — | yes | — | — | — | — | — | — | — |

#### `m_iHeroStatueOwnerPlayerID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHeroStatueOwnerPlayerID` | `m_iHeroStatueOwnerPlayerID` | — | yes | — | — | — | — | — | — | — |

#### `m_iHeroStatueStatusEffectIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHeroStatueStatusEffectIndex` | `m_iHeroStatueStatusEffectIndex` | — | yes | — | — | — | — | — | — | — |

#### `m_iHideHUD` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHideHUD` | `m_iHideHUD` | — | yes | — | — | — | — | — | — | — |

#### `m_iHighPriorityScore` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iHighPriorityScore` | `m_iHighPriorityScore` | — | yes | — | — | — | — | — | — | — |

#### `m_iIncomeGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iIncomeGold` | `m_iIncomeGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iInitialCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iInitialCharges` | `m_iInitialCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_iIsControllableByPlayer64` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iIsControllableByPlayer64` | `m_iIsControllableByPlayer64` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_iItemDefinitionIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iItemDefinitionIndex` | `m_iItemDefinitionIndex` | — | yes | — | — | — | — | — | — | — |

#### `m_iItemID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iItemID` | `m_iItemID` | — | yes | — | — | — | — | — | — | — |

#### `m_iKillCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iKillCount` | `m_iKillCount` | — | yes | — | — | — | — | — | — | — |

#### `m_iLastHitCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLastHitCount` | `m_iLastHitCount` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iLastHitMultikill` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLastHitMultikill` | `m_iLastHitMultikill` | — | yes | — | — | — | — | — | — | — |

#### `m_iLastHitStreak` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLastHitStreak` | `m_iLastHitStreak` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iLastKillerTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLastKillerTeam` | `m_iLastKillerTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_iLotusesTaken` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLotusesTaken` | `m_iLotusesTaken` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iManaCost` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iManaCost` | `m_iManaCost` | — | yes | — | measured | An ability/item entity's own mana cost — one of the six keys read off every item and ability entity. | — | — | — | — |

#### `m_iMaxHealth` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMaxHealth` | `m_iMaxHealth` | — | yes | — | measured | The hero's own maximum health at the sampled second — the denominator `m_iHealth`'s fraction is read against. Same VERIFIED standing as `m_iHealth` (100.0% in-bounds over 373,119 rows). | The denominator for `m_iHealth`'s fraction — same subject reasoning as `m_iHealth`. | — | enemy | The denominator for `m_iHealth`'s fraction — same subject reasoning as `m_iHealth`. |

#### `m_iMinimapDebugGridState` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMinimapDebugGridState` | `m_iMinimapDebugGridState` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_iMiscHeroPickCounter` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMiscHeroPickCounter` | `m_iMiscHeroPickCounter` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iMissCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMissCount` | `m_iMissCount` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iMostConnected` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMostConnected` | `m_iMostConnected` | — | yes | — | — | — | — | — | — | — |

#### `m_iMoveSpeed` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMoveSpeed` | `m_iMoveSpeed` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_iMusicOperatorVals` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMusicOperatorVals` | `m_iMusicOperatorVals` | — | yes | — | — | — | — | — | — | — |

#### `m_iMusicStatus` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iMusicStatus` | `m_iMusicStatus` | — | yes | — | — | — | — | — | — | — |

#### `m_iNearbyCreepDeathCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iNearbyCreepDeathCount` | `m_iNearbyCreepDeathCount` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's actions keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iNetTimeOfDay` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iNetTimeOfDay` | `m_iNetTimeOfDay` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=32); an exact median is not computable from a partial set), max 65334] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_iNetWorth` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iNetWorth` | `m_iNetWorth` | — | yes | — | measured | The player's own total net-worth counter on CDOTA_DataRadiant/Dire — listed among the "totals" group, NOT read by our parser and never independently measured. **Not the same field as the combat log's own `networth`**, which IS proven NOT to be unspent gold — the two share a name fragment and nothing else has been checked between them. | — | — | — | — |

#### `m_iNeutralKillGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iNeutralKillGold` | `m_iNeutralKillGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iNeutralTokensFound` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iNeutralTokensFound` | `m_iNeutralTokensFound` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iNightTimeVisionRange` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iNightTimeVisionRange` | `m_iNightTimeVisionRange` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_iObserverWardsPlaced` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iObserverWardsPlaced` | `m_iObserverWardsPlaced` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's vision keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iOtherGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iOtherGold` | `m_iOtherGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iParity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iParity` | `m_iParity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_iPenaltyLevelDire` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPenaltyLevelDire` | `m_iPenaltyLevelDire` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iPenaltyLevelRadiant` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPenaltyLevelRadiant` | `m_iPenaltyLevelRadiant` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iPlayerID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPlayerID` | `m_iPlayerID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_iPlayerIDsInControl` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPlayerIDsInControl` | `m_iPlayerIDsInControl` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — numeric range [min 0, median UNAVAILABLE (the census's own value-set cap truncated this family's histogram (distinctAtLeast=33); an exact median is not computable from a partial set), max 1023] across 3145 banked samples (11 replays). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iPlayerOwnerID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPlayerOwnerID` | `m_iPlayerOwnerID` | — | yes | — | measured | An item entity's own owner-slot encoding — present on 174 of 178 item classes (the 4 without it are ground drops, runes and rune spawners, not inventory). This build publishes it as TWICE the hero slot (0=slot0, 2=slot1, ..., 18=slot9), one-to-one across all ten slots — measured off the data, never assumed. Agrees with the hero's own `m_hItems` slot on 99.8% (137,284/137,556) — the SECOND, independent derivation that PROVES the item-possession join rather than merely resolving a handle. | — | — | — | — |

#### `m_iPrimaryAttribute` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPrimaryAttribute` | `m_iPrimaryAttribute` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_iReapplyProvisionParity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iReapplyProvisionParity` | `m_iReapplyProvisionParity` | — | yes | — | — | — | — | — | — | — |

#### `m_iRecentDamage` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRecentDamage` | `m_iRecentDamage` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iRefresherChargesUsed` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRefresherChargesUsed` | `m_iRefresherChargesUsed` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_iReliableGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iReliableGold` | `m_iReliableGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's totals keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iRoshanGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRoshanGold` | `m_iRoshanGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iRoshanKills` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRoshanKills` | `m_iRoshanKills` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iRunePickups` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRunePickups` | `m_iRunePickups` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iRuneType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRuneType` | `m_iRuneType` | — | yes | — | — | — | — | — | — | — |

#### `m_iScore` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iScore` | `m_iScore` | — | yes | — | — | — | — | — | — | — |

#### `m_iSecondaryCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSecondaryCharges` | `m_iSecondaryCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_iSecondPlayer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSecondPlayer` | `m_iSecondPlayer` | — | yes | — | — | — | — | — | — | — |

#### `m_iSentryWardsPlaced` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSentryWardsPlaced` | `m_iSentryWardsPlaced` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's vision keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iServerControlPointAssignments` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iServerControlPointAssignments` | `m_iServerControlPointAssignments` | — | yes | — | — | — | — | — | — | — |

#### `m_iSharability` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSharability` | `m_iSharability` | — | yes | — | — | — | — | — | — | — |

#### `m_iSharedGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSharedGold` | `m_iSharedGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iShopPanel` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iShopPanel` | `m_iShopPanel` | — | yes | — | — | — | — | — | — | — |

#### `m_iShopViewMode` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iShopViewMode` | `m_iShopViewMode` | — | yes | — | — | — | — | — | — | — |

#### `m_iSmokesUsed` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSmokesUsed` | `m_iSmokesUsed` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's role-and-items keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iSpecialAbility` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSpecialAbility` | `m_iSpecialAbility` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_iSpectatorClickBehavior` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSpectatorClickBehavior` | `m_iSpectatorClickBehavior` | — | yes | — | — | — | — | — | — | — |

#### `m_iStackableMax` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStackableMax` | `m_iStackableMax` | — | yes | — | — | — | — | — | — | — |

#### `m_iStartingPosition` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStartingPosition` | `m_iStartingPosition` | — | yes | — | measured | 0 for most players in the one match measured, 2 for one — a role detection CANDIDATE and not yet evidence: 0 may mean "unassigned" rather than "position 0", and a signal silent on most players fixes nothing. Needs the same treatment `position_est` already got (measured against our own role detection over the corpus, against a bar written first) before it enters any spec. | — | — | — | — |

#### `m_iStartingTeam` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStartingTeam` | `m_iStartingTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_iStat` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStat` | `m_iStat` | — | yes | — | — | — | — | — | — | — |

#### `m_iStatsDropdownCategory` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStatsDropdownCategory` | `m_iStatsDropdownCategory` | — | yes | — | — | — | — | — | — | — |

#### `m_iStatsDropdownSort` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStatsDropdownSort` | `m_iStatsDropdownSort` | — | yes | — | — | — | — | — | — | — |

#### `m_iStatsPanel` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStatsPanel` | `m_iStatsPanel` | — | yes | — | — | — | — | — | — | — |

#### `m_iStoredRuneType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStoredRuneType` | `m_iStoredRuneType` | — | yes | — | — | — | — | — | — | — |

#### `m_iSuggestedLanes` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSuggestedLanes` | `m_iSuggestedLanes` | — | yes | — | — | — | — | — | — | — |

#### `m_iSuggestedLaneWeights` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSuggestedLaneWeights` | `m_iSuggestedLaneWeights` | — | yes | — | — | — | — | — | — | — |

#### `m_iSummonKillGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iSummonKillGold` | `m_iSummonKillGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iTeamNum` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTeamNum` | `m_iTeamNum` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_iThirdPlayer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iThirdPlayer` | `m_iThirdPlayer` | — | yes | — | — | — | — | — | — | — |

#### `m_iTormentorKills` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTormentorKills` | `m_iTormentorKills` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iTotalAbilityPoints` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTotalAbilityPoints` | `m_iTotalAbilityPoints` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_iTotalAghanimsAbilityPoints` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTotalAghanimsAbilityPoints` | `m_iTotalAghanimsAbilityPoints` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_iTotalEarnedGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTotalEarnedGold` | `m_iTotalEarnedGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's totals keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iTotalEarnedXP` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTotalEarnedXP` | `m_iTotalEarnedXP` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's totals keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iTowerKills` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTowerKills` | `m_iTowerKills` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iTPScrollsPurchased` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTPScrollsPurchased` | `m_iTPScrollsPurchased` | — | yes | — | measured | **Does NOT count TP-scroll purchases.** On match 8916184791 the combat log records 16 scroll purchases by 8 different heroes, and this counter reads 0 for all ten players. Whatever it counts, it is not that — TP-purchase questions must come from the combat log's own PURCHASE stream (SPEC-0042), never from this field. | — | — | — | — |

#### `m_iUnitNameIndex` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iUnitNameIndex` | `m_iUnitNameIndex` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_iUnitType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iUnitType` | `m_iUnitType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_iUnreliableGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iUnreliableGold` | `m_iUnreliableGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's totals keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iUproarStatus` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iUproarStatus` | `m_iUproarStatus` | — | yes | — | — | — | — | — | — | — |

#### `m_iValuelessCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iValuelessCharges` | `m_iValuelessCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_iWardKillGold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iWardKillGold` | `m_iWardKillGold` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's gold-by-source keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iWardsDestroyed` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iWardsDestroyed` | `m_iWardsDestroyed` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's vision keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iWardsPurchased` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iWardsPurchased` | `m_iWardsPurchased` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's vision keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iWatchersTaken` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iWatchersTaken` | `m_iWatchersTaken` | — | yes | — | measured | Listed among CDOTA_DataRadiant/CDOTA_DataDire's map-objectives keys (~1,285 total on this class, updated 21-25k times per match — a real time series, not only a final total) — NOT read by our parser and no measurement in this repo states its content. A counter that agrees with its own name is not a measurement. | — | — | — | — |

#### `m_iXPBounty` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iXPBounty` | `m_iXPBounty` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_iXPBountyExtra` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iXPBountyExtra` | `m_iXPBountyExtra` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a health/mana-regen or gold/XP/ability-point-total resource fact. | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. | — | enemy | Resource-management fact about this hero (health/mana regen or gold/XP/ability-point value) — `enemy` per the individual-identity default (never a blanket `player`, D-13, `playerResource`'s own precedent, `01.7-10`): most coaching-relevant when checked about an opponent's build. |

#### `m_layerName` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_layerName` | `m_layerName` | — | yes | — | — | — | — | — | — | — |

#### `m_lifeState` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_lifeState` | `m_lifeState` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_lobbyGameName` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_lobbyGameName` | `m_lobbyGameName` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_lobbyLeagueID` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_lobbyLeagueID` | `m_lobbyLeagueID` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_lobbyType` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_lobbyType` | `m_lobbyType` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `7` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_LocalizationStr` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_LocalizationStr` | `m_LocalizationStr` | — | yes | — | — | — | — | — | — | — |

#### `m_MoveCollide` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_MoveCollide` | `m_MoveCollide` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_MoveType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_MoveType` | `m_MoveType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nAbilityBarType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAbilityBarType` | `m_nAbilityBarType` | — | yes | — | — | — | — | — | — | — |

#### `m_nAbilityCurrentCharges` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAbilityCurrentCharges` | `m_nAbilityCurrentCharges` | — | yes | — | — | — | — | — | — | — |

#### `m_nAbilityDraftAdvanceSteps` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAbilityDraftAdvanceSteps` | `m_nAbilityDraftAdvanceSteps` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nAbilityDraftPhase` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAbilityDraftPhase` | `m_nAbilityDraftPhase` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nAbilityDraftPlayerTracker` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAbilityDraftPlayerTracker` | `m_nAbilityDraftPlayerTracker` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nAbilityDraftRoundNumber` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAbilityDraftRoundNumber` | `m_nAbilityDraftRoundNumber` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nAcornTree` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAcornTree` | `m_nAcornTree` | — | yes | — | — | — | — | — | — | — |

#### `m_nAcquiredMadstone` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAcquiredMadstone` | `m_nAcquiredMadstone` | — | yes | — | — | — | — | — | — | — |

#### `m_nAllDraftPhase` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAllDraftPhase` | `m_nAllDraftPhase` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 4 distinct values across 3145 banked samples (11 replays): {0=1, 1=2175, 2=50, 3=919}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nBloodType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nBloodType` | `m_nBloodType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nCachedCoachedTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCachedCoachedTeam` | `m_nCachedCoachedTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_nCaptainInspectedHeroID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCaptainInspectedHeroID` | `m_nCaptainInspectedHeroID` | — | yes | — | — | — | — | — | — | — |

#### `m_nCollisionFunctionMask` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCollisionFunctionMask` | `m_nCollisionFunctionMask` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nCollisionGroup` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCollisionGroup` | `m_nCollisionGroup` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nConsecutiveHits` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nConsecutiveHits` | `m_nConsecutiveHits` | — | yes | — | — | — | — | — | — | — |

#### `m_nCourierState` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCourierState` | `m_nCourierState` | — | yes | — | — | — | — | — | — | — |

#### `m_nCurrentMadstone` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCurrentMadstone` | `m_nCurrentMadstone` | — | yes | — | — | — | — | — | — | — |

#### `m_nCustomGameDifficulty` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCustomGameDifficulty` | `m_nCustomGameDifficulty` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_nDetailLayerMask` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nDetailLayerMask` | `m_nDetailLayerMask` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nDetailLayerMaskType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nDetailLayerMaskType` | `m_nDetailLayerMaskType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nDireSeriesWins` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nDireSeriesWins` | `m_nDireSeriesWins` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nEnablePhysics` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nEnablePhysics` | `m_nEnablePhysics` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nEnemyStartingPosition` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nEnemyStartingPosition` | `m_nEnemyStartingPosition` | — | yes | — | — | — | — | — | — | — |

#### `m_nEntityId` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nEntityId` | `m_nEntityId` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_NetworkActivity` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_NetworkActivity` | `m_NetworkActivity` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_NetworkSequenceIndex` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_NetworkSequenceIndex` | `m_NetworkSequenceIndex` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nExpectedPlayers` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nExpectedPlayers` | `m_nExpectedPlayers` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `10` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_nFoWTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nFoWTeam` | `m_nFoWTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_nFXIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nFXIndex` | `m_nFXIndex` | — | yes | — | — | — | — | — | — | — |

#### `m_nFXIndexDestruction` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nFXIndexDestruction` | `m_nFXIndexDestruction` | — | yes | — | — | — | — | — | — | — |

#### `m_nGameState` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGameState` | `m_nGameState` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 7 distinct values across 3145 banked samples (11 replays): {2=2232, 3=11, 4=30, 5=820, 6=39, 7=7, 8=6}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nGameWinner` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGameWinner` | `m_nGameWinner` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 3 distinct values across 3145 banked samples (11 replays): {2=21, 3=25, 5=3099}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nGGTeam` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGGTeam` | `m_nGGTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nGlowRange` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGlowRange` | `m_nGlowRange` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nGlowRangeMin` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGlowRangeMin` | `m_nGlowRangeMin` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nGoldGraphVersion` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGoldGraphVersion` | `m_nGoldGraphVersion` | — | yes | — | — | — | — | — | — | — |

#### `m_nGridX` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGridX` | `m_nGridX` | — | yes | — | — | — | — | — | — | — |

#### `m_nGridY` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGridY` | `m_nGridY` | — | yes | — | — | — | — | — | — | — |

#### `m_nGroundBodyIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nGroundBodyIndex` | `m_nGroundBodyIndex` | — | yes | — | — | — | — | — | — | — |

#### `m_nHealthBarOffsetOverride` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nHealthBarOffsetOverride` | `m_nHealthBarOffsetOverride` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nHeroFacetKey` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nHeroFacetKey` | `m_nHeroFacetKey` | — | yes | — | measured | **A DIFFERENT property from `m_iHeroFacetKey` despite the near-identical name** — sits on 344 `CDOTA_Ability_*`/`CDOTA_Item_*` classes and on ZERO hero units. Reading this spelling on a hero banks an empty column with a clean exit code; the hero's own facet key is `m_iHeroFacetKey` (the `i` prefix, not `n`). | — | — | — | — |

#### `m_nHeroPickState` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nHeroPickState` | `m_nHeroPickState` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `57` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nHierarchyId` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nHierarchyId` | `m_nHierarchyId` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nHitboxSet` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nHitboxSet` | `m_nHitboxSet` | — | yes | — | — | — | — | — | — | — |

#### `m_nImbuedAbility` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nImbuedAbility` | `m_nImbuedAbility` | — | yes | — | — | — | — | — | — | — |

#### `m_nInteractsAs` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nInteractsAs` | `m_nInteractsAs` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nInteractsExclude` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nInteractsExclude` | `m_nInteractsExclude` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nInteractsWith` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nInteractsWith` | `m_nInteractsWith` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nIsOriginalModel` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nIsOriginalModel` | `m_nIsOriginalModel` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nLastHitUIMode` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nLastHitUIMode` | `m_nLastHitUIMode` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_nLastPlaytestPickPhase` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nLastPlaytestPickPhase` | `m_nLastPlaytestPickPhase` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nLevelsBetweenUpgradesOverride` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nLevelsBetweenUpgradesOverride` | `m_nLevelsBetweenUpgradesOverride` | — | yes | — | — | — | — | — | — | — |

#### `m_nLoadedPlayers` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nLoadedPlayers` | `m_nLoadedPlayers` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `10` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_nLod` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nLod` | `m_nLod` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nMapLocationTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nMapLocationTeam` | `m_nMapLocationTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_nMaxLevelOverride` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nMaxLevelOverride` | `m_nMaxLevelOverride` | — | yes | — | — | — | — | — | — | — |

#### `m_nMultiQueryID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nMultiQueryID` | `m_nMultiQueryID` | — | yes | — | — | — | — | — | — | — |

#### `m_nNeutralDropTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nNeutralDropTeam` | `m_nNeutralDropTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_nNextPowerRuneSpawnIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nNextPowerRuneSpawnIndex` | `m_nNextPowerRuneSpawnIndex` | — | yes | — | — | — | — | — | — | — |

#### `m_nNextPowerRuneType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nNextPowerRuneType` | `m_nNextPowerRuneType` | — | yes | — | — | — | — | — | — | — |

#### `m_nNextThinkTick` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nNextThinkTick` | `m_nNextThinkTick` | — | yes | — | — | — | — | — | — | — |

#### `m_nObjectCulling` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nObjectCulling` | `m_nObjectCulling` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nOverlayHealthBarType` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nOverlayHealthBarType` | `m_nOverlayHealthBarType` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_nOverrideStyle` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nOverrideStyle` | `m_nOverrideStyle` | — | yes | — | — | — | — | — | — | — |

#### `m_nOwnerId` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nOwnerId` | `m_nOwnerId` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_nPauseStartTick` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPauseStartTick` | `m_nPauseStartTick` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {0=3144, 80844=1}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nPlatformType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlatformType` | `m_nPlatformType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nPlayerAssistFlags` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerAssistFlags` | `m_nPlayerAssistFlags` | — | yes | — | — | — | — | — | — | — |

#### `m_nPlayerDraftActiveTeam` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerDraftActiveTeam` | `m_nPlayerDraftActiveTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nPlayerDraftPick` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerDraftPick` | `m_nPlayerDraftPick` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `-1` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nPlayerID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerID` | `m_nPlayerID` | — | yes | — | — | — | — | — | — | — |

#### `m_nPlayerOwnerID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerOwnerID` | `m_nPlayerOwnerID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_nPossibleHeroFacetSelection` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPossibleHeroFacetSelection` | `m_nPossibleHeroFacetSelection` | — | yes | — | — | — | — | — | — | — |

#### `m_nPossibleHeroSelection` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPossibleHeroSelection` | `m_nPossibleHeroSelection` | — | yes | — | — | — | — | — | — | — |

#### `m_nPrimaryEventIndex` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPrimaryEventIndex` | `m_nPrimaryEventIndex` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `3` across all 2888 banked samples (11 replays, CDOTA_PlayerResource, m_nPrimaryEventIndex). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. A scalar cursor into the class's own kill-feed display buffer — about the DISPLAY STATE, not about any one player. | About the class's own kill-feed cursor state, not about any player, ally, enemy, pair or team — the buffer/cursor framing the founder's neutral catch-all exists for. | — | neutral | About the class's own kill-feed cursor state, not about any player, ally, enemy, pair or team — the buffer/cursor framing the founder's neutral catch-all exists for. |

#### `m_nPrimaryIngameEventIndex` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPrimaryIngameEventIndex` | `m_nPrimaryIngameEventIndex` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `2` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nQueryID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nQueryID` | `m_nQueryID` | — | yes | — | — | — | — | — | — | — |

#### `m_nQueryRank` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nQueryRank` | `m_nQueryRank` | — | yes | — | — | — | — | — | — | — |

#### `m_nRadiantSeriesWins` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRadiantSeriesWins` | `m_nRadiantSeriesWins` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nRadius` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRadius` | `m_nRadius` | — | yes | — | — | — | — | — | — | — |

#### `m_nRenderFX` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRenderFX` | `m_nRenderFX` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nRenderMode` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRenderMode` | `m_nRenderMode` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nRequiredLevelOverride` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRequiredLevelOverride` | `m_nRequiredLevelOverride` | — | yes | — | — | — | — | — | — | — |

#### `m_nRiverType` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRiverType` | `m_nRiverType` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_nRuneCycle` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRuneCycle` | `m_nRuneCycle` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 5 distinct values across 3145 banked samples (11 replays): {-1=2317, 0=317, 1=278, 2=188, 3=45}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — a glyph/radar cooldown or charge count is GLOBAL match state (shared by the whole team), not attributable to one player's decision, and the combat-log layer already carries the corresponding USE events with better attribution. |

#### `m_nScepterUpgradeID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nScepterUpgradeID` | `m_nScepterUpgradeID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_nSelectedBlessing` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSelectedBlessing` | `m_nSelectedBlessing` | — | yes | — | — | — | — | — | — | — |

#### `m_nSeriesType` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSeriesType` | `m_nSeriesType` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nServerOrderSequenceNumber` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nServerOrderSequenceNumber` | `m_nServerOrderSequenceNumber` | — | yes | — | — | — | — | — | — | — |

#### `m_nShardUpgradeID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nShardUpgradeID` | `m_nShardUpgradeID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_nSoleControllingPlayer` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSoleControllingPlayer` | `m_nSoleControllingPlayer` | — | yes | — | — | — | — | — | — | — |

#### `m_nSolidType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSolidType` | `m_nSolidType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nStopType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nStopType` | `m_nStopType` | — | yes | — | — | — | — | — | — | — |

#### `m_nSubclassID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSubclassID` | `m_nSubclassID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nSuggestedWardIndexes` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSuggestedWardIndexes` | `m_nSuggestedWardIndexes` | — | yes | — | — | — | — | — | — | — |

#### `m_nSurroundType` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSurroundType` | `m_nSurroundType` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nTakeDamageFlags` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTakeDamageFlags` | `m_nTakeDamageFlags` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_nTargetDetailLayer` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTargetDetailLayer` | `m_nTargetDetailLayer` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nTargetFlags` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTargetFlags` | `m_nTargetFlags` | — | yes | — | — | — | — | — | — | — |

#### `m_nTargetType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTargetType` | `m_nTargetType` | — | yes | — | — | — | — | — | — | — |

#### `m_nTemporaryDayNightSource` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTemporaryDayNightSource` | `m_nTemporaryDayNightSource` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct values across 3145 banked samples (11 replays): {0=2992, 48=153}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nTier` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTier` | `m_nTier` | — | yes | — | — | — | — | — | — | — |

#### `m_nToggleButtonDownMask` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nToggleButtonDownMask` | `m_nToggleButtonDownMask` | — | yes | — | — | — | — | — | — | — |

#### `m_nTotalDamageTaken` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTotalDamageTaken` | `m_nTotalDamageTaken` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_nTotalPausedTicks` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTotalPausedTicks` | `m_nTotalPausedTicks` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 4 distinct values across 3145 banked samples (11 replays): {0=3118, 137=14, 466=9, 845=4}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `m_nTotalSlotCountIncludingOverflow` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nTotalSlotCountIncludingOverflow` | `m_nTotalSlotCountIncludingOverflow` | — | yes | — | — | — | — | — | — | — |

#### `m_nUnitLabelIndex` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nUnitLabelIndex` | `m_nUnitLabelIndex` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_nUnitModelVariant` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nUnitModelVariant` | `m_nUnitModelVariant` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nUnitState64` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nUnitState64` | `m_nUnitState64` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_nUpgradeGoal` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nUpgradeGoal` | `m_nUpgradeGoal` | — | yes | — | — | — | — | — | — | — |

#### `m_nUpgradeProgress` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nUpgradeProgress` | `m_nUpgradeProgress` | — | yes | — | — | — | — | — | — | — |

#### `m_nVictimPlayerID` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nVictimPlayerID` | `m_nVictimPlayerID` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 556 samples across 2 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names the controlling player id for this hero entity — identity/membership rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_nViewerType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nViewerType` | `m_nViewerType` | — | yes | — | — | — | — | — | — | — |

#### `m_nVisualTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nVisualTeam` | `m_nVisualTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_nWorldGroupID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nWorldGroupID` | `m_nWorldGroupID` | — | yes | — | — | — | — | — | — | — |

#### `m_ParticleTintColor` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ParticleTintColor` | `m_ParticleTintColor` | — | yes | — | — | — | — | — | — | — |

#### `m_pCameraServices` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_pCameraServices` | `m_pCameraServices` | — | yes | — | — | — | — | — | — | — |

#### `m_pEntity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_pEntity` | `m_pEntity` | — | yes | — | — | — | — | — | — | — |

#### `m_pEntity.m_nameStringTableIndex` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nameStringTableIndex` | `m_pEntity.m_nameStringTableIndex` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_pGameRules` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_pGameRules` | `m_pGameRules` | — | yes | — | — | — | — | — | — | — |

#### `m_pGraphManager` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_pGraphManager` | `m_pGraphManager` | — | yes | — | — | — | — | — | — | — |

#### `m_PlayerBountyCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_PlayerBountyCount` | `m_PlayerBountyCount` | — | yes | — | — | — | — | — | — | — |

#### `m_PlayerBountyTarget` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_PlayerBountyTarget` | `m_PlayerBountyTarget` | — | yes | — | — | — | — | — | — | — |

#### `m_PlayerQueryIDs` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_PlayerQueryIDs` | `m_PlayerQueryIDs` | — | yes | — | — | — | — | — | — | — |

#### `m_PlayerQuestRankCompleted` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_PlayerQuestRankCompleted` | `m_PlayerQuestRankCompleted` | — | yes | — | — | — | — | — | — | — |

#### `m_PlayerQuestRankPreviouslyCompleted` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_PlayerQuestRankPreviouslyCompleted` | `m_PlayerQuestRankPreviouslyCompleted` | — | yes | — | — | — | — | — | — | — |

#### `m_pMovementServices` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_pMovementServices` | `m_pMovementServices` | — | yes | — | — | — | — | — | — | — |

#### `m_pReflectionSourceAbility` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_pReflectionSourceAbility` | `m_pReflectionSourceAbility` | — | yes | — | — | — | — | — | — | — |

#### `m_ProgressForQueryID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ProgressForQueryID` | `m_ProgressForQueryID` | — | yes | — | — | — | — | — | — | — |

#### `m_ProviderType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ProviderType` | `m_ProviderType` | — | yes | — | — | — | — | — | — | — |

#### `m_QueryIDForProgress` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_QueryIDForProgress` | `m_QueryIDForProgress` | — | yes | — | — | — | — | — | — | — |

#### `m_ShopType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ShopType` | `m_ShopType` | — | yes | — | — | — | — | — | — | — |

#### `m_SpeechBubbles` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_SpeechBubbles` | `m_SpeechBubbles` | — | yes | — | — | — | — | — | — | — |

#### `m_steamID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_steamID` | `m_steamID` | — | yes | — | — | — | — | — | — | — |

#### `m_strDataString` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_strDataString` | `m_strDataString` | — | yes | — | — | — | — | — | — | — |

#### `m_szCurShopEntName` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szCurShopEntName` | `m_szCurShopEntName` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_szInteractAbilityName` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szInteractAbilityName` | `m_szInteractAbilityName` | — | yes | — | — | — | — | — | — | — |

#### `m_szLocation` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szLocation` | `m_szLocation` | — | yes | — | — | — | — | — | — | — |

#### `m_szOutpostName` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szOutpostName` | `m_szOutpostName` | — | yes | — | — | — | — | — | — | — |

#### `m_szScaleset` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szScaleset` | `m_szScaleset` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_szShopString` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szShopString` | `m_szShopString` | — | yes | — | — | — | — | — | — | — |

#### `m_szSnapshotFileName` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szSnapshotFileName` | `m_szSnapshotFileName` | — | yes | — | — | — | — | — | — | — |

#### `m_szTag` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szTag` | `m_szTag` | — | yes | — | — | — | — | — | — | — |

#### `m_szTeamname` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szTeamname` | `m_szTeamname` | — | yes | — | — | — | — | — | — | — |

#### `m_szUnitLabel` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_szUnitLabel` | `m_szUnitLabel` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). | — | team | Names WHICH hero (or side) this entity is — identity rather than personal performance, matching the `m_iPlayerSteamID` precedent (`01.7-10`). |

#### `m_takedamage` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_takedamage` | `m_takedamage` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an armor/resistance, damage, attack-timing or disable/cooldown fact. | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. | — | enemy | Combat-performance fact about this hero (damage, armor/resistance, attack timing, or disable/cooldown state) — `enemy` per the individual-identity default (never a blanket `player`, D-13): the «хто і як резистив» framing this pair sits under is precisely about assessing an opponent. |

#### `m_TempViewerInfo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_TempViewerInfo` | `m_TempViewerInfo` | — | yes | — | — | — | — | — | — | — |

#### `m_triggerBloat` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_triggerBloat` | `m_triggerBloat` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_Type` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_Type` | `m_Type` | — | yes | — | — | — | — | — | — | — |

#### `m_ubInterpolationFrame` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ubInterpolationFrame` | `m_ubInterpolationFrame` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_ulTeamBannerLogo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ulTeamBannerLogo` | `m_ulTeamBannerLogo` | — | yes | — | — | — | — | — | — | — |

#### `m_ulTeamBaseLogo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ulTeamBaseLogo` | `m_ulTeamBaseLogo` | — | yes | — | — | — | — | — | — | — |

#### `m_ulTeamLogo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_ulTeamLogo` | `m_ulTeamLogo` | — | yes | — | — | — | — | — | — | — |

#### `m_unBestArcanaKillStreak` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unBestArcanaKillStreak` | `m_unBestArcanaKillStreak` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 556 samples across 2 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_unCount` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unCount` | `m_unCount` | — | yes | — | — | — | — | — | — | — |

#### `m_unCurrentArcanaKillStreak` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unCurrentArcanaKillStreak` | `m_unCurrentArcanaKillStreak` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 556 samples across 2 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_unFanfareBadGuys` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unFanfareBadGuys` | `m_unFanfareBadGuys` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_unFanfareGoodGuys` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unFanfareGoodGuys` | `m_unFanfareGoodGuys` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_unMatchID64` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unMatchID64` | `m_unMatchID64` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct values across 3145 banked samples (11 replays): {326250155=297, 326250199=265, 326250206=272, 326250252=309, 326250312=288, 326250316=277, 326250444=309, 326250462=294, 326250478=275, 326250496=294, 326250539=265}. What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_unOffsetX` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unOffsetX` | `m_unOffsetX` | — | yes | — | — | — | — | — | — | — |

#### `m_unOffsetY` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unOffsetY` | `m_unOffsetY` | — | yes | — | — | — | — | — | — | — |

#### `m_unRandomSeed` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unRandomSeed` | `m_unRandomSeed` | — | yes | — | — | — | — | — | — | — |

#### `m_unTournamentTeamID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unTournamentTeamID` | `m_unTournamentTeamID` | — | yes | — | — | — | — | — | — | — |

#### `m_uSelectedOverworldID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_uSelectedOverworldID` | `m_uSelectedOverworldID` | — | yes | — | — | — | — | — | — | — |

#### `m_usSolidFlags` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_usSolidFlags` | `m_usSolidFlags` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_Values` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_Values` | `m_Values` | — | yes | — | — | — | — | — | — | — |

#### `m_vCapsuleCenter1` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vCapsuleCenter1` | `m_vCapsuleCenter1` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_vCapsuleCenter2` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vCapsuleCenter2` | `m_vCapsuleCenter2` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 361771 samples across 4 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. | — | neutral | Pure rendering/engine/geometry/networking internals — not a fact about the controlling player's performance. |

#### `m_vDesiredWardPlacement` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vDesiredWardPlacement` | `m_vDesiredWardPlacement` | — | yes | — | — | — | — | — | — | — |

#### `m_vecAbilities.N` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecAbilities` | `m_vecAbilities.N` | — | yes | — | measured | A hero's ability/item-slot array — 26 slots as a UNION over ten heroes (not a fixed arity; seven stop at 0023, Centaur reaches 0024, only Hoodwink and Techies reach 0025). The RESOLUTION is PROVEN the same way as `m_hItems` (100.0%, 537,028/537,028 handle-vs-GetSerial()), but the OWNERSHIP leg is UNFALSIFIED, not verified: no ability entity carries an owner property of any kind (searched exhaustively across all 170 `CDOTA_Ability_*` classes). A consumer may say "the hero's ability array named this entity"; it may NOT say "the hero owned this ability" as a measured fact. The mechanical classifier's `bitmaskCandidate` suggestion for this field is a shape artifact of aggregating many handle values across 12 classes, not a decoded flag structure. | A hero's own ability/item-slot array — `enemy` per the individual-identity default (never a blanket `player`, D-13). Cites the RESOLUTION as PROVEN (100.0%) and the OWNERSHIP leg as UNFALSIFIED (0 of 170 ability classes carry an owner property) — no record claims ownership. | — | enemy | A hero's own ability/item-slot array — `enemy` per the individual-identity default (never a blanket `player`, D-13). Cites the RESOLUTION as PROVEN (100.0%) and the OWNERSHIP leg as UNFALSIFIED (0 of 170 ability classes carry an owner property) — no record claims ownership. |

#### `m_vecBoundsMax` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecBoundsMax` | `m_vecBoundsMax` | — | yes | — | — | — | — | — | — | — |

#### `m_vecBoundsMin` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecBoundsMin` | `m_vecBoundsMin` | — | yes | — | — | — | — | — | — | — |

#### `m_vecDataTeam` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecDataTeam` | `m_vecDataTeam` | — | yes | — | — | — | — | — | — | — |

#### `m_vecEventsForDisplay.N` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecEventsForDisplay` | `m_vecEventsForDisplay.N` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 5 distinct value(s) {19=2888, 26=2888, 39=2888, 54=2888, 57=2888} across 14440 banked samples (11 replays, CDOTA_PlayerResource, m_vecEventsForDisplay.N). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. A 5-member fixed-size ring buffer of recent match events for UI presentation — its own entries reference players indirectly, but the FAMILY is about the buffer, not a person. | About the class's own kill-feed display buffer, not about any player, ally, enemy, pair or team. | — | neutral | About the class's own kill-feed display buffer, not about any player, ally, enemy, pair or team. |

#### `m_vecHiddenLoadoutSlots.N` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecHiddenLoadoutSlots` | `m_vecHiddenLoadoutSlots.N` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 1616 samples across 3 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). an entity-handle/slot fact. Handle/slot fact: ownership is UNFALSIFIED for this class (01.1-04, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record describes the handle's own shape only, never a resolved owning hero. | Loadout/slot fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Loadout/slot fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_vecInGameHeroKillBitmask.N` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecInGameHeroKillBitmask` | `m_vecInGameHeroKillBitmask.N` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 1686 samples across 1 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_vecInitialHeroKillBitmask.N` — 1 member — covered since `01.7-11`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecInitialHeroKillBitmask` | `m_vecInitialHeroKillBitmask.N` | — | yes | — | undecidable | MEASURED ATTEMPT, UNDECIDABLE: 1686 samples across 1 replay(s) (merged across every full-signature hero class this family appears on, mergeFamilyProfile's cross-class path) — below the pre-registered minimum of 100 samples / 5 replays. The ceiling is REPLAYS, not samples: no single hero class in this 13-replay entities population was drafted 5+ times (the richest, `CDOTA_Unit_Hero_Venomancer`, reaches 4) — a structural fact about the corpus's own draft distribution, pre-registered before this family was classified (docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11)). a movement/vision/attribute/render/geometry/identity fact. | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). | — | enemy | Gameplay-relevant build/stat fact about this hero — `enemy` per the individual-identity default (never a blanket `player`, D-13). |

#### `m_vecKnownClearCamps` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecKnownClearCamps` | `m_vecKnownClearCamps` | — | yes | — | — | — | — | — | — | — |

#### `m_vecMaxs` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecMaxs` | `m_vecMaxs` | — | yes | — | — | — | — | — | — | — |

#### `m_vecMins` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecMins` | `m_vecMins` | — | yes | — | — | — | — | — | — | — |

#### `m_vecNeutralItemsTierInfo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecNeutralItemsTierInfo` | `m_vecNeutralItemsTierInfo` | — | yes | — | — | — | — | — | — | — |

#### `m_vecPlayerData` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecPlayerData` | `m_vecPlayerData` | — | yes | — | — | — | — | — | — | — |

#### `m_vecPlayerData.N.m_bFakeClient` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFakeClient` | `m_vecPlayerData.N.m_bFakeClient` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bFakeClient). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bFullyJoinedServer` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bFullyJoinedServer` | `m_vecPlayerData.N.m_bFullyJoinedServer` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {true=29622, false=44} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bFullyJoinedServer). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bIsBot` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsBot` | `m_vecPlayerData.N.m_bIsBot` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bIsBot). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bIsBroadcaster` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsBroadcaster` | `m_vecPlayerData.N.m_bIsBroadcaster` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bIsBroadcaster). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bIsBroadcasterChannelCameraman` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsBroadcasterChannelCameraman` | `m_vecPlayerData.N.m_bIsBroadcasterChannelCameraman` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bIsBroadcasterChannelCameraman). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bIsPlusSubscriber` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsPlusSubscriber` | `m_vecPlayerData.N.m_bIsPlusSubscriber` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {false=17209, true=12457} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bIsPlusSubscriber). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bIsValid` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsValid` | `m_vecPlayerData.N.m_bIsValid` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bIsValid). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_bWasMVPLastGame` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bWasMVPLastGame` | `m_vecPlayerData.N.m_bWasMVPLastGame` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_bWasMVPLastGame). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_eCoachTeam` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eCoachTeam` | `m_vecPlayerData.N.m_eCoachTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `4294967295` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_eCoachTeam). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_eLiveSpectatorTeam` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eLiveSpectatorTeam` | `m_vecPlayerData.N.m_eLiveSpectatorTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {4294967295=28880, 2=786} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_eLiveSpectatorTeam). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. Its non-default values co-occur with the SAME 786-sample count as m_iPlayerTeam's value 1 on the two extra slots — corroborating evidence for the live-spectator reading in the 10-vs-12 investigation, not itself independently verified. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_eMmrBoostType` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eMmrBoostType` | `m_vecPlayerData.N.m_eMmrBoostType` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_eMmrBoostType). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_flLastCommsTime` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastCommsTime` | `m_vecPlayerData.N.m_flLastCommsTime` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [-9999, median unavailable (census-capped), 3511.2001953125] across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_flLastCommsTime). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_iBroadcasterChannel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBroadcasterChannel` | `m_vecPlayerData.N.m_iBroadcasterChannel` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `6` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_iBroadcasterChannel). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_iBroadcasterChannelSlot` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBroadcasterChannelSlot` | `m_vecPlayerData.N.m_iBroadcasterChannelSlot` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `6` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_iBroadcasterChannelSlot). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_iConnectionState` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iConnectionState` | `m_vecPlayerData.N.m_iConnectionState` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 5 distinct value(s) {2=27091, 3=674, 4=1850, 5=7, 1=44} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_iConnectionState). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_iLeaderboardRank` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLeaderboardRank` | `m_vecPlayerData.N.m_iLeaderboardRank` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {-1=28880, 0=786} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_iLeaderboardRank). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. Its non-default values co-occur with the SAME 786-sample count as m_iPlayerTeam's value 1 on the two extra slots — corroborating evidence for the live-spectator reading in the 10-vs-12 investigation, not itself independently verified. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_iPlayerSteamID` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPlayerSteamID` | `m_vecPlayerData.N.m_iPlayerSteamID` | — | yes | — | measured | The slot's own Steam64 id — the JOIN KEY that ties an entity slot to a known player. Subtracting Valve's public Steam32 offset (76561197960265728) turns it into the SAME 32-bit steamAccountId already cached per player in matches.raw.players (ADR-0006). Measured against the match's own roster at the same slot: 130/130 (100.0%) agree, rotated-index control 0/130 (0.0%). This field is explicitly NOT read by the production extractor into any banked stream (SPEC-0050 non-goals — a personally identifying field this repo deliberately leaves alone in its shipped output); this measurement read it ONLY inside an offline, unbanked probe run that never persists the raw id. Nothing here changes what the parser writes downstream. | playerResource-roster-join (tier 3) | 3 | team | The join itself is not about one side — it is the PREREQUISITE that lets every OTHER per-slot family in this class be tagged ally/enemy/pair/team correctly. Tagged team here because it establishes identity/roster membership rather than personal performance. |

#### `m_vecPlayerData.N.m_iPlayerTeam` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPlayerTeam` | `m_vecPlayerData.N.m_iPlayerTeam` | — | yes | — | measured | Team-membership enum on this slot: `2`=Radiant, `3`=Dire on every one of the 10 real-player slots (index 0-9), `1` on the two extra slots (index 10/11) — see the 10-vs-12 investigation (docs/DATA-VERDICTS.md § Verified — playerResource.slotJoin row) for what value 1 corresponds to. States SIDE MEMBERSHIP, not personal performance — tagged team on that structural basis. | States which SIDE occupies the slot, not a personal fact about the player in it — the founder's rule names this exact case ('m_iPlayerTeam itself, which states side membership rather than personal performance') as the team example. | — | team | States which SIDE occupies the slot, not a personal fact about the player in it — the founder's rule names this exact case ('m_iPlayerTeam itself, which states side membership rather than personal performance') as the team example. |

#### `m_vecPlayerData.N.m_iRankTier` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRankTier` | `m_vecPlayerData.N.m_iRankTier` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 15, 33] across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_iRankTier). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_iszPlayerName` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iszPlayerName` | `m_vecPlayerData.N.m_iszPlayerName` | — | yes | — | measured | The slot's display name. Not independently identity-verified by this plan (the numeric SteamID join above is the load-bearing identity referee); undecidable shape by the batch classifier's own rules (a free-text field carries no complete enumerable value set). Present on 100% of real-player slots (index 0-9) across all 11 replays. | Identifies whichever player occupies the slot (ally when read for a teammate, enemy for an opponent, player for the reader's own slot) — tagged ally as the default individual-identity reading; the actual side depends on the reader and which slot is read. | — | ally | Identifies whichever player occupies the slot (ally when read for a teammate, enemy for an opponent, player for the reader's own slot) — tagged ally as the default individual-identity reading; the actual side depends on the reader and which slot is read. |

#### `m_vecPlayerData.N.m_iTitle` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTitle` | `m_vecPlayerData.N.m_iTitle` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_iTitle). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_nBehaviorLevel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nBehaviorLevel` | `m_vecPlayerData.N.m_nBehaviorLevel` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 5 distinct value(s) {1=5587, 2=6403, 3=8596, 4=8691, 0=389} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_nBehaviorLevel). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_nCavernCrawlMapVariant` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCavernCrawlMapVariant` | `m_vecPlayerData.N.m_nCavernCrawlMapVariant` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_nCavernCrawlMapVariant). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_nCommLevel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nCommLevel` | `m_vecPlayerData.N.m_nCommLevel` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 7 distinct value(s) {2=5585, 4=3724, 5=2550, 6=4809, 7=7860, 3=4747, 1=391} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_nCommLevel). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_nLiveSpectatorSpectatedHeroIndex` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nLiveSpectatorSpectatedHeroIndex` | `m_vecPlayerData.N.m_nLiveSpectatorSpectatedHeroIndex` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 3 distinct value(s) {-1=28880, 0=579, 1=207} across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_nLiveSpectatorSpectatedHeroIndex). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. Its non-default values co-occur with the SAME 786-sample count as m_iPlayerTeam's value 1 on the two extra slots — corroborating evidence for the live-spectator reading in the 10-vs-12 investigation, not itself independently verified. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_nPlayerSlot` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerSlot` | `m_vecPlayerData.N.m_nPlayerSlot` | — | yes | — | measured | MEASURED, and the name is misleading — CLAUDE.md's own warning about a plausible name. Despite the name, this field does NOT behave as a simple 0-9 team-relative slot: across 11 replays it takes 13 distinct EVEN values (0, 2, 4, ... 24), one per array index, with no formula found tying it to the slot index, m_iTeamSlot, or the roster join. `m_iTeamSlot` (on m_vecPlayerTeamData) is the field that DOES behave as a clean team-relative slot (index mod 5, tied to the roster at 130/130, 100.0%) — this field is NOT that, despite its name. No independent referee was found; the shape classifies `continuous` because 13 distinct values exceed the 12-value enumerated ceiling. | Identifies whichever player occupies the slot, same as m_iszPlayerName above — but the field's own content could not be tied to that slot by any referee this plan attempted, so the tag rests on the SLOT's identity via the steam-id join, not on this field's own value. | — | ally | Identifies whichever player occupies the slot, same as m_iszPlayerName above — but the field's own content could not be tied to that slot by any referee this plan attempted, so the tag rests on the SLOT's identity via the steam-id join, not on this field's own value. |

#### `m_vecPlayerData.N.m_unCoachRating` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unCoachRating` | `m_vecPlayerData.N.m_unCoachRating` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_unCoachRating). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerData.N.m_unFavTeamPacked` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unFavTeamPacked` | `m_vecPlayerData.N.m_unFavTeamPacked` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 18446462706107023000] across 29666 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerData.N.m_unFavTeamPacked). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). | — | ally | Describes whichever player occupies the slot — a connection/lobby/cosmetic fact about ONE individual (ally when read for a teammate, enemy for an opponent, player for the reader's own slot); tagged ally as the default individual-identity reading, per docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10). |

#### `m_vecPlayerTeamData` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecPlayerTeamData` | `m_vecPlayerTeamData` | — | yes | — | — | — | — | — | — | — |

#### `m_vecPlayerTeamData.N.m_bAFK` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bAFK` | `m_vecPlayerTeamData.N.m_bAFK` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bAFK). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bBattleBonusActive` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bBattleBonusActive` | `m_vecPlayerTeamData.N.m_bBattleBonusActive` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bBattleBonusActive). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bCanEarnRewards` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanEarnRewards` | `m_vecPlayerTeamData.N.m_bCanEarnRewards` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `true` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bCanEarnRewards). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bCanRepick` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bCanRepick` | `m_vecPlayerTeamData.N.m_bCanRepick` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bCanRepick). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bHasPredictedVictory` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHasPredictedVictory` | `m_vecPlayerTeamData.N.m_bHasPredictedVictory` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {false=21191, true=7689} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bHasPredictedVictory). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bHasRandomed` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bHasRandomed` | `m_vecPlayerTeamData.N.m_bHasRandomed` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bHasRandomed). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bIsPartyGuild` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bIsPartyGuild` | `m_vecPlayerTeamData.N.m_bIsPartyGuild` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bIsPartyGuild). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_bQualifiesForPAContractReward` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_bQualifiesForPAContractReward` | `m_vecPlayerTeamData.N.m_bQualifiesForPAContractReward` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `false` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_bQualifiesForPAContractReward). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_CustomPlayerColor` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_CustomPlayerColor` | `m_vecPlayerTeamData.N.m_CustomPlayerColor` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_CustomPlayerColor). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_eHeroStickerQuality` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eHeroStickerQuality` | `m_vecPlayerTeamData.N.m_eHeroStickerQuality` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 5 distinct value(s) {0=24574, 22=2359, 23=379, 4=1365, 24=203} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_eHeroStickerQuality). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_eLaneSelectionFlags` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_eLaneSelectionFlags` | `m_vecPlayerTeamData.N.m_eLaneSelectionFlags` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 6 distinct value(s) {0=4150, 16=4946, 2=4946, 4=4946, 8=4946, 1=4946} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_eLaneSelectionFlags). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_flLastBuybackTime` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flLastBuybackTime` | `m_vecPlayerTeamData.N.m_flLastBuybackTime` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 3502.10009765625] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_flLastBuybackTime). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_flTeamFightParticipation` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTeamFightParticipation` | `m_vecPlayerTeamData.N.m_flTeamFightParticipation` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, median unavailable (census-capped), 1] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_flTeamFightParticipation). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_flTimeOfLastSaluteSent` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_flTimeOfLastSaluteSent` | `m_vecPlayerTeamData.N.m_flTimeOfLastSaluteSent` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 5 distinct value(s) {-1000=28869, 2095.8=6, 1807.8668=1, 1954.6001=2, 1322.8334=2} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_flTimeOfLastSaluteSent). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_hSelectedHero` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_hSelectedHero` | `m_vecPlayerTeamData.N.m_hSelectedHero` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [1330, 9291178, 16777215] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_hSelectedHero). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iAssists` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iAssists` | `m_vecPlayerTeamData.N.m_iAssists` | — | yes | — | measured | MEASURED SHAPE ONLY — a tie was ATTEMPTED and FAILED its bar: OBSERVED MAXIMUM (a monotone in-match counter) equals the roster's own end-of-match assists against the match's own cached roster (matches.raw.players, ADR-0006, same census run as the slot-join). Result: 98/130 (75.4%) — bar >=95.0% — FAIL. Falls back to shape-only rather than being stretched to fit (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)'s own kill rule). Shape: continuous — range [0, 0, 40] across 28880 banked samples. The census's own adaptive sampling (censusSampleEvery=500) does not reliably reach the final in-match tick before the match ends, which is the most likely reason the observed maximum sometimes falls short of the true final tally — a sampling-coverage limit, not a claim that the counter itself misbehaves. | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleBonusRate` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleBonusRate` | `m_vecPlayerTeamData.N.m_iBattleBonusRate` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {0=6370, 100=22510} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleBonusRate). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleCupDivision` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleCupDivision` | `m_vecPlayerTeamData.N.m_iBattleCupDivision` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleCupDivision). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleCupSkillLevel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleCupSkillLevel` | `m_vecPlayerTeamData.N.m_iBattleCupSkillLevel` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleCupSkillLevel). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleCupTeamID` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleCupTeamID` | `m_vecPlayerTeamData.N.m_iBattleCupTeamID` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleCupTeamID). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleCupTournamentID` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleCupTournamentID` | `m_vecPlayerTeamData.N.m_iBattleCupTournamentID` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleCupTournamentID). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleCupWinDate` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleCupWinDate` | `m_vecPlayerTeamData.N.m_iBattleCupWinDate` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleCupWinDate). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBattleCupWinStreak` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBattleCupWinStreak` | `m_vecPlayerTeamData.N.m_iBattleCupWinStreak` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBattleCupWinStreak). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iBountyRunes` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iBountyRunes` | `m_vecPlayerTeamData.N.m_iBountyRunes` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 9 distinct value(s) {0=17713, 1=8079, 2=1304, 3=302, 4=50, 6=408, 8=402, 5=417, +1 more} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iBountyRunes). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iCustomBuybackCost` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCustomBuybackCost` | `m_vecPlayerTeamData.N.m_iCustomBuybackCost` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iCustomBuybackCost). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iCustomIntParam` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iCustomIntParam` | `m_vecPlayerTeamData.N.m_iCustomIntParam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iCustomIntParam). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iDeaths` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iDeaths` | `m_vecPlayerTeamData.N.m_iDeaths` | — | yes | — | measured | MEASURED SHAPE ONLY — a tie was ATTEMPTED and FAILED its bar: OBSERVED MAXIMUM (a monotone in-match counter) equals the roster's own end-of-match deaths against the match's own cached roster (matches.raw.players, ADR-0006, same census run as the slot-join). Result: 107/130 (82.3%) — bar >=95.0% — FAIL. Falls back to shape-only rather than being stretched to fit (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)'s own kill rule). Shape: continuous — range [0, 0, 21] across 28880 banked samples. The census's own adaptive sampling (censusSampleEvery=500) does not reliably reach the final in-match tick before the match ends, which is the most likely reason the observed maximum sometimes falls short of the true final tally — a sampling-coverage limit, not a claim that the counter itself misbehaves. | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iFirstBloodClaimed` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iFirstBloodClaimed` | `m_vecPlayerTeamData.N.m_iFirstBloodClaimed` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {0=26709, 1=2171} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iFirstBloodClaimed). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. Inherently RELATIONAL between two specific players (a claim is always against a specific victim) — no numeric tie was attempted against the roster (the roster carries no per-player first-blood field to tie against), but the structural argument alone licenses the pair subject. | playerResource-first-blood-pair (tier 1) | 1 | pair | A first-blood CLAIM is always against a specific opposing player — inherently about a PAIR, never about one player alone, independent of whether a numeric tie was attempted. |

#### `m_vecPlayerTeamData.N.m_iFirstBloodGiven` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iFirstBloodGiven` | `m_vecPlayerTeamData.N.m_iFirstBloodGiven` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {0=26709, 1=2171} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iFirstBloodGiven). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. The complement of m_iFirstBloodClaimed above — inherently relational between two specific players (being given first blood is always against a specific killer). | playerResource-first-blood-pair (tier 1) | 1 | pair | Being given first blood is always against a specific opposing player — inherently about a PAIR, the complement of m_iFirstBloodClaimed's own reasoning. |

#### `m_vecPlayerTeamData.N.m_iKills` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iKills` | `m_vecPlayerTeamData.N.m_iKills` | — | yes | — | measured | MEASURED SHAPE ONLY — a tie was ATTEMPTED and FAILED its bar: OBSERVED MAXIMUM (a monotone in-match counter) equals the roster's own end-of-match kills against the match's own cached roster (matches.raw.players, ADR-0006, same census run as the slot-join). Result: 112/130 (86.2%) — bar >=95.0% — FAIL. Falls back to shape-only rather than being stretched to fit (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)'s own kill rule). Shape: continuous — range [0, 0, 36] across 28880 banked samples. The census's own adaptive sampling (censusSampleEvery=500) does not reliably reach the final in-match tick before the match ends, which is the most likely reason the observed maximum sometimes falls short of the true final tally — a sampling-coverage limit, not a claim that the counter itself misbehaves. | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iLevel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iLevel` | `m_vecPlayerTeamData.N.m_iLevel` | — | yes | — | measured | **Ambiguous by class — this leaf name means TWO different things, unchanged from the prior record.** On a `CDOTA_Ability_*`/`CDOTA_Item_*` class it is the ability/item's OWN level (banked from the FULL PATH). On `CDOTA_PlayerResource`'s `m_vecPlayerTeamData` it is the PLAYER's own hero level, a second unread copy of `resourceSample`'s own `m_iCurrentLevel`. This record's `family`/`provenance`/`routes`/`subject` below describe ONLY the PlayerResource reading. MEASURED SHAPE ONLY — a tie was ATTEMPTED and FAILED its bar: OBSERVED MAXIMUM (a monotone in-match counter) equals the roster's own end-of-match level against the match's own cached roster (matches.raw.players, ADR-0006, same census run as the slot-join). Result: 108/130 (83.1%) — bar >=95.0% — FAIL. Falls back to shape-only rather than being stretched to fit (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)'s own kill rule). Shape: continuous — range [0, 3, 30] across 28880 banked samples. The census's own adaptive sampling (censusSampleEvery=500) does not reliably reach the final in-match tick before the match ends, which is the most likely reason the observed maximum sometimes falls short of the true final tally — a sampling-coverage limit, not a claim that the counter itself misbehaves. | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | Describes whichever player occupies the slot — an in-match performance counter. Tagged enemy as the default individual-performance reading (scouting an opponent's threat level, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iOutpostsCaptured` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iOutpostsCaptured` | `m_vecPlayerTeamData.N.m_iOutpostsCaptured` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 4 distinct value(s) {0=27972, 1=895, 3=5, 2=8} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iOutpostsCaptured). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iPowerRunes` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iPowerRunes` | `m_vecPlayerTeamData.N.m_iPowerRunes` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 10 distinct value(s) {0=26219, 1=682, 2=609, 3=732, 4=401, 5=13, 6=7, 7=212, +2 more} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iPowerRunes). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iRespawnSeconds` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iRespawnSeconds` | `m_vecPlayerTeamData.N.m_iRespawnSeconds` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [-1, median unavailable (census-capped), 118] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iRespawnSeconds). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iStreak` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iStreak` | `m_vecPlayerTeamData.N.m_iStreak` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 20] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iStreak). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_iTeamSlot` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iTeamSlot` | `m_vecPlayerTeamData.N.m_iTeamSlot` | — | yes | — | measured | MEASURED, WITH MEANING: equals index mod 5 against the match's own cached roster (matches.raw.players, ADR-0006, same census run as the slot-join). Result: 130/130 (100.0%) — bar >=95.0% — PASS.  Shape: enumerated — 5 distinct value(s) {0=5776, 1=5776, 2=5776, 3=5776, 4=5776} across 28880 banked samples. | States the player's own within-team position (0-4), not personal performance — same structural basis as m_iPlayerTeam. Also the field that CONTRASTS with m_nPlayerSlot's own unresolved encoding: this one is the clean team-relative slot the name would suggest for the OTHER field. | — | team | States the player's own within-team position (0-4), not personal performance — same structural basis as m_iPlayerTeam. Also the field that CONTRASTS with m_nPlayerSlot's own unresolved encoding: this one is the clean team-relative slot the name would suggest for the OTHER field. |

#### `m_vecPlayerTeamData.N.m_iWaterRunes` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_iWaterRunes` | `m_vecPlayerTeamData.N.m_iWaterRunes` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 4 distinct value(s) {0=26351, 1=1458, 2=657, 3=414} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_iWaterRunes). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_nAvailableGifts` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nAvailableGifts` | `m_vecPlayerTeamData.N.m_nAvailableGifts` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_nAvailableGifts). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_nPlayerDraftPreferredRoles` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerDraftPreferredRoles` | `m_vecPlayerTeamData.N.m_nPlayerDraftPreferredRoles` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_nPlayerDraftPreferredRoles). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_nPlayerDraftPreferredTeam` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nPlayerDraftPreferredTeam` | `m_vecPlayerTeamData.N.m_nPlayerDraftPreferredTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_nPlayerDraftPreferredTeam). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_nRandomedHeroID` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nRandomedHeroID` | `m_vecPlayerTeamData.N.m_nRandomedHeroID` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 2 distinct value(s) {0=28291, 43=589} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_nRandomedHeroID). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_nSelectedHeroFacet` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSelectedHeroFacet` | `m_vecPlayerTeamData.N.m_nSelectedHeroFacet` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_nSelectedHeroFacet). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_nSelectedHeroID` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_nSelectedHeroID` | `m_vecPlayerTeamData.N.m_nSelectedHeroID` | — | yes | — | measured | MEASURED, WITH MEANING: MODAL (highest-count) observed value equals the roster's own heroId for that slot against the match's own cached roster (matches.raw.players, ADR-0006, same census run as the slot-join). Result: 130/130 (100.0%) — bar >=95.0% — PASS.  Shape: continuous — range [0, 43, 1000000] across 28880 banked samples. Transient draft-phase values (0, or Valve's own 1000000 'still randoming' sentinel) are outweighed by the final pick's own high sample count. | playerResource-live-hero-pick (tier 3) | 3 | enemy | Describes whichever player occupies the slot — the hero they play. Tagged enemy as the default individual-performance/identity reading (scouting an opponent's hero); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unCompendiumLevel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unCompendiumLevel` | `m_vecPlayerTeamData.N.m_unCompendiumLevel` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unCompendiumLevel). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unFowTeam` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unFowTeam` | `m_vecPlayerTeamData.N.m_unFowTeam` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unFowTeam). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildFlags` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildFlags` | `m_vecPlayerTeamData.N.m_unGuildFlags` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 3 distinct value(s) {0=27830, 2097152=212, 1=838} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildFlags). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildID` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildID` | `m_vecPlayerTeamData.N.m_unGuildID` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 1116596] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildID). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildLevel` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildLevel` | `m_vecPlayerTeamData.N.m_unGuildLevel` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildLevel). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildLogo` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildLogo` | `m_vecPlayerTeamData.N.m_unGuildLogo` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 18289762428030175000] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildLogo). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildPattern` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildPattern` | `m_vecPlayerTeamData.N.m_unGuildPattern` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct value(s) {0=15486, 11=846, 5=5352, 7=422, 8=208, 9=3866, 2=205, 4=831, +3 more} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildPattern). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildPrimaryColor` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildPrimaryColor` | `m_vecPlayerTeamData.N.m_unGuildPrimaryColor` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 19] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildPrimaryColor). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildSecondaryColor` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildSecondaryColor` | `m_vecPlayerTeamData.N.m_unGuildSecondaryColor` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 19] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildSecondaryColor). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unGuildTier` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unGuildTier` | `m_vecPlayerTeamData.N.m_unGuildTier` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 4 distinct value(s) {0=14655, 2=4694, 3=9323, 1=208} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unGuildTier). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unHeroStickerDefIndex` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unHeroStickerDefIndex` | `m_vecPlayerTeamData.N.m_unHeroStickerDefIndex` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 0, 40198] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unHeroStickerDefIndex). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_UnitShareMasks` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_UnitShareMasks` | `m_vecPlayerTeamData.N.m_UnitShareMasks` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_UnitShareMasks). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unPickOrder` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unPickOrder` | `m_vecPlayerTeamData.N.m_unPickOrder` | — | yes | — | measured | MEASURED SHAPE ONLY: enumerated — 11 distinct value(s) {0=989, 1=2838, 5=2771, 6=2770, 9=2729, 2=2838, 7=2770, 10=2729, +3 more} across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unPickOrder). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. | — | enemy | An in-match performance/draft/economy fact about whichever player occupies the slot — tagged enemy as the default individual-performance reading (scouting an opponent, docs/PRODUCT.md §1); ally when read for a teammate, player for the reader's own slot. |

#### `m_vecPlayerTeamData.N.m_unSelectedHeroBadgeXP` — 1 member — covered since `01.7-10`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_unSelectedHeroBadgeXP` | `m_vecPlayerTeamData.N.m_unSelectedHeroBadgeXP` | — | yes | — | measured | MEASURED SHAPE ONLY: continuous — range [0, 2575, 46299] across 28880 banked samples (11 replays, CDOTA_PlayerResource, m_vecPlayerTeamData, m_vecPlayerTeamData.N.m_unSelectedHeroBadgeXP). No independent rung-1 referee is buildable from the match's own roster for this field (docs/REPLAY-FIELD-BARS.md § The slot-join referee (01.7-10)) — the roster records who played and their end-of-match tallies, never this field's own content. | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. | — | ally | A cosmetic/social/guild fact about whichever player occupies the slot — tagged ally as the default individual-identity reading (typically shown identifying a teammate in the lobby/roster view); enemy when read for an opponent, player for the reader's own slot. |

#### `m_vecRenderAttributes` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecRenderAttributes` | `m_vecRenderAttributes` | — | yes | — | — | — | — | — | — | — |

#### `m_vecSpecifiedSurroundingMaxs` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecSpecifiedSurroundingMaxs` | `m_vecSpecifiedSurroundingMaxs` | — | yes | — | — | — | — | — | — | — |

#### `m_vecSpecifiedSurroundingMins` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecSpecifiedSurroundingMins` | `m_vecSpecifiedSurroundingMins` | — | yes | — | — | — | — | — | — | — |

#### `m_vecTrackedTeleports` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecTrackedTeleports` | `m_vecTrackedTeleports` | — | yes | — | — | — | — | — | — | — |

#### `m_vecTreeCircleCenter` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vecTreeCircleCenter` | `m_vecTreeCircleCenter` | — | yes | — | — | — | — | — | — | — |

#### `m_vPosition` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vPosition` | `m_vPosition` | — | yes | — | — | — | — | — | — | — |

#### `m_vPossibleWardPlacement` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vPossibleWardPlacement` | `m_vPossibleWardPlacement` | — | yes | — | — | — | — | — | — | — |

#### `m_vPossibleWardRadii` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vPossibleWardRadii` | `m_vPossibleWardRadii` | — | yes | — | — | — | — | — | — | — |

#### `m_vServerControlPoints` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vServerControlPoints` | `m_vServerControlPoints` | — | yes | — | — | — | — | — | — | — |

#### `m_vStartLocation` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vStartLocation` | `m_vStartLocation` | — | yes | — | — | — | — | — | — | — |

#### `m_vWeatherWindDirection` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_vWeatherWindDirection` | `m_vWeatherWindDirection` | — | yes | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `[0 0 0]` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `m_worldName` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `m_worldName` | `m_worldName` | — | yes | — | — | — | — | — | — | — |

#### `maxdensity` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `maxdensity` | `maxdensity` | — | no | — | — | — | — | — | — | — |

#### `maxdensityLerpTo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `maxdensityLerpTo` | `maxdensityLerpTo` | — | no | — | — | — | — | — | — | — |

#### `nAssassinState` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nAssassinState` | `nAssassinState` | — | no | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered for a match-phase/draft-state value — these describe MATCH STATE MACHINERY (which phase the game is in, draft bookkeeping), not a player decision or outcome a coaching report could act on. |

#### `nCompleted` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nCompleted` | `nCompleted` | — | no | — | — | — | — | — | — | — |

#### `nCompletionThreshold` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nCompletionThreshold` | `nCompletionThreshold` | — | no | — | — | — | — | — | — | — |

#### `nEventID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nEventID` | `nEventID` | — | no | — | — | — | — | — | — | — |

#### `nParam0` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nParam0` | `nParam0` | — | no | — | — | — | — | — | — | — |

#### `nParam1` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nParam1` | `nParam1` | — | no | — | — | — | — | — | — | — |

#### `nPlayerID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nPlayerID` | `nPlayerID` | — | no | — | — | — | — | — | — | — |

#### `nProgress` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nProgress` | `nProgress` | — | no | — | — | — | — | — | — | — |

#### `nQueryIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nQueryIndex` | `nQueryIndex` | — | no | — | — | — | — | — | — | — |

#### `nQuestChallengeID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nQuestChallengeID` | `nQuestChallengeID` | — | no | — | — | — | — | — | — | — |

#### `nQuestID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nQuestID` | `nQuestID` | — | no | — | — | — | — | — | — | — |

#### `nRank` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nRank` | `nRank` | — | no | — | — | — | — | — | — | — |

#### `nSequenceID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nSequenceID` | `nSequenceID` | — | no | — | — | — | — | — | — | — |

#### `nSlotID` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nSlotID` | `nSlotID` | — | no | — | — | — | — | — | — | — |

#### `nTier` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nTier` | `nTier` | — | no | — | — | — | — | — | — | — |

#### `nType` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nType` | `nType` | — | no | — | — | — | — | — | — | — |

#### `nVictimHeroID` — 1 member — covered since `01.7-09`

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nVictimHeroID` | `nVictimHeroID` | — | no | — | measured | MEASURED SHAPE ONLY: constant — one distinct value `0` across all 3145 banked samples (11 replays, CDOTAGamerulesProxy). What this value is FOR is not established — no independent rung-1 cross-field referee is buildable from this census's MARGINAL, per-property-only histogram (no joint co-occurrence between two properties at the same tick survives the merge), and no rung-2 datafeed exists for internal engine/match-state configuration. | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. | — | neutral | Neutral: describes internal match-state/config data, no side of the match (the founder's 2026-08-31 catch-all ruling, docs/REPLAY-FIELD-BARS.md § The record shapes). routes: [] — no candidate route is pre-registered — identity/config/UI values (lobby metadata, announcer voice-line handles, minimap icon scale, series/penalty bookkeeping) carry no coaching-relevant signal about a player's decision. |

#### `origin` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `origin` | `origin` | — | no | — | — | — | — | — | — | — |

#### `scale` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `scale` | `scale` | — | no | — | — | — | — | — | — | — |

#### `scattering` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `scattering` | `scattering` | — | no | — | — | — | — | — | — | — |

#### `skyboxFogFactor` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `skyboxFogFactor` | `skyboxFogFactor` | — | no | — | — | — | — | — | — | — |

#### `skyboxFogFactorLerpTo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `skyboxFogFactorLerpTo` | `skyboxFogFactorLerpTo` | — | no | — | — | — | — | — | — | — |

#### `soundEventHash` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `soundEventHash` | `soundEventHash` | — | no | — | — | — | — | — | — | — |

#### `soundscapeEntityListIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `soundscapeEntityListIndex` | `soundscapeEntityListIndex` | — | no | — | — | — | — | — | — | — |

#### `soundscapeIndex` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `soundscapeIndex` | `soundscapeIndex` | — | no | — | — | — | — | — | — | — |

#### `start` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `start` | `start` | — | no | — | — | — | — | — | — | — |

#### `startLerpTo` — 1 member

| name | family | declared | observed | read | provenance | meaning | routes | tier | subject | subjectNote |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `startLerpTo` | `startLerpTo` | — | no | — | — | — | — | — | — | — |

## Undecidable

271/1057 names carry an honest refusal rather than a meaning — the opacity auditable in one place rather than scattered through the layer sections above.

| name | family | rung | referee attempted | number | recorded in |
| --- | --- | --- | --- | --- | --- |
| `armor_debuff_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json desc-text witness list) | 13.0% (5,205/39,946) TRUE on own witnesses vs a 95% bar; 100.0% (8,428/8,428) FALSE on the no_physical_damage_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `assist_player0` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `assist_player1` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `assist_player2` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `assist_player3` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `attacker_hero_level` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `aura_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json specialValues-key witness list) | 26.3% (200,268/762,600) TRUE on own witnesses vs a 95% bar; 100.0% (4,590/4,590) FALSE on the invisibility_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `building_type` | `miscellaneous` | 1 | pnpm probe:event-location, rung 1 (same-entry unit-name witness search on the heroDeath population — structurally unbuildable, no query run against a witness) | 0/95,501 heroDeath rows carry a value across the current 1110-match corpus | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `event_location` | `miscellaneous` | 1 | pnpm probe:event-location, rung 1 (spatial clustering + region-share + coordinate-correlation content test, reusing neutralCampProbe.ts's method, widened to creepDeath+heroDeath) | camp 80,281/2,213,276 (3.6%), region 417,419/2,213,276 (18.9%), neither 1,715,576/2,213,276 (77.5%); r(value,x)=-0.147, r(value,y)=0.193; no shape clears the 80% event-weighted majority | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `gpm` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `hidden_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: no closed witness list could be built for this state) | 0/0 — no witness list buildable from the datafeed | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `invisibility_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json specialValues-key witness list) | 2.9% (134/4,590) TRUE on own witnesses vs a 95% bar; 99.9% (761,716/762,600) FALSE on the aura_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `is_attacker_illusion` | `damage.booleans` | 1 | pnpm probe:damage-booleans (rung 1: same-event witness search — networth is verified target-side only, no attacker-side equivalent exists) | 0/0 (no witness field on the attacker side; no query run) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `is_heal_save` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `is_target_illusion` | `damage.booleans` | 1 | pnpm probe:damage-booleans, rung 1 (networth === 0 hypothesis on the same entry) | TRUE-on-witness 3.8% (69,459/1,817,211), FALSE-on-complement 97.7% (8,179,246/8,369,713) vs 95%/95% | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `kill_eater_event` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `long_range_kill` | `deathHealAbilityCreep` | 1 | pnpm probe:death-heal-ability, rung 1 (killer-victim distance from the position stream, classified against a data-derived threshold) | TRUE-above-threshold 98.9% (270/273), FALSE-below-threshold 93.5% (42,628/45,583) vs 95%/95%; medians 15.7/2.6, derived threshold 9.2 | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `m_anglediff` | `m_anglediff` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_angRotation` | `CBodyComponent.m_angRotation` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bAnimatedEveryTick` | `m_bAnimatedEveryTick` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bArcanaKillstreakRecordBroken` | `m_bArcanaKillstreakRecordBroken` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 556 samples / 2 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bCanBeDominated` | `m_bCanBeDominated` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bCanRespawn` | `m_bCanRespawn` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bCanUseAllItems` | `m_bCanUseAllItems` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bCanUseWards` | `m_bCanUseWards` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bClientClothCreationSuppressed` | `CBodyComponent.m_bClientClothCreationSuppressed` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bCustomKillEffect` | `m_bCustomKillEffect` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bDisableWearables` | `m_bDisableWearables` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bFlashing` | `m_bFlashing` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bGravityDisabled` | `m_bGravityDisabled` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bHasUpgradeableAbilities` | `m_bHasUpgradeableAbilities` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bInitiallyPopulateInterpHistory` | `m_bInitiallyPopulateInterpHistory` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsAncient` | `m_bIsAncient` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsBossCreature` | `m_bIsBossCreature` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsClone` | `m_bIsClone` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsMoving` | `m_bIsMoving` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsNeutralUnitType` | `m_bIsNeutralUnitType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsPhantom` | `m_bIsPhantom` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsSummoned` | `m_bIsSummoned` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bIsWaitingToSpawn` | `m_bIsWaitingToSpawn` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bNoInterpolate` | `m_bNoInterpolate` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bReincarnating` | `m_bReincarnating` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bRenderToCubemaps` | `m_bRenderToCubemaps` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bScriptDisableRespawns` | `m_bScriptDisableRespawns` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bSelectionRingVisible` | `m_bSelectionRingVisible` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bShouldAnimateDuringGameplayPause` | `m_bShouldAnimateDuringGameplayPause` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bShouldDoFlyHeightVisual` | `m_bShouldDoFlyHeightVisual` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bStashEnabled` | `m_bStashEnabled` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bStolenScepter` | `m_bStolenScepter` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bTakesDamage` | `m_bTakesDamage` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bUseParentRenderBounds` | `CBodyComponent.m_bUseParentRenderBounds` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_bvDisabledHitGroups` | `m_bvDisabledHitGroups.N` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_cellX` | `CBodyComponent.m_cellX` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_cellY` | `CBodyComponent.m_cellY` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_cellZ` | `CBodyComponent.m_cellZ` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_clrRender` | `m_clrRender` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_CollisionGroup` | `m_CollisionGroup` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_CustomHealthLabel` | `m_CustomHealthLabel` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_CustomHealthLabelColor` | `m_CustomHealthLabelColor` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_fadeMaxDist` | `m_fadeMaxDist` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_fadeMinDist` | `m_fadeMinDist` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_fEffects` | `m_fEffects` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_fFlags` | `m_fFlags` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flAgility` | `m_flAgility` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flAgilityTotal` | `m_flAgilityTotal` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flAnimTime` | `m_flAnimTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flBaseAttackTime` | `m_flBaseAttackTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flCapsuleRadius` | `m_flCapsuleRadius` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flCreateTime` | `m_flCreateTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flDeathTime` | `m_flDeathTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flElasticity` | `m_flElasticity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flFadeScale` | `m_flFadeScale` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flGlowBackfaceMult` | `m_flGlowBackfaceMult` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flGlowStartTime` | `m_flGlowStartTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flGlowTime` | `m_flGlowTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flGravityScale` | `m_flGravityScale` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flHealthRegen` | `m_flHealthRegen` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flHealthThinkRegen` | `m_flHealthThinkRegen` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flIntellect` | `m_flIntellect` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flIntellectTotal` | `m_flIntellectTotal` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flLastAttackTime` | `m_flLastAttackTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flLastDamageTime` | `m_flLastDamageTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flLastDealtDamageTime` | `m_flLastDealtDamageTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flLastDispellTime` | `m_flLastDispellTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flMagicalResistanceValue` | `m_flMagicalResistanceValue` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flManaRegen` | `m_flManaRegen` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flManaThinkRegen` | `m_flManaThinkRegen` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flNavIgnoreUntilTime` | `m_flNavIgnoreUntilTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flPhysicalArmorValue` | `m_flPhysicalArmorValue` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flPlaybackRate` | `CBodyComponent.m_flPlaybackRate` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRefresherLastCooldown` | `m_flRefresherLastCooldown` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRefresherUseTime` | `m_flRefresherUseTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRespawnTime` | `m_flRespawnTime` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRespawnTimePenalty` | `m_flRespawnTimePenalty` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRootBoneOffset_x` | `CBodyComponent.m_flRootBoneOffset_x` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRootBoneOffset_y` | `CBodyComponent.m_flRootBoneOffset_y` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flRootBoneOffset_z` | `CBodyComponent.m_flRootBoneOffset_z` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flScale` | `CBodyComponent.m_flScale` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flShadowStrength` | `m_flShadowStrength` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flSpawnedAt` | `m_flSpawnedAt` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flStartSequenceCycle` | `m_flStartSequenceCycle` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flStrength` | `m_flStrength` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flStrengthTotal` | `m_flStrengthTotal` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flTauntCooldown` | `m_flTauntCooldown` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flTauntCooldown2` | `m_flTauntCooldown2` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_flWeight` | `CBodyComponent.m_flWeight` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_fRevealRadius` | `m_fRevealRadius` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_glowColorOverride` | `m_glowColorOverride` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hEffectEntity` | `m_hEffectEntity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hGoalEntity` | `m_hGoalEntity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hierarchyAttachName` | `CBodyComponent.m_hierarchyAttachName` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hModel` | `CBodyComponent.m_hModel` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hNeutralSpawner` | `m_hNeutralSpawner` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hOwnerEntity` | `m_hOwnerEntity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hOwnerNPC` | `m_hOwnerNPC` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hParent` | `CBodyComponent.m_hParent` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hReplicatingOtherHeroModel` | `m_hReplicatingOtherHeroModel` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_hTransientCastItem` | `m_hTransientCastItem` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iAeonChargesUsed` | `m_iAeonChargesUsed` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iAghanimsAbilityPoints` | `m_iAghanimsAbilityPoints` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iAttackCapabilities` | `m_iAttackCapabilities` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iAttackRange` | `m_iAttackRange` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iBaseDamageMax` | `m_iBaseDamageMax` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iBaseDamageMin` | `m_iBaseDamageMin` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iBKBChargesUsed` | `m_iBKBChargesUsed` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iBotDebugData` | `m_iBotDebugData` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iCurShop` | `m_iCurShop` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iDamageBonus` | `m_iDamageBonus` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iDamageMax` | `m_iDamageMax` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iDamageMin` | `m_iDamageMin` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iDayTimeVisionRange` | `m_iDayTimeVisionRange` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iEconSpecifyingPlayerID` | `m_iEconSpecifyingPlayerID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iGlowTeam` | `m_iGlowTeam` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iGlowType` | `m_iGlowType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iGoldBountyMax` | `m_iGoldBountyMax` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iGoldBountyMin` | `m_iGoldBountyMin` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iIsControllableByPlayer64` | `m_iIsControllableByPlayer64` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iMoveSpeed` | `m_iMoveSpeed` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iNightTimeVisionRange` | `m_iNightTimeVisionRange` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iParity` | `m_iParity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iPlayerID` | `m_iPlayerID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iPrimaryAttribute` | `m_iPrimaryAttribute` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iRecentDamage` | `m_iRecentDamage` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iRefresherChargesUsed` | `m_iRefresherChargesUsed` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iSpecialAbility` | `m_iSpecialAbility` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iTeamNum` | `m_iTeamNum` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iTotalAbilityPoints` | `m_iTotalAbilityPoints` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iTotalAghanimsAbilityPoints` | `m_iTotalAghanimsAbilityPoints` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iUnitNameIndex` | `m_iUnitNameIndex` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iUnitType` | `m_iUnitType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iXPBounty` | `m_iXPBounty` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_iXPBountyExtra` | `m_iXPBountyExtra` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_lifeState` | `m_lifeState` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_materialGroup` | `CBodyComponent.m_materialGroup` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_MeshGroupMask` | `CBodyComponent.m_MeshGroupMask` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_MoveCollide` | `m_MoveCollide` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_MoveType` | `m_MoveType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_name` | `CBodyComponent.m_name` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nameStringTableIndex` | `m_pEntity.m_nameStringTableIndex` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nAnimLoopMode` | `CBodyComponent.m_nAnimLoopMode` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nAnimStateNoInterpSerialNumber` | `CBodyComponent.m_nAnimStateNoInterpSerialNumber` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nBloodType` | `m_nBloodType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nCollisionFunctionMask` | `m_nCollisionFunctionMask` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nCollisionGroup` | `m_nCollisionGroup` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nDetailLayerMask` | `m_nDetailLayerMask` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nDetailLayerMaskType` | `m_nDetailLayerMaskType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nEnablePhysics` | `m_nEnablePhysics` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nEntityId` | `m_nEntityId` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_NetworkActivity` | `m_NetworkActivity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_NetworkSequenceIndex` | `m_NetworkSequenceIndex` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nGlowRange` | `m_nGlowRange` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nGlowRangeMin` | `m_nGlowRangeMin` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nHealthBarOffsetOverride` | `m_nHealthBarOffsetOverride` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nHierarchyId` | `m_nHierarchyId` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nIdealMotionType` | `CBodyComponent.m_nIdealMotionType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nInteractsAs` | `m_nInteractsAs` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nInteractsExclude` | `m_nInteractsExclude` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nInteractsWith` | `m_nInteractsWith` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nIsOriginalModel` | `m_nIsOriginalModel` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nLod` | `m_nLod` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nNewSequenceParity` | `CBodyComponent.m_nNewSequenceParity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nObjectCulling` | `m_nObjectCulling` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nOutsideWorld` | `CBodyComponent.m_nOutsideWorld` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nOwnerId` | `m_nOwnerId` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nPlatformType` | `m_nPlatformType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nPlayerOwnerID` | `m_nPlayerOwnerID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nRenderFX` | `m_nRenderFX` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nRenderMode` | `m_nRenderMode` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nResetEventsParity` | `CBodyComponent.m_nResetEventsParity` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nRootBoneOffsetResetSerialNumber` | `CBodyComponent.m_nRootBoneOffsetResetSerialNumber` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nScepterUpgradeID` | `m_nScepterUpgradeID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nShardUpgradeID` | `m_nShardUpgradeID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nSolidType` | `m_nSolidType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nSubclassID` | `m_nSubclassID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nSurroundType` | `m_nSurroundType` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nTakeDamageFlags` | `m_nTakeDamageFlags` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nTargetDetailLayer` | `m_nTargetDetailLayer` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nTotalDamageTaken` | `m_nTotalDamageTaken` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nUnitLabelIndex` | `m_nUnitLabelIndex` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nUnitModelVariant` | `m_nUnitModelVariant` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nUnitState64` | `m_nUnitState64` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_nVictimPlayerID` | `m_nVictimPlayerID` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 556 samples / 2 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_szCurShopEntName` | `m_szCurShopEntName` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_szScaleset` | `m_szScaleset` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_szUnitLabel` | `m_szUnitLabel` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_takedamage` | `m_takedamage` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_triggerBloat` | `m_triggerBloat` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_ubInterpolationFrame` | `m_ubInterpolationFrame` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_unBestArcanaKillStreak` | `m_unBestArcanaKillStreak` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 556 samples / 2 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_unCurrentArcanaKillStreak` | `m_unCurrentArcanaKillStreak` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 556 samples / 2 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_usSolidFlags` | `m_usSolidFlags` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vCapsuleCenter1` | `m_vCapsuleCenter1` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vCapsuleCenter2` | `m_vCapsuleCenter2` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vecHiddenLoadoutSlots` | `m_vecHiddenLoadoutSlots.N` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 1616 samples / 3 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)); ownership is UNFALSIFIED for handle/slot fields on this class (01.1-04: the handle-serial check falsified the RESOLUTION only, 0 of 170 CDOTA_Ability_* classes carry an owner property) — this record never claims ownership. | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vecInGameHeroKillBitmask` | `m_vecInGameHeroKillBitmask.N` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 1686 samples / 1 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vecInitialHeroKillBitmask` | `m_vecInitialHeroKillBitmask.N` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 1686 samples / 1 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vecX` | `CBodyComponent.m_vecX` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vecY` | `CBodyComponent.m_vecY` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `m_vecZ` | `CBodyComponent.m_vecZ` | 1 | pnpm probe:hero-entity, rung 1 (entities census value-count histogram, docs/generated/replay-inventory-entities.json, cross-class merge via mergeFamilyProfile) | 361771 samples / 4 replay(s) vs the pre-registered 100-sample/5-replay minimum (docs/REPLAY-FIELD-BARS.md § The entity-layer batch bar (01.7-09)) | docs/REPLAY-FIELD-BARS.md § The hero-family sub-bars (01.7-11) |
| `modifier_duration` | `modifierEvent.durations` | 2 | pnpm probe:modifier-durations, rung 2 (data/mechanics-snapshot.json patch 7.41e, closed witness list of abilities/items carrying >=1 duration-named specialValues key, longest-token-prefix match on `modifier`, +/-0.05s tolerance, shuffled-assignment control) | agreement 60.3% (1,375,874/2,283,179) vs 95% bar; control 2.4% (55,103/2,283,179); -1 share 22.7% (669,799/2,952,978) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `modifier_elapsed_duration` | `modifierEvent.durations` | 2 | pnpm probe:modifier-durations, rung 2 (data/mechanics-snapshot.json patch 7.41e, closed witness list of abilities/items carrying >=1 duration-named specialValues key, longest-token-prefix match on `modifier`, +/-0.05s tolerance, shuffled-assignment control) | agreement (<=max+0.05s) 84.9% (1,195,002/1,407,024) vs 95% bar; control 65.1% (916,672/1,407,024); -1 share 0.0% (0/1,407,024) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `modifier_hidden` | `modifierEvent.purgeAndIdentity` | 1 | pnpm probe:modifier-purge, rung 1 (two-sided test against modifier_purge_ability presence) | TRUE on witness 100.0% (154/154), FALSE on complement 0.0% (0/467,691) vs 95%/95%; informational agreement with hidden_modifier 100.0% (467,845/467,845) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `modifier_purged_duration` | `modifierEvent.durations` | 2 | pnpm probe:modifier-durations, rung 2 (data/mechanics-snapshot.json patch 7.41e, closed witness list of abilities/items carrying >=1 duration-named specialValues key, longest-token-prefix match on `modifier`, +/-0.05s tolerance, shuffled-assignment control) | agreement (<=max+0.05s) 91.7% (13,687/14,919) vs 95% bar; control 67.1% (10,006/14,919); -1 share 0.2% (30/14,949) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `motion_controller_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json desc-text witness list) | 63.4% (1,530/2,413) TRUE on own witnesses vs a 95% bar; 100.0% (5,804/5,804) FALSE on the silence_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `neutral_camp_team` | `deathHealAbilityCreep` | 1 | pnpm probe:death-heal-ability, rung 1 (map-half correlation via mapHalfOf); independently re-checked via a direct jsonb_path_exists query against the whole corpus | 0 of 1110 matches carry any heroDeath.neutralCampTeam occurrence (95,501 heroDeath entries examined) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `neutral_camp_type` | `deathHealAbilityCreep` | 1 | pnpm probe:death-heal-ability, rung 1 (spatial clustering via neutralCampProbe.ts's own method); independently re-checked via a direct jsonb_path_exists query against the whole corpus | 0 of 1110 matches carry any heroDeath.neutralCampType occurrence (95,501 heroDeath entries examined) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `no_physical_damage_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json desc-text witness list) | 0.0% (0/8,428) TRUE on own witnesses vs a 95% bar; 100.0% (39,946/39,946) FALSE on the armor_debuff_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `obs_wards_placed` | `deathHealAbilityCreep` | 1 | pnpm probe:death-heal-ability, rung 1 (running item_ward_observer use count from the itemUses stream) | 28.0% (5,803/20,742) vs a 95% bar | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `regenerated_health` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `root_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json specialValues-key witness list) | 0.0% (0/7,296) TRUE on own witnesses vs a 95% bar; 100.0% (5,804/5,804) FALSE on the silence_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `rune_type` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `silence_modifier` | `modifierEvent.stateBooleans` | 1 | pnpm probe:modifier-vocabulary (rung 1: modifier-name substring against a data/mechanics-snapshot.json specialValues-key witness list) | 4.8% (276/5,804) TRUE on own witnesses vs a 95% bar; 100.0% (7,296/7,296) FALSE on the root_modifier counter | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `slow_duration` | `modifierEvent.durations` | 2 | pnpm probe:modifier-durations, rung 2 (data/mechanics-snapshot.json patch 7.41e, closed witness list of abilities/items carrying >=1 duration-named specialValues key, longest-token-prefix match on `modifier`, +/-0.05s tolerance, shuffled-assignment control) | agreement 82.7% (449,878/544,307) vs 95% bar; control 1.4% (7,475/544,307); -1 share 2.9% (16,409/560,716) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `spell_evaded` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `stack_count` | `modifierEvent.purgeAndIdentity` | 1 | pnpm probe:modifier-purge, rung 1 (bearer x modifier episode monotonicity) | monotone 75.9% (126,766/167,061) vs 95% bar | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `stun_duration` | `modifierEvent.durations` | 2 | pnpm probe:modifier-durations, rung 2 (data/mechanics-snapshot.json patch 7.41e, closed witness list of abilities/items carrying >=1 duration-named specialValues key, longest-token-prefix match on `modifier`, +/-0.05s tolerance, shuffled-assignment control) | agreement 63.7% (61,988/97,271) vs 95% bar; control 2.4% (2,301/97,271); -1 share 3.0% (2,977/100,248) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `target_hero_level` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `target_is_self` | `damage.booleans` | 1 | pnpm probe:damage-booleans, rung 1 (attacker-unit === target-unit string equality on the same entry) | TRUE-on-witness 98.3% (402,437/409,443), FALSE-on-complement 100.0% (9,777,481/9,777,481) vs 99%/99% | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `timestamp_raw` | `miscellaneous` | 1 | pnpm probe:event-location, rung 1 (per-match constant-offset self-consistency against timestamp) | 63.6% (8,301/13,043) vs a 99% bar | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `total_unit_death_count` | `deathHealAbilityCreep` | 1 | pnpm probe:death-heal-ability, rung 1 (running same-timestamp tally); independently re-checked via a direct jsonb_path_exists query against the whole corpus | 0 of 1110 matches carry any heroDeath.totalUnitDeathCount occurrence (95,501 heroDeath entries examined) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `tracked_stat_id` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_AEGIS_TAKEN` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_ALLIED_GOLD` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_ATTACK_EVADE` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_BLOODSTONE_CHARGE` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_BOTTLE_HEAL_ALLY` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_END_KILLSTREAK` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_ENDGAME_STATS` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_HERO_LEVELUP` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_HERO_SAVED` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_INTERRUPT_CHANNEL` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_KILL_EATER_EVENT` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_LOCATION` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_MANA_DAMAGE` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_MANA_RESTORED` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_NEUTRAL_CAMP_STACK` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_NEUTRAL_ITEM_EARNED` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_PICKUP_RUNE` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_REVEALED_INVISIBLE` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_SPELL_ABSORB` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_STAT_TRACKER_PLAYER` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_SUCCESSFUL_SCAN` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_TREE_CUT` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_UNIT_SUMMONED` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `type:DOTA_COMBATLOG_UNIT_TELEPORTED` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |
| `unit_status_label` | `modifierEvent.purgeAndIdentity` | 1 | pnpm probe:modifier-purge, rung 1 (cross-replay dominant-modifier stability) | 15/22 (68.2%) multi-replay integer values disagree on their dominant modifier across replays; 319 replays carry the field | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `uses_charges` | `miscellaneous` | 1 | pnpm probe:event-location, rung 1 (closed charge-item-name set from data/mechanics-snapshot.json, tested against abilityCast.inflictor) | TRUE-on-witness 0/0 (n/a, no matching population), FALSE-on-complement 95.8% (285,636/298,068) vs 95%/95% | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `will_reincarnate` | `miscellaneous` | 1 | pnpm probe:event-location, rung 1 (same-entry witness search — structurally unbuildable, no query run against a witness) | 0.3% (256/95,501) of heroDeath rows carry the flag true (context, not a referee result) | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `xp_reason` | `miscellaneous` | 1 | pnpm probe:event-location, rung 1/2 (checked whether this parser banks the field at all, and whether the proto or datafeed names its values — neither does) | 0/0 — not banked by this parser; no corpus population exists to measure | docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused |
| `xpm` | `declaredOnly` | 1 | existence census | 0/143 replays | docs/generated/replay-inventory-combatlog.json |

