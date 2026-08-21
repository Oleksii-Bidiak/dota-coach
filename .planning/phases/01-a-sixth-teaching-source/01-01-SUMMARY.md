---
phase: 01-a-sixth-teaching-source
plan: 01
subsystem: corpus
tags:
  [
    postgres,
    jsonb,
    drizzle,
    jsonpath,
    coverage-probe,
    trade-outcome,
    replay-schema,
  ]

# Dependency graph
requires: []
provides:
  - "`pnpm probe:trade-outcome -- --coverage` — re-runnable, 0-vendor-call intersection probe over `corpusLabels`/`matches`/`matchReplayDerived`/`matchPlayback`/`matchEpisodeFacts`, bucketed present/absent/pre-stream per candidate stream"
  - "`apps/api/src/corpus/tradeOutcomeCoverage.ts` — pure summarizer (`bucketOfStream`, `summarizeTradeOutcomeCoverage`, `formatTradeOutcomeTable`, `CANDIDATE_STREAMS`), fixture-tested"
  - "`apps/api/src/corpus/jsonbArrayPresence.ts` — null-safe jsonb array-presence predicate, replacing a LAX-mode `jsonb_path_exists` bug that read JSON `null` as present"
  - "`01-BASELINE.md` — the phase's pre-change coaching-rate / mechanism-rate «before», commit-pinned and provenance-clean"
  - "`docs/ANALYSIS-ROUTES.md` refreshed: populations table dated 2026-08-21, a `trade-outcome` row (corrected), and the 18th route row (experience/levels/skill-build/talents/facets)"
  - "Founder verdict on Task 4: `write-the-bar` — Plan 02 is the next plan to run"
affects: [01-02, 01-03, 01-04, 01-05, 01-06, 01-07]

# Actuals (#2632)
actuals:
  tokens: 24236
  tasks: 4
  commits: 10

# Tech tracking
tech-stack:
  added: []
  patterns:
    - 'PostgreSQL LAX-mode `jsonb_path_exists` auto-wraps a scalar before an array accessor, so `''{"nw":null}'' , ''$.nw[0]''` returns TRUE — any array-presence predicate built on this operator must be paired with an explicit non-null check, not assumed correct from a `[]`/missing-key spot check alone.'
    - "A coverage figure is either `present`, `absent`, or `pre-stream`, never inferred — a stream needs its own `keyKnown`/version column before `absent` can be trusted, or matches that were parsed-but-empty silently hide inside `pre-stream`."

key-files:
  created:
    - apps/api/src/corpus/tradeOutcomeCoverage.ts
    - apps/api/src/corpus/tradeOutcomeCoverage.test.ts
    - apps/api/src/corpus/jsonbArrayPresence.ts
    - apps/api/src/corpus/jsonbArrayPresence.test.ts
    - apps/api/src/scripts/tradeOutcomeProbe.ts
    - .planning/phases/01-a-sixth-teaching-source/01-BASELINE.md
  modified:
    - apps/api/package.json
    - package.json
    - docs/ANALYSIS-ROUTES.md
    - apps/api/src/scripts/reportCandidates.ts

key-decisions:
  - "Founder verdict, verbatim: `write-the-bar`. Plan 02 runs next; Plans 03/04/05 (and 07 on the Option B fork) follow. Recorded nowhere as a condition or caveat — he gave the bare token and nothing else."
  - 'LAX-mode `jsonb_path_exists` null-as-present is a real defect, not a probe quirk: proven in isolation on this container (PostgreSQL 17.10) — `jsonb_path_exists(''{"nw":null}'',''$.nw[0]'')` → TRUE; `''{"nw":[]}''` and a missing key → FALSE. STRATZ writes JSON `null` (not `[]`) on shallow-fetched matches, so the original `killEvents`/`networthPerMinute` figures reported ~100% presence. Fixed and republished before the founder saw the number.'
  - "Orchestrator recommendation (NOT the founder's, see below): measure the bar on the `account:` cohort separately, and state the STRATZ deep-parse ceiling as a spec constraint, not a footnote."

patterns-established:
  - "A route that is a JOIN across stores gets its own 'Composite / join routes' sub-table in `docs/ANALYSIS-ROUTES.md`, distinct from single-store `open` rows."
  - "A superseded figure in `ANALYSIS-ROUTES.md` is struck through in place with a one-clause reason, never silently overwritten — so a reader following git blame still sees both numbers and why one replaced the other."

