---
phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03
plan: 01
subsystem: api
tags:
  [postgres, jsonb, drizzle, replay-analysis, coverage-measurement, threshold]

# Dependency graph
requires: []
provides:
  - "apps/api/src/scripts/matchRecordLedger.ts — the D-01 measurement script (0 vendor calls, batched narrow-SQL reads, never the composed match_replay_derived payload)"
  - "docs/generated/match-record-ledger.json — 44 field rows across three families (vendor-cache floor, matchMetadataPlayers, D-04 stream keys), measured against the founder's 1,667-match cohort"
  - "BUILD_THRESHOLD = 0.50 with both measured fire rates (44 of 44 at 0.50, 42 of 44 at the rejected 0.90) committed in the code, in git-order-verified commits (bar before number)"
  - "isThresholdGoverned(source) — the canonical predicate future plans call to know BUILD_THRESHOLD does not apply to Family-3 stream fields"
  - "scanLivePins/specsWithLivePins — the ledger's pin column is computed from the live *HasNoConsumer.test.ts gates, never a hand-written list"
  - "Two founder rulings recorded in STATE.md: the gold-lost pin retired (goldLostHasNoConsumer.test.ts deleted); D-11 amended — the second curve is LEVEL (from levelUpTimes), not XP"
affects: [07-03, 07-05, 07-07, 07-04]

# Actuals (#2632) — pairs with the plan's estimate to calibrate future estimates.
actuals:
  tokens: 16856
  tasks: 3
  commits: 8

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Batch large DB reads by IN(...) slices, not one giant query — 100/batch for vendor-cache raw payloads, 20/batch for the much heavier per-stream jsonb columns (itemStates alone ~44MB/row)"
    - "A generated journal's derived columns (like `pin`) are computed from the live source of truth at measurement time, never hand-copied into a spec list"
    - "A calibrated threshold's scope is stated explicitly (isThresholdGoverned) rather than assumed to cover every field family a ledger enumerates"

key-files:
  created:
    - apps/api/src/scripts/matchRecordLedger.ts
    - apps/api/src/scripts/matchRecordLedger.test.ts
    - docs/generated/match-record-ledger.json
  modified:
    - apps/api/package.json
    - package.json
    - .planning/STATE.md
    - .planning/WINDOWS.md

key-decisions:
  - "D-02's BUILD_THRESHOLD = 0.50 (category-3 calibrated threshold), committed in git BEFORE the measurement it judges; 0.90 rejected — measured fire rates 44 of 44 vs 42 of 44 on the founder's own 1,667-match cohort"
  - "Founder ruling (2026-09-04): BUILD_THRESHOLD governs vendor-cache and matchMetadataPlayers fields only — a Family-3 stream field's fill rate measures OUR attribution quality, not the field's own worth, and must never be threshold-cut"
  - "Founder ruling (2026-09-04): the ledger's pin column is computed live from *HasNoConsumer.test.ts files, never hardcoded — the original 2-item list silently under-reported four real pins (buybacks, abilityCasts, itemStates, playerStats)"
  - "Founder ruling, Question 1 (A): retire the gold-lost pin only — its alignment half is validated (SPEC-0067, swap-proven); the other half (a bracket comparison) is not needed this phase (D-17: bare numbers only). resourceSamples and the four newly-discovered class-2 pins stand, untouched"
  - "Founder ruling, Question 2 (X): D-11's second curve is LEVEL (from levelUpTimes, a named pure step function), not XP — DerivedMatchMetadataPlayer carries no graphXp, and the only per-second XP sits behind the still-pinned resourceSamples stream"

patterns-established:
  - "Pin computation: scan every apps/api/src/corpus/*HasNoConsumer.test.ts, extract payloadKey (multi-stream STREAMS array) or PAYLOAD_KEY (single-stream constant), map to the pinning file's path — future plans call this rather than re-deriving pin status from memory"

requirements-completed: []

