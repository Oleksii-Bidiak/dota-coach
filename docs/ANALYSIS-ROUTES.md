# Routes — from a banked field to a lesson a player can use

_Written 2026-08-13 at the founder's request, at the route sitting: «маршрут
дані → аналізи → коучинг». This is the layer between the three supply-side
inventories and the demand-side catalog, and it exists so that nobody ever
again says «о, а це поле виявляється є»._

## Why this exists

We have three inventories of SUPPLY and one map of DEMAND, and until today
nothing joined them:

- `docs/REPLAY-INVENTORY.md` — what a `.dem` holds at all (18–19 combat-log
  types, 385 entity classes).
- `docs/EVENT-SOURCES.md` — what is BANKED, and which banked stream nobody
  reads.
- `docs/VENDOR-INVENTORY.md` — what the vendors return against what our zod
  schemas keep.
- `docs/SKILL-CATALOG.md` — what we coach, at which tier, with what status.

Each of them answers its own question well. None answers the one the founder
asked: **given this field, what analysis is possible, what could the lesson
honestly say, and what does that reach today?** The three census documents
were all written after a field was discovered by accident — `name_loc` sitting
one key away from a `desc_loc` we had parsed for months; `DAMAGE` and the
`MODIFIER` family, the two largest streams in the file, appearing in no spec,
no ADR and no backlog line; `damageSource` banked since 2026-08-11 and asked
nothing until 2026-08-13, after three separate specs had tried to reconstruct
exactly what it carries. This file is the standing index that makes that class
of accident visible instead of lucky.

**A route is not a plan.** A row here says a path exists and what it would
cost; whether it is worth walking is a spec's job, and the `open` rows are
unclaimed on purpose.

### Maintenance rule

1. **Every new spec adds or updates its row here in the same commit** — the
   documentation rule (`.claude/rules/documentation.md`) applied to this file
   specifically. A spec that ships without touching its row is incomplete.
2. **This file is re-SWEPT after a census change, never patched ad hoc.** When
   `REPLAY-INVENTORY`, `VENDOR-INVENTORY` or `EVENT-SOURCES` gains a section,
   the sweep is over this whole file — the same standing rule
   `VENDOR-INVENTORY` keeps for its READ marks, and for the same reason: a
   partially-updated index is worse than a stale one, because it looks
   current.
3. **A `killed` row is never deleted.** The killed table is the most expensive
   knowledge in this document — four of its rows cost a full spec each. It
   exists so a direction is never reopened blind; reopening one requires new
   evidence of the kind its row names, not a fresh idea about the same field.
4. **Re-measure before quoting.** Numbers here are cited from the inventories
   at their measurement dates and are not maintained as current. Where a
   number is load-bearing to a decision, follow the link.

## How to read a row

**Tier** is the insight ladder from `.claude/rules/analysis-quality.md`:
1 = API aggregates · 2 = time series · 3 = replay-derived game state ·
4 = counterfactual judgment, admissible only on tier-3 data plus an explicit
rule or a higher-bracket comparison. **Advice never exceeds its data tier**,
and a row's tier is the ceiling on what its lesson may say, not a promise it
gets there.

**Status** is one of four:

| status   | meaning                                                                |
| -------- | ---------------------------------------------------------------------- |
| `spec'd` | a spec owns it; the row links the spec                                 |
| `open`   | nobody has claimed it; the next step is a probe, not an implementation |
| `killed` | measured and closed; the row links what killed it                      |
| `gated`  | blocked on a named condition; the row names the gate and who opens it  |

**Reach** is stated as a POPULATION plus its growth law, because a route's
value is dominated by which of these it lands in. The populations, once, so
rows can name them instead of restating them:

| population   | what it is                                                                                                                                             | size at last measure                                                                   | growth law                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **cache**    | durable `matches` — the STRATZ report payload, immutable once a game ends (ADR-0006)                                                                   | 2,436 matches                                                                          | grows with every ingest, never expires; needs no vendor again                                                          |
| **deep**     | the subset of **cache** that STRATZ itself parsed — `itemPurchases`, `laneReport`, `towerDeaths`, `pickBans`, `radiantNetworthLeads` move as ONE block | 1,137 of 1,615 account matches · 300/300 high-mmr · **5 of 521 public**                | **not closable by a refetch** — the vendor parses essentially none of a random public sample (`EVENT-SOURCES`)         |
| **playback** | `match_playback` — the weekly vendor capture                                                                                                           | 145 matches (~9% of reports)                                                           | perishable at the vendor (~2 months), backfill impossible (ADR-0013); grows only by weekly `pnpm playback:capture`     |
| **derived**  | `match_replay_derived` — our own parse                                                                                                                 | 480 at the 2026-08-08 census; **1,154 of 1,389 after the SPEC-0052 wave** (2026-08-12) | a `.dem` dies in <57 days; reach is BINARY and its unit is the CLUSTER (29 hosts served 176/176, four refused 190/190) |
| **forward**  | the streams banked from 2026-08-11 on — DAMAGE, MODIFIER, item USES, `playerRank`                                                                      | **192 rows carry a damage stream** (6.2 M entries)                                     | `hasDerived` was not extended, so already-parsed rows carry none of them; grows from the next acquisition on           |
| **disk**     | `.dem` files physically present locally                                                                                                                | 16 replays                                                                             | dies in <57 days and cannot be re-requested; `pnpm replay:reparse-local` is the ONLY door back into a parsed row       |
| **od**       | OpenDota's own parse of matches we already acquired, a free side effect of our salt calls                                                              | 26 of 60 sampled (43%); `has_gcdata` 60/60                                             | not under our control; ≥2.5 s call spacing or the 429 penalty outlives a minute                                        |

Two of these carry a deadline and two do not. **cache** and **deep** are ours
forever. **playback**, **derived** and **disk** all sit on a clock, and the
clock is why a route landing in them is worth walking sooner than a better
route landing in the cache.

---

## Routes — `spec'd`

The four specs drafted at the route sitting (2026-08-13). All four were
**approved in-chat the same day** («затверджую», after the Ukrainian
retelling). SPEC-0064 has since RUN and been killed by its own bars — its
status cell carries the numbers, and the row stays here because a measured
dead end is a route fact, not a deletion.