requirements-completed: [SOURCE-01]

coverage:
  - id: D1
    description: "End-to-end intersection probe (`probe:trade-outcome -- --coverage`) measuring per-stream present/absent/pre-stream buckets over the corpus, 0 vendor calls, byte-identical on re-run"
    requirement: "SOURCE-01"
    verification:
      - kind: unit
        ref: "apps/api/src/corpus/tradeOutcomeCoverage.test.ts"
        status: pass
      - kind: integration
        ref: "pnpm probe:trade-outcome -- --coverage"
        status: pass
    human_judgment: false
  - id: D2
    description: "LAX-mode jsonb_path_exists null-as-present defect found, proven in isolation, and fixed (jsonbArrayPresence.ts), with the corrected numbers republished into ANALYSIS-ROUTES.md"
    verification:
      - kind: unit
        ref: "apps/api/src/corpus/jsonbArrayPresence.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "01-BASELINE.md captures the pre-change coaching-rate / mechanism-rate, corpus and covered, by source, with commit sha and runtime"
    requirement: "SOURCE-01"
    verification:
      - kind: other
        ref: "pnpm report:candidates (28s, sha d00ed43, 0 vendor calls)"
        status: pass
    human_judgment: false
  - id: D4
    description: "docs/ANALYSIS-ROUTES.md populations table refreshed (2026-08-21), trade-outcome row added and corrected, 18th route (experience/levels/talents/facets) row added"
    verification:
      - kind: other
        ref: "pnpm docs:field-audit (exit 0)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Founder ruling on whether the measured intersection supports a pre-registered bar (write-the-bar) or is a coverage kill"
    requirement: "SOURCE-01"
    verification: []
    human_judgment: true
    rationale: "A `checkpoint:decision` gated `blocking-human` by design (D-13) — the whole phase's honesty rests on a human seeing the number before a threshold is chosen. Not auto-approvable even under auto mode."

duration: n/a (spans a full working session across three sub-agent runs)
completed: 2026-08-21
status: complete
---

# Phase 1 Plan 01: End-to-end intersection probe, a LAX-jsonpath defect caught and fixed, and the founder's verdict — Summary

**A trade-outcome coverage probe measured 702/3,170 (22.1%) matches with a death, an episode and an economic ingredient at once — after catching and fixing a PostgreSQL LAX-mode bug that had inflated the first pass to 1,126/3,170 (35.5%); the founder read the corrected number and answered `write-the-bar`.**

## Performance

