# Phase 9: Реконструкція стану + економічна книга - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-09-11
**Phase:** 9-Реконструкція стану + економічна книга
**Areas discussed:** Phase shape (whole vs split), What to bank while replays live, The pin blocking the substrate, Where the state lives, Degradation ladder, The sentence that names the phase

---

## Phase shape — the question the discussion was obliged to put

Phase 9 held two halves under two different rules: extraction+computation
(aligned with the 2026-09-11 orientation ruling) and a counterfactual route
planner (rubbing against the 2026-09-10 «зараз треба тільки факти і статистика»).

| Option                       | Description                                                                                                              | Selected |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------- |
| 9A/9B, both committed        | 9A = substrate + gold ledger as FACTS; 9B = the planner as its own phase, planned once its camp/wave source exists       | ✓        |
| Phase 9 whole                | Substrate and planner in one phase as the roadmap had it; criterion 2 would be planned without a source for camp timings |          |
| 9 = facts, planner → horizon | The counterfactual leaves «Судження» for a horizon with a Verify, like the lesson layer of 2026-09-10                    |          |

**User's choice:** 9A/9B, both committed.
**Notes:** The recommendation given was the split, on the ground that the
planner's criterion 2 is unverifiable at plan time — the committed datafeed
carries zero camps and zero waves — so committing it as one phase means
planning one gate blind. The third option was argued AGAINST in the same
breath: parking the planner would misread the 2026-09-10 ruling, which parked a
presentation with no code behind it, not the code. The planner is the very
mechanism that would discharge the lesson horizon's Premise.

---

## Which areas to discuss

All four offered areas were selected: what to bank while replays live, the pin
blocking the substrate, the form of the state, the degradation ladder.

---

## What to bank now, while the replays are alive

| Option                                            | Description                                                                                       | Selected |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------- |
| Ledger + planner inputs, scope cut by measurement | Both sets in one pass; the first plan measures row size and parse time and says what does not fit | ✓        |
| Ledger only                                       | ~36 gold keys and nothing else; 9.1 makes its own pass over whatever replays remain reachable     |          |
| Ledger + exposure only                            | Vision ranges and respawn, no speeds or damage                                                    |          |

**User's choice:** Ledger + planner inputs, scope cut by measurement.
**Notes:** The deciding fact is the clock, not the appetite — replays die in
under 57 days (ADR-0013) and a skipped window is corpus lost permanently.

### Corpus

| Option                                        | Description                                                             | Selected |
| --------------------------------------------- | ----------------------------------------------------------------------- | -------- |
| All `.dem` on disk via `replay:reparse-local` | Zero vendor calls, the Phase 1.4 door                                   | ✓        |
| One match first (`8978267656`)                | Measure on one, then decide about the corpus                            |          |
| Acquire fresh replays first                   | Bigger corpus, spends vendor budget, adds a step before the measurement |          |

**User's choice:** All `.dem` on disk.
**Notes:** The count of `.dem` currently on disk was asked for and not given —
this session could not read `data/` (Bash permission denied, Glob does not see
it). Recorded as an open number in CONTEXT D-05 with the command that answers it.

### Cadence

| Option                                     | Description                                                                    | Selected |
| ------------------------------------------ | ------------------------------------------------------------------------------ | -------- |
| Deltas — value plus the tick it changed on | Precedent `itemStateDelta`; any second recoverable without loss                | ✓        |
| Per second, like `resourceSample`          | Flat rows, simplest JOIN, ~24 000 rows per match per set on top of what exists |          |
| Per minute                                 | Cheapest; makes «між 12:00 і 18:00» coarse and contradicts criterion 1         |          |

**User's choice:** Deltas.

---

## The pin blocking the substrate

`apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` forbids any consumer
of the per-second entity streams. Its justification cites 64.8% — the same
number `.claude/rules/analysis-quality.md` names as the canonical pooling
defect. Last touched 2026-09-04, a day after that ruling.

| Option                            | Description                                                                                         | Selected |
| --------------------------------- | --------------------------------------------------------------------------------------------------- | -------- |
| Rewrite into condition + fallback | Test survives; asserts per-match availability instead of a global prohibition                       | ✓        |
| Narrow it — mana stays closed     | health/level/xp/position open; `m_flMana` stays pinned until re-measured by anchor                  |          |
| Remove it entirely                | Substrate reads everything, coverage reported in the output; loses the gate that keeps reads honest |          |

**User's choice:** Rewrite into condition + fallback.

---

## Where the per-second state lives

| Option                                     | Description                                                                                    | Selected |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------- | -------- |
| Pure function in `packages/core`           | Composed at read time from banked streams; payload does not grow; testable without a database  | ✓        |
| Materialised in Postgres                   | Fast reads, but the path along which the derived payload grew 0.5 → 21 MB per row in two weeks |          |
| Hybrid — function plus a column-wise cache | Fast and safe, more moving parts                                                               |          |

**User's choice:** Pure function in `packages/core`.

---

## Degradation ladder

| Option                                     | Description                                                                                            | Selected |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ | -------- |
| Three causes, three answers                | dead = a DEFINED state; between deltas = carry forward; never observed = `unavailable` with its reason | ✓        |
| Carry forward everywhere, with an age mark | One rule for all; a dead hero would read as alive with stale health                                    |          |
| Absent = `unavailable`, no distinction     | Strictest and simplest; makes delta streams unreadable between two changes                             |          |

**User's choice:** Three causes, three answers.

---

## The sentence that names the phase

Roadmap rule 1: a phase is named by what the product can SAY, and "read stream
X" is not such a sentence. «Реконструкція стану» alone would have failed it.

| Option                                                | Description                                                                                           | Selected |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------- |
| Where the gold in a window came from, all ten players | «між 12:00 і 18:00 Doom узяв X золота: з лісу A, з лінії B, за вбивства C; Drow за те саме вікно — Y» |          |
| Where all ten were and what they had at any second    | The substrate as the sentence — honest, but closer to "we read a stream"                              |          |
| Both — state as criterion 1, gold as criterion 2      | Substrate stays criterion 1, but the PHASE is named and verified by the gold sentence                 | ✓        |

**User's choice:** Both.

---

## Claude's Discretion

- Stream shape for the new keys — whether they ride a new stream or widen an
  existing one. `positionSample` may not be widened (SPEC-0033's
  vendor-comparable shape); `resourceSample` has been widened once on stated
  grounds; the ledger is keyed by player and the hero properties by hero.
- Naming of the new domain types in `packages/core` and where the state
  function's module boundary falls.
- How the per-match availability line is reported.

## Deferred Ideas

- The economy planner → Phase 9.1 (committed, not parked).
- A named, patch-stamped source for camp and wave timings — belongs to 9.1's
  planning. Measured 2026-09-11: the committed datafeed has none.
- Phase 8 «Драфт і мета» is unplanned and stands before Phase 9 in «База».
  Surfaced; the ordering is the founder's call.
- Whether `m_flMana` earns a referee verdict — a separate measurement, split by
  anchor, belonging in `docs/generated/`.
