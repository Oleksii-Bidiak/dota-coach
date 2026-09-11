# Phase 9: Реконструкція стану + економічна книга - Pattern Map

**Mapped:** 2026-09-11
**Files analyzed:** 16 (4 Go, 6 TypeScript ingest/config, 6 packages/core)
**Analogs found:** 16 / 16 — every file this phase touches has a live, working analog already in the codebase. This phase is an extension of an existing end-to-end pipeline, not a new subsystem (confirmed by RESEARCH.md's own framing).

Four layers, each with its own analog family — do not collapse them, per the orchestrator's scope note.

## File Classification

| New/Modified File                                                                                                      | Role                                      | Data Flow                                   | Closest Analog                                                                                                                        | Match Quality                                                             |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `services/replay-parser/internal/parse/goldlost.go` (EXTEND)                                                           | parser accessor                           | event-driven delta                          | itself — `readGoldLost` loop                                                                                                          | exact (extend in place)                                                   |
| `services/replay-parser/internal/parse/goldlost_test.go` (EXTEND)                                                      | test                                      | Go scripted-match                           | itself                                                                                                                                | exact                                                                     |
| `services/replay-parser/internal/parse/resources.go` + `onHero` reads in `positions.go` (EXTEND, D-03 hero properties) | parser struct + entity reads              | per-second snapshot                         | `ResourceSample` struct, same file                                                                                                    | exact (same file, new fields)                                             |
| `services/replay-parser/internal/parse/resources_test.go` (EXTEND)                                                     | test                                      | Go table/scripted-match                     | itself                                                                                                                                | exact                                                                     |
| `services/replay-parser/contract.json` — `goldLostStep` entry (extend)                                                 | contract/config                           | declarative field list + per-field question | itself, `goldLostStep` (lines 730-780) and `resourceSample` (781+) entries                                                            | exact                                                                     |
| `services/replay-parser/cmd/replay-parser/contract_test.go`                                                            | test (Go half of cross-language contract) | structural/reflective                       | itself                                                                                                                                | exact, no change needed unless a NEW stream (not a widened one) is chosen |
| `apps/api/src/corpus/parserContract.test.ts`                                                                           | test (TS half of cross-language contract) | structural                                  | itself                                                                                                                                | exact                                                                     |
| `apps/api/src/db/schema.ts` (new jsonb column(s) on `matchReplayDerived`)                                              | model                                     | schema                                      | `goldLostSteps: jsonb("gold_lost_steps")` and the 11-stream block, lines 105-156                                                      | exact                                                                     |
| `apps/api/drizzle/00XX_<name>.sql` (new migration)                                                                     | migration                                 | schema                                      | `apps/api/drizzle/0021_game_events.sql`                                                                                               | exact                                                                     |
| `apps/api/src/corpus/streamManifest.ts` (`DERIVED_STREAMS` entry)                                                      | config                                    | declarative registry                        | itself, `{ key: "goldLostSteps", column: "goldLostSteps" }` line 57                                                                   | exact                                                                     |
| `apps/api/src/db/derivedPayload.ts` (`COLUMN_BY_KEY` entry)                                                            | service / data-access                     | per-key SELECT                              | itself, `goldLostSteps: matchReplayDerived.goldLostSteps` line 33                                                                     | exact                                                                     |
| `apps/api/src/corpus/readDerivedPlayback.ts` (new zod schema + `readDerivedXxx` reader + `readParsedReplay` wiring)    | service (zod boundary)                    | validate-and-read                           | itself, `goldLostStepsSchema` (387-407), `readDerivedGoldLostSteps` (1283-1292), `readParsedReplay` (1699-1768)                       | exact                                                                     |
| `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` (REWRITTEN per D-07)                                         | test / pin                                | condition+fallback                          | itself (current form is the thing being rewritten)                                                                                    | exact                                                                     |
| `packages/core/src/domain/<goldLedger>.ts` (new — Task 2, gold-by-source decomposition)                                | domain, pure function                     | transform/aggregate                         | `packages/core/src/domain/goldLostAlignment.ts` (`pairGoldLostSteps`)                                                                 | exact                                                                     |
| `packages/core/src/domain/<goldLedger>.test.ts`                                                                        | test                                      | pinned-rule unit tests                      | `packages/core/src/domain/goldLostAlignment.test.ts`                                                                                  | exact                                                                     |
| `packages/core/src/analysis/<stateAtSecond>.ts` (new — Task 1, the per-second state JOIN)                              | analysis, pure function                   | JOIN over streams + windowing               | `episodeReconstruction.ts` (stream JOIN), `matchWindow.ts` (window clip), `matchRecord.ts` (per-player row + D-15 absence convention) | role-match, composite of three                                            |
| `packages/core/src/analysis/<stateAtSecond>.test.ts`                                                                   | test                                      | fixture-driven unit tests                   | `packages/core/src/analysis/matchRecord.test.ts` / `episodeReconstruction.test.ts` (co-located, same directory)                       | exact                                                                     |
| `packages/core/src/analysis/<pointLookup home>.ts` (D-10 relocation target for the generic `lastRowAtOrBefore`)        | utility, pure function                    | binary-search point-lookup                  | `apps/api/src/corpus/disableCrowd.ts:74-97` (source to relocate)                                                                      | exact — this is a move, not a new design                                  |
| `packages/core/src/analysis/positions.ts` (MODIFIED — `lastKnownAt` becomes a caller)                                  | analysis, pure function                   | point-lookup wrapper                        | itself, current `lastKnownAt` (linear scan, to be replaced by a call into the relocated generic)                                      | exact                                                                     |
| `apps/api/src/corpus/disableCrowd.ts` (MODIFIED — import the relocated helper instead of defining it)                  | consumer                                  | re-export/import update                     | itself                                                                                                                                | exact                                                                     |
| `apps/api/src/corpus/episodeFacts.ts` (import path updated if relocation changes it)                                   | consumer                                  | point-lookup call sites, lines 491, 539     | itself                                                                                                                                | exact                                                                     |
| A new route for criterion 3's sentence, e.g. `apps/api/src/routes/goldLedger.ts` (naming TBD)                          | route/controller                          | request-response, windowed                  | `apps/api/src/routes/damage.ts`                                                                                                       | exact                                                                     |
| A new service, e.g. `apps/api/src/services/goldLedgerService.ts` (naming TBD)                                          | service                                   | zero-vendor-call, cache+derived read        | `apps/api/src/services/damageService.ts`                                                                                              | exact                                                                     |

## Pattern Assignments

### `services/replay-parser/internal/parse/goldlost.go` (parser accessor, event-driven delta)

**Analog:** itself — RESEARCH.md's Pattern 1, verified this session by reading the full file.

**The accessor to extend, verbatim** (`services/replay-parser/internal/parse/goldlost.go:97-131`):

```go
func readGoldLost(
	e entity,
	class string,
	last *[playerSlots]int32,
	seen *[playerSlots]bool,
	ticks int64,
	steps *[]GoldLostStep,
) {
	base, ok := slotBaseFor(class)
	if !ok {
		return
	}
	for i := 0; i < dataTeamSlots; i++ {
		value, present := getInt(e, fmt.Sprintf(
			"m_vecDataTeam.%04d.m_iGoldLostToDeath", i))
		if !present {
			continue
		}
		slot := base + i
		current := int32(value)
		if !seen[slot] {
			last[slot], seen[slot] = current, true
			continue
		}
		if current > last[slot] {
			*steps = append(*steps, GoldLostStep{
				Slot:           slot,
				From:           last[slot],
				To:             current,
				effectiveTicks: ticks,
			})
		}
		last[slot] = current
	}
}
```

The gold-ledger extension is the SAME shape: one more `getInt`/`getFloat` on `m_vecDataTeam.%04d.<NewKey>`, `slot := base + i`, same struct-field append. `slotBaseFor`, the ten-player resolution, and the `CDOTA_Data*` routing case in `onEntity` do NOT change.

**The struct convention** (`goldlost.go:57-81`, `GoldLostStep`): every field `json:"..."`, **no `omitempty` anywhere** — a `From` of 0 is a real reading, dropping it reads downstream as "never on the wire" rather than "a real zero" (this is the same rule `resources.go`'s header states independently). Any new per-source-of-gold field on the ledger struct follows this exactly.

**Struct/comment discipline to copy verbatim:** every doc comment states (a) which array/entity the field comes off, (b) the seating HYPOTHESIS status if relevant, (c) why absent≠zero. The `slot` field's own comment ("0–9 under the seating above... a hypothesis, not a fact") is the exact register a new ledger field's comment should match.

**Flush/resolve split** (`goldlost.go:152-190`, `resolveGoldLostSteps` / `flushGoldLostSteps`): hero and clock are resolved at FLUSH time against the FINAL `startTime`, not inline — copy this if any new field needs clock resolution; most of the ~26 additional `m_vecDataTeam` gold/count fields do not (they are cumulative counters read the same way `m_iGoldLostToDeath` already is), but any field whose meaning depends on "when" must follow this split.

---

### `services/replay-parser/internal/parse/goldlost_test.go` (Go test conventions)

**Analog:** itself. **Pattern: scripted-match fixtures, not table-driven `[]struct{...}`.**

```go
// Source: services/replay-parser/internal/parse/goldlost_test.go:21-54
func dataTeam(class string, gold map[int]int32) fakeEntity {
	props := map[string]any{}
	for index, value := range gold {
		props[fmt.Sprintf("m_vecDataTeam.%04d.m_iGoldLostToDeath", index)] = value
	}
	return fakeEntity{class: class, index: 7, props: props}
}

func collectGoldLost(t *testing.T, x *extractor) []GoldLostStep {
	t.Helper()
	resolveGoldLostSteps(x.goldLost, &x.heroID, x.clockFromTicks, x.startTime)
	var rows []GoldLostStep
	if err := flushGoldLostSteps(x.goldLost, func(g GoldLostStep) error {
		rows = append(rows, g)
		return nil
	}); err != nil {
		t.Fatalf("flushGoldLostSteps: %v", err)
	}
	return rows
}

func TestTheFirstReadingIsABaselineAndNotAStep(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(dataTeam(dataRadiantClass, map[int]int32{0: 400}))
	if rows := collectGoldLost(t, match.x); len(rows) != 0 {
		t.Fatalf("got %d step(s) from a single reading, want 0: %+v", len(rows), rows)
	}
}
```

Every test drives `onEntity` through `newScriptedMatch(t).send(...).at(seconds).send(...)`, never calls `readGoldLost` directly — "the fixtures drive `onEntity`, not `readGoldLost`, so what is proven is that the stream is CONNECTED". Each test name is a full sentence stating the invariant under test (`TestAZeroFromIsARealReading`, `TestACounterThatDecreasesIsANewBaselineNotANegativeStep`). New gold-ledger fields should get equivalent tests: first-reading-is-baseline, zero-is-real, decrease-re-baselines, absent-slot-emits-nothing, only-two-team-classes-read — copy the specific edge cases that are field-shape-invariant (baseline/decrease/absence) for each new field, not a fresh set of names.

---

### `services/replay-parser/internal/parse/resources.go` + `onHero` (D-03 hero-property fields)

**Analog:** `ResourceSample` struct, same file, full text read this session.

**Key structural facts to copy:**

- The struct's own comment states explicitly that **the reads live in `onHero` (`positions.go`), not in `resources.go`** — because these are properties of the hero entity `onHero` is already holding, not a separate array requiring its own accessor (unlike `goldlost.go`'s `readGoldLost`, which owns its reads because it comes off a DIFFERENT entity, `CDOTA_Data*`). D-03's hero-property list (`m_iMoveSpeed`, `m_flBaseAttackTime`, `m_iDamageMin/Max`, etc.) is exactly this shape — properties of `CDOTA_Unit_Hero_*` — so the plan should extend `onHero`'s existing reads plus a struct (either widen `ResourceSample` further, or a new parallel struct — this is the Claude's-Discretion "stream shape" question, not settled here).
- **`omitempty` is never used**, same rule as `GoldLostStep`.
- Wide/`uint64` fields are banked as **decimal strings** (`FacetKey string`), verbatim precedent for any new field whose wire type is `uint64` — `resources.go:60-78`'s comment is the exact text to model a new field's own uint64 justification on.
- Unverified/no-referee-yet fields (`PhysicalArmor`, `MagicalResistance`, `resources.go:81-98`) are banked with an explicit "no unit is claimed, no meaning claimed" comment and nothing else — the correct register for the D-03 hero-property fields, none of which has a referee yet either.
- `ResourceSample` was **widened, not parallel-streamed**, on a stated cost argument (avoiding 25,778 duplicated key rows for four columns) — the SAME argument applies to hero properties IF they ride the resource stream's per-hero-per-second cadence, but D-03's list is mostly per-hero CONSTANTS that change only on level/item (not every second), which argues against blindly re-widening `ResourceSample` without re-deriving this cost argument for the new keys' actual cadence.

---

### `services/replay-parser/contract.json` (the stream declaration)

**Analog:** the `goldLostStep` entry itself (lines 730-780) — full text read this session.

```json
"goldLostStep": {
  "$comment": [
    "SPEC-0067 §A. One row per POSITIVE step of a player's",
    "`m_vecDataTeam.NNNN.m_iGoldLostToDeath` — Valve's own accounting for",
    "the gold a death cost, on `CDOTA_DataRadiant` / `CDOTA_DataDire`. ...",
    "",
    "Nothing consumes this stream — `goldLostHasNoConsumer.test.ts` pins",
    "that by imports. It exists to be MEASURED first (§B)."
  ],
  "goType": "parse.GoldLostStep",
  "required": ["slot", "heroId", "timeSeconds", "clockSeconds", "from", "to"],
  "optional": [],
  "questions": {
    "slot": "Which of the ten m_vecDataTeam per-team slots produced this gold-loss step, under the seating hypothesis pnpm probe:gold-lost validates against the death-pairing rate?",
    "heroId": "Which hero, if any, does this slot resolve to — 0 meaning the slot never resolved to a hero, banked rather than dropped and excluded by the probe as outside the population?",
    ...
  }
}
```

**Every field carries a question — this is the shape and the test that enforces it.** `services/replay-parser/cmd/replay-parser/contract_test.go`'s `TestEveryFieldNamesItsQuestion` (line 234) fails when `questions` has too few distinct entries relative to the field count across `required`+`optional` (verified this session via grep, not a full read: the test compares the union of every stream's `required`/`optional` field names against the `questions` map keys, and separately `TestJSONTagsMatchTheContract` (line 70) reflects over the Go struct's `json:"..."` tags and diffs them against `required`/`optional`). **A field added to the Go struct without a matching `contract.json` entry — required/optional list AND a `questions` entry — fails this test.** `apps/api/src/corpus/parserContract.test.ts` is the TS half, reading the SAME `contract.json` and asserting the zod read path survives a payload carrying exactly the contract's fields.

**Correction the plan must carry (per D-07/A3, addendum):** the `goldLostStep` entry's own `$comment` above still says "Nothing consumes this stream — `goldLostHasNoConsumer.test.ts` pins that." That file does not exist and `goldLostSteps` IS read in production by four modules (`matchRecordService.ts`, `matchRecordLedger.ts`, `episodeFacts.ts`, `tradeOutcomeCoverage.ts`). **Widening this entry's `required`/`questions` must also fix this stale comment in the same commit** — do not copy the "nothing consumes this" sentence into a new field's contract comment.

**If new keys ride a NEW entry instead of widening `goldLostStep`** (Claude's Discretion, "stream shape"), the `resourceSample` entry (lines 781+, same file) is the second worked example of a wide, multi-field entity-state entry with `.optional()` fields for pre-existing-parser-version rows — read this session, structurally identical `$comment`/`goType`/`required`/`optional`/`questions` shape.

---

### `apps/api/src/db/schema.ts` + migration (model)

**Analog:** the existing 24-column block on `matchReplayDerived`, `apps/api/src/db/schema.ts:105-156`.

```typescript
// apps/api/src/db/schema.ts (grepped, lines 105-156)
positions: jsonb("positions"),
creepDeaths: jsonb("creep_deaths"),
...
goldLostSteps: jsonb("gold_lost_steps"),
resourceSamples: jsonb("resource_samples"),
itemStates: jsonb("item_states"),
itemStateDescriptors: jsonb("item_state_descriptors"),
...
gameEvents: jsonb("game_events"),
```

Every stream is **one nullable jsonb column**, camelCase TS property / snake_case SQL column. A new gold-ledger column (or hero-property column) follows this exactly — never widen `raw`.

**Migration, exact precedent** — the most recent migration in the repo, `apps/api/drizzle/0021_game_events.sql`, is the single-line shape every prior stream addition used:

```sql
ALTER TABLE "match_replay_derived" ADD COLUMN "game_events" jsonb;
```

---

### `apps/api/src/corpus/streamManifest.ts` (registry) + `apps/api/src/db/derivedPayload.ts` (`COLUMN_BY_KEY`)

**Analog:** both files, read in full.

`streamManifest.ts`'s own header states the discipline explicitly: **"This array is the ONE place a new stream is registered"** (`DERIVED_STREAMS`, lines 47-105) — key/column pair, added "in the SAME COMMIT as their column and their migration."

```typescript
// apps/api/src/corpus/streamManifest.ts:57
{ key: "goldLostSteps", column: "goldLostSteps" },
```

`derivedPayload.ts`'s `COLUMN_BY_KEY` (lines 23-63) is the drizzle-column counterpart, built by hand once per stream and REDUCED over by `DERIVED_STREAM_COLUMNS`/`derivedPayload()` — never hand-write a 25th SELECT arm:

```typescript
// apps/api/src/db/derivedPayload.ts:33
goldLostSteps: matchReplayDerived.goldLostSteps,
```

**The anti-pattern to avoid, verbatim from the file's own comment** (`derivedPayload.ts:158-167`): `derivedPayload()` (the composed `||`-chain SELECT) is **NOT for a production read path any more** — it OOM'd Postgres (signal 9) on 2026-08-29 on a 6.6-9.6 MB row. The correct read for a new consumer is `derivedStreamColumn(key)` (single column, line 78-80) selected directly, exactly as `replay:streams` and `printCoveragePairs` already do. **Any new route/service this phase adds must select the new stream column(s) individually — never via `derivedPayload()`.**

---

### `apps/api/src/corpus/readDerivedPlayback.ts` (zod boundary + reader + composition)

**Analog:** `goldLostStepsSchema` (387-407) and `resourceSamplesSchema` (409-480), `readDerivedGoldLostSteps` (1283-1292), `readParsedReplay` (1699-1768) — all read in full this session.

**The zod schema, verbatim** (`readDerivedPlayback.ts:387-407`):

```typescript
const goldLostStepsSchema = z.object({
  goldLostSteps: z
    .array(
      z.object({
        // All six listed and none bounded — see comment above for why:
        // `.positive()`/`.nonnegative()`/`.int()` would delete exactly the
        // rows this stream exists to characterise, on a corpus that cannot
        // be re-parsed once the replay expires.
        slot: z.number(),
        heroId: z.number(),
        timeSeconds: z.number(),
        clockSeconds: z.number(),
        from: z.number(),
        to: z.number(),
      }),
    )
    .optional(),
});
```

**Pitfall 5 from RESEARCH.md is load-bearing here and must be checked against every new field:** zod strips unknown keys by default. Every new gold-ledger/hero-property field needs an **explicit** `z.number()` (or `.optional()`) entry — never a catch-all — or it silently round-trips to `undefined` after Postgres, even though `pnpm replay:reparse-local`'s console print (pre-validation) shows it present.

**The reader function, verbatim** (`readDerivedPlayback.ts:1283-1292`):

```typescript
export function readDerivedGoldLostSteps(
  raw: unknown,
  matchId: number,
): DerivedGoldLostStep[] | undefined {
  const parsed = goldLostStepsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DerivedReplayShapeError(matchId, describe(parsed.error.issues));
  }
  return parsed.data.goldLostSteps;
}
```

**The composition, verbatim** (`readDerivedPlayback.ts:1699-1768`, `readParsedReplay`): every stream reader is called unconditionally, an absence-check `if (a === undefined && b === undefined && ...)` returns `undefined` for the whole `ParsedReplay` only when EVERY stream is absent, and the return object spreads each present stream conditionally: `...(goldLostSteps === undefined ? {} : { goldLostSteps })`. **A new stream's reader call and its conditional spread arm both need adding here, and both need adding to the big `undefined &&` chain** — this is the one place every new stream in this phase must be wired to become reachable from `ParsedReplay`.

**Optional-vs-required convention** (`resourceSamplesSchema`'s own comment, 444-459): fields the parser has ALWAYS written are still `.optional()` in the READ schema, because the schema reads the BANK — rows written by every parser version ever run, and a `.dem` cannot be re-parsed once it is gone (ADR-0013). Requiring a field here would throw `DerivedReplayShapeError` for every pre-this-phase row. Copy this for every D-03 hero-property field and every new ledger field.

---

### `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` (D-07's rewrite target)

**Analog:** itself, full file read this session (252 lines).

Three independent scan dimensions per stream, run via `describe.each(STREAMS)`, and **all three must survive the D-07 rewrite** (Pitfall 4 from RESEARCH.md, directly quoted in the file's own comment 184-195):

```typescript
// apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts:170-222 (structure)
describe.each(STREAMS)("the $name", ({ reader, payloadKey }) => {
  it("is not read by any HTTP route or service", () => {
    /* scans src/routes, src/services for `reader` substring */
  });
  it("is not reached around the reader name either", () => {
    /* scans the SAME dirs for `"payloadKey"` / `'payloadKey'` / `.payloadKey` — added 2026-09-04 after healingService.ts bypassed the first scan */
  });
  it("is not read by any analyzer", () => {
    /* scans packages/core/src/analysis for payloadKey */
  });
  it("is read by its own read edge — otherwise this pin proves nothing", () => {
    /* anti-vacuity: asserts readDerivedPlayback.ts DOES contain reader+payloadKey, and that routes/services/analysis dirs each have >5 files, so a renamed/emptied dir cannot make the pin pass trivially */
  });
});
```

**The retirement precedent D-07 should copy exactly** is already in this file: the heal stream WAS in `STREAMS` and was removed cleanly (comment 88-94) when Phase 7 declared `Visible: YES` — "the matching row deleted from `STREAMS` in the same commit, never a date." D-07's "condition + fallback" rewrite is a NEW semantics for what the pin allows (per-match/per-second availability rather than a blanket ban) layered onto this SAME four-assertion structure — not a deletion of the mechanism.

**What this pin does NOT forbid** (comment 33-34): episode-fact extraction in `apps/api/src/corpus/` reading the stream — only routes/services/`packages/core/src/analysis`. Task 1's `packages/core` state function is exactly the boundary D-07 must deliberately let through, in the same commit that rewrites the condition.

---

### `packages/core/src/domain/<goldLedger>.ts` (Task 2 — gold-by-source decomposition)

**Analog:** `packages/core/src/domain/goldLostAlignment.ts` — full file read this session (176 lines), the "Pattern 3" precedent RESEARCH.md names, and the sibling test `goldLostAlignment.test.ts`.

**Shape to copy — pure, total, every input accounted for exactly once, across named buckets:**

```typescript
// packages/core/src/domain/goldLostAlignment.ts:90-95, 33-64 (signature + output shape)
export function pairGoldLostSteps(
  steps: readonly DerivedGoldLostStep[],
  deaths: readonly DerivedHeroDeath[],
  options: { windowSeconds?: number } = {},
): GoldLostAlignment; // { pairs, unpairedSteps, deathsWithoutStep, excluded }
```

```typescript
// packages/core/src/domain/goldLostAlignment.ts:63
excluded: {
  step: DerivedGoldLostStep;
  reason: GoldLostExclusion;
}
[];
```

The **SPEC-0049 orphan trap** this discipline exists to avoid, quoted in the file's own header: "82,306 orphans against a real 11" — counting unmatched entries over the WHOLE stream instead of the filtered population. A gold-source decomposition function must, on this precedent: never throw, never divide (`coveragePair.ts`'s rule, below), and name every excluded row's reason rather than silently dropping it.

**Reconciliation target, per the Addendum's own closing of Open Question 2:** the sources sum to `m_iTotalEarnedGold` **on the same `m_vecDataTeam` array, same second** — an exact identity check, NOT a cross-check against «Табло»'s `networth`/`goldPerMinute` (those are a different quantity: current net worth subtracts spent gold and adds item sell-back value, which this phase does not bank). A weaker `goldPerMinute * durationMinutes` order-of-magnitude check against «Табло» is a SEPARATE, secondary signal, never the acceptance criterion.

**Test convention, verbatim from the sibling test file:**

```typescript
// packages/core/src/domain/goldLostAlignment.test.ts:1-49
import { describe, expect, it } from "vitest";
import { GOLD_LOST_WINDOW_SECONDS, goldLostBy, pairGoldLostSteps } from "./goldLostAlignment";
import type { DerivedGoldLostStep, DerivedHeroDeath } from "./replayDerived";

const step = (partial: Partial<DerivedGoldLostStep> & { timeSeconds: number }): DerivedGoldLostStep => ({
  slot: 0, heroId: 8, clockSeconds: Math.floor(partial.timeSeconds), from: 0, to: 100, ...partial,
});
const death = (timeSeconds: number, victimHeroId = 8): DerivedHeroDeath => ({ ... });

describe("pairGoldLostSteps", () => {
  it("pairs a step with the death it lands on", () => { ... });
  it("refuses a step outside the window, and takes it at a wider one", () => { ... });
  ...
});
```

Test-file convention: **co-located, `<module>.test.ts` beside `<module>.ts`**, small builder helpers (`step()`, `death()`) that only override what the test cares about, and each `it()` name states the pinned rule under test rather than describing the mechanism.

---

### `packages/core/src/analysis/<stateAtSecond>.ts` (Task 1 — the per-second state JOIN)

**Analog: a composite of three files, all read in full this session.** No single existing file does what Task 1 needs, but the pieces to assemble from are each an exact match for their part.

1. **The JOIN-over-multiple-streams shape:** `packages/core/src/analysis/episodeReconstruction.ts` (80 lines read). It imports `lastKnownAt`/`normalizeMapCoord` from `./positions`, defines its own domain interfaces (`ReconstructionTrack`, `ReconstructionSample`), and states an explicit **honesty rule** in its header: "The builder asserts nothing — no verdict, no vision claim ever." Task 1's state function should carry the same discipline — it reports what the banked streams say at a second, nothing more.
2. **The window control (criterion 3's «між 12:00 і 18:00»):** `packages/core/src/analysis/matchWindow.ts`, `clipSpanToWindow`/`MatchWindow`/`timeInWindow` — already the shipped Phase 7.1 control, reused not reimplemented:
   ```typescript
   // packages/core/src/analysis/matchWindow.ts:22-25, 120-125
   export interface MatchWindow {
     fromSeconds: number;
     toSeconds: number;
   }
   export function timeInWindow(
     timeSeconds: number,
     window: MatchWindow,
   ): boolean {
     return (
       timeSeconds >= window.fromSeconds && timeSeconds <= window.toSeconds
     );
   }
   ```
3. **The absence/D-15 convention** for a per-player row: `packages/core/src/analysis/matchRecord.ts` (`MatchRecordRow`, lines 18-73) — every optional field is `field?: T`, **never `0` standing in for absent**, with a doc comment naming the exact source of the field. Task 1's per-second-per-player row should carry the same `?:` discipline for D-09's "never observed" case, and a defined-but-absent (never `?:` — actually present but valued as "dead") case for D-09's "dead" cause.

**The three-cause absence ladder (D-09) has an EXISTING worked analog in `episodeFacts.ts`**, not a fresh design:

```typescript
// apps/api/src/corpus/episodeFacts.ts:486-502 (resourceFactor — "dead"/"never observed" both collapse to undefined here, which D-09 explicitly says is NOT enough for Task 1's own ladder — Task 1 must distinguish them, this function does not)
function resourceFactor(
  rows: readonly DerivedResourceSample[] | undefined,
  at: number,
): EpisodeResourceFactor | undefined {
  if (rows === undefined) return undefined;
  const row = lastRowAtOrBefore(rows, at);
  if (row === undefined) return undefined;
  if (row.maxHealth <= 0 || row.maxMana <= 0) return undefined;
  const fraction = (value: number, max: number): number =>
    Math.min(1, Math.max(0, value / max));
  return {
    healthFraction: fraction(row.health, row.maxHealth),
    manaFraction: fraction(row.mana, row.maxMana),
  };
}
```

This is the closest existing point-lookup-into-a-verdict pattern, and its own comment (episodeFacts.ts:475-485) draws exactly the "stream absent ⇒ absent" vs "stream present but no FRESH row ⇒ also absent" distinction D-09 needs, though it collapses "dead" and "between deltas" into one `undefined` — Task 1's ladder must NOT collapse those, so this function is the shape to extend, not to copy verbatim.

**Test location, by directory convention:** `packages/core/src/analysis/<stateAtSecond>.test.ts`, co-located — confirmed by directory listing (41 existing `*.test.ts` files sit directly beside their module in `packages/core/src/analysis/`, e.g. `matchRecord.test.ts`, `episodeReconstruction.test.ts`, `matchWindow.test.ts`).

---

### D-10: the point-lookup helper relocation — three homes, verified this session

**Two implementations exist today, confirmed by grep across `apps/`:**

1. **`apps/api/src/corpus/disableCrowd.ts:74-97`** — generic, binary-searched, `maxAgeSeconds` optional parameter:

```typescript
export const SAMPLE_MAX_AGE_SECONDS = 1;
export function lastRowAtOrBefore<T extends { timeSeconds: number }>(
  rows: readonly T[] | undefined,
  at: number,
  maxAgeSeconds = SAMPLE_MAX_AGE_SECONDS,
): T | undefined {
  if (rows === undefined || rows.length === 0) return undefined;
  let low = 0;
  let high = rows.length - 1;
  let found: T | undefined;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const row = rows[mid]!;
    if (row.timeSeconds <= at) {
      found = row;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (found === undefined || at - found.timeSeconds > maxAgeSeconds)
    return undefined;
  return found;
}
```

Its own comment (lines 67-72) already anticipates exactly this relocation: "Generic over the row because Phase 1.1 added two more streams on the SAME cadence... `SAMPLE_MAX_AGE_SECONDS` is a property of the parser's emission period, not of positions."

2. **`packages/core/src/analysis/positions.ts:32-45`** — `lastKnownAt`, position-typed, **linear backward scan** (not binary search):

```typescript
export function lastKnownAt(
  positions: readonly PositionSample[] | undefined,
  timeSeconds: number,
): { x: number; y: number } | undefined {
  if (positions === undefined || positions.length === 0) return undefined;
  for (let i = positions.length - 1; i >= 0; i -= 1) {
    const sample = positions[i]!;
    if (sample.timeSeconds <= timeSeconds) return { x: sample.x, y: sample.y };
  }
  return undefined;
}
```

**Every caller of `lastRowAtOrBefore`, grepped this session across `apps/`:**

```
apps/api/src/corpus/disableCrowd.ts:74   (definition)
apps/api/src/corpus/disableCrowd.ts:109  (freshSampleAt, calls it)
apps/api/src/corpus/episodeFacts.ts:44   (import)
apps/api/src/corpus/episodeFacts.ts:491  (resourceFactor)
apps/api/src/corpus/episodeFacts.ts:539  (availabilityFactor)
apps/api/src/corpus/episodeFacts.ts:974  (a comment referencing its binary-search assumption)
```

**No file outside `apps/api/src/corpus/` imports it.** `disableCrowd.ts` itself has no other exports that pull an `apps/api`-only dependency into the function's own body (the function reads only its own generic type parameter — no import inside the function). **This clears the D-10 check named in the Addendum:** the relocation has no `apps/api`-only dependency to peel out first. The move is: `lastRowAtOrBefore` (and `SAMPLE_MAX_AGE_SECONDS`) become a `packages/core/src/analysis/` export (naming and exact module — Claude's Discretion); `disableCrowd.ts` re-imports it instead of defining it (its own `freshSampleAt`/`livingSampleAt` call sites at lines 109, 140 keep working unchanged); `positions.ts`'s `lastKnownAt` becomes a thin wrapper that calls the relocated generic and narrows the return to `{x, y}`, replacing its own linear scan with the (faster) binary search — this is a behavior-preserving optimisation, not a semantics change, since both scans read the same ascending-by-`timeSeconds` contract.

**No test currently asserts the function's file location** — neither `disableCrowd.ts`'s own test file nor `episodeFacts.ts`'s imports it by a path string that would need updating beyond the import line itself; a grep for `from "../corpus/disableCrowd"` / `from "./disableCrowd"` is the exact check to re-run once file paths are chosen.

---

### `apps/api/src/routes/goldLedger.ts` (or similarly named — criterion 3's sentence)

**Analog:** `apps/api/src/routes/damage.ts` — full file read this session (61 lines), itself following `effects.ts`'s shape per its own comment.

```typescript
// apps/api/src/routes/damage.ts, full file
import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";
import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchDamage } from "../services/damageService";
import { matchWindowFrom, matchWindowQuerySchema } from "./matchWindowQuery";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

export function registerDamageRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/damage",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      const query = parseOr400(matchWindowQuerySchema, request.query, reply);
      if (query === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchDamage(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
        matchWindowFrom(query),
      );
    },
  );
}
```

**Order matters and is stated in the file's own comment:** query is parsed BEFORE the account assertion, so a malformed request is refused before any auth-dependent work runs. **`matchWindowQuerySchema` + `matchWindowFrom`** (`apps/api/src/routes/matchWindowQuery.ts`, full file read) is the ONE shared `from`/`to` contract — bounded `[-600, 14400]`, `.refine()`'d against `from > to`, and **an untouched slider (`from`/`to` both absent) must produce `undefined`**, never the match's own full bounds — this is stated as load-bearing in the file's own comment (lines 64-71) because it is what keeps an unwindowed request's cache key identical to before windowing existed.

---

### `apps/api/src/services/goldLedgerService.ts` (or similarly named)

**Analog:** `apps/api/src/services/damageService.ts` (70 lines read).

```typescript
// apps/api/src/services/damageService.ts:1-31 (imports + coverage type)
import {
  heroName,
  defaultMatchWindow,
  summariseDamageMatrix,
  summariseMatchDamage,
  timeInWindow,
  type DamageMatrix,
  type HeroDamageSummary,
  type UnattributedDamage,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";

export type DamageCoverage =
  "ok" | "no-match" | "no-parse" | "no-damage-stream";
```

**The "hard contract" the file's own comment states:** ZERO vendor calls — match comes from the Postgres cache, the stream from `match_replay_derived`, and absence of either is a typed `coverage` enum value (`"no-match" | "no-parse" | "no-damage-stream"`), never a fetch and never a thrown error surfacing as a 500. A gold-ledger service follows the identical contract: `no-match` / `no-parse` / `no-gold-ledger-stream` (or equivalent), reusing `readParsedReplay` and `defaultMatchWindow`/`timeInWindow` from `@dotacoach/core` for the window-default-fill behavior the file's own comment describes: "A HALF-given window fills its missing side from `defaultMatchWindow`... rather than an unbounded infinity."

## Shared Patterns

### Zero-vendor-call, cache+derived-stream read contract

**Source:** `apps/api/src/services/damageService.ts` (comment lines 17-27)
**Apply to:** the new gold-ledger service and any route/service touching Task 1's state function.
Every match-detail service in this codebase reads the vendor cache for `Match` and `match_replay_derived` for the parsed streams — never a live vendor fetch — and returns a typed `coverage` enum rather than throwing when either is missing.

### Per-stream column selection, never composed

**Source:** `apps/api/src/db/derivedPayload.ts:78-80` (`derivedStreamColumn`), comment 158-167 (the OOM incident)
**Apply to:** every new read path this phase adds — the Go/contract/schema/manifest work is free to widen the payload, but any TypeScript code that SELECTs must take `derivedStreamColumn(key)` per stream, never `derivedPayload()` composed.

### Absent ⇒ omit, never invent; no `omitempty` on the Go side

**Source:** `services/replay-parser/internal/parse/goldlost.go` (`GoldLostStep` comment, 38-56) and `resources.go` (`ResourceSample` comment, 22-31) — the SAME rule stated independently in two structs.
**Apply to:** every new Go struct field this phase adds, and its zod counterpart (`.optional()` for pre-existing-version rows, never a bound that would delete a legitimate zero/negative reading).

### `matchWindowQuerySchema` / `matchWindowFrom` — the one pinned window band

**Source:** `apps/api/src/routes/matchWindowQuery.ts`, consumed identically by `healing.ts`, `damage.ts`, `effects.ts`.
**Apply to:** the new route for criterion 3's sentence — reuse this schema directly rather than defining a fourth `from`/`to` parser, per the file's own stated reason: "the tab underneath [the slider] must not change what that slider accepts."

### `pairGoldLostSteps`-shaped total accounting (pure, never throws, every input in exactly one named bucket)

**Source:** `packages/core/src/domain/goldLostAlignment.ts`
**Apply to:** the gold-ledger decomposition module (Task 2) and any Task-1 state-function logic that must classify a row into one of D-09's three absence causes — the same "no silent drops, name every exclusion" discipline.

### `coveragePair.ts` — no division, ever

**Source:** `packages/core/src/analysis/coveragePair.ts` (full file, 55 lines)
**Apply to:** any availability-ladder reporting this phase produces (D-09's "how the availability line is reported per match"). `CoveragePairInput`/`CoveragePair` are `{stream, banked, bankedAny, population}` — two numerator readings over one denominator, never a computed percentage. `formatCoveragePair` (`streamManifest.ts:259-266`) is the one place a percentage-free English sentence is built from this shape; a Ukrainian renderer for this phase's availability line should read the SAME structured pair, per that file's own comment: "neither caller may compute a SECOND set of numbers."

## No Analog Found

None. Every file this phase is expected to touch (per CONTEXT.md's canonical_refs and RESEARCH.md's Recommended Project Structure) has a same-file or same-directory analog already read this session. The two files without a settled NAME yet (the new `packages/core/src/analysis/<stateAtSecond>.ts` module and the new `packages/core/src/domain/<goldLedger>.ts` module) are Claude's Discretion on naming only — their pattern is fully specified above.

## Metadata

**Analog search scope:** `services/replay-parser/internal/parse/`, `services/replay-parser/contract.json` + its two contract tests, `apps/api/src/db/` (schema.ts, derivedPayload.ts), `apps/api/src/corpus/` (readDerivedPlayback.ts, streamManifest.ts, disableCrowd.ts, episodeFacts.ts, resourceSampleHasNoConsumer.test.ts, parserContract.test.ts), `apps/api/src/routes/` (damage.ts, matchWindowQuery.ts), `apps/api/src/services/` (damageService.ts), `packages/core/src/analysis/` (matchWindow.ts, coveragePair.ts, matchRecord.ts, episodeReconstruction.ts, positions.ts, full directory listing for test-file convention), `packages/core/src/domain/` (goldLostAlignment.ts + its test), `apps/api/drizzle/` (latest migration).
**Files scanned:** 24 read in full or targeted-section, plus 4 grep sweeps and 2 directory listings.
**Pattern extraction date:** 2026-09-11

---

_Phase: 9-Реконструкція стану + економічна книга_