| route                           | source (store)                                                                                                                                                                             | candidate analysis                                                                                                                                 | what the lesson could honestly say                                                                                                                                                      | tier                        | reach + growth law                                                                                                       | status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Role resolution**             | OpenDota parsed `position_est` / `lane_role` / `lane` / `is_roaming` (**od**) × `m_iStartingPosition` in `CDOTA_DataRadiant`/`Dire` (**derived**, not extracted today) × our own detection | three-way agreement on matches holding all sources; which one resolves a role where our detector abstains                                          | **nothing directly — it is an INPUT.** The prize is the **203 reports `report:candidates` skips on `ROLE_UNRESOLVED`**: every role-gated detector then reaches them                     | 1 (an input, never a claim) | **od** ∩ **derived**. `m_iStartingPosition` needs a new extraction and read 0 for most players on the one match measured | **MEASURED AND KILLED 2026-08-13** — **SPEC-0064** (`docs/specs/0064-role-resolution-referee.md`). `position_est` agrees with our label **97.1%** where it speaks (BAR 1 PASS; the matrix is diagonal, so `n → posN` is the right vocabulary) but reaches only **9.9%** of the 203 (BAR 3 FAIL: `has_parsed:false` on **184 of 203**), and no position reached the 30-row minimum (BAR 2 FAIL). **Both vendors are silent about the same matches** — the SPEC-0022 result on a second vendor. The 203 stay skipped; source (b) `m_iStartingPosition` is the remaining named option and can only referee (16 replays on disk) |
| **Phase linkage**               | `laneReport` + `radiantNetworthLeads` (**deep**) + timestamped `deathEvents` / `killEvents` (**cache**)                                                                                    | link the lane RESULT to what happened to it — which fights the player was in while the networth lead swung, and which window they were absent from | «програв лінію, але виграв вирішальні файти» / «виграв лінію, але пропустив вікно, де гру віддали». The lane result alone is something the player already knows; its consequence is not | 2 (time series on cache)    | **deep** — 1,137 account matches, durable, no deadline. The tier-3 form over the DAMAGE stream is a later rung           | `spec'd` — **SPEC-0065** (`docs/specs/0065-phase-linkage.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Bought-but-unused-in-window** | `DOTA_COMBATLOG_PURCHASE` (**derived**, SPEC-0042) + `DOTA_COMBATLOG_ITEM` uses (**forward**, SPEC-0044) + DAMAGE windows (**forward**, SPEC-0045) + Valve `behavior` bitmask (SPEC-0047)  | for the save-item FAMILY (not one item): owned it, and did not activate it inside the window that killed them                                      | «ти мав X, і він пролежав у сумці ті секунди, які тебе вбили» — a mechanism, not a fact; the arc the founder named with the Mjolnir-vs-PL example                                       | 3                           | **forward** — 192 rows, growing with every acquisition                                                                   | `spec'd` — **SPEC-0066** (`docs/specs/0066-bought-but-unused-window.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Died with a full pocket**     | **`m_iGoldLostToDeath`** in `CDOTA_Data*` — a NEW extraction riding inside the spec — plus the death stream (**derived**)                                                                  | unspent gold at the moment of death, against the player's own history                                                                              | the 🟡 «Gold management (смерть з повним карманом)» row of `SKILL-CATALOG` §2 finally gets a source: what the death cost beyond the death itself                                        | 2–3                         | **disk** first, via `pnpm replay:reparse-local` at **0 vendor calls**, then **forward**                                  | `spec'd` — **SPEC-0067** (`docs/specs/0067-died-with-full-pocket.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Three obligations these four carry, each bought by an earlier failure.**

- SPEC-0066's **§A gate is the `behavior`-bitmask decode**, and it is a gate
  rather than a detail: «zero uses ⇒ did not have it» is the normal state of
  any passive-only item, so a possession detector must first know whether the
  item is activatable at all. The same stream also carries attribute TOGGLES —
  Power Treads reach p90 81 and max 420 entries per owner-match against 14 for
  a genuinely activated item — so **a use COUNT is not an activation count**
  (`REPLAY-INVENTORY`, measured 2026-08-12).
- SPEC-0066 inherits the **cooldown control** from SPEC-0049: any finding
  shaped «owned X and did not use it» must ask whether X was on cooldown, and
  must ask Valve's datafeed rather than guess. On the first item anyone tried,
  all three guessed cooldowns were wrong by 5–35 s.
- SPEC-0067's trap is named in its own spec: **the `networth` field on a
  DAMAGE entry is NOT unspent gold** and must not proxy it. This is the
  `value`-is-not-gold mistake (1.1% agreement on 1,415 aligned events) and the
  `buyBackEvents.cost` corpse in a third costume.

---

## Routes — `open`

Nobody has claimed these. The next step on every one is a probe with a
pre-registered kill rule, not an implementation.

### On the durable cache (no deadline)

| route                             | source (store)                                                                                                                                                                                                                                                                | candidate analysis                                                                                                               | what the lesson could honestly say                                                                                                                  | tier | reach + growth law                                                                                            | status |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------- | ------ |
| **`stats.itemPurchases`**         | durable `matches` (**cache** key, **deep** data) — ~420,400 events, 275 distinct items, and **no detector at all: not even mapped into `core`**                                                                                                                               | the item DECISION — what was bought against what the game needed                                                                 | the teachable thing is never the timestamp (Dotabuff ships those, and `analysis-quality` opens by calling stat recitation a dead product)           | 2    | **deep**; the comparison AXIS is the constraint, not the reach — see the caveat below                         | `open` |
| **`stuns` — the stun quantities** | per-event `stun_duration` on `MODIFIER_ADD` and on `PLAYERSTATS` (**forward**) · sampled `m_fStuns` (`CDOTA_Data*`, unextracted) · OpenDota parsed `stuns` (**od**) · STRATZ benchmark `stunCount`/`stunDuration`/`disableCount`/`disableDuration` (unselected, 74-field row) | what each of the four actually counts, on one match where the answer is known — then a support's disable OUTPUT vs their bracket | a support's contribution the report cannot currently see. **Not the question the disable direction died of** — that was disable RECEIVED at a death | 1–2  | benchmark half is aggregate-level and cheap (`VENDOR-INVENTORY` rows 3 and 11); per-match half is **forward** | `open` |

> **The `itemPurchases` caveat, and it is the whole difficulty.** The bracket
> columns a corpus percentile would be built from are **cohorts wearing
> bracket labels**: `crusader+archon` is overwhelmingly the founder's own
> 2021–2026 history across 19 patches, `divine+immortal` is a 2024-09…2025-02
> leaderboard sample with zero account matches — which is the entire
> 32.0-vs-40.8-minute median gap `probe:item-decisions` flagged. That is
> **era, not skill**. SPEC-0040's route (compute our own benchmark from our
> own parse) is not available, because this stream depends on a VENDOR's
> parse. What remains reachable is the **own-history axis** (ADR-0017
> §81–86, which names its own limit).

### On the replay, banked but unread

| route                             | source (store)                                                                        | candidate analysis                                                                                                                                                                                     | what the lesson could honestly say                                                                                                                       | tier | reach + growth law                                                                                             | status |
| --------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------- | ------ |
| **`targetSource`**                | banked beside `damageSource` since SPEC-0045 (**forward**), read by nothing           | the mirror of the SPEC-0058 edge on the TAKEN side: on whose behalf damage was taken                                                                                                                   | damage taken credited past illusion identity — the same correctness SPEC-0058 bought for damage dealt                                                    | 3    | **forward**, 192 and growing                                                                                   | `open` |
| **Vision / fog at a moment**      | `visibleToRadiant` / `visibleToDire` (**forward**, SPEC-0045)                         | was the ground the player walked onto covered by enemy vision when they walked onto it                                                                                                                 | «ти зайшов на землю, яку накривав їхній вард» — exactly the kind of lesson this product exists for                                                       | 3    | **forward**. Trap: the field is **never sent as `false`** — absence is the only way «not visible» is expressed | `open` |
| **`damageCategory`'s 382 values** | banked on every DAMAGE entry (**forward**); the answer lives in the `.dem` (**disk**) | why an enum has 382 values: 2 cover 99.79% of 6.2 M entries, 380 tail values ≈13,000 events (largest 597), concentrated on summons, wards and Techies mines — including `4294967295`, i.e. `uint32` −1 | nothing to a player. **A curiosity with a <57-day deadline**: either the field is not an enum, or the parser reads it off an entry shape Valve never set | —    | **disk**. Start at `pnpm probe:damage-enum` §1 and the `--census-combatlog` dump                               | `open` |

**On the fog row, before anyone builds on it.** Post-match use is **Green**
under the founder's own test (`.claude/rules/fair-play.md`, 2026-08-11): the
Dota client lets anybody who loads a replay toggle full vision, so «you walked
onto ground their ward covered» is a lesson a player could reach themselves.
**Any live or real-time-inferred form of the same data is permanently Red** —
see the gated table.

### On the replay, available but not banked

Everything in this block costs a parser extraction and a re-parse before any
analysis is possible. `pnpm replay:reparse-local` re-banks the on-disk
population at 0 vendor calls and 0 transfer, which is what makes these
cheap-ish to try and expensive to postpone.

| route                                       | source (store)                                                                                                                                   | candidate analysis                                                                                                                                                                                                                                                                                                 | what the lesson could honestly say                                                                                                       | tier | reach + growth law                                                                                                                                                                           | status |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **`HEAL` stream**                           | ~3,418 entries/match: healer, target, amount, `inflictor_name` (**disk**, unbanked)                                                              | sustain as a discrete event — who healed whom, with what, and whether it arrived                                                                                                                                                                                                                                   | **unwritten, and that is the honest state.** Aim it at a discrete event that already cost something, per the `EVENT-SOURCES` lesson      | 3    | 0 today; **disk** on a re-parse, then **forward**                                                                                                                                            | `open` |
| **`GOLD`/`XP` entries with `location_x/y`** | ~1,689 + ~2,636 entries/match, real world coordinates on EVERY entry (**disk**, unbanked)                                                        | the positioned sibling of a creep kill — reopens `CsEvent.x/y` and `mapLocation`, declared unreachable by SPEC-0037 §F                                                                                                                                                                                             | farm routing and map movement, the 🔴 rows of `SKILL-CATALOG` §3                                                                         | 3    | **Phase B backlog line.** Trap: the per-EVENT clock join FAILED (chance-level at ±2 s, flat offset sweep 2026-08-10); the order-per-hero join is the named next step                         | `open` |
| **`PLAYERSTATS` snapshots**                 | ~206 entries/match: `networth`, `last_hits`, `obs_wards_placed`, `stun_duration`, `slow_duration` (**disk**, unbanked)                           | a per-player time series that costs no entity sampling and carries no sampling artefact                                                                                                                                                                                                                            | the cheap referee for anything derived from the sampled `CDOTA_Data*` counters                                                           | 2    | 0 today; **disk** on a re-parse                                                                                                                                                              | `open` |
| **`TEAM_BUILDING_KILL`**                    | ~25 entries/match — towers and racks (**disk**, unbanked)                                                                                        | objective TIMING as a discrete event: what the team converted a won fight into, inside the death-timer window                                                                                                                                                                                                      | the 🟡 «Objective conversion» row of `SKILL-CATALOG` §3 — a team act, so it needs its own denominator design                             | 2–3  | 0 today; **disk** on a re-parse                                                                                                                                                              | `open` |
| **`ABILITY` entries + `ability_level`**     | ~1,141 entries/match (+71 `ABILITY_TRIGGER`): caster, inflictor, level, target on 406, `is_ability_toggle_off` (**disk**, unbanked)              | ability usage efficiency and skill-build adaptation — the two 🟡 rows of `SKILL-CATALOG` §2                                                                                                                                                                                                                        | needs a mechanism, not a count. **The ITEM-stream lesson transfers directly**: a cast count is not a good cast, and a toggle is in there | 2–3  | 0 today; **disk** on a re-parse                                                                                                                                                              | `open` |
| **Team gold by source and sink**            | `CDOTA_DataRadiant`/`Dire` — 15 gold-source counters, 5 sinks, `m_iNetWorth`, sampled across 21–25k updates ⇒ a TIME SERIES (**disk**, unbanked) | where the gold came from and where it went, against the player's own history                                                                                                                                                                                                                                       | the ledger behind an economy finding rather than a total                                                                                 | 2    | 0 today; **disk**. **Trap: the census SAMPLES every 500 updates**, so an extracted value is the last sample, not the final tick — the measured explanation for 22 of 42 disputed damage rows | `open` |
| **`m_iCampsStacked` / `m_iSmokesUsed`**     | `CDOTA_Data*` (**disk**, unbanked)                                                                                                               | camp stacking and smoke discipline — the 🟡 rows of `SKILL-CATALOG` §2 and §5                                                                                                                                                                                                                                      | stacking is a support's measurable contribution; smoke is a TEAM act and needs its own denominator (SPEC-0043 probe, factor 9)           | 1–2  | 0 today; **disk**. **Both traps are quoted below** — do not skip them                                                                                                                        | `open` |
| **Trees, and the pre-horn phase**           | ① nothing: trees are in no spec, no inventory and no parser · ② negative `clockSeconds`, kept by SPEC-0042 and read by no detector (**derived**) | ① a planted Iron Branch blocks a path, doubles a tango, pushes a hero to high ground or out of a Kinetic Field; a Quelling Blade cuts an escape, a ward spot or a stack · ② «гонг це просто сигнал для кріпів, гра починається з завантаження гравців» — space, warding, dewarding and smokes all happen before it | the founder's own argument for the custom-game lab: **a script should FIND such tricks, not a person recall them**                       | 3    | ① has **no source at all** — the rare row whose next step is «name a source» · ② is already banked and simply unread                                                                         | `open` |

> **The two counter traps, quoted rather than summarised, because they are the
> reason these rows say «candidate» and not «source»** (`REPLAY-INVENTORY`
> Part 2):
>
> - «**`m_iCampsStacked` reads 0 for every player** in that match. Plausibly
>   true (Guardian–Crusader bracket), plausibly dead. One match cannot tell,
>   and a detector built on it would not be able to tell either.»
> - «**`m_iTPScrollsPurchased` does not count TP-scroll purchases.** On match
>   8916184791 the combat log records **16 scroll purchases by 8 different
>   heroes**, and the counter reads **0 for all ten players**.»
>
> The rule they share: **a counter that agrees with a name is not a
> measurement.** Cross-check it against a stream we already trust, on a match
> where the answer is known, before it enters a spec.

### On the vendors

| route                               | source (store)                                                                                                                                                                                                         | candidate analysis                                                                                                                                                                                                                                                      | what the lesson could honestly say                                                                                                                   | tier | reach + growth law                                                                                                                        | status |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **Buyback timing**                  | playback `buyBackEvents` — 145 matches, 677 events, `time` and `deathTimeRemaining` real (**playback**) · `m_flLastBuybackTime` sampled all match, series-diff unmeasured (**disk**) · OpenDota `buyback_log` (**od**) | when the buyback happened relative to what it was spent on                                                                                                                                                                                                              | the 🟡 «Buyback discipline» row of `SKILL-CATALOG` §5. `VENDOR-INVENTORY` row 13 corrects its «no vendor field verified anywhere» at benchmark level | 2    | **playback** (145, weekly, perishable). **`cost` is a measured corpse — 0 on all 677 events — and may never be rendered**                 | `open` |
| **Rune events**                     | playback `runeEvents` — 145 matches, **8,060 events, NO detector** (**playback**) · three per-player counters in `CDOTA_Data*` (**disk**)                                                                              | rune contest and rune conversion as discrete events                                                                                                                                                                                                                     | one of the two smaller gaps `EVENT-SOURCES` names outright                                                                                           | 2    | **playback**. Replay side is series-diff and unmeasured; `action` and positions have **no replay source at all** (❌ in the parity table) | `open` |
| **OpenDota's parsed referee layer** | `teamfights[]`, `radiant_gold_adv[]`, `item_uses`, `purchase_log`, `gold_reasons`, `camps_stacked`, `obs_log` — **205 `players[]` leaves of which we read 0** (**od**)                                                 | **verification, not teaching.** `VENDOR-INVENTORY` Part 5 rows 3–8: item-use counts against our own stream, gold-reason amounts as a REFEREE ONLY (never a decode), teamfight boundaries against our damage clusters, `radiant_gold_adv` against `radiantNetworthLeads` | nothing on its own — it is the second opinion that lets other rows ship                                                                              | —    | **od** — free on ~43% of acquired matches, no extra acquisition. Trap: ≥2.5 s spacing, the 429 penalty outlives a minute                  | `open` |

### Content, not a field

| route                                | source                                                                                        | candidate analysis                                                                                                                                  | what the lesson could honestly say                                                                                                                        | tier | reach + growth law                                                                     | status                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Timing-heroes matchup-card batch** | static matchup knowledge + `data/mechanics-snapshot.json` (Valve's own datafeed, patch-named) | none — this is authored content on the attachment rule the cards already ship on (`pnpm cards:coverage` shows which enemy hero earns the next card) | «this enemy's power window opens here, and here is what it costs you» — `matchup-knowledge` is already the LARGEST source in the mechanism-rate breakdown | —    | every report whose enemy roster triggers a card — the highest-reach route in this file | `open` — **ORDERED 2026-08-13**; the batch-2-verdicts precondition stands and clears first |

> Two standing constraints on that row: curriculum cards **ban patch-volatile
> numbers from user-facing text outright** (SPEC-0016 §D — prose cannot be
> re-derived from data the way a constant can), and the founder's warning over
> the whole item/timing direction stands: **any claim about a timing carries a
> control for the course of the game** («важка гра законно затримує таймінг»).

---

## Routes — `killed`

**Read this table before proposing anything that touches its fields.** Four of
these rows cost a full spec each; two cost a shipped detector. None of them is
a field that turned out to be missing — every one is a field that is present,
banked and measured, whose direction did not survive its own control.

| direction                                         | what killed it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | the rule it leaves behind                                                                                                                                                                                                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Modifier presence — «were you disabled»**       | **Three measurements, three negatives.** `docs/specs/0045-replay-damage-and-modifiers.md` §C: a disable began in the 5 s before **69.7%** of deaths — a base rate that high is the game. `docs/specs/0049-disable-duration-probe.md`: re-framed as ACTIVE it is **75.4%**, so presence is dead as the spec pre-committed; as LENGTH it separated a **9.6%** tail, which earned its own spec. `docs/specs/0057-disable-tail-crowd-control.md` ran that spec: §D returned (iii) «не розділилось» (66.2% of tail deaths carry 3+ enemies against a 70% rule), and **§C closed the direction outright — the tail GROWS with bracket, 9.1% → 12.8%**, so it measures the enemy team's ability to deliver a chain rather than the victim's mistake | **The next idea for this stream must not be a fourth way to ask «were you disabled».** The stream is not dead; this question is                                                                                                                                           |
| **Composition ⇒ purchase**                        | `docs/specs/0053-item-matchup-detector.md` §A.3, 2026-08-12. All three triggers PASSED the spec's own threshold and every one died on the control: lift negative under a threshold sweep, under duration and under hero-matching. Founder decision — close the FORM, keep the two assets (the ability classifier and the BKB timing table). **No cards were written**                                                                                                                                                                                                                                                                                                                                                                        | A trigger that clears its threshold and fails its control is a dead FORM, not a tuning problem. What is NOT killed: item understanding — see the three arcs below                                                                                                         |
| **Census exclusion join (`ownedUnits`)**          | `docs/specs/0055-ownership-census-exclusion.md` §B, 2026-08-12. The shuffled control reproduced the real run **to the unit — 100.0% against an 80% ceiling**, the spec's first kill rule. Two classes (`CDOTA_BaseNPC`, `CDOTA_NPC_Observer_Ward_TrueSight`) sit in **192 of 192** matches under **ten owners each**, so the census proposes every hero; and 112 of 160 rows were already exact. `docs/specs/0058-damage-attribution-by-source.md` then retired the join from the shipped path entirely — **`damageSource` names the owner on every DAMAGE entry and had been banked, unread, since 2026-08-11**                                                                                                                             | **Check the bank before building a join.** And a control that reproduces the run means the run explained nothing. What the census DID yield is knowledge, not a key: `REPLAY-INVENTORY` Part 3                                                                            |
| **Damage-enum decode**                            | `docs/specs/0056-damage-type-enum-decode.md`, 2026-08-13, 0 vendor calls over all 192 rows / 6.2 M entries. Bar and kill-rule pre-registered at ≥99%. Referee 1 (plain attacks, 2.3 M entries) gave **98.00% / 97.38%** — fail. Referee 2 clears at 99.92% / 100% and **still names nothing** (founder decision): it is a SUBSET of referee 1 that excludes precisely the entries that break it. Referee 3 (BKB) yields no prediction for a category enum at all, and BKB on 7.41e is **60% resistance, not immunity**                                                                                                                                                                                                                       | **What would move it is a referee that is NOT a subset of «attacks»** — never a narrower population. Dropping illusions and summons until referee 1 clears is the post-hoc move `analysis-quality.md` bans, and it was declined rather than not thought of                |
| **TP discipline — purchases ≠ possession**        | `docs/specs/0043-tp-scroll-discipline.md` shipped 2026-08-09 and was **WITHDRAWN 2026-08-10** on the stream `docs/specs/0044-replay-item-uses.md` banks: 56 of 137 no-boots hero-slots bought **zero** scrolls and **all 56 used at least one** — 411 teleports on zero purchases, median surplus 6. The concrete cost had it shipped further: Pudge bought zero and teleported **17 times**                                                                                                                                                                                                                                                                                                                                                 | A purchase count does not measure possession. The GRANT RULE is still unknown (on death? on respawn? only when holding none?) and is the open half; the counter that promised the same quantity is a corpse                                                               |
| **State at death (incl. the BKB counterfactual)** | `pnpm probe:death-state`, 2026-08-11, 1,474 deaths in the 16 banked matches. «Died while disabled» is 69.7% at 5 s and 81.2% at 10 s. «Owned a BKB and did not use it» looked like 67.0% of BKB-owner deaths; at the **real 95 s cooldown** (Valve datafeed, 7.41e — none of the three swept guesses) the control removes **72.0%**, leaving 21 deaths = **1.4% of all deaths**. Founder: all deaths is the denominator that votes                                                                                                                                                                                                                                                                                                           | **The reusable half is the control, not the result.** Any «owned X and did not use it» finding must ask whether X was on cooldown — and must ask the datafeed, not a guess. SPEC-0066 inherits this                                                                       |
| **IMP anywhere in the report**                    | `docs/specs/0051-imp-leaves-the-per-match-path.md`, ADR-0019 gate 5, 2026-08-12. Detector, domain field, i18n note and BOTH selecting queries removed. Coaching-rate did not move. What the removal MEASURED is the standing thickness defect: **two-insight reports went 109 → 195 of the 1,410-report corpus**, because IMP was supplying BULK on games where the product has little to say                                                                                                                                                                                                                                                                                                                                                | **Prohibiting a misuse is weaker than removing its input.** The `causal-imp` groundedness gate stays as the backstop against a narrative that mentions it anyway                                                                                                          |
| **Vendor `csEvents.npcId` translation**           | `docs/specs/0035-npcid-probe.md`, 2026-08-04, 283,009 corpus events: 0 of 90 judged ids cleared classification. BANNED (ADR-0015)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | **Not a reopening route** — the replay names the unit in its own combat log (SPEC-0037 §F), so `csEventClass(npcId)` decodes per id off Valve's own file. Replay ints and vendor ints are DIFFERENT encodings: replay 43 is `item_branches`, STRATZ 43 is the sentry ward |

**What the item kill did NOT kill**, recorded here because the founder put the
challenge directly («можливо, зарано відкинули?») and it was answered at the
2026-08-12 sitting: what closed is the TRIGGER shape «composition ⇒
purchase», not «розуміння закупу». Three arcs survive it, each with its own
route: ① bought-but-unused-in-window → **SPEC-0066** above; ② «якби збирав Y
замість X» → `gated` below, because its only honest route is ladder rung 4;
③ «що, для чого і чому» → content, no detector needed.

---

## Routes — `gated`

Each row names its gate and who opens it. **A gate is not a queue position** —
these do not become available by waiting.

| route                                     | the gate                                                                                                                                                                                                                                                                                                                            | who opens it, and how                                                                                                                                                                                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Starting items** (any source)           | The strategy-window hole: the replay lacks the pre-horn window for **7 of 10 players** while the vendor holds it (SPEC-0042 §D). BLOCKED **from any source** until that omission is explained — the founder's SPEC-0043 §A.3 decision                                                                                               | An explanation, not a workaround. `VENDOR-INVENTORY` row 2 names the measurement: a three-way compare of OpenDota `purchase_log` (times < 0), our `PURCHASE` stream and STRATZ `stats.itemPurchases` on shared matches                           |
| **«Had you built Y instead»** (arc ②)     | Ladder rung 4. A counterfactual is admissible only on tier-3 data plus an explicit rule or a **higher-bracket comparison**, and the named risk is the sample per hero × bracket × situation cell — the duel-benchmark minimum trap                                                                                                  | A comparison population that clears the sample minimum. Until then the honest form is an observation, not a prescription                                                                                                                         |
| **Damage MITIGATION**                     | A computation, not a read: **no such field exists in the replay** — the log carries what LANDED. It is computable from `m_flPhysicalArmorValue` / `m_flMagicalResistanceValue`, sampled on the hero entity, with STRATZ's `physicalDamageReceived`/`magicalDamageReceived` as a benchmark-level referee (`VENDOR-INVENTORY` row 14) | **The founder's OS switch.** He decided to compute it AND verify against the Dota client's own screen, the way npcId and the item ids were verified — and the client lives on Linux. Deliberately outside every sequence, and must not block one |
| **Replay bracket labels (`m_iRankTier`)** | Banked by SPEC-0050 and **pinned to measurement**: no report, benchmark cell or cohort label may take the replay's bracket. Measured over 16 matches of one cohort — no label more than one bracket out, but **all 7 disagreements point the same way (replay lower)**, and the mechanism is unchosen                               | **ADR-0019 gate 2, the founder.** The cheap follow-up comes first: a three-way comparison of STRATZ `rank`, STRATZ `bracket` (cached and unmapped) and our median — 0 vendor calls                                                               |
| **Playback retirement**                   | ADR-0019 gate 3 **opened** — the parity table exists (`VENDOR-INVENTORY` Part 6). The retirement TRIGGER did not: the 🟡/❌ rows — per-event cs gold/xp/position joins, rune actions and positions, per-event buyback times — are exactly the «no field lost» set                                                                   | Measurement, one row at a time. Until then weekly `pnpm playback:capture` stays, per the founder's 2026-08-11 confirmation                                                                                                                       |
| **Any LIVE consumer of the fog fields**   | **Permanently Red, not gated** — listed here so nobody mistakes the Green post-match row above for a general permission. «Vision, fog and detection state in any live or real-time-inferred form» is Red regardless of where the data came from or how it was transformed (`.claude/rules/fair-play.md`, added 2026-08-11)          | Nobody. This one has no opener                                                                                                                                                                                                                   |

---

## Standing rules

Four rules, each earned by a route in the tables above rather than reasoned
from first principles.

1. **Probe first, with the kill rule written before the numbers exist.** This
   is the SPEC-0053 pattern and it has now paid four times: SPEC-0053's
   control was in the approved spec and killed the form it was written for;
   SPEC-0055's shuffled control reproduced the real run to the unit;
   SPEC-0056's 99% bar existed before any of its 6.2 M entries were counted,
   which is the only reason «referee 2 clears and names nothing» was available
   as an answer at all. A kill rule written after the numbers is not a kill
   rule. **A route that dies at probe stage costs a session; one that dies
   after shipping costs trust**, and `items.tp-discipline` is what that looks
   like.

2. **Aim at a discrete event that already cost something — not at a state.**
   `EVENT-SOURCES` was written after three consecutive failures that shared
   one shape: lane equilibrium and enemy absence both anchored on a continuous
   state and then hunted for a diffuse cost, and neither cost exists (deaths
   track the base rate exactly; farm during an enemy absence runs slightly
   BETTER). Every tier-3 finding that works anchors on a death, a contested
   creep or a ward placed. The disable direction then died three times for the
   same reason wearing a modifier stream.

3. **A comparison beats a threshold, because a comparison does not rot**
   (`analysis-quality.md`, ADR-0014). Phrase a trigger as «vs their bracket»
   or «vs their own past» even when a constant would be simpler. If it
   genuinely cannot be, say which of the three categories the number is and
   pay that category's obligation **in the same commit**: a game constant
   names the patch it was checked on; a calibrated threshold states the fire
   rate it produces AND the rate the rejected value produced
   (`MIN_DARK_SECONDS = 180` is the standard to copy); and remember that **a
   fallback ladder is a calibrated threshold in disguise** — it is how
   absolutes re-enter a codebase that thinks it eliminated them.

4. **A name is not a meaning.** The corpses found so far, each of which had a
   name that promised the answer: `buyBackEvents.cost` (0 on all 677 events),
   `m_iTPScrollsPurchased` (0 while the log shows 16 purchases), `value` on a
   death entry (1.1% agreement with gold on 1,415 aligned events),
   `is_target_hero` (false on a purchase whose target IS the buying hero),
   `gold_reason` (an undecoded enum, absent from manta's vendored protos), and
   both damage enums (put to a measured decode and returned opaque). Before a
   field enters a spec, cross-check it against a stream we already trust, on a
   match where the answer is known.

**And the reason all four exist.** Every route in this file is a candidate
TEACHING SOURCE, and the only admissible ways to raise the product's floor are
new teaching sources or higher data tiers — never loosened thresholds, never
reclassified observations. When a route ships, its wave re-runs
`pnpm report:candidates` and states the delta as the pair `analysis-quality.md`
requires (coaching-rate **and** mechanism-rate, corpus **and** covered), never
the flattering half.
