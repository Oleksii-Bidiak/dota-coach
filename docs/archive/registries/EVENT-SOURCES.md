> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Which banked events have a detector — and which have none

_Written 2026-08-08, after three consecutive probes returned no mechanism. It
is an inventory, not a plan: what discrete events we already hold, how far each
reaches, and which are read by nobody. Every number here is measured against the
live corpus at 0 vendor calls; re-measure before quoting._

> **This is the inventory of what is BANKED. Since 2026-08-11 there is a second
> one — `docs/REPLAY-INVENTORY.md` — for what is AVAILABLE in a `.dem` at all,
> and the gap between them is large: the combat log carries 18–19 entry types
> and this parser reads 3.** The question below ("which discrete events do we
> already bank") assumed the list of candidates was known; it was not, and the
> two biggest unread streams appear in no document that predates that census.
>
> _[Same day, SPEC-0045 banked both of them — the parser reads 7 now, and the
> gap this note is about narrowed by the two largest streams in the file. What
> did NOT change is the shape of the problem: they are banked and no detector
> reads them, which is precisely the condition this whole document exists to
> count.]_
>
> _[Re-sweep 2026-08-18, after the ADR-0020 episode queue shipped: the
> condition this file counts — «banked and read by nobody» — CHANGED for four
> rows at once. `apps/api/src/corpus/episodeFacts.ts` (SPEC-0068) computes
> death-episode factors from **damage, modifiers, item purchases, item uses
> and `goldLostSteps`** on the live report path, and the rules built on the
> facts (SPEC-0069/0070 + the 2026-08-16 KB wave) are a shipped teaching
> source (`episode-rule`, 31 mechanism reports). The rows below are corrected
> in place. The header coverage counts stay the 2026-08-08 measurements —
> `pnpm probe:episodes -- --coverage` is the live number.]_

## Why this note exists

Three waves in a row failed to add a §1 mechanism, and they failed the same way.
Lane equilibrium (`probe:lane-equilibrium`) and the enemy's absence
(`probe:enemy-absence`) both anchored a finding on a **continuous state** — how
deep the wave sat, how long an enemy was missing — and then looked for a diffuse
cost. Neither cost exists in the data: deaths track the base rate exactly, and
the player's farm during an enemy absence runs slightly _better_.

Every tier-3 finding that **works** anchors on a **discrete event that already
cost something**:

| shipped finding             | anchored on       |
| --------------------------- | ----------------- |
| dead-map death (SPEC-0028)  | a death           |
| rotation death (SPEC-0029)  | a death           |
| non-hero killer (SPEC-0041) | a death           |
| lane creep duel (SPEC-0039) | a contested creep |
| ward telemetry (SPEC-0025)  | a ward placed     |

So the question this note answers is narrow: **which discrete events do we
already bank, and which of them has nobody built on?**

## The inventory

Coverage is what decides value here, and the three tiers are very far apart:
**2,436 cached matches** carry the durable payload, **480** carry a parse, and
**145** carry a vendor playback capture (~9% of the 1,615 reports).

| event stream                          | where                                                                    | coverage        | events                                         | detector                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------ | --------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`stats.itemPurchases`**             | durable `matches`                                                        | **2,436 (all)** | ~420,400                                       | **NONE — not even mapped into `core`**                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| deaths (`deathEvents`)                | durable `matches`                                                        | all             | —                                              | ✅ deathAttribution, laningDeaths, deathsTotal, gifted-space (killer identity gates its conversion cut)                                                                                                                                                                                                                                                                                                                                                                                                       |
| wards (`stats.wards`)                 | durable `matches`                                                        | all             | —                                              | ✅ supportVision, visionGap (SPEC-0025)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| last hits/min                         | durable `matches`                                                        | all             | —                                              | ✅ farmFlatline, laneCsDiff (SPEC-0024)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **`runeEvents`**                      | `match_playback`                                                         | 145             | 8,060                                          | **NONE**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **`buyBackEvents`**                   | `match_playback`                                                         | 145             | 677                                            | **NONE**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `purchaseEvents`                      | `match_playback`                                                         | 145             | 42,411                                         | NONE — but see the durable row above                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| positions                             | playback + parse                                                         | 145 / 480       | —                                              | ✅ dead-map, rotation, space, gifted-space, duel                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `csEvents`                            | `match_playback`                                                         | 145             | —                                              | ✅ spaceCreation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| creep deaths                          | `match_replay_derived`                                                   | 480             | —                                              | ✅ laneCreepDuel                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| hero deaths + killer                  | `match_replay_derived`                                                   | 480             | —                                              | ✅ nonHeroDeath (SPEC-0041)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| item purchases                        | `match_replay_derived`                                                   | 625             | 208,165                                        | ⛔ tpDiscipline WITHDRAWN 2026-08-10; SPEC-0053 §A.3 STOPPED the composition→purchase shape 2026-08-12; READ since SPEC-0068 as an episode-factor input                                                                                                                                                                                                                                                                                                                                                       |
| **item USES (`DOTA_COMBATLOG_ITEM`)** | `match_replay_derived`, **banked since 2026-08-11** (SPEC-0044)          | 192             | ~800/match                                     | READ since SPEC-0068 (episode item factor) — and SPEC-0053 §A.1 measured why a naive STANDALONE detector would be wrong: **the stream carries attribute                                                                                                                                                                                                                                                                                                                                                       |
|                                       |                                                                          |                 |                                                | TOGGLES** (Power Treads: p90 81, max 420 per owner-match, against 14 for an activated item), so a use                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                       |                                                                          |                 |                                                | count is not an activation count. 156 of 219 bought keys are never activated by anybody — the passive set                                                                                                                                                                                                                                                                                                                                                                                                     |
| **damage (`DOTA_COMBATLOG_DAMAGE`)**  | `match_replay_derived`, **banked since 2026-08-11** (SPEC-0045)          | forward only    | 28,098/match                                   | No standalone detector — but the stream is READ three ways: SPEC-0046 ships the damage view on it, SPEC-0068 computes the episode killing-window factors from it, and SPEC-0058 credits                                                                                                                                                                                                                                                                                                                       |
|                                       |                                                                          |                 |                                                | every entry by its own `damageSource`, the field banked here since 2026-08-11 and asked nothing until                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                       |                                                                          |                 |                                                | 2026-08-13. `targetSource`, banked beside it, is STILL read by nothing                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **modifiers (add/remove/stack)**      | `match_replay_derived`, **banked since 2026-08-11** (SPEC-0045)          | forward only    | 15,856/match                                   | READ since SPEC-0068 — the episode disable factor builds its intervals from this stream on the live path. As a STANDALONE detector: dead, **measured TWICE — do not measure presence a third time.** SPEC-0045 §C: a disable BEGAN in the                                                                                                                                                                                                                                                                     |
|                                       |                                                                          |                 |                                                | 5 s before 69.7% of deaths; SPEC-0049 re-framed it as ACTIVE (75.4%) and as LENGTH — 9.6% of deaths carry                                                                                                                                                                                                                                                                                                                                                                                                     |
|                                       |                                                                          |                 |                                                | ≥5 s, the one framing that separated a tail, and it earned a future spec rather than a detector here.                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                       |                                                                          |                 |                                                | **That spec ran: SPEC-0057, 2026-08-13, and the tail is not teachable either.** Its §D came back (iii)                                                                                                                                                                                                                                                                                                                                                                                                        |
|                                       |                                                                          |                 |                                                | «не розділилось» (66.2% of tail deaths carry 3+ enemies in the victim's own region, against a 70% rule),                                                                                                                                                                                                                                                                                                                                                                                                      |
|                                       |                                                                          |                 |                                                | and §C closed the direction outright: the tail GROWS with bracket (9.1% → 12.8%), so it measures the                                                                                                                                                                                                                                                                                                                                                                                                          |
|                                       |                                                                          |                 |                                                | enemy team's ability to deliver a chain rather than the victim's mistake. Three framings measured, three                                                                                                                                                                                                                                                                                                                                                                                                      |
|                                       |                                                                          |                 |                                                | negatives — the next idea for this stream must not be a fourth way to ask «were you disabled»                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **`playerRank` (`m_iRankTier`)**      | `match_replay_derived`, **banked since 2026-08-12** (SPEC-0050)          | 16 + forward    | ≤11/match                                      | **NONE, and pinned that way** — it exists to MEASURE ADR-0019 gate 2 (`pnpm probe:rank-agreement`); no                                                                                                                                                                                                                                                                                                                                                                                                        |
|                                       |                                                                          |                 |                                                | report, benchmark cell or cohort label may take the replay's bracket until the founder opens that gate                                                                                                                                                                                                                                                                                                                                                                                                        |
| **`goldLostSteps`**                   | `match_replay_derived`, **banked since 2026-08-15** (SPEC-0067)          | 16 + forward    | ~81/match                                      | **CONSUMED since SPEC-0068, and the pin that still says otherwise is VACUOUS**: `corpus/episodeFacts.ts` feeds `parsedReplay.goldLostSteps` into the episode gold factor on the live report path, while `goldLostHasNoConsumer.test.ts` scans `routes/`, `services/` and `core/analysis` — none of which is where the consumer lives (AUDIT-2026-08 finding; repair queued in BACKLOG fillers: retire the pin or re-aim it at what SPEC-0068 left forbidden). The measurement it was banked for DID run:      |
|                                       |                                                                          |                 |                                                | 1,289 of 1,299 steps pair with a banked hero death, **99.2%** against a pre-registered ≥99%, residual                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                       |                                                                          |                 |                                                | 0.000 s p50 / 0.033 s p95. So this counter DOES measure what its name says — the first `CDOTA_Data*` key                                                                                                                                                                                                                                                                                                                                                                                                      |
|                                       |                                                                          |                 |                                                | of ~1,285 we read. What blocks a detector is coverage, not truth: the reachable population is the 16                                                                                                                                                                                                                                                                                                                                                                                                          |
|                                       |                                                                          |                 |                                                | `.dem` files on disk (entity state cannot be recovered from any banked combat-log row), they are ONE                                                                                                                                                                                                                                                                                                                                                                                                          |
|                                       |                                                                          |                 |                                                | cohort, and §B.2's kill rule (ii) fired for want of a second bracket clearing 100 deaths in a cell                                                                                                                                                                                                                                                                                                                                                                                                            |
| **`resourceSamples`** (Tier A)        | `match_replay_derived`, **banked since 2026-08-22** (SPEC-0080)          | 16 + forward    | ~23,300/match                                  | **IN THE VOCABULARY, READ BY NO RULE — and that is the enforced ordering, not a gap.** `computeMatchEpisodes` turns it into the `resources` episode factor since 2026-08-22 (`EPISODE_FACTS_VERSION` 3), covering **1,440 of 97,677 banked episodes (1.5%)**. `m_iHealth`/`m_iMaxHealth` are VERIFIED as a death-state signal (§B2: 88.0 pp ±1.1 pp of placebo separation against a 20 pp bar) and carry the `minHealthFraction`/`maxHealthFraction` knobs. `m_flMana` is a banked CORPSE for the referee job |
|                                       |                                                                          |                 |                                                | (§B4: 64.8%, 1,962/3,026, against a 0.75 bar) — `manaFraction` is banked as a FACT and **no rule condition may read it**; there is deliberately no mana knob, pinned in the type by `episodeRules.test.ts`. Zero rules of any kind fire on this stream today: the fire-rate-vs-base-rate bar that decides whether one may is SPEC-0080 §C, measured by `01.1-06`. If that bar kills the direction, this row says so and the stream stays unread                                                               |
| **`itemStates`** (Tier B)             | `match_replay_derived`, **banked since 2026-08-22** (SPEC-0080)          | **0 today**     | ~25,800 rows / ~537,000 slot entries per match | **IN THE VOCABULARY, READ BY NO RULE, and BANKED ON NOTHING YET.** The parser writes it (`PARSER_VERSION 2026-08-22.item-possession`) and `computeMatchEpisodes` turns it into the `availability` factor — but no `.dem` has been re-parsed since Tier B landed, so coverage is **0 of 97,677 episodes (0.0%)**, measured 2026-08-22. `pnpm replay:reparse-local` over the 16 files on disk is the operator step that changes it, deferred with its cost: on the order of a gigabyte of banked jsonb          |
|                                       |                                                                          |                 |                                                | (`01.1-04-SUMMARY.md` § Deferred Issues). What the factor may claim is narrower than the stream: the ITEM join has two independent derivations (99.8%) and `m_fCooldown` is VERIFIED as seconds remaining (96.6%), so possession ∧ readiness is expressible — while `m_iPlayerOwnerID` is `null` on every ability slot and the ability OWNERSHIP claim is banked UNFALSIFIED, so an ability can never become an option at all                                                                                 |
| **`ownedUnits`**                      | `match_replay_derived`                                                   | 480             | —                                              | **NONE, and the second route to one is now closed too** — SPEC-0048 measured every class/label rule                                                                                                                                                                                                                                                                                                                                                                                                           |
|                                       |                                                                          |                 |                                                | silent on all 74 units of the referee match; SPEC-0055 measured EXCLUSION over 192 census rows and it                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                       |                                                                          |                 |                                                | cannot narrow anything — two classes sit in 192/192 matches under ten owners each, so the census proposes                                                                                                                                                                                                                                                                                                                                                                                                     |
|                                       |                                                                          |                 |                                                | every hero. **SPEC-0058 then retired the join from the shipped path** — every DAMAGE entry names the hero                                                                                                                                                                                                                                                                                                                                                                                                     |
|                                       |                                                                          |                 |                                                | it happened on behalf of in `damageSource`, so no table is needed; `ownedUnitOwners` survives as the                                                                                                                                                                                                                                                                                                                                                                                                          |
|                                       |                                                                          |                 |                                                | probe's referee. What the census DID yield is knowledge, not a key: `REPLAY-INVENTORY.md` Part 3 (27                                                                                                                                                                                                                                                                                                                                                                                                          |
|                                       |                                                                          |                 |                                                | single-owner classes, 45 neutral names)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **`heals`**                           | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~8,077/match                                   | **NONE, and pinned that way** — `resourceSampleHasNoConsumer.test.ts` forbids any route/service/analyzer from reading it. Question banked in `contract.json`: which heal SOURCE — lifesteal, regen, an active — kept this hero alive? D-22 pair: 16 of 1,178 rows banked heals / 1,178 of 1,178 in total.                                                                                                                                                                                                     |
| **`abilityCasts`**                    | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~1,708/match                                   | **NONE, pinned.** Question: what did this hero actually DO with an ability or item, as distinct from bought? D-22 pair: 16 of 1,178 rows banked abilityCasts / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                       |
| **`abilityTriggers`**                 | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~90/match                                      | **NONE, pinned.** Question: which passive or triggered effect fired, and when? D-22 pair: 16 of 1,178 rows banked abilityTriggers / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                                                  |
| **`criticalDamage`**                  | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~40/match                                      | **NONE, pinned.** Question: how much of this hero's damage output came from crits, and from which source? D-22 pair: 16 of 1,178 rows banked criticalDamage / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                        |
| **`playerStats`**                     | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~373/match                                     | **NONE, pinned.** Question: how long was this hero disabled, and how many observer wards did they place — the raw source behind Dota Plus's ЕФЕКТИ tab. D-22 pair: 16 of 1,178 rows banked playerStats / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                             |
| **`teamBuildingKills`**               | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~26/match                                      | **NONE, pinned.** Question: which objective fell, and how many units died taking it? D-22 pair: 16 of 1,178 rows banked teamBuildingKills / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                                          |
| **`killStreaks`**                     | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~31/match                                      | **NONE, pinned.** Question: did this hero go on, or break, a kill streak? D-22 pair: 16 of 1,178 rows banked killStreaks / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                                                           |
| **`multiKills`**                      | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~13/match                                      | **NONE, pinned.** Question: did this hero score a multikill, and how many kills did it carry? D-22 pair: 16 of 1,178 rows banked multiKills / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                                        |
| **`buybacks`**                        | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~3/match                                       | **NONE, pinned.** Question: when did this hero buy back, and at what timing cost? D-22 pair: 16 of 1,178 rows banked buybacks / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                                                      |
| **`firstBloods`**                     | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | 1/match                                        | **NONE, pinned.** Question: who drew first blood, and when? D-22 pair: 16 of 1,178 rows banked firstBloods / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                                                                                         |
| **`gameStates`**                      | `match_replay_derived`, **banked since 2026-08-24** (SPEC-0086, 01.3-08) | 16 + forward    | ~9/match                                       | **NONE, pinned.** Question: what phase transition did the game just make, the clock anchor every other stream's timestamp needs? D-22 pair: 16 of 1,178 rows banked gameStates / 1,178 of 1,178 in total.                                                                                                                                                                                                                                                                                                     |

All eleven above are `resourceSampleHasNoConsumer.test.ts` rows since 01.3-08:
banked, with a written question per field (D-16), and read by NOBODY — the
named consumers (the healing matrix, microcontrol, the damage/mitigation
matrix) are deferred by `01.3-CONTEXT.md` until the inventory is complete.
Retirement is a verdict landing in `docs/DATA-VERDICTS.md` and the matching
row deleted from the pin's `STREAMS` array in the same commit, never a date.

## The stream that invalidated a shipped finding (2026-08-10)

_[Banked 2026-08-11 by SPEC-0044 and no longer a gap — with one property worth
stating where the gap used to be: coverage is **forward only**. `hasDerived`
was not extended, so the 480 already-parsed rows carry no uses and their
replays are mostly past the 57-day window. The stream grows from the next
acquisition on, which is why the spec shipped before a weekly run rather than
after one. Reproduced through the production stream on match 8916184747: 822
uses, 40 distinct items, all 10 heroes resolved, and hero 14 at exactly the 17
teleports the dump below recorded.]_

`DOTA_COMBATLOG_ITEM` was never collected, and SPEC-0043 §A.4 stated as fact
that the log carries "no consumption events". It carries ~700 per match. The
item is in `inflictor_name` **as a name** (no decode table, unlike purchases)
and the user is in `attacker_name` — the OPPOSITE field from a purchase entry,
where the buyer is `target_name`, which is why it was read off a dump instead
of assumed by analogy.

Measured with `--dump-combatlog` over the **16 replays already on disk** (0
vendor calls, 0 transfer), per hero per match, scrolls bought against scrolls
used:

- 137 of 160 hero-slots own no Boots of Travel (the known charge-free confound).
- **56 of those 137 (40.9%) bought ZERO TP scrolls — and all 56 used at least
  one.** Median 7 uses, max 17, **411 teleports on zero purchases**.
- Surplus (`used − bought`) across no-boots slots: median 6, and **129 of 137
  are at 2 or more**. A surplus of 1 is the starting scroll; four slots sit
  there. Two or more needs a repeating grant.

**What it proves and what it does not.** It proves scrolls arrive without being
bought, repeatedly, for every role — so a purchase COUNT does not measure TP
availability, which was the entire premise of `items.tp-discipline`. It does
not reveal the rule (on death? on respawn? only when holding none?), because a
surplus is a lower bound on grants, not a description of them.

**The concrete cost, had it shipped further:** in match 8916184747, Pudge bought
zero scrolls and teleported **17 times**. The finding would have told him he
bought none — literally true, and the report a player would rightly stop
trusting.

## The finding: item purchases are the one high-coverage gap

**SPEC-0023 (withdrawn) said item timings had "no STRATZ equivalent that anyone
has confirmed" and left it as an open question. SPEC-0022's refetch answered it
on 2026-07-29 and nobody noticed.** Measured today: `stats.itemPurchases` is
present on **every one of the 2,436 cached matches**, ~420,400 events, 275
distinct items, timestamps from −89 s (the pre-horn strategy window) to 7,070 s.

That makes it the **only** unused discrete event stream that is not gated on
capture coverage. A finding built on it reaches essentially every report, where
every tier-3 finding we have ships to ~9%.

> **Corrected 2026-08-08 by `pnpm probe:item-decisions`.** "Every one of the
> cached matches" is true of the KEY and not of the DATA. At the slot level only
> **14,408 of 24,360 (59.1%)** player-slots carry a non-empty array; the rest
> carry `null`. The split is all-or-nothing per match — **1,439 matches with
> every slot covered, 995 with none, 2 mixed** — which points at WHEN a match
> was cached rather than at the player, i.e. rows never refetched after
> SPEC-0022. So reach today is 59.1%, and unlike the tier-3 ceiling it is
> closable by a refetch rather than by a capture that can no longer be made.

> **Corrected AGAIN 2026-08-09, and this one reverses the last sentence: it is
> NOT closable by a refetch.** The split is not about when a match was cached.
> `itemPurchases` is present exactly when STRATZ's whole deep payload is
> present — `laneReport`, `towerDeaths`, `pickBans` and
> `radiantNetworthLeads` all move as ONE block, with identical counts per
> cohort:
>
> | cohort               | matches | deep payload | slots with items |
> | -------------------- | ------: | -----------: | ---------------: |
> | `account:1088267496` |    1615 |         1137 |            70.3% |
> | `high-mmr`           |     300 |          300 |             100% |
> | `public:` × 4        |     521 |        **5** |          **~1%** |
>
> 11,359 + 2,999 + 50 = 14,408, i.e. exactly the probe's number. So STRATZ
> serves this data **only for matches it has itself parsed**, and it parses
> essentially none of a random public sample — the public rows are the NEWEST
> in the corpus (all 2026-07-27) and the emptiest, which is what rules out
> vendor-side retention as the explanation. A refetch cannot help: every one of
> the 2,436 cached matches already carries `gameVersionId`, so `refetch:v2` has
> an empty pending set and would re-request the same nulls.
>
> **The consequence for a spec is the comparison axis, not the reach.** The
> bracket columns a corpus percentile would be built from are cohorts wearing
> bracket labels: `crusader+archon` is 1230/1373 the founder's own 2021-2026
> history across 19 patches, while `divine+immortal` is 300/433 a 2024-09…
> 2025-02 leaderboard sample with ZERO account matches in it — which is the
> whole of the 32.0-vs-40.8-minute median gap that `probe:item-decisions`
> flagged, and it is era, not skill. **SPEC-0040's route is not available
> here**: the duel's benchmark works on any match because OUR parser reads OUR
> replay, whereas items depend on a vendor's parse.
> The duel benchmarks themselves are **unaffected** — `duelBenchmarks` joins
> `match_replay_derived`, and `high-mmr` has 0 parsed rows, so the stale etalon
> cannot reach the ADR-0017 table. Checked, not assumed.
>
> What remains reachable: the **own-history axis** (1137 of the founder's
> matches, 21 patches — ADR-0017 §81-86 keeps it as an addition and names its
> limit), and `DOTA_COMBATLOG_PURCHASE` in the replay.
>
> **The replay route was probed the same day and it works** —
> `pnpm probe:item-field -- --match 8934399513`, ~2 vendor calls. The item is
> carried by **`value`, resolved through the combat-log name table**, and the
> buyer by `target_name`. It yields a NAME (`item_quelling_blade`) rather than
> an id, so no decode table is needed at all — which also means the replay's
> numbers are a string-table index and are NOT STRATZ's item ids (replay 43 is
> `item_branches`; STRATZ 43 is the sentry ward). Reading them as the same
> number would be the SPEC-0037 `value`-as-gold mistake a second time.
> **Verified across three independent sources, not by inspection**: Juggernaut's
> first six purchases decode from the replay as slippers, circlet, quelling
> blade, tango, branches, branches, and STRATZ's `itemPurchases` for the same
> slot reads `14, 20, 11, 44, 16, 16` — which `data/mechanics-snapshot.json`
> (Valve's own datafeed, patch 7.41d) names identically, **6 of 6**. That
> incidentally discharges the "VERIFIED id→name source" debt: the snapshot is
> that source, and this is its behavioural check for the purchase stream, the
> way `verify-ward-encoding.ts` did it for ids 42/43.
> **Two things measured and NOT yet explained, which a spec owes before it
> ships**: the replay carries **327** PURCHASE entries where STRATZ reports
> **210** for the same match, and `is_target_hero` is **false** on every
> purchase entry even though the target is a hero — the `is_attacker_hero` trap
> of SPEC-0037 repeating, so nothing may filter on it.

`docs/SKILL-CATALOG.md` marked its item rows 🟡 blocked — starting items,
item-timing discipline, TP/smoke discipline. _[updated 2026-08-09, SPEC-0043:
the TP half SHIPPED — `items.tp-discipline`, an observation over the PARSER's
stream (replay-only on both sides, §A.1), with no `PlayerPerformance` mapping
at all: that edge was deliberately ruled out of scope, and the finder reads
`ParsedReplay.itemPurchases` directly. What remains 🟡: starting items
(BLOCKED from any source until the strategy-window omission is explained —
the founder's §A.3 decision), smoke discipline (measured by the SPEC-0043
probe, factor 9; not shipped — a team act needing its own denominator), and
key-item timing (needs a banked cost/components source plus a pooling design
that survives ~50–60 samples per band).]_

## Two traps measured, so the next spec does not step in them

1. **`buyBackEvents.cost` is dead.** All 677 events across 145 matches carry
   `cost = 0` (max 0). `time` and `deathTimeRemaining` are real
   (`deathTimeRemaining` reaches 100). This is the SPEC-0037 `value` situation
   again: a field whose name promises money and whose contents are not it. Any
   buyback finding may use the timing and must never render the cost.
2. **An item timestamp on its own is the banal defect.** Dotabuff shows item
   timings; `.claude/rules/analysis-quality.md` opens by calling stat recitation
   a product with no future. The teachable thing is not _when_ the item landed
   but the **decision** — what was bought against what the game needed, measured
   as a comparison to the player's own bracket or their own history, never to a
   hardcoded "correct" timing that a patch would rot. The catalog's own note
   that "no bracket percentile exists upstream" means we would compute that
   percentile from the corpus ourselves, the way SPEC-0040 did for the duel.

## A fourth wave, and it failed the same way with a sharper instrument (2026-08-15)

SPEC-0065 asked whether the lane result's CONSEQUENCE is separable: «виграв
лінію, але пропустив вікно, де гру віддали». It anchored not on a state but on
a **window** — the net-worth flip — and counted the discrete events inside it.
`pnpm probe:phase-linkage`, 0 vendor calls, 895 bucketed account matches.

**Dead, by rule (ii) of its own pre-registered table.** The deaths-in-window
lift is 1.28× against a bar of 1.5×, and the **placebo window — same length,
random offset, same match — reproduces it at 1.30×**. The full report is at the
bottom of `docs/specs/0065-phase-linkage.md`.

Two things it adds to this note, and they are the reason it is written here
rather than only in the spec:

1. **A window is not an event.** The table above says every finding that works
   anchors on a discrete event that already cost something. A flip window looks
   discrete and is not: it is a state (being behind) with two timestamps
   attached, and the placebo proves the timestamps carry nothing. **The next
   attempt should not treat «localise a window, then count inside it» as a way
   of turning a state into an event.**
2. **A net-worth-defined window is nearly a restatement of the result.** 95.7%
   of lost-game cells carry one against 34.9% of won-game cells. Anything that
   selects matches by the shape of the gold curve has already half-selected on
   who won, and its control is the subset of won games that nearly went wrong.

**What SURVIVED the kill** and belongs to whoever comes next: the «deep block»
this note treats as one thing is **three groups with different reach** — the
lane outcomes 1,310, `radiantNetworthLeads` 1,143, `deathEvents`/`killEvents`
1,142, of the founder's 1,621 (all three are 526/1,237 on the public draw and
300/300 on high-mmr). And **STRATZ's death and kill positions sit on the
playback grid** (p1 66/70, p99 188/182 against `MAP_COORD_MIN` 60 /
`MAP_COORD_MAX` 196, over 167,396 and 160,904 positions), so a position-based
detector on the durable cache needs no probe of its own to establish that.