coverage:
  - id: D1
    description: "The ledger script measures per-field fill rate (as pairs, never ratios) across three provenances — vendor-cache, matchMetadataPlayers, and D-04's named streams — with floor and pin flags, unit-testable without a database"
    verification:
      - kind: unit
        ref: "apps/api/src/scripts/matchRecordLedger.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "BUILD_THRESHOLD (0.50) committed to git strictly before the measurement it judges; docs/generated/match-record-ledger.json measured against the founder's 1,667-match cohort; both fire rates (44 of 44, 42 of 44) written back beside the constant in a commit that touches only that file"
    verification:
      - kind: other
        ref: "git log --oneline -4 -- apps/api/src/scripts/matchRecordLedger.ts docs/generated/match-record-ledger.json; git show --stat HEAD~2/HEAD -- docs/generated/match-record-ledger.json (both produce no output)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Founder rulings on the two D-04 pins and D-11's second curve, recorded in STATE.md with date, premise and outcome"
    verification: []
    human_judgment: true
    rationale: "A founder decision on an irreversible-ish action (retiring a published pin, amending a locked founder wording) is not something a test proves — it is recorded verbatim and the recording's completeness is what the plan's own acceptance criteria checks (string presence in STATE.md), not its correctness as a decision."
  - id: D4
    description: "Pin column computed live from *HasNoConsumer.test.ts gates instead of a hardcoded 2-item list (now correctly shows 5 pinned Family-3 fields); BUILD_THRESHOLD scoped off Family-3 via isThresholdGoverned"
    verification:
      - kind: unit
        ref: "apps/api/src/scripts/matchRecordLedger.test.ts (scanLivePins/specsWithLivePins/isThresholdGoverned suites)"
        status: pass
    human_judgment: false

duration: multi-session (resumed from a partial-execution state; this continuation session ~2h)
completed: 2026-09-04
status: complete
---

# Phase 7 Plan 1: Повний запис матчу — Record Ledger Summary

**Measures the per-field fill rate of every candidate «Табло» field on the founder's own 1,667-match cohort, commits a category-3 calibrated BUILD_THRESHOLD before the measurement exists, and — after the founder's Task 3 ruling — computes its own pin column from the live repo gates instead of a hand-written list.**

## Performance

- **Tasks:** 3 completed
- **Commits:** 8 task-related + 1 plan-metadata
- **Files touched:** 3 created, 4 modified (STATE.md, WINDOWS.md, both package.json files), 1 deleted

## Accomplishments

