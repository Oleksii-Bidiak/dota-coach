> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: phase linkage — the lane result's CONSEQUENCE, measured before it is claimed

- **Status:** CLOSED — probe run 2026-08-15, §A.4 fired **(ii) NOT SEPARABLE**: the deaths-in-window lift is **1.28×** against a bar of 1.5×, and the **placebo window reproduces it and then some (1.30×)**, so the flip window is decoration. §B is unimplemented, `packages/core` is untouched, and the probe report below is the deliverable. (Approved 2026-08-13, in-chat «затверджую» after the Ukrainian retelling; open questions resolved — decisions recorded in this file.)
- **Owner:** founder
- **Related:** the report-THICKNESS defect in `docs/BACKLOG.md` (the one open
  product defect with no fix attached; this is the first concrete direction
  named for it), QUIZZES 2026-08-13 SPEC-0054 block Q5 — the founder's own
  formulation, «ЗВ'ЯЗКА ФАЗ: „програв лінію, але виграв вирішальні файти" /
  „виграв лінію, але пропустив вікно, де гру віддали" — результат лінії гравець
  і так знає, урок з'являється в контексті наслідків»; the route sitting of
  2026-08-13 («все підтверджую») which approved this as the tier-2-on-cache
  form; SPEC-0032 wave E3 (`findNetworthSwing`, the lead series already mapped
  and already read); SPEC-0022 (the deep payload this stands on);
  SPEC-0024/SPEC-0029 (lane pairing, map regions); SPEC-0053 (probe-first, a
  trigger that clears its floor and dies on its control); SPEC-0057 (the model
  fixed before the numbers exist); `.claude/rules/analysis-quality.md`;
  `docs/EVENT-SOURCES.md` (the coverage table this population comes from);
  ADR-0014 (relative beats absolute), ADR-0017 (own-history axis and its limit).

## Problem / why

Every report the product writes today answers **«що?»** and the thickest of
them stop there. The measured shape of that defect: reports carrying only two
insights went from 109 to 195 of 1,410 when IMP left, because IMP was supplying
BULK on games where the product has little to say — logged in BACKLOG as a
defect, and neither SPEC-0052 (coverage) nor SPEC-0053 (item cards) moved it.

The founder named the first concrete direction at the 2026-08-13 sitting: the
lane result is something the player **already knows**, and stating it back is
the exact stat recitation `.claude/rules/analysis-quality.md` opens by calling
a product with no future. What the player does not have is the lane result's
**consequence for the game** — «виграв лінію, але пропустив вікно, де гру
віддали». That is a link between two phases, and linking phases is a claim the
product has never made in any form.

Two things make this attemptable now and cheaply:

1. `radiantNetworthLeads` is **already mapped into `core`** and already read by
   `findNetworthSwing` (SPEC-0032 wave E3) for claim class C6 — «була близька
   гра, не змогли дотиснути». That module localises the PEAK. It has never
   been asked to localise the TURN, which is what a flip window is.
2. The data is **durable**. It is the deep-payload block of the cache
   (`docs/EVENT-SOURCES.md`, 2026-08-09): `laneReport`, `towerDeaths`,
   `pickBans` and `radiantNetworthLeads` move as one block, present on
   **1,137 of the founder's 1,615 account matches**. Nothing here expires the
   way playback (~2 months) or replays (<57 days) do, so the probe can be
   re-run for years and a failed run costs one wave, not a corpus.

This spec does **not** assume the link exists. Three consecutive probes have
died on the assumption that a plausible mechanism is a separable one
(`docs/EVENT-SOURCES.md`, "Why this note exists"), and SPEC-0053's three
triggers each cleared their own floor and died on the control. So the whole of
§A is a measurement whose thresholds are written down before a number exists,
and §B is conditional on it.

## Scope

- **In scope:** an offline probe (`pnpm probe:phase-linkage`, 0 vendor calls)
  over the cached deep-payload population, and — **only if §A.4 rule (i) fires**
  — ONE per-match insight of `kind: "observation"`.
- **Out of scope:** any detector, insight, i18n key or UI is licensed **only**
  by outcome (i) of §A.4. If §A comes back (ii) or (iii), the measurement IS
  the deliverable and the direction is recorded dead in `docs/EVENT-SOURCES.md`
  and on the thickness backlog line — no threshold is moved to reach it.

## Behaviour (the contract)

### §A The probe — 0 vendor calls, and it may STOP the spec

`pnpm probe:phase-linkage` → `apps/api/src/scripts/phaseLinkageProbe.ts`. It
reads the raw cached STRATZ payloads and nothing else: no vendor call, no
refetch, no write. Re-runnable, deterministic, and it touches nothing under
`packages/core/src/analysis`, so its coaching-rate delta is **ZERO by
construction**.

#### §A.0 Field census — vocabulary only, it decides nothing

Printed first, because two of the fields this spec stands on are cached but
**never mapped, never zod-validated and never read by anything** (SPEC-0029
line 315 already recorded them as "cached, unmapped"), so their contents are an
assumption until this table exists.

