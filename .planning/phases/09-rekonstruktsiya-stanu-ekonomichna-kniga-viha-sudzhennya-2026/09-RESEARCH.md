# Phase 9: Реконструкція стану + економічна книга - Research

**Researched:** 2026-09-11
**Domain:** Go/manta replay parser -> cross-language contract -> Postgres jsonb -> TypeScript read edge -> `packages/core` pure analysis
**Confidence:** HIGH on the mechanical path (every claim below is a file read this session), MEDIUM on the two open reconciliation questions flagged in Open Questions

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01: Phase 9 splits into 9 (facts) and 9.1 (the planner).** Founder ruling, 2026-09-11. The economy planner (reachable gold, exposure modelling, "a better route at equal risk") is explicitly OUT of this phase and belongs to Phase 9.1. Do not smuggle a counterfactual into this phase's finders.
- **D-02: This phase is NAMED by the gold sentence, and verified by it.** Criterion 1 (the substrate) and criterion 3 (the sentence: «між 12:00 і 18:00 Doom узяв X золота: з лісу A, з лінії B, за вбивства C; Drow за те саме вікно — Y») are BOTH required — the founder chose both halves, not either alone.
- **D-03: One parser pass banks the gold ledger AND the planner's inputs.** ~36 keys off `m_vecDataTeam` per player, PLUS Phase 9.1's future hero properties (`m_iMoveSpeed`, `m_flBaseAttackTime`, `m_iDamageMin/Max`, `m_iBaseDamageMin/Max`, `m_iDamageBonus`, `m_flRespawnTime`, `m_bCanRespawn`, `m_iDayTimeVisionRange`, `m_iNightTimeVisionRange`, `m_flHealthRegen`, `m_flManaRegen`, `m_iGoldBountyMin/Max`, `m_iXPBounty`) — banked now because replays die in <57 days (ADR-0013) and a skipped window is corpus lost permanently.
- **D-04: The measurement cuts the scope, not a guess.** The first plan is a MEASUREMENT — row size and parse time for the candidate key set on one match — and it is what says which keys do not fit.
- **D-05: It runs over every `.dem` on disk via `pnpm replay:reparse-local`** — zero vendor calls. **Open number:** how many `.dem` are on disk right now (this research could not count them — `data/` is outside this session's Bash permissions). **Verify before planning:** `pnpm replay:inventory` or a direct listing of `data/replays` (this research names `pnpm replay:reparse-local -- --dry-run` as a zero-DB, zero-parse way to get the count — see Environment Availability).
- **D-06: Cadence is DELTAS — value plus the tick it changed on.** Precedent named in CONTEXT.md is `itemStateDelta`. **This research found that precedent does not hold on inspection — see Common Pitfalls, Pitfall 1, and Open Question 1. Reported as a contradiction, not decided.**
- **D-07: `resourceSampleHasNoConsumer.test.ts` is REWRITTEN into a condition plus a fallback, not deleted and not narrowed.** The test survives; what it asserts changes from "this field may not be read" to "the state says, per match and per second, whether it is available." Forced by the finding that the pin's own justification (mana referee 64.8%) rests on a measurement the project's own rules (`.claude/rules/analysis-quality.md`) disown as a broken pooled denominator. Does NOT re-open whether mana is a good referee — that verdict belongs in `docs/generated/`.
- **D-08: The state is a PURE FUNCTION in `packages/core`, materialised nowhere.** Composes from banked streams at read time; nothing new is written to Postgres; unit-testable with no database. Reversible — a cache can be added later behind the same signature.
- **D-09: Three causes of absence, three different answers.** dead (state is DEFINED — `resourceSample`/`positionSample` emit no row for a corpse by construction, the `!seen || !alive || heroId <= 0` guard); between-deltas (carry the last value forward — what makes D-06 lossless); never-observed (`unavailable` WITH its reason — never a zero, never a carried value). Continues Phase 7's D-15 (`—` means not read; `0` means a real zero) rather than inventing a second convention.

### Claude's Discretion

- **Stream shape.** Whether the new keys ride a new stream or widen an existing one. `positionSample` may NOT be widened (vendor-comparable shape SPEC-0033 pinned against STRATZ playback). `resourceSample` was widened once already on stated grounds (avoiding a parallel stream duplicating 25,778 rows of key to carry four columns). The gold ledger is keyed by PLAYER and the hero properties by HERO — two different keys, which argues for not fusing them.
- **Naming of the new domain types** in `packages/core`, and where the state function's module boundary falls.
- **How the availability line is reported** per match — a computed number, not a screen decision.

### Deferred Ideas (OUT OF SCOPE)

- **The economy planner** — reachable gold and XP, exposure at equal risk, the better route. Moved to Phase 9.1, committed, with its own criterion 1 carrying the Premise and Verify for the camp/wave source it does not yet have.
- **A source for camp and wave timings.** Measured 2026-09-11: `data/mechanics-snapshot.json` (patch 7.41e) holds 734 abilities and 544 items and zero camps or waves. Belongs to 9.1's planning, not here.
- **Phase 8 «Драфт і мета»** stands before Phase 9 in the «База» milestone and is unplanned. Not a blocker for this phase.
- **Whether `m_flMana` earns a referee verdict.** D-07 removes the global prohibition; it does not settle the field. A verdict belongs in `docs/generated/`, split by anchor rather than pooled.
  </user_constraints>

<phase_requirements>

## Phase Requirements

No numbered requirement IDs exist for this phase — per the phase description, "the success criteria above ARE the requirement set, cited as C-1 … C-4."

| ID  | Description                                                                                                                                                                                                              | Research Support                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-1 | Task 1 is the substrate: per-second game state for all ten players (position, resources, cooldown state, items, level, alive) as a pure function over banked streams, with a degradation ladder written before the code. | `positionSample`, `resourceSample`, `itemState` (+`itemStateDescriptor`), and `ownedUnitSample` are ALL already composed into `ParsedReplay` by `readParsedReplay()` — Task 1 is a JOIN, verified this session by reading the composition function in full. The degradation ladder (D-09) needs at least two distinct point-lookup semantics — see Architecture Patterns Pattern 2 and Open Question 1's sibling finding. |
| C-2 | The gold ledger is read and reconciles — ~36 keys off `m_vecDataTeam`, sources sum to the total per player, reconciles against Phase 7's «Табло».                                                                        | `goldlost.go`'s accessor pattern extends directly (Pattern 1); the full 92-field `m_vecDataTeam` set was read from `docs/generated/replay-inventory-entities.json` and cross-checked symmetric on both team classes. The Табло reconciliation target is UNDERSPECIFIED — see Open Question 2.                                                                                                                             |
| C-3 | The sentence, on match `8978267656`: gold-by-source for all ten players over a 12:00-18:00 window.                                                                                                                       | `matchWindow.ts`/`matchWindowQuerySchema` are the existing, shared window controls to reuse (Don't Hand-Roll). The seating hypothesis underlying the ledger has not been validated specifically on this match — see Open Question 4.                                                                                                                                                                                      |
| C-4 | `—` means not read; `0` means a real zero, on Phase 7's D-15 terms.                                                                                                                                                      | D-15's convention already lives in `MatchRecordRow`/`matchRecord.ts` (`undefined` at the domain layer, never a fabricated `0`); no separate "—" rendering module was found — the renderer-side spelling is a downstream decision, not yet built.                                                                                                                                                                          |

</phase_requirements>

## Summary

Phase 9 is not a new subsystem — it is an extension of a pipeline that already exists end to end and already carries a working example of exactly the shape this phase needs. `goldlost.go` already reads `m_vecDataTeam.%04d.m_iGoldLostToDeath` off `CDOTA_DataRadiant`/`CDOTA_DataDire`, resolves it to a ten-player slot space via the SAME `heroID[playerSlots]` array `positionSample`/`resourceSample` already use, and its output (`goldLostStep`) is banked, wired into `ParsedReplay`, and **already consumed in production** by `matchRecordService.ts`, `matchRecordLedger.ts`, `episodeFacts.ts` and `tradeOutcomeCoverage.ts` — the `pairGoldLostSteps` pairing rule (`packages/core/src/domain/goldLostAlignment.ts`) measured 99.2% agreement. Criterion 2's ~36-key extension is the same accessor, more keys, same slot math — and this session verified in `docs/generated/replay-inventory-entities.json` that all 92 `m_vecDataTeam` sub-fields (including `m_iGoldSpentOnConsumables`/`Items`/`Support`/`Buybacks`, `m_iTotalEarnedGold`, `m_iTotalEarnedXP`, `m_iReliableGold`, `m_iUnreliableGold`) are on the wire, identically on both team classes.

Criterion 1's substrate is similarly close to a pure JOIN rather than a parser change: `positionSample`, `resourceSample`, `itemState` (now re-joined with `itemStateDescriptor` at the TS read edge) and `ownedUnitSample` are ALL already composed into `ParsedReplay` by `readParsedReplay()` in `apps/api/src/corpus/readDerivedPlayback.ts` — the one read edge every stream in this phase passes through. The `resourceSampleHasNoConsumer.test.ts` pin (D-07's target) does not block that composition; it blocks a HTTP route, a service, or an `apps/core/analysis` module from reading the payload keys, which is exactly the boundary D-08's pure `packages/core` function will need to cross deliberately, in the same commit the pin is rewritten.

**One finding directly complicates D-06's framing and must go to the founder, not be silently absorbed:** `itemStateDelta` is NOT a change-triggered stream. `positions.go`'s `maybeEmit` emits a `SlotDelta` for every occupied slot on the SAME per-second cadence as `positionSample`/`resourceSample` (verified by reading the emission loop, `positions.go:1143-1163`) — "Delta" names the VOLATILE-vs-STATIC split against `itemStateDescriptor`, not a temporal delta. `goldLostStep` is the only stream in this codebase that is a genuine value-plus-tick-it-changed-on delta. D-06 cites `itemStateDelta` as the precedent for that shape; the precedent does not hold on inspection. This is reported as a contradiction, not resolved — see Open Questions.

**Primary recommendation:** Plan Task 1 (state substrate) as a `packages/core` JOIN over already-composed `ParsedReplay` fields, reusing `matchWindow.ts` for windowing and a relocated/reimplemented `lastRowAtOrBefore` (currently in `apps/api/src/corpus/disableCrowd.ts`, not portable into `packages/core` as-is) for point-in-time lookups. Plan Task 2 (gold ledger) as a direct extension of `goldlost.go`'s existing accessor plus a new `packages/core/src/domain/` pairing/decomposition module on `pairGoldLostSteps`'s exact precedent (pure, total, pre-registered tolerance, full population accounting). Route BOTH through `derivedStreamColumn()`/per-key SELECT — never `derivedPayload()` composed, which crashed Postgres with OOM (signal 9) on a 10-11 MB row on 2026-08-29 (`docs/RUNBOOK.md:1149-1151`).

## Architectural Responsibility Map

| Capability                                                    | Primary Tier                                    | Secondary Tier                         | Rationale                                                                                                                        |
| ------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| New wire field extraction (gold-ledger keys, hero properties) | Go parser (`services/replay-parser`)            | —                                      | Only place the wire is read; `contract.json` is the cross-language seam, enforced by two behavioural tests                       |
| Wire-shape validation + storage                               | API/Backend (`apps/api` ingest, Postgres jsonb) | —                                      | zod boundary (`assertDerivedShape`), ADR-0006 cache-once-per-match, one jsonb column per stream                                  |
| Per-second state JOIN (position + resource + item + alive)    | `packages/core` (pure)                          | —                                      | D-08 locks this; no Node/DOM/network; unit-testable with no DB                                                                   |
| Gold-by-source decomposition + pairing                        | `packages/core` (pure, `domain/`)               | API/Backend (route surfacing)          | `pairGoldLostSteps` precedent already lives in `packages/core/src/domain/`; API exposes the composed answer, never recomputes it |
| Window control («між 12:00 і 18:00»)                          | `packages/core` (`matchWindow.ts`)              | API/Backend (`matchWindowQuerySchema`) | Core does the clip math (pure); API validates query params and rejects malformed ranges at the boundary                          |
| Availability ladder (dead / between-deltas / never-observed)  | `packages/core`                                 | —                                      | Part of the state function's own return contract, not a rendering decision                                                       |
| The gold sentence (criterion 3)                               | API/Backend (route)                             | Browser/Client (`apps/web`, future)    | Out of this phase's UI scope per CLAUDE.md orientation rule — the READ and the COMPUTATION are what this phase ships             |

## Standard Stack

This phase adds **no new external package** in any ecosystem — it extends an existing Go parser, an existing TypeScript ingest pipeline, and an existing Postgres schema. There is nothing to install and no `npm view`/`pip index`/`cargo search` check applies.

### Internal "stack" this phase must fit into

| Component             | Location                                     | Role in this phase                                                                                                      |
| --------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `dotabuff/manta` (Go) | `services/replay-parser`                     | Reads the `.dem` entity/combat-log stream; already imported, no version change needed                                   |
| `contract.json`       | `services/replay-parser/contract.json`       | Cross-language field contract; every new field is a new entry here, checked by two behavioural tests                    |
| `drizzle-orm`         | `apps/api/src/db/schema.ts`                  | One nullable jsonb column per stream on `match_replay_derived`; a new stream is a new column + migration                |
| `zod`                 | `apps/api/src/corpus/readDerivedPlayback.ts` | Boundary validation for every stream, `.optional()`/`.nullable()` conventions already established (see Common Pitfalls) |
| `vitest`              | all three JS packages                        | Unit tests for the new `packages/core` pure functions and the rewritten `resourceSampleHasNoConsumer.test.ts`           |

## Package Legitimacy Audit

**Not applicable.** No external package is added, upgraded, or newly relied upon by this phase's Success Criteria. This section is intentionally empty.

## Architecture Patterns

### System Architecture Diagram

```
.dem file (data/replays/*.dem*)
   |
   v
services/replay-parser (Go, manta)  --------------------------------------+
   |  onEntity() dispatch:                                                 |
   |   CDOTA_Unit_Hero_* -> onHero() -> positionSample, resourceSample,    |
   |                                    itemState (+ itemStateDescriptor)  |
   |   CDOTA_Data{Radiant,Dire} -> readGoldLost() -> goldLostStep          |
   |        (THIS is the accessor Criterion 2 extends, same file)         |
   |   default -> ownershipCollector -> ownedUnitSample                   |
   |  maybeEmit() flush loop, ONE per-second per-hero guard:               |
   |   !seen || !alive || heroId<=0  =>  skip (corpse rejection, FREE)    |
   +--------------------------------------------------------------------- +
   |  stdout JSON lines, one stream per line-prefix, per contract.json
   v
apps/api/src/corpus/goParserLauncher.ts (spawns the Go binary, reads stdout)
   |
   v
apps/api/src/corpus/readDerivedPlayback.ts :: assertDerivedShape()
   (zod, one schema per stream, .optional()/.nullable() per D-XX conventions)
   |
   v
Postgres match_replay_derived — ONE NULLABLE JSONB COLUMN PER STREAM
   (apps/api/src/db/schema.ts; never a wide composed row on the write OR read path)
   |
   +---------------------------- read edge -------------------------------+
   |  apps/api/src/db/derivedPayload.ts :: derivedStreamColumn(key)        |
   |    per-key SELECT (safe) vs derivedPayload() composed SELECT          |
   |    (FORBIDDEN — OOM'd Postgres on a 10-11 MB row, 2026-08-29)         |
   +------------------------------------------------------------------------+
   |
   v
apps/api/src/corpus/readDerivedPlayback.ts :: readParsedReplay()
   ONE absence rule: any one stream present => ParsedReplay; per-stream
   readers already compose creepDeaths, heroDeaths, goldLostSteps,
   resourceSamples, itemStates (RE-JOINED with itemStateDescriptor here),
   ownedUnitSamples, matchMetadataPlayers, gameEvents, heals.
   |
   v
packages/core (PURE, no Node/DOM/network — THIS IS WHERE PHASE 9 CODE LIVES)
   Task 1: state-at-second function, JOIN over ParsedReplay fields +
           matchWindow.ts clipping + a point-lookup helper (see Don't Hand-Roll)
   Task 2: gold-ledger decomposition, on pairGoldLostSteps's exact shape
           (pure, total, packages/core/src/domain/)
   |
   v
apps/api route (matchWindowQuerySchema for from/to; NOT yet blocked by any
   pin — resourceSampleHasNoConsumer.test.ts is what D-07 rewrites to LET
   this route exist for the gold ledger + state substrate specifically)
   |
   v
apps/web (OUT OF SCOPE this phase — CLAUDE.md: "orient on the READ and the
   COMPUTATION, never on the presentation")
```

### Recommended Project Structure (additions only — no new top-level folders)

```
services/replay-parser/internal/parse/
├── goldlost.go              # EXTEND: same accessor, ~36 more m_vecDataTeam.%04d.* keys
services/replay-parser/contract.json
├── "goldLostStep" entry     # widen required[]/optional[]/questions{}, OR
├── a new "goldLedger" entry # (Claude's Discretion — see CONTEXT "Stream shape")
apps/api/src/db/schema.ts
├── new jsonb column(s) on matchReplayDerived, +migration
apps/api/src/corpus/streamManifest.ts
├── DERIVED_STREAMS entry (key/column pair) — cross-checked by streamManifest.test.ts
apps/api/src/db/derivedPayload.ts
├── COLUMN_BY_KEY entry
apps/api/src/corpus/readDerivedPlayback.ts
├── new zod schema + readDerivedXxx() reader + assertDerivedShape() registration
├── readParsedReplay() composition (if a named consumer exists this phase — it does)
packages/core/src/domain/
├── a decomposition/pairing module on goldLostAlignment.ts's exact shape (Task 2)
packages/core/src/analysis/
├── the state-at-second pure function (Task 1) — naming is Claude's Discretion
apps/api/src/corpus/
├── resourceSampleHasNoConsumer.test.ts — REWRITTEN per D-07, not deleted
```

### Pattern 1: Team-entity accessor extended in place (Criterion 2's actual shape)

**What:** `readGoldLost` in `goldlost.go` already does everything Criterion 2 needs structurally — walks `dataTeamSlots=5` indices of `m_vecDataTeam.%04d.<field>` on both `CDOTA_DataRadiant`/`CDOTA_DataDire`, maps to the 0-9 player-slot space via `radiantSlotBase=0`/`direSlotBase=5`, and resolves `HeroID` at flush from the SAME `heroID[playerSlots]` array `onHero`/`readPlayerResource` already fill from `CDOTA_PlayerResource.m_vecPlayerTeamData`.
**When to use:** Any of the ~36 (measured: 92 total sub-fields exist, see Code Examples) additional `m_vecDataTeam` keys.
**Example:**

```go
// Source: services/replay-parser/internal/parse/goldlost.go:97-131 (verified this session)
func readGoldLost(
	e entity, class string,
	last *[playerSlots]int32, seen *[playerSlots]bool,
	ticks int64, steps *[]GoldLostStep,
) {
	base, ok := slotBaseFor(class) // CDOTA_DataRadiant -> 0, CDOTA_DataDire -> 5
	if !ok {
		return
	}
	for i := 0; i < dataTeamSlots; i++ { // dataTeamSlots = 5
		value, present := getInt(e, fmt.Sprintf(
			"m_vecDataTeam.%04d.m_iGoldLostToDeath", i))
		// ... same shape for every new key: getInt/getFloat/getBool on
		// "m_vecDataTeam.%04d.<NewKeyName>", slot := base + i
	}
}
```

Extending this to `m_iCreepKillGold`, `m_iNeutralKillGold`, `m_iHeroKillGold`, `m_iBountyGold`, `m_iRoshanGold`, `m_iBuildingGold`, `m_iCourierGold`, `m_iWardKillGold`, `m_iSummonKillGold`, `m_iCreepDenyGold`, `m_iComebackGold`, `m_iSharedGold`, `m_iIncomeGold`, `m_iAbilityGold`, `m_iOtherGold`, `m_iTotalEarnedGold`, `m_iTotalEarnedXP`, `m_iReliableGold`, `m_iUnreliableGold`, `m_iGoldSpentOnBuybacks`/`Consumables`/`Items`/`Support`, `m_iLastHitCount`, `m_iDenyCount` is the SAME accessor pattern, not new plumbing. **What would NOT change:** `slotBaseFor`, the ten-player slot resolution, the `CDOTA_Data*` routing case in `onEntity` (`positions.go:705-718`), or the `resolveGoldLostSteps` flush-time hero/clock fill.

### Pattern 2: Point-in-time lookup over a per-second/delta stream (Task 1's central mechanism)

**What:** `lastRowAtOrBefore<T extends {timeSeconds:number}>(rows, at, maxAgeSeconds)` — binary search, returns the row at-or-before `at` if `at - row.timeSeconds <= maxAgeSeconds`, else `undefined`.
**When to use:** Answering "what did hero X have at second S" for any of `positionSample`/`resourceSample`/`itemState`/`ownedUnitSample`.
**Where it lives today (a portability gap, not a design to copy blind):**

```typescript
// Source: apps/api/src/corpus/disableCrowd.ts:74-97 (verified this session)
export const SAMPLE_MAX_AGE_SECONDS = 1; // = the parser's own 1 Hz emission period
export function lastRowAtOrBefore<T extends { timeSeconds: number }>(
  rows: readonly T[] | undefined,
  at: number,
  maxAgeSeconds = SAMPLE_MAX_AGE_SECONDS,
): T | undefined {
  /* binary search, ascending rows assumed */
}
```

This function is ALREADY the reader `episodeFacts.ts`'s `availabilityFactor()` uses to read `itemStates` at an arbitrary second (`apps/api/src/corpus/episodeFacts.ts:534-541`). **It lives in `apps/api/src/corpus/`, not `packages/core`** — D-08 requires the Task 1 state function to be a pure `packages/core` function, so this helper cannot be imported as-is; it is pure (no Node/DOM/network) and a straight relocation candidate, or the plan reimplements an equivalent in `packages/core`. **This is a real design decision for the plan, not a detail** — see Open Questions.

**A second, sharper nuance the plan must not miss:** `SAMPLE_MAX_AGE_SECONDS=1` correctly encodes "dead or unrecorded" ONLY for the per-second entity streams (position/resource/item/ownedUnit — genuinely emitted every second while alive). It is the WRONG bound for `goldLostStep`, whose gaps between real value changes can be minutes long and do not mean "dead" — D-09's three-cause ladder ("dead" / "between deltas, carry forward" / "never observed") needs at least two different point-lookup semantics, not one shared `maxAgeSeconds`.

### Pattern 3: Pure, total, pre-registered-tolerance pairing (Task 2's shape to copy)

**What:** `pairGoldLostSteps` — pure, never throws, accounts for every input row exactly once across four disjoint output buckets (paired / unpaired-but-in-population / deaths-without-step / excluded-with-reason).
**When to use:** Any new gold-source-to-episode attribution Task 2/3 needs.
**Example:**

```typescript
// Source: packages/core/src/domain/goldLostAlignment.ts:90-95, 33-64 (verified this session)
export function pairGoldLostSteps(
  steps: readonly DerivedGoldLostStep[],
  deaths: readonly DerivedHeroDeath[],
  options: { windowSeconds?: number } = {},
): GoldLostAlignment; // { pairs, unpairedSteps, deathsWithoutStep, excluded }
```

The SPEC-0049 trap this pattern exists to avoid — "82,306 orphans against a real 11" — was counting unmatched entries over the WHOLE stream instead of the filtered population. Any new ledger-attribution function must keep the same discipline: count over the population actually being judged, name every exclusion reason, never divide (`coveragePair.ts`'s own rule).

### Anti-Patterns to Avoid

- **Selecting `derivedPayload()` composed.** OOM'd Postgres (signal 9) on 2026-08-29 against a row that "now weighs 10-11 MB" (`docs/RUNBOOK.md:1149-1151`). Always `derivedStreamColumn(key)` per stream, as `replay:streams` and `printCoveragePairs` (`replayReparseLocal.ts:136-177`) already do.
- **A second `lastRowAtOrBefore`-shaped point lookup written from scratch inside `packages/core`.** One already exists and is pure; either relocate it or explicitly justify the duplicate (rule of three has not been reached — this would be the second real use).
- **Treating `itemStateDelta`'s name as proof of its cadence.** Verified this session: it is per-second, not change-triggered. See Common Pitfalls.
- **Assuming `m_vecDataTeam` slot 0-4 on Radiant / 5-9 on Dire is a proven fact rather than a hypothesis.** `goldlost.go`'s own comments call it exactly that — "a hypothesis... the alignment validation IS the seating proof" — and `pnpm probe:gold-lost` is the falsifier already built for it. The gold-ledger extension inherits the SAME unproven-but-validated seating, not a fresh one.

## Don't Hand-Roll

| Problem                                                     | Don't Build                                              | Use Instead                                                                                | Why                                                                                                                                                    |
| ----------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Point-in-time lookup over a per-second stream               | A second binary search / linear scan in `packages/core`  | Relocate or mirror `lastRowAtOrBefore` (`apps/api/src/corpus/disableCrowd.ts:74-97`)       | Already pure, already tested against `itemStates`; a second implementation risks disagreeing at the staleness boundary                                 |
| Window clipping for "between 12:00 and 18:00"               | A new `[from,to]` clamp                                  | `packages/core/src/analysis/matchWindow.ts` (`clipSpanToWindow`, `MatchWindow`)            | Already the shipped control for Phase 7.1's window slider; reusing it is the CONTEXT's own explicit instruction                                        |
| Gold-step-to-episode pairing / population accounting        | A new join with its own exclusion bookkeeping            | `pairGoldLostSteps` shape (`packages/core/src/domain/goldLostAlignment.ts`)                | Pre-registered tolerance, total accounting, and the SPEC-0049 orphan trap already paid for once                                                        |
| HTTP query validation for a time window                     | A bespoke `from`/`to` parser per route                   | `matchWindowQuerySchema` + `matchWindowFrom()` (`apps/api/src/routes/matchWindowQuery.ts`) | Already shared by 3 routes on the founder's own 2026-09-11 "one pinned band" ruling; a second definition risks the slider behaving differently per tab |
| Coverage-pair reporting ("N of M banked / K of M in total") | A hand-rolled percentage or a second counting convention | `computeCoveragePair`/`CoveragePair` (`packages/core/src/analysis/coveragePair.ts`)        | Explicitly "no division, and there never will be" — the exact discipline `.claude/rules/analysis-quality.md`'s pooled-denominator case requires        |

**Key insight:** Every mechanism Phase 9 needs already has a working analog in this codebase, built and measured for a narrower case (one field, `m_iGoldLostToDeath`; one stream, `itemStates`). The risk in this phase is not "how do we build this" — it is "which of the four-to-five existing analogs does the plan explicitly choose to extend," because at least two of them (the point lookup, the pairing module) currently live in the wrong tier for D-08's pure-`packages/core` requirement and need a stated decision, not a silent copy-paste.

## Common Pitfalls

### Pitfall 1: `itemStateDelta` is not a change-triggered stream — D-06's precedent does not hold

**What goes wrong:** A plan that reads D-06 ("cadence is deltas... itemStateDelta is already this shape") and designs the gold ledger's storage to mirror `itemStateDelta`'s ACTUAL on-disk shape will get a per-second row per occupied slot — exactly what D-06 is trying to avoid.
**Why it happens:** `itemStateDelta`/`SlotDelta` is named for the STATIC/VOLATILE split against `itemStateDescriptor` (SPEC-0085), not for a temporal change. `positions.go:1143-1163` (the `maybeEmit` flush loop) shows `x.possession.resolve(...)` called and a `SlotDelta` emitted every second for every occupied slot, unconditionally on the value having changed.
**How to avoid:** Treat `goldLostStep` as the ACTUAL precedent for "value plus the tick it changed" — it already exists, is already consumed in production, and is the correct analog D-06 should have cited. Flag the D-06 text itself for a founder/plan-level correction; do not silently redesign around it.
**Warning signs:** A storage estimate for the gold ledger that assumes ~10 rows per player-match (one per source category) rather than potentially one row per wire update (which is what `m_iGoldLostToDeath`'s OWN behavior already is — a step only on a POSITIVE change, verified in `readGoldLost`'s `if current > last[slot]` guard).

### Pitfall 2: `goldLostStep`'s "no consumer" comment is stale — do not treat it as a live constraint

**What goes wrong:** `goldlost.go:759` and `contract.json:759` both say "Nothing consumes this stream — `goldLostHasNoConsumer.test.ts` pins that." That file does not exist (`find` returned nothing this session). `goldLostSteps` is READ in production by `matchRecordService.ts`, `matchRecordLedger.ts`, `episodeFacts.ts`, and `tradeOutcomeCoverage.ts`.
**Why it happens:** The comment predates SPEC-0067's later consumers and was never updated when the stream graduated from "banked, unread" to "read at 99.2% measured agreement."
**How to avoid:** Do not add a `goldLostHasNoConsumer.test.ts`-style pin for the gold ledger under the assumption one is expected by precedent — check what actually reads the stream today, not what a code comment from an earlier phase claims.
**Warning signs:** A plan task that says "first, add the no-consumer pin for the new gold-ledger stream" without first grepping for existing consumers of `goldLostSteps`, as this session did.

### Pitfall 3: `derivedPayload()` composed is an OOM trap, not a convenience

**What goes wrong:** Any new route/service that reaches for the "obvious" full-row read crashes Postgres.
**Why it happens:** `match_replay_derived` rows can reach 10-11 MB; the composed SELECT joins ~24 jsonb columns into one payload in SQL.
**How to avoid:** `derivedStreamColumn(key)` per stream (`apps/api/src/db/derivedPayload.ts:78-80`), exactly as `replay:streams` and `printCoveragePairs` already do. The environment instructions for this research session state this explicitly, and `docs/RUNBOOK.md:1149-1151` names the actual incident date and signal.
**Warning signs:** Any `db.select().from(matchReplayDerived)` call with no explicit column list, or an import of `derivedPayload()` itself outside `apps/api/src/db/derivedPayload.ts`'s own module.

### Pitfall 4: `resourceSampleHasNoConsumer.test.ts` checks THREE things independently, not one

**What goes wrong:** A rewrite that only stops checking the reader FUNCTION name (`readDerivedResourceSamples`) still fails, because the test ALSO scans for the raw payload KEY (`"resourceSamples"`/`'resourceSamples'`/`.resourceSamples`) as a separate assertion — added specifically because `healingService.ts` once bypassed the reader-name check by reading `parsed.heals` off a generically-typed object (`resourceSampleHasNoConsumer.test.ts:184-211`).
**Why it happens:** A pin scoped to one spelling of "reaches the stream" does not protect against a second spelling.
**How to avoid:** When D-07 rewrites this file into "condition + fallback," both the reader-name scan AND the payload-key scan need the new semantics, or a retired stream's row needs removing from `STREAMS` cleanly (as the heal-stream retirement in the same file already demonstrates as the precedent to copy).
**Warning signs:** `pnpm test` staying green after a route reads `resourceSamples` through a differently-named local variable or a destructured payload.

### Pitfall 5: zod strips unknown keys — every new field needs an explicit schema entry, twice

**What goes wrong:** A Go struct field added without a matching zod key in `readDerivedPlayback.ts` is silently dropped on read (`.strip()` is zod's default object behavior), even though it is present in the stored jsonb.
**Why it happens:** Documented repo-wide (`replay-full-audit-standing-request` memory: "zod СТРИПАЄ незнайомі ключі"). Every schema in `readDerivedPlayback.ts` explicitly lists every optional field for exactly this reason — see the comments at `goldLostStepsSchema`/`resourceSamplesSchema` ("All six listed and NONE bounded... a zod object strips whatever it does not name").
**How to avoid:** Every new gold-ledger/hero-property field gets an explicit `z.number()`/`z.number().optional()` entry, never a catch-all.
**Warning signs:** A field that reads correctly in `pnpm replay:reparse-local`'s console output (which prints raw `derived` before validation) but comes back `undefined` after a round-trip through Postgres.

### Pitfall 6: `uint64` fields must be banked as decimal strings, not numbers

**What goes wrong:** A wide integer field (anything `uint64` on the wire) silently overflows JavaScript's safe-integer range.
**Why it happens:** Already paid for twice — `behavior` (SPEC-0066 §A, needed BigInt) and `facetKey` (banked as a string proactively). None of the ~36 gold-ledger candidate keys are `uint64` in the measured schema (`m_i*Gold`/`m_iTotalEarnedGold` etc. are `int32`-shaped per the existing `GoldLostStep.From`/`To int32` precedent), but this must be VERIFIED per key against `docs/generated/replay-inventory-entities.json`'s value samples before assuming `int32`/`int64` is safe, not assumed from the field's name.
**How to avoid:** Check the sampled wire type for every new key before choosing its Go/TS type, the way `facetKey`'s own comment documents doing.
**Warning signs:** A gold total that silently reads as negative or wraps past `Number.MAX_SAFE_INTEGER` on an unusually long match.

### Pitfall 7 (UNVERIFIED — flagged for the plan to test, not asserted as fact): a wrong `%04d`-family format string

**What was checked:** This session found every existing `%04d` use in the parser (`goldlost.go:111`, `positions.go:788,792,905,911`, `ranks.go:54`) to be consistent and correct — no test or comment demonstrating a panic on a malformed format string was found in this codebase this session.
**Why it is listed anyway:** The user-supplied trap list names this as a prior incident. Absent verification, treat it as: a manta `entity.Get(name)` call with a malformed property path returns `(nil, false)` (absent) rather than panicking, per `getInt`/`getFloat`'s own `coerceInt`/`coerceFloat` handling of a `false` presence flag (`positions.go:1212-1259`) — so the MORE LIKELY failure mode of a typo'd index format is silent data loss (every slot reads absent), not a crash. The plan should write a fixture test asserting a malformed key name degrades to "no rows for that field" rather than panicking, since that is the failure mode this session could substantiate.

## Code Examples

### The measured `m_vecDataTeam` field set (Criterion 2's actual candidate list)

```
// Source: docs/generated/replay-inventory-entities.json, classes.CDOTA_DataRadiant.propertyNames
// and classes.CDOTA_DataDire.propertyNames (verified this session via a Node script reading
// the file directly — 92 distinct sub-fields, IDENTICAL sets on both team classes, sampled
// across 36 replays / builds 6852-6919, 2026-08-24 to 2026-09-03)
m_iCreepKillGold, m_iNeutralKillGold, m_iHeroKillGold, m_iBountyGold, m_iRoshanGold,
m_iBuildingGold, m_iCourierGold, m_iWardKillGold, m_iSummonKillGold, m_iCreepDenyGold,
m_iComebackGold, m_iSharedGold, m_iIncomeGold, m_iAbilityGold, m_iOtherGold,
m_iGoldLostToDeath (already read), m_iTotalEarnedGold, m_iTotalEarnedXP,
m_iReliableGold, m_iUnreliableGold,
m_iGoldSpentOnBuybacks, m_iGoldSpentOnConsumables, m_iGoldSpentOnItems, m_iGoldSpentOnSupport,
m_iLastHitCount, m_iDenyCount, m_iNetWorth
// ... plus 65 more fields on the same array unrelated to gold (shop/FSM/camera/courier state,
// m_iCampsStacked, m_iWardsDestroyed, m_iObserverWardsPlaced, m_iSentryWardsPlaced, etc.)
```

This is ~26 gold/count-relevant fields directly matching Criterion 2's prose list (creep/neutral/hero/bounty/roshan/building/courier/ward/summon/deny/comeback/shared/income/ability/other + totals + reliable/unreliable + spent-on breakdown + last-hits/denies). Criterion 2 says "~36" — the remainder likely refers to D-03's SEPARATE hero-entity property list (`m_iMoveSpeed`, `m_flBaseAttackTime`, etc.), which lives on `CDOTA_Unit_Hero_*`, not on `m_vecDataTeam` — **this session did not verify those against the entity inventory; flagged in Assumptions Log.**

### The one read edge every new stream must pass through

```typescript
// Source: apps/api/src/corpus/readDerivedPlayback.ts:1699-1768 (readParsedReplay, verified this session)
// The absence rule: "any one stream present => a ParsedReplay". A stream with
// a named consumer joins the composed spread; one without stays off it (and
// is pinned by resourceSampleHasNoConsumer.test.ts / ownedUnitSampleHasNoConsumer.test.ts).
export function readParsedReplay(
  raw: unknown,
  match: Pick<Match, "matchId" | "durationSeconds" | "players">,
): ParsedReplay | undefined {
  const goldLostSteps = readDerivedGoldLostSteps(raw, match.matchId); // already wired
  const resourceSamples = readDerivedResourceSamples(raw, match.matchId); // already wired
  const itemStates = readDerivedItemStates(raw, match.matchId); // already wired, RE-JOINED with descriptors
  // ... 14-stream absence check, then a conditional spread per stream
}
```

## State of the Art

| Old Approach                                                                                    | Current Approach                                                                                                        | When Changed                                                  | Impact                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One item-state row per slot per second, carrying the STATIC descriptor fields inline            | `itemStateDescriptor` (minted once per distinct tuple) + `itemState`/`SlotDelta` (volatile half only, still per-second) | SPEC-0085, `PARSER_VERSION 2026-08-24.item-state-descriptors` | 113.46 -> 43.71 MB measured row-size reduction (READ-11); relevant precedent for whether the gold ledger needs a similar static/volatile split, though the ledger has no static half — every field is a running counter |
| A wide composed `derivedPayload()` SQL SELECT                                                   | Per-stream jsonb column, selected individually                                                                          | 2026-09-03 (ADR-0026, SPEC-0085 01.3-07)                      | Composed SELECT still exists for legacy callers but is an OOM trap on large rows — never use it for new code                                                                                                            |
| `resourceSample`/`itemState` gated only by a "no consumer" test scoped to reader-function names | Same test, ALSO scoped to payload-key substrings (added 2026-09-04, after `healingService.ts` bypassed the first check) | 2026-09-04                                                    | Any D-07 rewrite must preserve BOTH scan dimensions                                                                                                                                                                     |

## Assumptions Log

| #   | Claim                                                                                                                                                                                                                                    | Section                                               | Risk if Wrong                                                                                                                                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Criterion 2's "~36 more keys" includes D-03's hero-property list (`m_iMoveSpeed`, `m_flBaseAttackTime`, `m_iDamageMin/Max`, etc.) on `CDOTA_Unit_Hero_*`, separate from the 92-field `m_vecDataTeam` array this session verified in full | Code Examples, "The measured m_vecDataTeam field set" | The plan may under- or over-scope Task 1's parser reach if the 36 is read as "all on one array" rather than split across two entity classes — the plan should re-verify the hero-property list against `docs/generated/replay-inventory-entities.json`'s `CDOTA_Unit_Hero_*` classes before committing a key list |
| A2  | `%04d`-family format strings do not panic on a malformed index in this parser (Pitfall 7)                                                                                                                                                | Common Pitfalls, Pitfall 7                            | If a panic DOES occur (unverified either way this session), a malformed-index fixture test the plan does not write would leave a crash path undiscovered until a live parse fails                                                                                                                                 |
| A3  | No `goldLostHasNoConsumer.test.ts` exists and none is expected by any live precedent (the comment naming it is stale)                                                                                                                    | Common Pitfalls, Pitfall 2                            | If a plan adds a fresh no-consumer pin for the gold ledger on the assumption this is house style, it would contradict the fact that `goldLostSteps` is ALREADY read by 4 production modules — the pin would need to describe reality (a consumed stream), not aspirationally forbid consumption                   |
| A4  | `lastRowAtOrBefore` (`apps/api/src/corpus/disableCrowd.ts`) is pure enough to relocate into `packages/core` without further refactor (no hidden Node/DOM dependency beyond its one `@dotacoach/core` import)                             | Architecture Patterns, Pattern 2                      | If it turns out to depend on something apps/api-specific not visible in the 100 lines read this session, the plan's relocation task would need to peel that dependency out first                                                                                                                                  |

**If this table is empty:** N/A — see rows above.

## Open Questions (ALL FOUR RESOLVED 2026-09-11)

> Stamped in place per `.claude/rules/documentation.md`: a checked premise carries its
> outcome, with the date, so the next reader inherits an answer rather than a question.
> Q1 and Q2 were settled by measurement during the discuss follow-up and are recorded in
> `09-CONTEXT.md` § Addendum 2026-09-11; Q3 became D-10 and Q4 became D-11. All four are
> carried by tasks in the plans — Q1/Q2 in 09-02 and 09-05, Q3 in 09-03 Task 1, Q4 in
> 09-01. Nothing below is still open.

1. **Does D-06's citation of `itemStateDelta` as precedent survive this session's finding that the stream is per-second, not change-triggered?**
   - **RESOLVED 2026-09-11 — the citation did NOT survive; the decision did.** `itemStateDelta` is per-second (static/volatile split against `itemStateDescriptor`, joined by `ref`). The real precedent is `goldLostStep`, on the same `m_vecDataTeam` array. Recorded in 09-CONTEXT D-06.
   - What we know: verified in `positions.go:1143-1163` that `SlotDelta` is emitted every second for every occupied slot, unconditionally. `goldLostStep` IS a genuine value-plus-tick delta (emitted only `if current > last[slot]`, `goldlost.go:121-129`).
   - What's unclear: whether D-06's INTENT (avoid ~24,000 restated rows per match) still holds even though its named precedent does not — it likely does, since `goldLostStep`'s own shape already proves the pattern works, just under the wrong name.
   - Recommendation: the planner surfaces this to the founder as a citation correction, not a re-litigation of D-06's substance — the decision (cadence is deltas) stands; the example cited for it should point at `goldLostStep`, not `itemStateDelta`.

2. **What exactly does the gold ledger's sum-of-sources reconcile against on Phase 7's «Табло»?**
   - **RESOLVED 2026-09-11 — two checks, not one.** Sources sum to `m_iTotalEarnedGold` on the SAME array (exact identity); `m_iLastHitCount`/`m_iDenyCount` match «Табло»’s `lastHits`/`denies`. «Табло»’s `networth` is a different quantity and is NOT a check. ROADMAP criterion 2 sharpened in place.
   - What we know: `MatchRecordRow` (`packages/core/src/analysis/matchRecord.ts:18-70`, the «Табло» type) carries `networth` (CURRENT net worth, vendor-sourced) and `goldPerMinute` — no cumulative "total earned gold" field. `m_iTotalEarnedGold` (the wire's own cumulative total, one of the ~36 new keys) is a DIFFERENT quantity from current net worth (net worth subtracts spent gold and adds item sell-back value; total earned does not).
   - What's unclear: Criterion 2's "the total reconciles against Phase 7's «Табло»" — if it means the ledger's own `m_iTotalEarnedGold` read directly (a same-source check: do the 14-15 source fields sum to the total field the wire ALSO publishes), that is answerable today with no Табло involvement at all. If it means a cross-check against `networth`/`goldPerMinute`, that needs an explicit formula (net worth = total earned - total spent + current item value, which this phase does not bank item value for) that this session found no existing implementation of.
   - Recommendation: the plan should treat "sources sum to `m_iTotalEarnedGold`" (same-array, same-second reconciliation) as the achievable, well-specified reading, and treat any Табло cross-check as a SEPARATE, weaker sanity signal (e.g., `goldPerMinute * durationMinutes` as an order-of-magnitude check) rather than an exact reconciliation target — confirm this reading with the founder before committing to an exact-match acceptance criterion.

3. **Where does the Task 1 point-lookup helper live — relocated `lastRowAtOrBefore`, or a reimplementation?**
   - **RESOLVED 2026-09-11 as D-10 — relocate, and there were THREE homes, not two.** `lastKnownAt` (core, unbounded) also exists. Verified since: `lastRowAtOrBefore` has exactly two callers, both in `apps/api/src/corpus/`, no app-only dependency, no test asserting its location. 09-03 Task 1 pins BOTH staleness semantics.
   - What we know: the existing helper is pure and already used for exactly this shape of lookup (`itemStates` in `episodeFacts.ts`), but lives in `apps/api/src/corpus/`, which `packages/core` cannot import from (core-portability: apps depend on core, never the reverse).
   - What's unclear: whether relocating it breaks `disableCrowd.ts`'s own import graph or any test asserting its current location.
   - Recommendation: the plan's first task should include a scoped check of `disableCrowd.ts`'s other callers before deciding relocate-vs-reimplement; either choice is small, but "which" is a real decision, not a detail to resolve during implementation.

4. **Does the `m_vecDataTeam` slot-0-4-Radiant/5-9-Dire seating hold on the exemplar match `8978267656`?**
   - **RESOLVED 2026-09-11 as D-11 — it is re-checked on the exemplar.** The seating was validated on `8916184747`, not on `8978267656`. 09-01 re-runs the both-orderings check on the exemplar before anything is built on the seating.
   - What we know: `goldlost.go`'s own comments call this a hypothesis, falsified/confirmed by `pnpm probe:gold-lost`'s pairing-rate-under-both-orderings check. This session did not run that probe (no DB, no live parse permitted this session).
   - What's unclear: whether the seating has been validated specifically on the exemplar match, or only on the original probe match (`8916184747`)/aggregate corpus.
   - Recommendation: the plan's D-04 measurement task should include running `pnpm probe:gold-lost` (or equivalent) against `8978267656` specifically, since that is the match criterion 3's sentence is produced for.

## Environment Availability

| Dependency           | Required By                                                          | Available                                                                 | Version | Fallback                                                                                                                                                                                                                                                                                           |
| -------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Go toolchain         | Parser changes, `go test ./...`                                      | Not verified this session (Bash env constraints)                          | —       | `MSYS_NO_PATHCONV=1 docker run --rm -v .../replay-parser:/src -w /src golang:1.26 go test ./...` (memory: Windows Smart App Control blocks unsigned test binaries from temp; container is the durable fix, SAC toggle is irreversible)                                                             |
| Node/pnpm            | TypeScript ingest, `packages/core`/`apps/api` tests                  | Assumed available (repo's standard toolchain)                             | —       | —                                                                                                                                                                                                                                                                                                  |
| Postgres             | `pnpm replay:reparse-local` (non-census mode), `pnpm replay:streams` | **Explicitly NOT to be started this session** per environment constraints | —       | `pnpm replay:reparse-local -- --census-only [--dry-run]` needs NO DB connection at all and still runs the real Go parser — the correct D-04 measurement path under this session's constraints                                                                                                      |
| `.dem` files on disk | D-04's measurement, D-05's open replay count                         | Not counted this session (`data/` outside Bash permissions)               | —       | `pnpm replay:reparse-local -- --dry-run` prints `"${files.length} replay(s) on disk"` with **zero DB connection and zero parsing** (the dry-run branch, `replayReparseLocal.ts:79-84`, returns before any DB code runs) — this is the command that answers D-05's open number with no side effects |

**Missing dependencies with no fallback:** none identified — every tool this phase needs has a documented, budget-respecting invocation.

**Missing dependencies with fallback:** Go test execution (containerized fallback for the Windows SAC issue).

## Validation Architecture

### Test Framework

| Property           | Value                                                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework          | vitest (`packages/core`, `apps/api`, `apps/web`); Go `testing` (`services/replay-parser`)                                                           |
| Config file        | `apps/api/vitest.config.ts`; `packages/core` uses its own `"test": "vitest run"` script with no separate config file found at its root this session |
| Quick run command  | `pnpm --filter @dotacoach/core test` / `pnpm --filter @dotacoach/api test` (package-scoped, fast)                                                   |
| Full suite command | `pnpm test` (root, `turbo run test` across all packages) plus `go test ./...` in `services/replay-parser` (containerized per the SAC trap above)    |

### Phase Requirements -> Test Map

| Req ID                        | Behavior                                                                      | Test Type          | Automated Command                                                                                                 | File Exists?                           |
| ----------------------------- | ----------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| C-1                           | Per-second state JOIN degrades correctly (dead/between-deltas/never-observed) | unit               | `pnpm --filter @dotacoach/core test -- <new-state-fn>.test.ts`                                                    | ❌ Wave 0 (new module, new tests)      |
| C-2                           | Gold-ledger sources sum to `m_iTotalEarnedGold` per player                    | unit               | `pnpm --filter @dotacoach/core test -- <new-ledger>.test.ts`                                                      | ❌ Wave 0                              |
| C-2 (cross-language contract) | New `contract.json` fields have Go+TS parity                                  | unit               | `go test ./cmd/replay-parser/...` AND `pnpm --filter @dotacoach/api test -- parserContract.test.ts`               | ✅ (existing test, extended)           |
| C-3                           | The gold sentence on `8978267656`, windowed 12:00-18:00, all ten players      | integration/manual | a new route test + `pnpm replay:streams -- --match 8978267656` for spot-check (needs DB, cannot run this session) | ❌ Wave 0 for the route test           |
| C-4                           | `—` vs `0` rendered correctly per D-09's three-cause ladder                   | unit               | extends the rewritten `resourceSampleHasNoConsumer.test.ts` plus a new fixture test on the state function         | ❌ Wave 0                              |
| D-07 (pin rewrite)            | The pin still catches a blind read, on the new condition+fallback semantics   | unit               | `pnpm --filter @dotacoach/api test -- resourceSampleHasNoConsumer.test.ts`                                        | ✅ (existing file, rewritten in place) |

### Sampling Rate

- **Per task commit:** package-scoped `vitest run` on the touched package(s)
- **Per wave merge:** `pnpm test` (root) — Go tests via the Docker fallback if any `services/replay-parser` file changed
- **Phase gate:** full suite green before `/gsd:verify-work`, PLUS the D-04 measurement (row size/parse time) re-run and stated, per `.claude/rules/documentation.md`'s "a blocking sentence carries a Verify command" rule

### Wave 0 Gaps

- [ ] `packages/core/src/analysis/<state-fn-name>.test.ts` — covers C-1
- [ ] `packages/core/src/domain/<gold-ledger-name>.test.ts` — covers C-2, on `goldLostAlignment.test.ts`'s precedent (not yet located/read this session — grep before writing, it almost certainly exists as the sibling of `goldLostAlignment.ts`)
- [ ] A route-level integration test for criterion 3's sentence — needs a fixture matching `8978267656`'s shape or a Postgres-backed test (existing pattern: check how `matchRecordRoutes.test.ts` fixtures a match)
- [ ] Framework install: none — vitest/go testing already present

## Security Domain

### Applicable ASVS Categories

| ASVS Category         | Applies | Standard Control                                                                                                                                                                       |
| --------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V2 Authentication     | No      | This phase adds no new auth surface                                                                                                                                                    |
| V3 Session Management | No      | —                                                                                                                                                                                      |
| V4 Access Control     | Partial | Any new route reusing `matchWindowQuerySchema` inherits whatever auth the match/report routes already require — not re-derived here, verify against the sibling route's existing guard |
| V5 Input Validation   | Yes     | zod at every boundary: `assertDerivedShape` for the parser output, `matchWindowQuerySchema` for the `from`/`to` window (already bounds-checked `[-600, 14400]`)                        |
| V6 Cryptography       | No      | No secrets, no crypto surface in this phase                                                                                                                                            |

### Known Threat Patterns for this stack

| Pattern                                                                                                        | STRIDE                                                              | Standard Mitigation                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Malformed `from`/`to` window causing a confusing empty/wrong-shaped response                                   | Tampering (of intent, not data)                                     | Already handled: `matchWindowQuerySchema`'s `.refine()` rejects `from > to` with a 400, and the `[-600, 14400]` bounds reject overflowed/typo'd timestamps at the boundary rather than silently clipping              |
| A new route accidentally exposing `resourceSample`/`itemState` raw payloads before their referee verdict lands | Information disclosure (of an unverified data source, not a secret) | This IS what `resourceSampleHasNoConsumer.test.ts` exists to prevent — D-07's rewrite must keep blocking an accidental route/service read even as it stops blocking the LEGITIMATE Task 1 read inside `packages/core` |
| Unbounded query causing an accidental full-corpus scan                                                         | Denial of Service                                                   | Not newly introduced by this phase — existing per-match scoping (`match_id = ${matchId}`) pattern in `replayStreams.ts`'s SQL aggregates is the precedent to follow for any new SQL the gold ledger needs             |

## Sources

### Primary (HIGH confidence — file read this session)

- `services/replay-parser/internal/parse/goldlost.go` (full file) — the accessor Criterion 2 extends
- `services/replay-parser/internal/parse/positions.go` (lines 1-60, 200-320, 660-800, 1040-1259) — slot resolution, `maybeEmit` flush loop, entity dispatch
- `services/replay-parser/internal/parse/resources.go` (full file) — `ResourceSample` struct and its emission contract
- `services/replay-parser/internal/parse/possession.go` (lines 140-360) — `SlotDescriptor`/`SlotDelta`/`ItemStateSample` and the per-second emission proof
- `services/replay-parser/contract.json` (positionSample, ownedUnit, ownedUnitSample, heroDeath, goldLostStep, resourceSample, itemState, itemStateDelta sections)
- `services/replay-parser/cmd/replay-parser/contract_test.go` (full file) — the Go half of the cross-language contract test
- `apps/api/src/corpus/readDerivedPlayback.ts` (full file, 1769 lines) — every zod schema, every reader, `readParsedReplay`'s composition rule
- `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` (full file) — D-07's rewrite target
- `apps/api/src/corpus/disableCrowd.ts` (lines 1-100) — `lastRowAtOrBefore`
- `apps/api/src/corpus/episodeFacts.ts` (grep + targeted reads) — `availabilityFactor`, `groupByTime`, existing `resourceSamples`/`itemStates` consumption
- `apps/api/src/db/schema.ts` (grep) — one jsonb column per stream
- `apps/api/src/db/derivedPayload.ts` (full file) — `COLUMN_BY_KEY`, the composed-SELECT warning
- `apps/api/src/corpus/streamManifest.ts` (grep) — `DERIVED_STREAMS`
- `apps/api/src/routes/matchWindowQuery.ts` (full file) — the shared window query contract
- `packages/core/src/analysis/matchWindow.ts` (full file) — `clipSpanToWindow`, `MatchWindow`
- `packages/core/src/analysis/coveragePair.ts` (full file) — the no-division coverage-pair contract
- `packages/core/src/analysis/matchRecord.ts` (lines 1-70) — «Табло»'s `MatchRecordRow`, D-15's absence convention
- `packages/core/src/domain/goldLostAlignment.ts` (lines 1-95) — `pairGoldLostSteps`, the pairing precedent
- `packages/core/src/domain/match.ts` (lines 65-118) — `PlayerPerformance`, confirming no cumulative-gold field exists on «Табло»
- `apps/api/src/scripts/replayReparseLocal.ts` (full file) — `--census-only`/`--dry-run` behavior, `printCoveragePairs`
- `apps/api/src/scripts/replayStreams.ts` (lines 1-80) — per-match stream inspector, its own OOM-avoidance comment
- `docs/RUNBOOK.md` (lines 1130-1170) — the 2026-08-29 Postgres OOM incident, exact figures
- `docs/generated/replay-inventory-entities.json` — `classes.CDOTA_DataRadiant`/`CDOTA_DataDire`.propertyNames, read programmatically this session to extract and cross-check the full 92-field `m_vecDataTeam` set
- `.planning/phases/09-.../09-CONTEXT.md` — locked decisions D-01 through D-09, Claude's Discretion, Deferred Ideas
- `.planning/REQUIREMENTS.md`, `.planning/STATE.md` (partial) — project status context

### Secondary (MEDIUM confidence)

- `apps/api/src/corpus/parserContract.test.ts` (lines 1-40 only) — confirmed its role as the TS half of the cross-language contract test, not read in full
- Package.json scripts (`replay:reparse-local`, `replay:streams`, `replay:inventory`, `replay:acquire`) — confirmed the command names and their `tsx` targets, not every target file read in full

### Tertiary (LOW confidence / unverified this session)

- The "%04d wrong format panics" trap named in the task's own memory context — actively searched for and NOT found; see Pitfall 7 and Assumption A2
- Whether the D-03 hero-property list (`m_iMoveSpeed` etc.) is part of Criterion 2's "~36" count or a separate parser task — see Assumption A1

## Metadata

**Confidence breakdown:**

- Cross-language contract mechanics (Go struct -> contract.json -> zod -> Postgres column -> read edge): HIGH — every step traced through an actual file read, with the exact tests that enforce each link identified
- The gold-ledger extension's low structural risk: HIGH — the accessor, the slot resolution, and a proven consumer chain (99.2% measured pairing agreement) all exist today
- The state substrate's "JOIN, not parser change" framing: HIGH for the four listed streams (position/resource/item/ownedUnit) — all four are already composed into `ParsedReplay`
- The Табло reconciliation target (Open Question 2): MEDIUM — the ambiguity is real and documented with file citations, but resolving it needs a founder/planner decision, not further reading
- The D-06/`itemStateDelta` contradiction: HIGH that the contradiction exists (verified by reading the emission loop) — LOW/not-applicable on what the plan should DO about it, since that is explicitly out of this research's authority

**Research date:** 2026-09-11
**Valid until:** This is an in-repo architecture research pass, not a third-party library survey — it is valid until the next commit touches any of the Sources listed above. Re-verify `docs/generated/replay-inventory-entities.json`'s field list and `docs/RUNBOOK.md`'s OOM-incident section if either has been regenerated/edited since this date.