- **Tasks:** 4/4 complete
- **Commits:** 10 (9 across Tasks 1–3 plus this task's SUMMARY commit)
- **Files modified/created:** 11 (see `key-files`)

## Accomplishments

- Built a re-runnable, 0-vendor-call coverage probe (`pnpm probe:trade-outcome -- --coverage`) joining `corpusLabels`, `matches`, `matchReplayDerived`, `matchPlayback` and `matchEpisodeFacts`, with a pure fixture-tested summarizer (`tradeOutcomeCoverage.ts`) and an I/O CLI (`tradeOutcomeProbe.ts`), following the `replayReach.ts` precedent.
- **Found and fixed a real defect before the founder saw a number.** `jsonb_path_exists` runs in PostgreSQL LAX mode, which auto-wraps a scalar before an array accessor, so a JSON `null` reads as _present_. Proven in isolation on this container (PostgreSQL 17.10): `jsonb_path_exists('{"nw":null}','$.nw[0]')` → TRUE; on `'{"nw":[]}'` and on a missing key → FALSE. STRATZ writes `null` (not `[]`) on shallow-fetched matches, so the original pass reported `killEvents`/`networthPerMinute` at effectively 100%. Fixed across `a212a08` (RED test proving the bug), `962bc9a` (null-safe predicate module `jsonbArrayPresence.ts`), `70a9051` (wired into the probe), `9ead328` (`ANALYSIS-ROUTES.md` and `01-RESEARCH.md` corrected). The original figures were published in `b42481e` and superseded in `9ead328` — struck through in place, not deleted, per the file's own caution for a row a reader might otherwise re-derive from git blame alone.
- Captured `01-BASELINE.md`, the phase's pre-change «before», from a working tree verified clean under `packages/core/src/analysis` at commit `d00ed43` (`git status --porcelain packages/core/src/analysis` printed nothing, checked twice). See that file for the full four-figure table and by-source breakdown — cited here by name, not restated.
- Refreshed `docs/ANALYSIS-ROUTES.md`: the populations table (dated 2026-08-21 where re-measured, explicitly marked stale where not), a new `trade-outcome` row under a new "Composite / join routes" sub-table, and the 18th route row for the experience/levels/skill-build/talents/facets layer (D-16), citing `docs/generated/replay-schema.json` field names only.
- Ran the checkpoint. The founder read the corrected intersection and answered `write-the-bar`, verbatim and unconditioned — recorded below as the bare token Plan 02's precondition and Plan 06's branch entry gate both match literally.

## Task Commits

Each task was committed atomically. Tasks 1–3 span multiple commits (TDD RED/GREEN, plus two deviation-driven fix commits and a doc correction commit):

1. **Task 1: End-to-end intersection probe**
   - `58feee3` test(01-01): add failing test for trade-outcome coverage summarizer
   - `13d37f3` feat(01-01): implement trade-outcome intersection coverage probe
2. **Task 2: Capture the pre-change metric baseline**
   - `d00ed43` fix(01-01): print the coaching-rate's own tier-3-covered figure (Rule 2/3 deviation — see Deviations)
   - `2176123` docs(01-01): capture the pre-change coaching/mechanism-rate baseline
3. **Task 3: Run the pass and refresh the route catalogue**
   - `b42481e` docs(01-01): refresh route catalogue with today's numbers and two new rows
   - `a212a08` test(01-01): add failing test proving the LAX jsonb_path_exists null-as-present bug (Rule 1 deviation — see Deviations)
   - `962bc9a` fix(01-01): count JSON null as absent in the jsonb array-presence predicate
   - `70a9051` fix(01-01): wire the null-safe presence predicates into the trade-outcome probe
   - `9ead328` docs(01-01): correct the trade-outcome row and Open Question 3's answer
4. **Task 4: Founder decision** — this commit (SUMMARY.md only; no code changed)

_Note: TDD tasks carried multiple commits (test → feat, and a second RED/fix cycle for the LAX-mode bug found during Task 3)._

## Files Created/Modified

- `apps/api/src/corpus/tradeOutcomeCoverage.ts` — pure summarizer: `bucketOfStream`, `summarizeTradeOutcomeCoverage`, `formatTradeOutcomeTable`, `CANDIDATE_STREAMS`
- `apps/api/src/corpus/tradeOutcomeCoverage.test.ts` — fixture tests for the summarizer
- `apps/api/src/corpus/jsonbArrayPresence.ts` — null-safe jsonb array-presence predicate (fixes the LAX-mode defect)
- `apps/api/src/corpus/jsonbArrayPresence.test.ts` — RED test proving the bug, then GREEN after the fix
- `apps/api/src/scripts/tradeOutcomeProbe.ts` — operator CLI, `--coverage`/`--cohort`/`--match`/`--json`
- `apps/api/package.json`, `package.json` — `probe:trade-outcome` script registration
- `apps/api/src/scripts/reportCandidates.ts` — added `coachingCovered` print line (deviation, see below)
- `docs/ANALYSIS-ROUTES.md` — populations table refreshed, `trade-outcome` row added and corrected, 18th route row added
- `.planning/phases/01-a-sixth-teaching-source/01-BASELINE.md` — pre-change baseline (see that file for the numbers)

## The corrected coverage table

The numbers below are the corrected ones (post `9ead328`), independently re-derived by the orchestrator with a different query against the same corpus; the two agreed exactly and were not reconciled to match.

| stream         | present | absent | pre-stream |    n |
| -------------- | ------: | -----: | ---------: | ---: |
| deaths         |    2420 |    750 |          0 | 3170 |
| episodes       |    1126 |     71 |       1973 | 3170 |
| killEvents     |    1979 |   1191 |          0 | 3170 |
| networthSeries |    1979 |   1191 |          0 | 3170 |
| laneReport     |    1980 |   1190 |          0 | 3170 |
| goldLostSteps  |      28 |      0 |       3142 | 3170 |

**Core join** (deaths ∩ episodes ∩ ≥1 economic ingredient): **702 / 3170 (22.1%)**. Without `goldLostSteps` as an ingredient: **685 (21.6%)** — `goldLostSteps` rescues 17 matches. Episode-bearing matches with zero economic content: **441**, of which **424** have nothing at all (the remaining 17 are the `goldLostSteps` rescues).

By cohort: **account 160/1,633 (9.8%)**, **public 542/1,237 (43.8%)**, **high-mmr 0/300**.

## Open Question 3 — answered, and answered against the earlier record

`01-RESEARCH.md` §A3 pre-registered this exact risk: does `networthSeries` presence sit inside or outside `laneReport`'s deep-parse population? The morning pass (`b42481e`) read them as unbounded by it — the opposite of true, an artifact of the LAX-mode bug. The corrected, direct-query answer: **`networthSeries` present without `laneReport` present = 0**. The economic series is a **strict subset** of STRATZ's deep-parse population (1979 ⊂ 1980).

**This is the binding constraint the trade-outcome route inherits**: its reach ceiling is STRATZ deep-parse coverage — a vendor dependency, and ADR-0023 is the project's staged exit from exactly that class of dependency. Recorded here plainly because it is a constraint Plan 02's spec inherits, not a footnote.

## Density is not the binding constraint

Within the covered population, `networthPerMinute` carries a median of 41 samples per player (min 15, p25 35, p75 48). Thresholds of ≥1 and ≥10 samples select the _same_ 685 matches. The binding constraint on the join's growth is per-player **PRESENCE** — the axis the original (buggy) probe measured wrongly — not sampling density.

## Floor vs wall, for the 1,973 "never attempted" (episodes pre-stream)

- **public 235** are all inside the <57-day replay window — a real floor, but costs an acquisition run.
- **account 1,438** are all outside the window (newest ~83 days) — a wall.
- **high-mmr 300** are 18–23 months old with zero derived rows and zero playback — a wall, and the reason that cohort contributes nothing to the denominator that can ever change.

## The `absent` column became measurable

Task 3's fix gave `episodes` its own `keyKnown`; **71** matches that were parsed and produced no episode row had been hiding inside `pre-stream` (reported as "we never looked") in the original pass. D-12b forbids conflating absent with pre-stream; that rule was unenforced until this fix landed.

## A finding the orchestrator measured separately — parser-version drift on our own bank

Bears on every future route built on our own parser output, not just this one. Of **1,178** matches our own parser has banked: `heroDeaths` on 1,110, `itemPurchases` on 637, `damage` on **204**, `goldLostSteps` on **28**. Versions in the bank: 473 `2026-08-08.hero-deaths`, 433 `2026-08-09.item-purchases`, 176 `2026-08-12.player-rank`, 68 unnamed, 28 `2026-08-15.gold-lost-to-death`.

**1,155 of the 1,178 are still inside the 57-day replay window, and 1,127 of those sit on an older parser version** — their replays are alive at Valve, but neither weekly door reaches them: `replay:reparse-local` only reaches `.dem` files still on disk, and `replay:acquire` skips any match that already has a derived row (the grep-pinned rule in CLAUDE.md). Also relevant: 504 matches are parsed by us but SHALLOW at STRATZ — we are the only source there — and only 18 of those carry `damage`, 17 `goldLostSteps`.

## Founder's verdict — Task 4

**Verbatim, and this is the whole of it:**

```
write-the-bar
```

No condition, caveat, or amendment was attached to this answer. He read the corrected intersection numbers (the table above), the account/public/high-mmr split, and the corrected Open Question 3 answer, and answered with the bare token. Plan 02 is the next plan to run.

## Orchestrator recommendation (mine, not the founder's — explicitly attributed)

The founder's answer was the two words above and nothing more. The following two points are the **orchestrator's own recommendation**, carried into Plan 02 as input, NOT a condition the founder attached to his verdict:

1. **Measure the bar on the `account:` cohort separately, not only corpus-wide.** 77.2% (542/702) of the core 702-match population is public games with no subject player — corrected here from an earlier 83.6% (941/1,126), a figure computed before the LAX-mode `jsonb_path_exists` fix superseded the 1,126-match pass it was measured against — and `reportCandidates.ts:331` resolves the subject as `steamAccountId === account`, running only on `account:` cohorts. A bar that passes on 702 but has only 160 matches behind the part that can reach an actual report would overstate what shipped.
2. **State the vendor ceiling as a spec constraint, not a footnote.** This route is bounded by STRATZ's deep-parse coverage (Open Question 3, above) — the spec should say so explicitly.

## Decisions Made

- Founder verdict `write-the-bar` (verbatim, unconditioned) → Plan 02 runs next.
- The LAX-mode `jsonb_path_exists` defect is real and was fixed before the founder saw a number, not after — the corrected figures are the ones the checkpoint presented.
- `01-BASELINE.md`'s figures are all sourced from a single `pnpm report:candidates` run at a verified pre-change commit; none copied from `.claude/rules/analysis-quality.md`'s dated history.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2/3 — Missing critical functionality / blocking] `reportCandidates.ts` never printed the coaching-rate's own tier-3-covered figure**