| what the census prints                                                                                                             | why it is not skippable                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| distinct values of `topLaneOutcome` / `midLaneOutcome` / `bottomLaneOutcome`, with counts, plus per-field fill over the population | the enum's members are documented nowhere in this repo. §A.1's voting definition needs them resolved to a SIDE; guessing the spelling is how the `value`-as-gold mistake (SPEC-0037) and the `buyBackEvents.cost` trap were made                                                                                                                                                                        |
| fill of `radiantNetworthLeads` (non-null AND non-empty), per cohort                                                                | `packages/core/src/domain/match.ts` records 70.5% of the founder's cohort / 100% etalon / **33.8% of the public draw** (`pnpm probe:networth`, 2026-08-11), while `docs/EVENT-SOURCES.md` puts `itemPurchases` at ~1% of the same public draw. **Those two numbers cannot both describe one monolithic block** — the census settles which fields actually travel together instead of inheriting a claim |
| fill of `stats.deathEvents` and `stats.killEvents`, and min / p1 / p50 / p99 / max of their `positionX` and `positionY`            | `MAP_COORD_MIN = 60` / `MAP_COORD_MAX = 196` (`packages/core/src/analysis/positions.ts`) is a band measured on **playback** captures. Whether STRATZ's DEATH positions sit on the same grid is unverified, and §A.3's half-map metric is meaningless if they do not                                                                                                                                  |
| fill of the per-player `lane` field                                                                                                | `match.ts` records it at 86.1% of the founder's slots — an upper bound on how many matches §A.1 can classify at all                                                                                                                                                                                                                                                                                     |

The census states facts. It selects no threshold and excludes no match.

#### §A.1 ① Populations — who won their lane, and what the game did afterwards

**The voting definition of lane outcome, fixed here, before the run.** The
player's own lane, read from the vendor's verdict for it:

1. Resolve the player's map lane from the team-relative `lane` field and
   `isRadiant`. Radiant: `safe`→bottom, `mid`→mid, `off`→top. Dire:
   `safe`→top, `mid`→mid, `off`→bottom. _(An ADR-0014 **category-2** map fact —
   a fact about Dota, not a judgement. Checked on patch 7.41e; it has been true
   of every patch this corpus spans, and if Valve ever mirrors the map this
   line is where it breaks.)_
2. Read `topLaneOutcome` / `midLaneOutcome` / `bottomLaneOutcome` for that lane.
   **Won** = the outcome names the player's team. **Lost** = it names the enemy
   team. Everything else — tie, draw, absent, or a member §A.0 could not resolve
   to a side — is **excluded from the population, never bucketed**.

**Its pre-registered fallback, so the choice cannot be made after seeing the
data:** if §A.0 shows fewer than **95%** of the covered matches resolve to a
side under step 2, the voting definition switches to the CS@10 one below and
the switch is _recorded in the probe report as a fired rule_, not applied
silently. Above 95%, the vendor verdict votes and no switch is permitted.

**The sensitivity read (measurement only — it can never change a verdict):**
the same population re-bucketed by the player's last hits at 10:00 against
`laneOpponentOf`'s opponent, at the shipped `MIN_LANE_CS_GAP = 15`
(`packages/core/src/analysis/detectors.ts`). It is printed beside the voting
read so disagreement between the two is visible. It is a **worse** voting
definition for this spec and is not used as one: `laneCsDiff` is gated on
`isCoreRole`, and a support's lane result is not their CS.

**The four cells**, over account `1088267496`'s cached matches that carry both
a resolved lane outcome and a non-empty lead series:

| cell  | lane | game     | role in §A.3                                    |
| ----- | ---- | -------- | ----------------------------------------------- |
| **T** | won  | **lost** | treatment — «виграв лінію, але пропустив вікно» |
| **C** | won  | won      | control                                         |
| T′    | lost | **won**  | mirror — «програв лінію, але виграв файти»      |
| C′    | lost | lost     | mirror control                                  |

Every count is printed with its denominator, and the excluded rows are printed
with their reason for exclusion. No cell is created by a rule invented after
the counts are visible.

#### §A.2 ② Flip-window localization — the model is fixed here, before the numbers exist