## A fifth wave, and it failed a THIRD way (2026-08-15)

SPEC-0066 asked the item-arc question the founder named: «ти мав X, і він
пролежав у сумці ті секунди, які тебе вбили». It anchored on a discrete event
that cost something — a death — and on an item the player provably owned, so
it avoided both traps the fourth wave wrote down. `pnpm probe:save-item-window`,
0 vendor calls, 192 matches carrying all four streams, 1,920 player-matches.

**Its gate passed and its control killed it.** Valve's `behavior` bitmask
decodes from data — `bit 2 ∨ bit 3`, 96.3% agreement, FP 0 — which is a real
asset and closes VENDOR-INVENTORY row 18. The finding is dead: the stratified
non-activation lift is −1.3 pp against ≥ +10 pp, and its sign survives none of
the three controls. The full report is at the bottom of
`docs/specs/0066-bought-but-unused-window.md`.

Two things it adds to this note:

1. **A degenerate measure is a third failure mode, and it is invisible until
   the control runs.** Non-activation is 98.7% in the windows that killed
   people and 99.0% in the ones they survived. Nobody presses these items in
   almost any window, so there was never variance for a control to separate —
   and the fire rate looked spectacular precisely because of it (80.1 per 100
   covered reports). **A very high fire rate is evidence AGAINST a finding,
   not for one**: it says the condition describes the population rather than
   an event inside it. That check is cheap and belongs before any control.
2. **Possession is still the binding limit on every item route.** The purchase
   stream says what was bought and nothing says what was sold, consumed or
   handed over, so «owns X» is an upper bound that gets worse the cheaper the
   item is. The four written conditions of a «save item» selected a
   consumable-heavy family (tango, clarity, flask), where the overstatement is
   at its worst. Until consumption is banked, an item route should prefer
   items whose ownership is durable and expensive.

## What this implies for the next attempt

Aim at an **event**, not a state, and prefer the one whose coverage is not 9%.
**The item-purchase pointer this paragraph used to carry has now been aimed at
and missed twice** — SPEC-0053 on the purchase decision, SPEC-0066 on the
possession-and-use decision — so it is retired as a standing recommendation.
What still holds is the method: a probe that measures whether a teachable
decision is separable in the data **before** a spec is written, including the
banality check against the tier-1 rows the reports already carry, and now also
the base-rate check — if the condition is true of nearly every unit, no control
can rescue it.

`ownedUnits` and `runeEvents` are the two smaller gaps, both real, both capped
at their tier's coverage.
