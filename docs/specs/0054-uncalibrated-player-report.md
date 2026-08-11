# Spec: The uncalibrated player still gets a report — without comparisons

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
- **Owner:** founder
- **Related:** founder decision 2026-08-11 («звіт без порівнянь»; сусідній
  брекет як проксі заборонено), ADR-0019 gate 2 context (`m_iRankTier = 0`
  happens to REAL players), `.claude/rules/analysis-quality.md` (the floor
  rules this must not bend).

## Problem / why

Today a player whose bracket cannot be resolved gets NOTHING: the live path
throws `BRACKET_UNRESOLVED` (`reportService.ts:354-359`) and the corpus
script skips the candidate (`reportCandidates.ts:340`) — 8 reports today.
The founder decided the sitting's option: everything that is not a bracket
comparison survives, and the rank state itself is STATED («no rank on
record») rather than the reader getting silence.

The trap, named in advance in the backlog: a report that silently drops its
comparison half looks like a THINNER report, not an honest one — so the
missing benchmarks need a line of their own, the way `dataCoverage` notes
already work. And the one hard prohibition: **no neighbouring bracket as a
proxy** — that is a fabricated comparison, the thing the floor rules never
permit.

## Scope

- **In scope:** the live path, the corpus script, the rank-state coverage
  note, and the tests that pin the prohibition.
- **Out of scope:** resolving more brackets (that is gate 2 / SPEC-0050
  territory); any change to detectors' internal logic — they already go
  silent when their context is missing, and that machinery is exactly what
  this spec leans on.

## Behaviour (the contract)

- **Inputs:** a match whose `bracket` resolves to `undefined` (STRATZ lobby
  `rank` unmapped today; replay `rankTier = 0` later).
- **What survives:** every non-comparison finding — deaths and their
  attribution, matchups, tier-3 mechanisms (dead-map, rotation-death, space
  creation), freeze-frames, item facts. Mechanically: the report composes
  with `benchmark`, `higherBenchmark` ABSENT from `DetectorContext`
  (`detectors.ts:96-111`) and with the bracket-keyed parse standings
  (`laneCreepDuel`, `tpDiscipline` — both carry bracket-pair tables) ALSO
  absent, because their comparison axis is a bracket. Detectors that need
  them stay silent by their existing missing-data rules — no new
  per-detector code.
- **What is stated:** a coverage line of its own — «no rank on record, so
  bracket comparisons are omitted» — through the existing coverage-note
  finding (`analyze.ts:610-628` gap list; a new gap id beside
  `gapBracketBenchmarks`, DISTINCT from it: «benchmarks missing» and «player
  unranked» are different truths and get different lines). Rendered where
  coverage notes already render, en+uk.
- **What is forbidden, pinned by test:** with `bracket === undefined`, the
  composed report contains ZERO insights whose evidence cites a bracket
  benchmark, and no code path substitutes another bracket's table. The
  corpus script counts these reports in its denominators (no longer skips).
- **Error semantics:** `BRACKET_UNRESOLVED` stops being thrown for this
  case; the enum value is removed or narrowed (if any OTHER condition threw
  it, that condition keeps its own honest error). API answers a normal
  report payload with the coverage line.

**The denominator effect, stated so nobody panics later:** the corpus gains
~8 reports that are comparison-free and likely observation-only, so the
coaching-rate's denominator grows and the rate may tick DOWN mechanically.
That is honesty, not regression — the Done entry states the before/after
pair with denominators, and the floor rules' ban on buying rate via gates is
untouched (nothing here reclassifies anything).

## Acceptance criteria (testable)

- [ ] Given a match with unresolved bracket, the live route returns a report
      (not an error) whose insights contain no benchmark comparison —
      integration test on the route.
- [ ] The rank-state coverage line renders, en and uk, asserted through
      accessible queries; it is DISTINCT from the benchmarks-missing line.
- [ ] A test pins the proxy prohibition: no neighbouring-bracket benchmark
      is consulted when bracket is undefined (imports/callsite assertion in
      the SPEC-0037 style where possible, behavioural assertion otherwise).
- [ ] Tier-3 mechanisms still fire on a covered uncalibrated match — fixture
      test with playback present and bracket absent.
- [ ] `pnpm report:candidates` re-run: the skip category shrinks by the
      uncalibrated count, denominators grow accordingly, and the Done entry
      quotes coaching-rate and mechanism-rate before/after with both
      denominators.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.

## Fair-play check

Green. Post-match report over the player's own finished match; showing FEWER
claims, never more.

## Data & dependencies

`apps/api/src/services/reportService.ts` (:354-359, :49, :67-86 copy),
`apps/api/src/scripts/reportCandidates.ts` (:340),
`packages/core/src/analysis/analyze.ts` (:610-628),
`packages/core/src/analysis/detectors.ts` (context absence — no logic
change), web coverage-note rendering, i18n en+uk. No DB change, 0 vendor
calls.

## Non-goals / future

- Resolving the player's bracket from the replay (`m_iRankTier`) — SPEC-0050
  measures agreement first; gate 6 forbids mixing labels until then.
- Own-history comparisons for uncalibrated players (comparing them to their
  OWN past needs no bracket and stays legal today; making more of it is a
  separate idea, not smuggled in here).
