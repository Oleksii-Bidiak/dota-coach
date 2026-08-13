# Spec: phase linkage — the lane result's CONSEQUENCE, measured before it is claimed

- **Status:** approved (2026-08-13, in-chat «затверджую» after the Ukrainian retelling; open questions resolved — decisions recorded in this file)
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
| fill of `stats.deathEvents` and `stats.killEvents`, and min / p1 / p50 / p99 / max of their `positionX` and `positionY`            | `MAP_COORD_MIN = 60` / `MAP_COORD_MAX = 196` (`packages/core/src/analysis/freezeFrames.ts`) is a band measured on **playback** captures. Whether STRATZ's DEATH positions sit on the same grid is unverified, and §A.3's half-map metric is meaningless if they do not                                                                                                                                  |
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

- [ ] `pnpm probe:phase-linkage` exists (root `package.json` →
      `apps/api` → `apps/api/src/scripts/phaseLinkageProbe.ts`), runs with
      **0 vendor calls**, is re-runnable, and writes nothing.
- [ ] §A.0 census printed: distinct lane-outcome values with counts, per-field
      fill for the five fields named, and the death-position band against
      `MAP_COORD_MIN`/`MAP_COORD_MAX`.
- [ ] §A.1 four-cell table printed with denominators and with the excluded rows
      and their exclusion reasons; the sensitivity re-bucketing printed beside
      it; the 95% fallback rule reported as fired or not fired.
- [ ] §A.2 sweep table printed at 2,000 / 3,000 / 5,000, with **3,000 marked as
      the voting value fixed before the run**, and the share of matches carrying
      a window at each.
- [ ] §A.3 T-vs-C table for all three metrics, plus the duration terciles, the
      bracket strata (n < 15 printed, not read), and the placebo-window lift.
- [ ] §A.4 report names **which rule fired** — (i), (ii) or (iii) — in a
      `| rule | needs | measured |` table, before the prose that discusses it.
- [ ] **The probe report is appended to the bottom of this spec** as
      `## Probe report — <the finding as a sentence> (YYYY-MM-DD)` **before any
      detector code lands**, and every STOP in §A is honoured.
- [ ] §B is implemented **only** if §A.4 fired (i). If it did, the insight
      ships with fire / no-fire / missing-data fixture tests for each silence
      condition, its evidence carries the match's own numbers and timestamps,
      and it passes `validateReportLessonGate` as an `observation`.
- [ ] The Done entry states, from a **fresh** `pnpm report:candidates` run: the
      coaching-rate **and** the §1 mechanism half (the honest pair, never the
      flattering one), **and** the thickness number — reports carrying only two
      insights — which is the metric this spec is actually aimed at. The
      24.0% / 389 of 1,621 written in `.claude/rules/analysis-quality.md` is
      the last recorded figure and is not to be quoted as current.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.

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
