# Data verdicts — the measured index

_Created 2026-08-15 at the founder's request: «оперувати даними так, щоб
максимально ефективно відкидати ілюзії щодо обробки цих даних». One line per
MEASURED verdict about data — what a field or stream actually is — with a
pointer to the full record. **This file indexes; it never carries the only
copy of a fact.** A new idea about a field starts here: if its row says
corpse, the idea needs new evidence of the kind the record names, not a fresh
guess about the same field._

**Maintenance rule (same as ANALYSIS-ROUTES):** a probe or spec that measures
a data claim adds or updates its row **in the same commit**. Route-level
verdicts — whole DIRECTIONS killed or shipped — live in
`docs/ANALYSIS-ROUTES.md`; this file is field-level. The supply inventories
(`REPLAY-INVENTORY`, `VENDOR-INVENTORY`, `EVENT-SOURCES`) say what exists;
this file says what of it has been put to a measurement and what came back.

## Verified — the field measures what its name says

| field / source                         | verdict                                                                                                                                                      | number                                                                    | date       | record                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ---------- | ------------------------------ |
| `m_iGoldLostToDeath`                   | steps pair with hero deaths of the same hero; seating proven by swap (9.4%)                                                                                  | 99.2% (1,289/1,299), residual 0.000 s p50                                 | 2026-08-15 | SPEC-0067 §A report            |
| `damage_source_name` on DAMAGE         | names the OWNING hero on every entry; illusions credit their owner                                                                                           | 123/160 rows exact on Valve's counter                                     | 2026-08-13 | SPEC-0055 finding → SPEC-0058  |
| `behavior` bitmask (Valve datafeed)    | `bit 2 ∨ bit 3` = «item is activatable», decoded from data; needs BigInt (>32 bits)                                                                          | 96.3% floored / 95.9% raw, FP 0                                           | 2026-08-15 | SPEC-0066 §A                   |
| owned-unit attribution join            | unit kills credited to owners, audited against Valve's own `last_hits`                                                                                       | 99.269% (186,792/188,168) over 1,166                                      | 2026-08-15 | `pnpm probe:attribution`       |
| `name_loc` (Valve datafeed)            | verified display-name source                                                                                                                                 | 98.3% non-recipe rows (408/415)                                           | 2026-08-11 | SPEC-0047                      |
| `DOTA_COMBATLOG_ITEM`                  | item USES; user in `attacker_name`, item in `inflictor_name` (opposite of PURCHASE)                                                                          | ~700/match                                                                | 2026-08-10 | SPEC-0044                      |
| playback positions vs manta            | replay parse reproduces vendor positions                                                                                                                     | P95 1.20 grid units (rule ≤18)                                            | 2026-08-04 | SPEC-0033 / ADR-0016           |
| STRATZ death/kill positions            | sit on the playback grid, no unit mismatch                                                                                                                   | p1 66/70, p99 188/182                                                     | 2026-08-15 | SPEC-0065 census               |
| OpenDota `position_est`                | right WHERE IT SPEAKS — but silent on the same unparsed matches as us                                                                                        | 97.1% agreement; reaches 9.9% of the skips                                | 2026-08-13 | SPEC-0064                      |
| replay reach                           | BINARY, and its unit is the CLUSTER, not the region                                                                                                          | 29 hosts 176/176; four hosts 190/190                                      | 2026-08-12 | SPEC-0052 / `replay:reach`     |
| OpenDota parse of our acquired matches | free referee layer exists on a sampled share                                                                                                                 | 26/60 (43%), `has_gcdata` 60/60                                           | 2026-08-11 | VENDOR-INVENTORY Part 5 row 21 |
| «deep» STRATZ block                    | NOT one block: three coverage groups with different reach                                                                                                    | 1,310 / 1,143 / 1,142 of 1,621                                            | 2026-08-15 | SPEC-0065 census               |
| SPEC-0068 episode extraction           | reproduces SPEC-0057's corpse count TO THE UNIT net of fresh acquisitions; control tail pools to 0057's bracket table; downtime tracks the death-timer curve | 369 = 381 − 12; tail 11.0% ≈ ~11%; 96,833 episodes / 1,126 matches banked | 2026-08-15 | `probe:episodes --coverage`    |

## Corpses — the name promised, the measurement refused