- `apps/api/src/scripts/matchRecordLedger.ts` measures 44 candidate «Табло» record fields across three provenances (vendor-cache parity floor, `matchMetadataPlayers`, D-04's eight named streams) against the founder's own banked matches — 0 vendor calls, batched narrow-SQL reads only, never the composed `match_replay_derived` payload.
- `BUILD_THRESHOLD = 0.50` committed to git strictly before any measurement existed (anti-gaming order, `1.5 D-17`'s precedent); the ledger measured next; both fire rates (44 of 44 at 0.50, 42 of 44 at the rejected 0.90) written back into the code beside the constant in a commit touching only that file.
- Founder ruling recorded: the gold-lost pin is retired (`goldLostHasNoConsumer.test.ts` deleted); D-11's second curve is LEVEL, not XP.
- A finding beyond the plan's own research corrected the plan's own recommendation: `playerStats` — the plan's proposed unpinned substitute — is in fact pinned, alongside `buybacks`, `abilityCasts` and `itemStates`. The founder's follow-up measurement traced the underlying `AttackerHeroID` unattributed rate (64.5%) to a resolver gap, not game silence, and ruled `BUILD_THRESHOLD` out of scope for Family-3 stream fields entirely.
- The ledger's `pin` column is now **computed** from the live `*HasNoConsumer.test.ts` gates (`scanLivePins`/`specsWithLivePins`), never a hand-written list — closing the exact defect the founder's measurement exposed.

## Task Commits

Each task was committed atomically (Task 2 and Task 3 each span multiple commits by design — see Deviations):

1. **Task 1: The ledger script** — `911e69d` (feat)
2. **Task 2: Commit D-02's threshold, measure, write fire rates back:**
   - `e6d1643` (feat) — `BUILD_THRESHOLD` committed alone, before any measurement
   - `dec441e` (fix) — deviation: batch the vendor-cache/stream-family reads to avoid OOM (see Deviations)
   - `ba16393` (docs) — the ledger measurement, committed alone
   - `125e000` (docs) — the measured fire rates written back beside `BUILD_THRESHOLD`
3. **Task 3: The founder's ruling on the two live pins and D-11:**
   - `03badd8` (fix) — the gold-lost pin retired (Question 1 = A)
   - `1a9a40b` (fix) — deviation: pin column computed live; `BUILD_THRESHOLD` scoped off Family-3 (two further founder rulings)
   - `cc9465b` (docs) — the ledger re-measured with the corrected pin computation

**Plan metadata:** (this commit, immediately following) — `docs(07-01): complete Record Ledger plan`

_Note: Task 2 and Task 3 each carry more commits than a typical `type="auto"` task because they were designed (Task 2) or discovered mid-execution (Task 3) to require a strict git-order anti-gaming discipline — a bar/ruling committed before the number it judges, in its own commit._

## Files Created/Modified

- `apps/api/src/scripts/matchRecordLedger.ts` — the measurement script; `BUILD_THRESHOLD`, `isThresholdGoverned`, `scanLivePins`, `specsWithLivePins`, `FIELD_SPECS`, `buildLedgerRow`, `countPresence`
- `apps/api/src/scripts/matchRecordLedger.test.ts` — 15 unit tests (row-shaping, live-pin-scan fixtures + real-corpus integration check, spec-merge, threshold-scope predicate)
- `docs/generated/match-record-ledger.json` — the generated journal, 44 field rows, regenerated twice (once per measurement, once after the pin/threshold fix)
- `apps/api/package.json`, `package.json` — `record:ledger` script registered
- `apps/api/src/corpus/goldLostHasNoConsumer.test.ts` — **deleted** (Question 1 ruling)
- `.planning/STATE.md` — both founder rulings + the "carry forward, not mine" notes recorded under Decisions
- `.planning/WINDOWS.md` — two deviation entries (ids 21, 22): the attribution-resolver gap and `DerivedPlayerStatsEvent`'s false doc comment, both carried forward to 07-04

## Decisions Made

See `key-decisions` in the frontmatter for the five load-bearing decisions. In prose:

D-02's threshold (0.50, rejecting the repo's habitual 0.90) was committed before any number existed, then measured, then the two fire rates were written back — the anti-gaming git-order discipline `1.5 D-17` established. The founder then ruled twice more on this same artifact: `BUILD_THRESHOLD` does not govern Family-3 stream fields (their fill rate measures attribution quality, not field worth — settled by his own `replay-analyst` measurement of the `AttackerHeroID` resolver gap), and the ledger's `pin` column must be computed from the live gates rather than hand-copied. Both are implemented. On Task 3's original two questions: the gold-lost pin is retired (its alignment premise is discharged; the remaining half — a bracket comparison — this phase doesn't need); D-11's second curve ships as LEVEL, not XP, with the wording amendment recorded so the departure from the founder's own locked phrasing travels with its reason.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `measureVendorCache`/`measureStreamFamily` OOM'd against the real 1,667-match cohort**

- **Found during:** Task 2, first live run of `pnpm record:ledger`
- **Issue:** The code I found on resume (written by a previous, interrupted executor) pulled every match's full vendor-cache `raw` payload — and every Family-3 stream column, including `itemStates` at ~44MB/row — into Node in one unbatched `IN (...)` query. This is exactly the OOM class the file's own module comment already warned about for `match_replay_derived` (`report:candidates`, `probe:attribution`), just untested against the live corpus size. Crashed with a Node heap OOM at ~3.6GB.
- **Fix:** Batched both functions (100 matches/batch for vendor-cache, 20/batch for the heavier stream columns), following `reportCandidates.ts`'s established per-match query discipline. Each batch's rows fall out of scope before the next fetch.
- **Files modified:** `apps/api/src/scripts/matchRecordLedger.ts`
- **Verification:** Typecheck, lint, all 8 (then 15) unit tests green; the script completed end-to-end against the real 1,667-match cohort with no crash.
- **Committed in:** `dec441e`

**2. [Rule 4 - Architectural, founder-ruled] `playerStats` is pinned; `BUILD_THRESHOLD` does not govern Family-3**

- **Found during:** Task 3, while implementing Task 1/2 (the plan's own `<read_first>` for `resourceSampleHasNoConsumer.test.ts` was capped at 45 lines, which is exactly where that file stops naming two streams and starts naming eleven more it also pins)
- **Issue:** The plan's recommended option (C) for Question 1 — "use the unpinned third source, `playerStats`" — was factually wrong: `playerStats` is pinned by the same file as `resourceSamples`, alongside `buybacks` and `itemStates`. This is an architectural-scope discovery, so I stopped at the checkpoint and surfaced it rather than deciding unilaterally.
- **Resolution:** Founder verified the finding independently (a live `describe.each` over 14 streams with an anti-vacuity assertion), then measured the underlying cause: `AttackerHeroID`'s 64.5% unattributed rate is a resolver gap (`attacker_name` routinely holds an ability/item/modifier name the resolver never checks against), not game silence — 17 of 18 checkable "silent" players had real activity per `match_metadata_players` independently. Ruled: `BUILD_THRESHOLD` must never cut a Family-3 field, and the pin column must be computed live rather than hardcoded.
- **Files modified:** `apps/api/src/scripts/matchRecordLedger.ts`, `apps/api/src/scripts/matchRecordLedger.test.ts`, `docs/generated/match-record-ledger.json`
- **Verification:** 15/15 unit tests green (including new `scanLivePins`/`specsWithLivePins`/`isThresholdGoverned` suites); ledger regenerated, now correctly shows 5 pinned Family-3 fields (`abilityCasts`, `buybacks`, `itemStates`, `playerStats`, `resourceSamples`).
- **Committed in:** `1a9a40b` (code), `cc9465b` (regenerated data)

---

**Total deviations:** 2 (1 auto-fixed bug, 1 architectural finding resolved by founder ruling).
**Impact on plan:** Both were necessary for correctness — the OOM fix let Task 2 complete at all; the pin/threshold correction fixed a genuine misinformation risk in the artifact plans 05 and 07 are named to cut against (`key_links` in this plan's own frontmatter).

## Issues Encountered

None beyond the two deviations above, both resolved within this plan.

## Carried Forward (NOT implemented in this plan — recorded in STATE.md and WINDOWS.md for a later plan)

- **07-04**: implement the attribution-resolver fix — read `damageSource`/`targetSource` as fallbacks for hero attribution, a pure function over already-banked data (1,719 of 3,110 unattributed rows, 55.3%, already carry an `npc_dota_hero_*` string on one of these two fields). No re-parse, no vendor calls.
- **07-04**: correct `DerivedPlayerStatsEvent`'s doc comment (`packages/core/src/domain/replayDerived.ts:939`) — "every field set on every entry" is measurably false (65.8% of rows lack `attackerHeroId` on 10 real matches).
- **Open question, not a claim**: whether `match_metadata_players.stunDuration` (Valve's own per-hero total) can referee the modifier-derived `stun_duration` tie Criterion 5 currently assumes has none. Unmeasured — recorded as a question in STATE.md.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

Plans 07-03, 07-05 and 07-07 can now decide BUILD-or-not for every above-parity column by reading one committed file (`docs/generated/match-record-ledger.json`), calling `isThresholdGoverned` to know whether `BUILD_THRESHOLD` applies, and reading the live-computed `pin` column to know which sources are actually reachable from a route/service — without re-deriving any of it. 07-05 has an unambiguous instruction for both Task 3 rulings (gold-lost renders as a bare number; the second curve is LEVEL, labelled «рівень», never «XP»). 07-04 inherits two carried-forward fixes (above) as part of its own scope, not this plan's.

No blockers for 07-02 (already running in the same wave per this plan's own objective — it does not gate on this plan).

---

## Self-Check: PASSED

- All created/modified files confirmed present on disk (`matchRecordLedger.ts`, `matchRecordLedger.test.ts`, `docs/generated/match-record-ledger.json`, `.planning/STATE.md`, `.planning/WINDOWS.md`); `goldLostHasNoConsumer.test.ts` confirmed deleted.
- All 8 task commit hashes (`911e69d`, `e6d1643`, `dec441e`, `ba16393`, `125e000`, `03badd8`, `1a9a40b`, `cc9465b`) confirmed present in `git log --oneline --all`.
- Frontmatter YAML parses cleanly (17 top-level keys, 4 coverage entries).
- Task 3's own automated check re-run: `.planning/STATE.md` contains both `goldLostHasNoConsumer` and `D-11` — PASS.
- `pnpm lint` (12/12 tasks) and the full `apps/api` test suite (107 files, 1371 tests) both green as of the last commit in this plan.

_Phase: 07-povniy-zapis-matchu-viha-baza-2026-09-03_
_Completed: 2026-09-04_