- **Found during:** Task 2 (baseline capture)
- **Issue:** The tool printed the coaching-rate corpus-wide and the mechanism-rate on both denominators, but never the coaching-rate's own tier-3-covered figure — one of the four figures Task 2's `must_haves` truth explicitly requires.
- **Fix:** Added `coachingCovered` (same `hasPlayback || hasParse` "covered" definition the mechanism line already uses) and a print line mirroring the mechanism line's shape, in `apps/api/src/scripts/reportCandidates.ts`.
- **Files modified:** `apps/api/src/scripts/reportCandidates.ts`
- **Verification:** `tsc --noEmit` and `eslint` both clean; no file under `packages/core/src/analysis` touched, so the pre-change guard for `01-BASELINE.md` still held.
- **Committed in:** `d00ed43`

**2. [Rule 1 — Bug] LAX-mode `jsonb_path_exists` null-as-present defect**

- **Found during:** Task 3 (route catalogue refresh) — the `killEvents`/`networthPerMinute` figures printed at effectively 100% presence looked implausible against `laneReport`'s 62.5%, which triggered isolation testing.
- **Issue:** `jsonb_path_exists` runs in PostgreSQL LAX mode, auto-wrapping a scalar before an array accessor: `jsonb_path_exists('{"nw":null}','$.nw[0]')` → TRUE. STRATZ writes JSON `null` (not `[]`) on shallow-fetched matches, so every match with a `null` field read as present.
- **Fix:** Added a RED test proving the bug in isolation, then a null-safe predicate module (`apps/api/src/corpus/jsonbArrayPresence.ts`), then wired it into `tradeOutcomeProbe.ts`, then corrected `docs/ANALYSIS-ROUTES.md` and `01-RESEARCH.md` with the honest numbers, struck-through superseded figures kept in place.
- **Files modified:** `apps/api/src/corpus/jsonbArrayPresence.ts`, `apps/api/src/corpus/jsonbArrayPresence.test.ts`, `apps/api/src/scripts/tradeOutcomeProbe.ts`, `docs/ANALYSIS-ROUTES.md`, `01-RESEARCH.md`
- **Verification:** `pnpm --filter @dotacoach/api exec vitest run src/corpus/jsonbArrayPresence.test.ts` green; `pnpm docs:field-audit` exits 0 (122 docs, 380 claims, 0 invented fields) after the correction — no new replay field name was introduced by it.
- **Committed in:** `a212a08` (RED), `962bc9a` (predicate fix), `70a9051` (wired in), `9ead328` (docs corrected)

---

**Total deviations:** 2 auto-fixed (1 missing-critical/blocking, 1 bug).
**Impact on plan:** Both were necessary for correctness. The second deviation is the more consequential one — it changed the number the founder's decision rests on, from 35.5% to 22.1% — and it was caught and corrected inside this plan, before the checkpoint, not after.

## Issues Encountered

None beyond the two deviations above, which are documented there rather than here (both were unplanned work handled via deviation rules, not problems requiring separate resolution).

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- **Plan 02 is cleared to run.** Its precondition (`01-01-SUMMARY.md` carries `write-the-bar` on its own line) is satisfied by this file.
- Plan 02's spec should treat the STRATZ deep-parse ceiling (Open Question 3, above) as a stated constraint, and consider measuring the bar on the `account:` cohort separately from corpus-wide, per the orchestrator recommendation above.
- Plans 03, 04, 05 (and 07 on the Option B fork) proceed after Plan 02; Plan 06 does not run on this branch.
- `01-BASELINE.md` is in place as the fixed "before" for Plan 05 Task 3 and Plan 06 Task 2 (the latter now moot on this branch).

---

_Phase: 01-a-sixth-teaching-source_
_Completed: 2026-08-21_
