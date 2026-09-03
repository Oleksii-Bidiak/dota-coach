> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The uncalibrated player still gets a report — without comparisons

- **Status:** implemented — 2026-08-12 (approved by founder 2026-08-11,
  in-chat, «затверджую всі вісім»)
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

  _[implemented as: no new per-detector code, but two behaviours the spec did
  not anticipate. (1) `laningLastHits` does NOT go silent — its `CS_AT_TEN`
  fallback ladder fires on absolute role constants and names no bracket, so
  it survives as a non-comparison finding. (2) `laneCreepDuel` does not go
  silent either: it carries its own calibrated fallback (`DUEL_LOST_GAP =
-6`) that ALREADY fires for a bracket pair below the sample minimum, so an
  uncalibrated player takes a road that existed before this spec. Founder
  decision 2026-08-12: let both fire — the spec's rule is «everything that is
  not a bracket comparison survives», and neither names a bracket. Only
  `tpDiscipline` goes silent, which is its own documented rule (SPEC-0043 §B:
  no fallback constant on that path). The bracket LABELS inside the surviving
  comparison detectors now come off the benchmark that produced the
  comparison rather than off `ctx.bracket`, so «no benchmark» and «no bracket
  clause» cannot drift apart. Claim (1) is pinned directly by
  `analyze.test.ts` — a pos1 with `lastHitsAtTen: 32` and no rank still gets
  a `major` `laning.last-hits`, with no metric and no bracket named in its
  copy.]_

- **What is stated:** a coverage line of its own — «no rank on record, so
  bracket comparisons are omitted» — through the existing coverage-note
  finding (`analyze.ts:610-628` gap list; a new gap id beside
  `gapBracketBenchmarks`, DISTINCT from it: «benchmarks missing» and «player
  unranked» are different truths and get different lines). Rendered where
  coverage notes already render, en+uk.

  _[implemented as: `gapNoRankOnRecord`, and the two gaps are MUTUALLY
  EXCLUSIVE rather than printed side by side (founder decision 2026-08-12) —
  for an uncalibrated player the missing benchmarks are a consequence of the
  missing rank, so listing both is the «noise dressed as honesty» the ward
  gap two lines above already refuses.]_

  _[implemented as: the coverage note keeps its EXISTING emission rule —
  `analyze.ts` pushes it only when the report has fewer than 4 substantive
  insights. The spec assumed the note always renders; it does not, and it is
  additionally a `minor` that `selectInsights` trims first at the 7-insight
  cap. Founder decision 2026-08-12: do not change the emission rule, and put
  the guaranteed statement in the REPORT HEADER instead — it now reads «Матч
  … · pos3 · без рангу» / «… · no rank on record» via a new `noRankOnRecord`
  UI string. In practice both fire: an uncalibrated report loses
  `farmSpeed`, `farmFlatline` and `deathsTotal`, so all 8 corpus reports came
  out short enough to carry the note as well.]_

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

_[implemented as: **this paragraph was wrong, and the measurement says so.**
A skipped candidate was ALREADY pushed into `candidates` by
`reportCandidates.ts` with a `note` of its error code, and `hasPlayback` /
`hasParse` were set before the skip — so all 8 were already inside every
denominator (`candidates.length` and the tier-3 `183`). Un-skipping them
therefore moves NUMERATORS only, and the rate can go up or stay flat, never
down. Measured 2026-08-12, 0 vendor calls: coaching-rate **393/1621 (24.2%)
before and after**, mechanism **223/1621 (13.8%) corpus and 93/183 (50.8%)
covered, both unchanged**. What actually moved: `skipped 211 →  203`
(`BRACKET_UNRESOLVED 8` is gone as a category), and **observation-only 1017 →
1025** — the 8 reports now exist and every one of them is observation-only,
which is exactly what the spec predicted about their CONTENT. The prediction
about the rate was the only wrong part.]_

## Acceptance criteria (testable)