Let `L[m]` be the viewer-signed net-worth lead at minute `m`: the cached
`radiantNetworthLeads` array (index = minute, radiant minus dire) multiplied by
`+1` for a radiant viewer and `−1` for a dire one. That sign convention is
`findNetworthSwing`'s, verbatim — a change of perspective, not a second
measurement, and the same series `packages/core` already trusts (it agrees bit
for bit with the vendor's own per-player view on 1,792 of 1,793 matches).

**An advantage-flip window** is computed as follows, and the algorithm is
stated in full so it is reproducible from this text alone:

1. Find every **downward zero crossing** `c`: an index where `L[c-1] > 0` and
   `L[c] ≤ 0`.
2. For each `c`: `a` = the index of the **maximum** of `L` over `[0, c)`;
   `b` = the index of the **minimum** of `L` over `[c, end]`. The window is
   `[a, b]` and its **swing** is `L[a] − L[b]`.
3. Keep the window only if `swing ≥ FLIP_MIN_SWING`.
4. If several survive, the match's window is the one with the **largest**
   swing. **One window per match** — the founder's phrasing is singular
   («вікно, де гру віддали»), and allowing several would let a match with a
   noisy curve contribute more evidence than a match with a decisive one.

A match with no downward crossing, or none clearing the swing, has **no flip
window** and is reported as such — that is data, not absence.

**`FLIP_MIN_SWING = 3,000` net worth, and it is fixed as the voting value
before the run.** This is an ADR-0014 **category-3 calibrated threshold**, so
it carries category 3's obligation: the probe prints the share of matches that
carry a window at **2,000 / 3,000 / 5,000**, per cell, and the comment that
eventually ships beside the constant states the rate it produces and the rates
the rejected values produced. The sweep is a **sensitivity MEASUREMENT**. It is
explicitly **not** a menu: a verdict computed at 3,000 stands even if 2,000 or
5,000 would have produced a friendlier one, and the probe report must print all
three side by side so that anybody can see the verdict was not shopped for.
This is the SPEC-0057 discipline stated in its own words — _fixed here so the
data cannot pick them_ — and SPEC-0057's own report is why it is repeated:
«a threshold of 65% would have produced a confident verdict from the same
table, and nobody would have been able to see that it had been chosen
afterwards».

#### §A.3 ③ Separability — the treatment against its control

Inside each match's flip window, three per-player quantities for the subject
player, from `stats.deathEvents` and `stats.killEvents` of the raw payload:

| metric                                   | definition                                                                                                                                                    | source fields                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **deaths-in-window** (the voting metric) | count of `deathEvents` whose `time` falls in `[a·60, b·60]`, divided by the window's length in minutes — a **rate**, because T's windows may simply be longer | `deathEvents { time }`                |
| deaths on the enemy half                 | of those, the ones whose position lies on the enemy side of the map's main diagonal                                                                           | `deathEvents { positionX positionY }` |
| kills-in-window                          | count of `killEvents` in the same interval, per minute                                                                                                        | `killEvents { time }`                 |

**The enemy half needs no new constant.** `packages/core/src/analysis/regions.ts`
already splits the map on `u + v` against `MAP_WIDTH_GRID_UNITS`, where `u`/`v`
grow east/north from the SW (Radiant) corner — the final line of `regionAt`.
A radiant viewer's own half is `u + v < width`; the enemy half is the
complement, and it mirrors for a dire viewer. Category 2, already calibrated,
already shipped.

**Pre-registered degradation:** if §A.0 shows the death positions do not sit
inside the `60..196` band, the half-map metric is **dropped** from this run and
recorded as dropped; the voting metric (deaths-in-window) is unaffected, and no
substitute position rule is invented mid-run.

**Three controls, all named before the run:**

- **Game duration** — T's games and C's games are not the same length, and
  deaths scale with minutes. Printed as three duration terciles of the covered
  population, with the T/C lift inside each.
- **Bracket** — from `bracketFromRankTier(match.rank)`, i.e. the match's
  average rank. Printed per bracket, cells with n < 15 printed but not read.
  There is no per-match MMR in any public API and this comparison must be named
  as rank-tier-based, never as MMR-based.
- **The placebo window** — the same computation over a window of the **same
  length** placed at a random offset in the same match (seed `20260813`, stated
  so the run is reproducible). If the lift survives the placebo, the finding is
  about how often the player dies in that game overall, not about the flip
  window, and the flip window is decoration.

#### §A.4 Pre-registered outcomes — decided before the numbers exist

- **(i) Separable — the direction lives.** ALL of: T's deaths-in-window rate
  **≥ 1.5×** C's; **n ≥ 30 matches in each of T and C**; the lift keeps the
  same sign in **≥ 2 of the 3 duration terciles**; and the placebo lift is
  **below 1.2×**. → §B is written, ONE observation insight is specced, and it
  ships behind the ordinary gates.
- **(ii) Not separable — the direction is recorded dead.** Any one of the
  above fails. **A lift of 1.4× is a (ii)**, not a near miss to be rescued;
  a pooled 1.6× that is negative in every tercile is a (ii) as well, because
  that is Simpson's paradox wearing a headline. Nothing ships. The closure note
  goes to `docs/EVENT-SOURCES.md` and to the thickness line in
  `docs/BACKLOG.md`, and no follow-up on this framing is licensed.
- **(iii) Not measurable on this population.** Either T or C is below n = 30
  after §A.1. This is a **coverage** fact, not a negative result: the only
  licensed follow-up is more covered matches, never a lower bar.

**The mirror pair (T′/C′) is printed with the same bars and cannot rescue a
(ii) on the primary pair.** If the mirror alone clears every bar, that is
recorded and licenses a FOLLOW-UP spec with its own gates — this spec still
ships nothing from it. (The shape is SPEC-0057 §D (ii)'s, and the reason is the
same: a second family of tests silently doubles the chance of a false positive
unless the licensing is written down in advance.)

### §B The insight — CONDITIONAL on §A.4 (i), and it is an observation

One insight, `kind: "observation"`, id `macro.advantage-flip`, phase `mid` or
`late` by `phaseOf(a·60)`.

- **What it says** (numbers and timestamps from the actual match, never
  fabricated): «Лінію виграно; у вікні MM:SS–MM:SS перевага перевернулась на
  N золота — твоїх смертей у вікні D, з них M на ворожій половині.»
- **What it never says:** any prescription. Not «треба було ротуватись», not
  «треба було групуватись», not «грай обережніше» — the first two are tier-4
  counterfactual judgment on tier-2 data, which the insight ladder forbids
  outright, and the third is `BANNED_GENERIC_PHRASES` material.
- **Silence conditions** (conservative triggers, and each is a fire/no-fire/
  missing-data fixture test): no lead series → silent; no flip window → silent;
  lane outcome unresolved → silent; the window carries zero of the player's
  deaths → silent, because «нічого не сталось у вікні» is not a finding. Missing
  data is reported through the existing `macro.data-coverage` note, never
  guessed.
- **Which `LessonSource` could ever upgrade it to `coaching`, and why not
  here.** `LessonSource` is the closed union
  `death-attribution | matchup-knowledge | bracket-comparison | explicit-rule`.
  The only honest candidate is **`death-attribution`** — `deathEvents.attacker`
  already carries the killer's hero id, so a future spec could ask whether the
  same enemy hero took the player repeatedly inside the window, which is a
  mechanism rather than a restatement. **No upgrade happens in this spec.**
  `bracket-comparison` is explicitly refused as a route: it is the source
  `.claude/rules/analysis-quality.md` already calls «a bracket comparison
  restated as an imperative», and buying a coaching flag with it would be the
  founding defect wearing a metric as a disguise.
- **What this insight can and cannot move, stated honestly in advance.** It is
  an observation, so it **cannot** move the coaching-rate. It emits `macro.*`,
  so it **cannot** move the §1 mechanism number (`laning.deaths`) — the trap
  written into `analysis-quality.md` on 2026-08-11. What it is aimed at is
  **THICKNESS**: the count of reports carrying only two insights. The Done entry
  states that number, not a flattering neighbour.

### §C Statistical hygiene — what may be said, and how

Per `.claude/rules/analysis-quality.md`, "Cross-match / period analysis".

- **Every comparison in the probe report carries its sample size in the same
  cell.** A ratio without an n beside it is not a result.
- **The factors are pre-registered above** and adding one is a change to this
  spec in the same commit. The three metrics of §A.3, the window model of §A.2
  and the four cells of §A.1 are the entire list — there is no post-hoc metric
  fishing licensed here.
- **Cross-match phrasing is correlate, never cause.** «Матчі, де ти виграв
  лінію і програв гру, несуть у середньому X смертей у вікні перевороту проти Y
  у виграних» is admissible. «Ці смерті програли гру» is not, and neither is
  its polite form.
- **The selection bias is structural and must be named in the report**: T is
  defined partly by its OUTCOME, and a player dies more in games they lose by
  base rate alone. That is the entire reason the control is «won lane + WON
  game» rather than the corpus average, and the entire reason the placebo
  window exists. Without both, the probe would rediscover «losing games contain
  more deaths» and dress it as a phase link.
- **Regression to the mean and matchmaking's pull to 50%** fake causal stories
  in exactly this shape (an extreme early state followed by a reversal), and
  extreme windows exist in pure noise. Any cross-window sentence in the report
  says so.
- **The population is one account across ~21 patches** (ADR-0017's own-history
  axis and its stated limit). A conclusion from it is about this player's games,
  not about Dota, and the report says which.
- **Per-match phrasing is observational.** The shipped insight describes what
  happened in one game with timestamps; it makes no claim about frequency and
  quotes no corpus rate to the player.

## Acceptance criteria (testable)

- [x] `pnpm probe:phase-linkage` exists (root `package.json` →
      `apps/api` → `apps/api/src/scripts/phaseLinkageProbe.ts`), runs with
      **0 vendor calls**, is re-runnable, and writes nothing.
- [x] §A.0 census printed: distinct lane-outcome values with counts, per-field
      fill for the five fields named, and the death-position band against
      `MAP_COORD_MIN`/`MAP_COORD_MAX`.
- [x] §A.1 four-cell table printed with denominators and with the excluded rows
      and their exclusion reasons; the sensitivity re-bucketing printed beside
      it; the 95% fallback rule reported as fired or not fired.
      _[implemented as: the rule FIRED, so the two definitions swapped roles —
      the probe prints the FULL four-cell/sweep/separability block for BOTH,
      the voting one first, and §A.4 is read off the voting one only.]_
- [x] §A.2 sweep table printed at 2,000 / 3,000 / 5,000, with **3,000 marked as
      the voting value fixed before the run**, and the share of matches carrying
      a window at each.
- [x] §A.3 T-vs-C table for all three metrics, plus the duration terciles, the
      bracket strata (n < 15 printed, not read), and the placebo-window lift.
- [x] §A.4 report names **which rule fired** — (i), (ii) or (iii) — in a
      `| rule | needs | measured |` table, before the prose that discusses it.
- [x] **The probe report is appended to the bottom of this spec** as
      `## Probe report — <the finding as a sentence> (YYYY-MM-DD)` **before any
      detector code lands**, and every STOP in §A is honoured.
- [x] §B is implemented **only** if §A.4 fired (i). If it did, the insight
      ships with fire / no-fire / missing-data fixture tests for each silence
      condition, its evidence carries the match's own numbers and timestamps,
      and it passes `validateReportLessonGate` as an `observation`.
      _[implemented as: §A.4 fired **(ii)**, so §B is NOT implemented. No
      detector, no insight, no i18n key, no mapping and no UI exists;
      `packages/core` and `packages/dota-client` are untouched.]_
- [x] The Done entry states, from a **fresh** `pnpm report:candidates` run: the
      coaching-rate **and** the §1 mechanism half (the honest pair, never the
      flattering one), **and** the thickness number — reports carrying only two
      insights — which is the metric this spec is actually aimed at. The
      24.0% / 389 of 1,621 written in `.claude/rules/analysis-quality.md` is
      the last recorded figure and is not to be quoted as current.
      _[implemented as: nothing under `packages/core/src/analysis` changed, so
      the delta is ZERO by construction and `report:candidates` was NOT re-run
      for a delta claim — the SPEC-0064 precedent. No coaching-rate, §1 or
      thickness figure is quoted as current anywhere in this wave.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green.

## Fair-play check

**Post-match only, and it does not even touch the network.** §A reads rows
already sitting in our Postgres cache — 0 vendor calls, read-only, no live
surface exists anywhere in this spec. §B, if it ships, renders inside the
existing post-match report for a finished match.

Net-worth curves, death timestamps and death positions all come from a game
that is over. They pass the founder's own test (2026-08-11): «все, що ти можеш
дізнатись, дивлячись реплей, або те, що API від Valve дозволяє взяти, — це
чесно» — any player can load their own replay and read every one of these. No
game memory is read, no process injected, no input automated, no game file
touched, and nothing here consumes GSI in any form.

## Data & dependencies

**Vendor fields — all already selected by `MATCH_FOR_REPORT_QUERY` in
`packages/dota-client/src/stratz/queries.ts` and already in the cache.** No
query change, no refetch, no new call:

| field                                                                                                                                         | path in the query | mapped into `core` today?                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `topLaneOutcome`, `midLaneOutcome`, `bottomLaneOutcome`                                                                                       | match level       | **no** — cached raw only, not in `schemas.ts`, not in `map.ts`                                                                                  |
| `laneReport { radiant/dire → midLane/offLane/safeLane → { meleeCount rangeCount siegeCount denyCount neutralCount } }`                        | match level       | **no** — cached raw only                                                                                                                        |
| `radiantNetworthLeads`                                                                                                                        | match level       | **yes** — `map.ts` → `Match.radiantNetworthLeads`, read by `findNetworthSwing`                                                                  |
| `players.lane` (`safe`/`mid`/`off`)                                                                                                           | player level      | **yes** — `PlayerPerformance.lane`                                                                                                              |
| `players.stats.deathEvents { time attacker assist positionX positionY }`                                                                      | player level      | **partly** — `DeathEvent` carries `timeSeconds` and `killerHeroId` only; **`positionX`/`positionY` are cached and dropped at the mapping edge** |
| `players.stats.killEvents { time target byAbility byItem gold xp positionX positionY assist isSolo isGank isInvisible isSmoke isTpRecently }` | player level      | **no** — all 14 fields cached, none mapped                                                                                                      |

**§A needs none of that mapping** — a probe reads the raw jsonb, which is what
every probe in `apps/api/src/scripts/` already does. **§B would own it**, and
only the minimum: `positionX`/`positionY` onto `DeathEvent`, and a `killEvents`
array onto `PlayerPerformance`. `laneReport` stays unmapped — the voting
definition does not use it, and mapping a field with no consumer is the
"fetched and then discarded" dependency SPEC-0051 exists to end.

**Core modules read (none rewritten by §A):**
`packages/core/src/analysis/networthSwing.ts` (the sign convention),
`regions.ts` (`regionAt`'s diagonal, `MAP_WIDTH_GRID_UNITS`),
`freezeFrames.ts` (`MAP_COORD_MIN`/`MAP_COORD_MAX`),
`phases.ts` (`phaseOf`, `formatMatchClock`),
`detectors.ts` (`MIN_LANE_CS_GAP`, `LANE_CS_DIFF_INSIGHT_ID`).

**Where §B would live:** `packages/core/src/analysis/advantageFlip.ts`, a pure
finder in the shape of `networthSwing.ts`, wired into the `DetectorContext`
built by `analyzeMatch` in `packages/core/src/analysis/analyze.ts` (the same
seam through which `deadMapDeaths`, `rotationDeaths`, `giftedSpaceWindows` and
`nonHeroDeaths` already arrive), with the insight emitted from
`packages/core/src/analysis/detectors.ts`.

**DB:** no schema change, no migration. Read-only against the existing match
cache.

## Non-goals / future

- **The DAMAGE-stream fight-window refinement.** The banked
  `DOTA_COMBATLOG_DAMAGE` stream (SPEC-0045, credited by source since
  SPEC-0058) can locate an actual **fight** rather than a net-worth swing, and
  «виграв вирішальні файти» is literally about fights. It is deliberately not
  this spec: that stream is forward-only and reaches **192** matches against
  this spec's ~1,137, so building the fight form first would mean measuring the
  direction on a sixth of the population. If §A fires (i), the fight-window
  form is the natural refinement and gets its own spec.
- **Any prescription.** «Треба було ротуватись / групуватись / відступити» is
  tier-4 counterfactual judgment and this is tier-2 data. Not softened, not
  phrased as a question, not deferred to the LLM — findings are computed and
  the LLM phrases, never authors (ADR-0004).
- **Team blame.** The insight counts the subject player's own deaths and kills.
  No teammate is named, counted, scored or implied, and «команда віддала гру» is
  not a finding this product will ever emit.
- **The public and high-mmr cohorts as a comparison axis.** `EVENT-SOURCES.md`
  already measured that those bracket columns are cohorts wearing bracket
  labels — a 2021-2026 own-history sample against a 2024-09…2025-02 leaderboard
  draw, where the whole visible gap is era and not skill. This spec runs on the
  own-history axis and says so.
- **Mapping `laneReport`'s denies into `core`.** A real gap (the product has no
  denies at all) and a separate spec's business.
- **The period/cross-match surface.** Phase linkage across a window of games is
  a plausible later feature and is not specced here; SPEC-0002's factor list is
  pre-registered and this adds nothing to it.

## Open questions for the founder

> **⚠ Q1 — does the mirror get an equal vote?** The founder named both
> directions, but §A.4 registers the kill rule on «виграв лінію, програв гру»
> only; the mirror «програв лінію, виграв файти» is printed and can license a
> follow-up spec, not §B.
>
> **Recommendation: keep it as written — one voting pair, the mirror recorded.**
> The reason is not modesty about the mirror, it is arithmetic: two families of
> tests under one bar roughly double the chance that noise clears something, and
> the product has just spent three waves learning what a plausible-but-not-
> separable direction costs. Also the two are not symmetric in value — «ти
> віддав виграну лінію» is the report the player has no way to write themselves,
> while «ти врятував програну лінію» is praise, and praise that turns out to be
> noise costs trust just as fast as a wrong prescription.
>
> **Decision (founder, 2026-08-13, in-chat):** as recommended — the mirror
> T′/C′ is PRINTED but gets NO vote; one voting pair only. Two families under
> one bar double the chance noise clears it, and praise that turns out to be
> noise costs trust as fast as a wrong prescription.

> **⚠ Q2 — what happens if §A.0 says the death positions are not on the
> playback grid?** The half-map metric would be unusable; §A.3 would run on
> death COUNT alone.
>
> **Recommendation: accept the degraded run and let the probe finish.** The
> voting metric is deaths-in-window, and the half-map read was always the
> texture rather than the verdict — stopping to map positions first would spend
> a wave on a refinement to a direction we have not yet shown is alive. If (i)
> fires without the position half, §B ships with the count sentence only, and
> «з них M на ворожій половині» becomes the first thing the follow-up adds.
>
> **Decision (founder, 2026-08-13, in-chat):** as recommended — degrade and
> finish. The voting metric is the death COUNT; stopping to map positions first
> would spend a wave refining a direction not yet shown to be alive.

---

## Probe report — the flip window is decoration: the placebo reproduces the whole lift (2026-08-15)

**Run 2026-08-15** — `pnpm probe:phase-linkage`, **0 vendor calls** (`pnpm
corpus:stats` shows no row at all for 2026-08-15, against 20 STRATZ calls the
day before). Nothing written. Re-runnable and **deterministic**: two
consecutive runs are byte-identical, which is what the seeded placebo draw and
the ascending-`matchId` ordering exist for. `packages/core` and
`packages/dota-client` were not touched, so the coaching-rate delta is **ZERO
by construction** and no rate was re-measured to claim it.

### The bars

Read off the VOTING definition only — which, per the fired 95% rule below, is
cs@10 rather than the vendor's verdict.

| rule                             | needs    | measured  | verdict  |
| -------------------------------- | -------- | --------- | -------- |
| deaths-in-window lift T vs C     | ≥ 1.5×   | **1.28×** | **FAIL** |
| n in T                           | ≥ 30     | 93        | pass     |
| n in C                           | ≥ 30     | 149       | pass     |
| terciles keeping the lift's sign | ≥ 2 of 3 | 3 of 3    | pass     |
| placebo-window lift              | < 1.2×   | **1.30×** | **FAIL** |

**Verdict: §A.4 rule (ii) fires. The direction is recorded dead. Nothing
ships.** The 1.28× is not a near miss to be rescued — the spec says so in
advance, in those words — and the placebo failure is the more interesting of
the two: **a randomly-placed window of the same length in the same match
reproduces the lift to the second decimal.** Whatever T's extra deaths are
about, they are not about the flip window. The window is decoration.

### §A.0 — the census, and one finding that was not the question

The five-member enum was unknown to this repo before this run and is now
transcribed into the probe: **`RADIANT_VICTORY` 2,002 · `DIRE_VICTORY` 1,819 ·
`TIE` 1,548 · `RADIANT_STOMP` 554 · `DIRE_STOMP` 494.** Both `*_STOMP` members
name a side and bucket; `TIE` names none and is excluded, never bucketed. The
per-player `lane` field has six members — `SAFE_LANE` 11,743 · `OFF_LANE`
11,680 · `MID_LANE` 5,928 · `ROAMING` 76 · `JUNGLE` 52 · `UNKNOWN` 11 — and the
last three name no lane, so they resolve to none.

**The deep block is NOT monolithic, and the spec was right to refuse to inherit
the claim.** On the founder's cohort the three fills are three different
numbers:

| field(s)                                                  | account (1,621)   | public (1,237) | high-mmr (300) |
| --------------------------------------------------------- | ----------------- | -------------- | -------------- |
| `topLaneOutcome` / `midLaneOutcome` / `bottomLaneOutcome` | **1,310 (80.8%)** | 526 (42.5%)    | 300 (100%)     |
| `radiantNetworthLeads`                                    | **1,143 (70.5%)** | 526 (42.5%)    | 300 (100%)     |
| `stats.deathEvents` / `stats.killEvents`                  | **1,142 (70.5%)** | 526 (42.5%)    | 300 (100%)     |

So on the account cohort the lane outcomes reach **167 matches more** than the
lead series, and the event streams track the leads (one match apart), while on
the public and high-mmr cohorts all three travel together exactly. The public
column at 42.5% also settles the spec's other suspicion: it is nowhere near
`itemPurchases`' ~1% on the same draw, so «the deep payload» is at least three
groups with different reach, not one.

**Death positions sit on the playback grid, so the half-map metric SURVIVES**
(founder decision Q2 was never needed): x p1 66 / p99 188, y p1 70 / p99 182,
against `MAP_COORD_MIN` 60 / `MAP_COORD_MAX` 196 over 167,396 death positions
and 160,904 kill positions. The extremes touch 58 — two units below the band
measured on playback captures — which `regionAt`'s existing clamp absorbs, and
which is worth banking as «the band is a measurement, not a wall».

**And the coverage is total: 167,396 of 167,396 death events and 160,904 of
160,904 kill events carry a `positionX`, zero missing.** Checked separately
during implementation, because a death without a position would have counted
silently as «own half» and quietly deflated the half-map column below. It
cannot: there are none.

### §A.1 — the population, and the pre-registered fallback that FIRED

Of the cohort's 1,621 labelled matches, **895 reached a cell**. The exclusions,
each printed with its reason: 478 carry no net-worth lead series, **233 have a
`TIE` in the viewer's lane**, 13 have no lane outcome at all, 1 has no lane
named for the viewer, and 1 carries a lead series but no death/kill stream at
all — excluded rather than read as «zero deaths», because absence is «not
measured», never «level».

**The 95% rule FIRED: 896 of 1,142 covered matches (78.5%) resolve to a side,
against the pre-registered 95%.** (896 and not 895: this rule counts lane-outcome
RESOLUTION, which is settled before the event-stream exclusion above — the two
numbers differ by exactly that one match.) So the voting definition switched to cs@10,
and the switch is reported here as a fired rule rather than applied silently —
which is the whole reason that sentence was written into the spec before any
number existed. Two consequences worth stating plainly:

1. **`TIE` is what fired it.** It is not vendor silence — the field is present
   and says «neither side won this lane». A fifth of the covered population
   genuinely had no lane winner, and the spec's 95% bar was written as if
   non-resolution meant absence.
2. **The population did not move.** The spec fixes it as «matches carrying both
   a resolved lane outcome and a non-empty lead series» unconditionally; the
   fallback swaps the bucketing rule only. So the 233 TIE matches stay excluded
   even under the cs@10 rule that could have bucketed them.

The two definitions bucket the same match 529 times and **agree on 412 of them
(77.9%)**.

### The two definitions, side by side — and they say the same thing

The probe prints the full four-cell / sweep / separability block for both. The
verdict is taken from the voting one; the other is printed so that nobody has
to trust that it was.

| definition                    | T (n) | C (n) | T deaths/min | C deaths/min | lift      | placebo lift |
| ----------------------------- | ----- | ----- | ------------ | ------------ | --------- | ------------ |
| **cs@10 (VOTES)**             | 93    | 149   | 0.264        | 0.206        | **1.28×** | **1.30×**    |
| vendor lane outcome (no vote) | 232   | 351   | 0.305        | 0.248        | 1.23×     | 1.20×        |

**Neither clears 1.5×, and in both the placebo eats the lift.** Had the 95%
rule not fired, the verdict would have been (ii) as well — which is the useful
thing to know about a fallback that fired on a technicality.

### §A.2 — the sweep, and why C's rate rests on a third of C

| cell | n (voting) | ≥2,000      | ≥3,000 \*      | ≥5,000      |
| ---- | ---------- | ----------- | -------------- | ----------- |
| T    | 93         | 89 (95.7%)  | **89 (95.7%)** | 89 (95.7%)  |
| C    | 149        | 53 (35.6%)  | **52 (34.9%)** | 40 (26.8%)  |
| T′   | 119        | 59 (49.6%)  | 51 (42.9%)     | 45 (37.8%)  |
| C′   | 168        | 148 (88.1%) | 148 (88.1%)    | 148 (88.1%) |

\* the voting value, fixed before the run. The verdict stands at 3,000 and the
other two columns are printed so that it is visible nobody shopped for it — and
they would not have changed it: T's share is flat across all three.

**The structural fact this table exposes, and it is the most reusable thing in
this report: «has a flip window» is very nearly a restatement of «lost the
game».** 95.7% of T against 34.9% of C. A game you lost almost always contains
a downward crossing with a ≥3,000 swing, because you finished behind; a game
you won usually contains none. So C's rate is computed on the selected third of
won games that were scary enough to flip — the closest thing to T that C has —
and the comparison is between «lost games» and «won games that nearly went
wrong», not between two neutral populations. Any future spec that localises a
window by the net-worth curve inherits this and must control for it.

### §A.3 — the full table

| cell | cell n | windowed | deaths/min | pooled | kills/min | enemy half | placebo | window min | immobile placebos |
| ---- | ------ | -------- | ---------- | ------ | --------- | ---------- | ------- | ---------- | ----------------- |
| T    | 93     | 89       | 0.264      | 0.259  | 0.154     | 28.3%      | 0.198   | 25.4       | 0                 |
| C    | 149    | 52       | 0.206      | 0.214  | 0.208     | 58.3%      | 0.153   | 14.0       | 0                 |
| T′   | 119    | 51       | 0.338      | 0.341  | 0.108     | 39.6%      | 0.288   | 18.0       | 0                 |
| C′   | 168    | 148      | 0.358      | 0.356  | 0.088     | 28.0%      | 0.324   | 25.3       | 11                |

The controls, all named before the run:

- **Duration terciles** (cuts 36:35 / 44:51): lift 1.16× / 1.26× / 1.26× — the
  sign holds in 3 of 3, so the failure is not Simpson's paradox. The direction
  is real and simply too small, and the placebo says it is not the window's.
- **Bracket** (match average rank tier, never MMR): archon 1.27× (n 39/74),
  crusader 1.43× (n 41/55); legend (n 13/20) and ancient (n 0/0) are printed
  and **not read**, under the pre-registered n < 15 rule.
- **Placebo**: 1.30×, i.e. slightly MORE than the effect itself. The «immobile placebos» column is
  a self-check added during implementation — a window spanning the whole series
  has nowhere to be re-placed, which would make its placebo the real window.
  It happens **0 times in T and 0 in C** (11 in C′), so the control is doing
  real work rather than comparing a window with itself.

The two non-voting metrics, recorded because they were pre-registered and are
the only thing here that looks like a lead worth a different spec: **T's
kills-in-window rate is LOWER than C's (0.154 vs 0.208)** and **T's share of
deaths on the enemy half is far lower (28.3% vs 58.3%)**. Both are the shape of
«T was being pushed back into its own half while C was still fighting forward».
Neither is a finding — they carry no bar in this spec, they were not controlled
for, and reading them as one is exactly the post-hoc fishing §C forbids.

### The mirror pair — printed, and it rescues nothing

**T′/C′ lift 0.94× (n 119 vs 168)** — below 1× and far below 1.5×, so «програв
лінію, але виграв файти» does not clear its own bars either and licenses no
follow-up spec. Q1's arrangement (the mirror gets no vote) cost nothing here.

### What is licensed after this

Nothing on this framing, and that is the spec's own rule: on (ii) «no follow-up
on this framing is licensed». Specifically **not** licensed: a lower lift bar,
a different swing value, a rescue via the mirror, or the same idea re-run on
the DAMAGE-stream fight window — the last one is a real refinement the
non-goals section names, but it would be the same claim re-tested on a sixth of
the population after the claim died, which is how a direction gets resurrected
by sample size instead of by evidence. Reopening this needs a NEW mechanism,
not a new window.

**What survives and belongs to the next spec** is the census: the three-way
split of the «deep block» fills, the enum vocabulary, the confirmation that
STRATZ's death and kill positions sit on the playback grid — so a future
position-based detector can read them without a probe of its own — and the
warning that a net-worth-defined window is nearly a proxy for the match result.