| field / claim                        | what the measurement said                                                            | number                                 | date       | record                     |
| ------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------- | ---------- | -------------------------- |
| `buyBackEvents.cost`                 | zero on every event; may never be rendered                                           | 0 on all 677                           | 2026-08-11 | ANALYSIS-ROUTES rule 4     |
| `m_iTPScrollsPurchased`              | does not count TP purchases                                                          | 0 for all 10 while the log shows 16    | 2026-08-08 | REPLAY-INVENTORY Part 2    |
| `value` on a death entry             | is NOT gold                                                                          | 1.1% agreement on 1,415 aligned events | 2026-08-09 | SPEC-0042 probe            |
| `networth` on a DAMAGE entry         | is NOT unspent gold (same mistake, third costume)                                    | —                                      | 2026-08-13 | SPEC-0067 trap note        |
| `gold_reason`                        | undecoded enum, absent from manta's vendored protos                                  | —                                      | 2026-08-10 | ANALYSIS-ROUTES rule 4     |
| both damage-type enums               | opaque after a pre-registered decode; BKB on 7.41e is 60% resistance, not immunity   | 98.00%/97.38% vs a 99% bar             | 2026-08-13 | SPEC-0056                  |
| `damageCategory`                     | 382 distinct values incl. `uint32 −1` — either not an enum or read off a wrong shape | 2 values cover 99.79% of 6.2 M         | 2026-08-13 | SPEC-0056 → BACKLOG row    |
| `is_target_hero`                     | false on a purchase whose target IS the buying hero                                  | —                                      | 2026-08-09 | ANALYSIS-ROUTES rule 4     |
| `m_iCampsStacked`                    | reads 0 for every player on the one match measured — plausibly dead, undecidable     | 0 × 10                                 | 2026-08-08 | REPLAY-INVENTORY Part 2    |
| purchase count as TP possession      | zero-buyers still teleport (travels consume no charge, 7.41d)                        | 56/56 zero-buyers used ≥1; 411 TPs     | 2026-08-10 | SPEC-0043 withdrawal       |
| `visibleToRadiant`/`Dire`            | NEVER sent as `false` — absence is the only «not visible»                            | —                                      | 2026-08-11 | SPEC-0045 / ROUTES fog row |
| `spellGeneratedAttack`               | never explicitly `false`                                                             | —                                      | 2026-08-13 | SPEC-0056                  |
| a use COUNT as an activation count   | attribute toggles flood the stream                                                   | Treads p90 81, max 420 vs 14           | 2026-08-12 | REPLAY-INVENTORY           |
| census-sampled entity values         | the LAST SAMPLE, not the final tick (samples every 500 updates)                      | explains 22/42 disputed damage rows    | 2026-08-13 | SPEC-0055 / probe          |
| a «fresh» position sample as «alive» | a hero killed a fraction of a second ago still holds a sub-second-old sample         | 369 corpse slots rejected, 67.0→66.2%  | 2026-08-13 | SPEC-0057 review           |
| IMP as a report headline             | context-blind to role swaps; was supplying BULK, not signal                          | 2-insight reports 109→195 on removal   | 2026-08-12 | SPEC-0051 / ADR-0019 g5    |

## Controls that transfer — reuse them, do not rediscover them

| control                                                 | what it protects against                                                       | born in                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------- |
| placebo window (same length, random offset, same match) | a «window» that restates how often the player dies at all                      | SPEC-0065 (killed its own spec)                    |
| cooldown check against Valve's datafeed                 | «owned X and did not use it» when X was unusable (BKB cd = 95 s, not 60/75/90) | SPEC-0049 → SPEC-0066                              |
| shuffled/swapped assignment                             | a join or seating that scores high by construction                             | SPEC-0055 (100.0% shuffle) / SPEC-0067 (9.4% swap) |
| threshold sweep + duration + hero match                 | a trigger that clears its bar and fails every control                          | SPEC-0053                                          |
| bar and kill rule PRE-REGISTERED                        | picking thresholds after the run                                               | standing — ANALYSIS-ROUTES rule 1                  |
| referee must not be a SUBSET                            | «cleaner» populations that exclude exactly what breaks the claim               | SPEC-0056 (referee 2)                              |

## Open questions with a clock

| question                                                                                                                                                                                     | deadline                     | record                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------- |
| what moves `m_iGoldLostToDeath` BEFORE the horn (10 steps)                                                                                                                                   | `.dem` on disk, <57 days     | BACKLOG open row           |
| `damageCategory`'s 380 tail values                                                                                                                                                           | `.dem` on disk, <57 days     | BACKLOG open row           |
| Spectre −119 — both referees agree AGAINST us                                                                                                                                                | 2 named `.dem`, <57 days     | BACKLOG open row           |
| free TP scroll on respawn — datafeed cannot answer game logic                                                                                                                                | none (demo lobby, M3 queue)  | BACKLOG M3 row             |
| whose visibility a `visibleTo*` flag states (event? attacker? target?) — unmeasured; SPEC-0068's surprise factor claims only «the victim's own entries», base rate ~98% visible (2026-08-15) | none (fields banked forever) | SPEC-0068 / ROUTES fog row |