- [x] Given a match with unresolved bracket, the live route returns a report
      (not an error) whose insights contain no benchmark comparison —
      integration test on the route.
      _(`apps/api/src/routes/reportUncalibrated.test.ts` — 200 with insights,
      `report.bracket` undefined, every insight's `metric` undefined.)_
- [x] The rank-state coverage line renders, en and uk, asserted through
      accessible queries; it is DISTINCT from the benchmarks-missing line.
      _(Split by ownership: the CATALOG half is pinned in
      `packages/core/src/analysis/analyze.test.ts` en+uk — the note names the
      rank line and NOT «bracket benchmarks» — because `ReportView` renders
      insight text verbatim from the API and could prove nothing about
      core's copy. The accessible-query half is the HEADER, which is the
      always-visible statement:
      `apps/web/src/components/ReportView.test.tsx` asserts it in uk and en
      via `getByRole("region")` + `getByRole("heading")`.)_
- [x] A test pins the proxy prohibition: no neighbouring-bracket benchmark
      is consulted when bracket is undefined (imports/callsite assertion in
      the SPEC-0037 style where possible, behavioural assertion otherwise).
      _(Both halves: behavioural — `fetchHeroBenchmarkRaw` is never called,
      and no rendered string in any insight contains ANY bracket name;
      structural — `analyzeMatch` throws `BENCHMARK_MISMATCH` for archon,
      legend AND divine benchmarks when the bracket is absent, so a proxy
      cannot be handed in even by a caller bug.)_
- [x] Tier-3 mechanisms still fire on a covered uncalibrated match — fixture
      test with playback present and bracket absent.
      _(`reportUncalibrated.test.ts` — `macro.dead-map-death`, `kind:
"coaching"`, `lesson.source: "explicit-rule"`, on a `rank: null`
      match.)_
- [x] `pnpm report:candidates` re-run: the skip category shrinks by the
      uncalibrated count, denominators grow accordingly, and the Done entry
      quotes coaching-rate and mechanism-rate before/after with both
      denominators.
      _(Skip category gone: `skipped 211 → 203`. Denominators did NOT grow —
      see the correction above; the rates are quoted before/after with both
      denominators anyway, and they are unchanged.)_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green.
      _(1609 tests: core 781, api 511, web 142, dota-client 117, ui 26,
      eval 32.)_
      **`pnpm eval` re-run 2026-08-12 against the live local LLM
      (`qwen3.5-9b`) — PASS on the deterministic gate**, judge signal avg
      **3.61 vs 3.67** on the 2026-08-11 baseline. All 13 golden cases carry a
      bracket, so the prompt they produce is byte-identical to before this
      spec (pinned in `apps/api/src/llm/prompt.test.ts`) and no per-case move
      can be attributed to it. Per-case movement is judge/LLM noise in BOTH
      directions and inside the ±1.5/case band measured for this judge:
      +1.30, +0.90, +0.40 against −0.50, −1.20, −1.50. The groundedness gate
      also flipped on two different cases in opposite directions
      (`8215687652` template→llm, `8901261840` llm→template), which is the
      gate doing its job on a nondeterministic narrator, not a regression.
      _(A first attempt had failed with the LLM unreachable; that run's
      template-only output was reverted rather than banked as a baseline.)_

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

_[implemented as: the type widening reached further than the file list
predicted, because `Report.bracket` was REQUIRED. Now optional on `Report`,
`StructuredReport` (SPEC-0031 persistence — additive, so stored rows read
back unchanged), `AnalyzeMatchInput`, `DetectorContext` and
`NarrativeRequest`. `BRACKET_UNRESOLVED` was REMOVED from the error union
rather than narrowed: no other condition raised it, and web has no per-code
mapping (it renders `error.message`), so there was no blast radius. The
prompt at `apps/api/src/llm/prompt.ts` withholds the bracket clause rather
than instructing the model to ignore it. **Other offline callers keep their
own bracket gates deliberately** — `renderAuditProbe.ts` and the `eval/*`
harness still skip an unresolved bracket; the spec's scope named the live
path and the corpus script, and widening the eval harness would move the
golden set.]_

## Non-goals / future

- Resolving the player's bracket from the replay (`m_iRankTier`) — SPEC-0050
  measures agreement first; gate 6 forbids mixing labels until then.
- Own-history comparisons for uncalibrated players (comparing them to their
  OWN past needs no bracket and stays legal today; making more of it is a
  separate idea, not smuggled in here).
