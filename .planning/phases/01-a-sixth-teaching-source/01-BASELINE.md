# Phase 1 "A Sixth Teaching Source" — Pre-change Baseline

**Purpose:** the phase's honesty claim (Criterion 4: state the coaching-rate
and mechanism-rate delta; Criterion 5: never quote only the flattering half)
rests on a number measured BEFORE any analysis code changed. This file is
that number. Plan 05 Task 3 and Plan 06 Task 2 cite it by name rather than
reconstruct it — and per `.claude/rules/analysis-quality.md`'s own rule
("Re-run the tool before quoting a delta"), a figure copied out of that rule
file's dated history is NOT a substitute for this measurement.

**Contract:** the counts below are the authority; the percentages beside them
are display only, exactly as `pct` at `reportCandidates.ts:535` implements —
any later comparison is made on the counts, never on the rounded percentages.

## Measurement metadata

| Field                                                               | Value                                                            |
| ------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Date                                                                | 2026-08-21                                                       |
| Commit sha (pre-change, verified clean)                             | `d00ed43ea8a7cca1ca7de2d3ba88171a2cb84a05`                       |
| Command                                                             | `pnpm report:candidates`                                         |
| Wall-clock runtime                                                  | 28 seconds                                                       |
| Vendor calls                                                        | 0                                                                |
| `git status --porcelain packages/core/src/analysis` at capture time | empty — checked immediately before the timed run; verified clean |

**Pre-change guard, checked twice.** First right after Task 1's commits
(sha `13d37f3943d202f649ad40e52208d5232d8b6dc1`), and again after Task 2's own
tooling fix (sha `d00ed43ea8a7cca1ca7de2d3ba88171a2cb84a05`, see Deviation
below) — both times `git status --porcelain packages/core/src/analysis`
printed nothing. Neither commit touches `packages/core/src/analysis`; the sha
recorded above is the one the timed `report:candidates` run above actually
executed against.

**Population:** the default cohort `account:1088267496` — 1,633 analyzed
candidates, 0 vendor calls (the same population `.claude/rules/analysis-quality.md`'s
own historical figures track; corpus grows weekly, so 1,633 here vs. the
rule's dated 1,625/1,621 records is corpus growth between measurement dates,
not a discrepancy).

## The four figures

| Metric                                | Count | Denominator | Percentage |
| ------------------------------------- | ----: | ----------: | ---------: |
| Coaching-rate, corpus-wide            |   428 |       1,633 |      26.2% |
| Coaching-rate, tier-3-covered subset  |   139 |         195 |      71.3% |
| Mechanism-rate, corpus-wide           |   258 |       1,633 |      15.8% |
| Mechanism-rate, tier-3-covered subset |   128 |         195 |      65.6% |

- **Coaching-rate** = share of reports carrying ≥1 `kind: "coaching"` insight.
- **Mechanism-rate** = share of reports carrying ≥1 coaching insight whose
  `lesson.source` is anything other than `bracket-comparison`.
- **Tier-3-covered** = `hasPlayback || hasParse` — a report backed by vendor
  playback or our own replay parse. 195 of the 1,633 (11.9%) are covered.

## By-source breakdown (mechanism-contributing sources)

One raw count per `LessonSource` union member that this tool's `mechSources`
classification can name. The union currently has **five** members
(`packages/core/src/domain/report.ts:28-47`, confirmed via `01-PATTERNS.md`):
`death-attribution`, `matchup-knowledge`, `bracket-comparison`,
`explicit-rule`, `episode-rule`.

| Source               |                                     Count |
| -------------------- | ----------------------------------------: |
| `matchup-knowledge`  |                                       150 |
| `explicit-rule`      |                                        82 |
| `episode-rule`       |                                        78 |
| `death-attribution`  |                                        15 |
| `bracket-comparison` | не друкується цим інструментом — see note |

Shares sum to more than the mechanism-rate count above (258) because one
report can carry two sources.

**Note on `bracket-comparison`:** `reportCandidates.ts`'s `mechSources`
computation structurally excludes the literal `"bracket-comparison"` from
this breakdown by design (`analysis-quality.md` already calls it "a bracket
comparison restated as an imperative" — it is the one source the
mechanism-rate metric exists to exclude). The tool therefore prints no raw
count of coaching insights sourced from `bracket-comparison` anywhere in its
output; producing one would need separate instrumentation this task does not
add. Recorded here as «не виміряно цим інструментом» rather than guessed.

## §1 mechanism figure (the rule file's separately-tracked number)

`§1 lesson: 165 (10.1%)` — printed by `pnpm report:candidates` (the
`laning.deaths` insight firing with `kind: "coaching"`). This is the SAME
metric `.claude/rules/analysis-quality.md` § The floor tracks as "the §1
mechanism figure" across every prior wave; recorded here from THIS run's
output, not copied from the rule file's own dated history.

## Provenance discipline

Every figure above names its source, and every source is the
`pnpm report:candidates` run this task performed (timed above) — none is
attributed to a rule file, a memory, or a prior session's record.

## Deviation from plan

**[Rule 2/3 — Missing critical functionality / blocking]** `reportCandidates.ts`
printed the coaching-rate corpus-wide and the mechanism-rate on BOTH
denominators (corpus and tier-3-covered), but never printed the
coaching-rate's OWN tier-3-covered figure — one of the four figures this
task's `must_haves` truth explicitly requires. Added `coachingCovered`
(same `hasPlayback || hasParse` "covered" definition the mechanism line
already uses) and a print line mirroring the mechanism line's shape, in
`apps/api/src/scripts/reportCandidates.ts`. No file under
`packages/core/src/analysis` touched — the fix is purely in the reporting
script, so the pre-change guard above still holds for analysis code.
Verified via `tsc --noEmit` and `eslint`, both clean. Commit
`d00ed43ea8a7cca1ca7de2d3ba88171a2cb84a05`.
