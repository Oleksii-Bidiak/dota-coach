---
phase: 01-a-sixth-teaching-source
reviewed: 2026-08-21T14:52:37Z
depth: standard
files_reviewed: 21
files_reviewed_list:
  - .claude/rules/analysis-quality.md
  - apps/api/package.json
  - apps/api/src/corpus/jsonbArrayPresence.test.ts
  - apps/api/src/corpus/jsonbArrayPresence.ts
  - apps/api/src/corpus/tradeOutcomeBar.test.ts
  - apps/api/src/corpus/tradeOutcomeBar.ts
  - apps/api/src/corpus/tradeOutcomeCoverage.test.ts
  - apps/api/src/corpus/tradeOutcomeCoverage.ts
  - apps/api/src/routes/progressRoutes.test.ts
  - apps/api/src/scripts/reportCandidates.ts
  - apps/api/src/scripts/tradeOutcomeProbe.ts
  - docs/ANALYSIS-ROUTES.md
  - docs/BACKLOG.md
  - docs/DATA-VERDICTS.md
  - docs/PRODUCT.md
  - docs/specs/0079-trade-outcome.md
  - package.json
  - packages/core/src/analysis/analyze.test.ts
  - packages/core/src/analysis/detectors.test.ts
  - packages/core/src/analysis/detectors.ts
  - packages/core/src/i18n/detectors.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
status: issues_found
---

# Phase 01-a-sixth-teaching-source: Code Review Report

**Reviewed:** 2026-08-21T14:52:37Z
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

This phase does two things: (1) fixes a real, previously-shipped production bug
— a PostgreSQL LAX-mode `jsonb_path_exists(x, '$.field[0]')` predicate that
read a JSON `null` as PRESENT and inflated coverage numbers ~1.5x — and (2)
implements, runs and honestly reports the pre-registered `trade-outcome` bar
(SPEC-0079), which failed its own power gate and was withdrawn together with
the `laningDeaths` detector's over-claiming causal title/focus.

**Verification performed beyond static reading:**

- Ran the full `@dotacoach/core` and the targeted `@dotacoach/api` test
  suites (937 + 704 tests) — all green, including the DB-backed
  `jsonbArrayPresence.test.ts` (15/15 against a real Postgres instance,
  empirically confirming the LAX-mode fix).
- Ran `tsc --noEmit` and `eslint .` for both `@dotacoach/core` and
  `@dotacoach/api` — clean, no errors or warnings.
- Hand-reproduced the power-gate arithmetic (`MDE_pp`, `MDE_lift`) from
  `computeVerdict` against the numbers published in
  `docs/ANALYSIS-ROUTES.md`/`docs/DATA-VERDICTS.md` (n1=257, n2=10,146,
  p=45.7%) — the formula in code reproduces the documented `MDE_lift ≈
0.193` figure exactly, which is strong evidence the implementation matches
  the pre-registered spec math, not just its stated intent.
- Cross-checked every named constant in `tradeOutcomeBar.ts`
  (`PRICE_THRESHOLD_SWEEP`, `PAYOFF_WINDOW_SWEEP`, `MIN_LIFT_MARGIN`,
  `MIN_BUCKET_N`, `BASE_RATE_KILL_CEILING`, `SHUFFLE_CONTROL_CEILING`,
  `PLACEBO_CONTROL_CEILING`, the `2/3`, `3/4` sign-condition thresholds)
  against `docs/specs/0079-trade-outcome.md`'s prose — every one traces to a
  specific spec sentence; none is invented in the module.
- Grepped the whole repo for any reintroduction of the buggy
  `jsonb_path_exists(x, '$....[0]')` array-index-into-LAX-mode shape — none
  found; the two remaining `jsonb_path_exists` call sites in
  `tradeOutcomeProbe.ts` check top-level KEY existence (`'$.heroDeaths'`,
  `'$.goldLostSteps'`), not an array-index accessor, so they do not carry the
  same defect.
- Verified the `--bar` I/O path in `tradeOutcomeProbe.ts` reads one match's
  `matches.raw` / `match_episode_facts.raw` payload at a time inside the loop
  (never a bulk `IN (...)` fetch of the full corpus), matching the documented
  OOM-avoidance pattern this repo has hit before.
- Confirmed no live/real-time surface exists anywhere in this diff — every
  new code path is an operator CLI (`pnpm probe:trade-outcome`) or a pure
  module consumed only by that CLI and its tests; the fair-play invariant is
  not at risk.

**Overall assessment:** this is an unusually well-disciplined change —
pre-registered math, a documented amendment trail, TDD-shaped test diffs (old
assertions replaced with new ones that assert the withdrawal, not just
deleted), and a withdrawal (removing a wrong claim) rather than a third
retitle. I found no BLOCKER-level defect. The two findings below are a real,
if low-probability, edge-case gap in the placebo control and a purely
cosmetic staleness in an unrelated test's fixture string.

## Warnings

### WR-01: `placeboOffset`'s edge-case fallback silently keeps the REAL alignment for very short matches, untested

**File:** `apps/api/src/corpus/tradeOutcomeBar.ts:854-866`

**Issue:** The placebo control is supposed to re-anchor every episode's
`timeSeconds` (and therefore its `payoff` window and its `price` fallback
window) at a random, same-length offset elsewhere in the match, specifically
so the control cannot "cheat" by reusing the real death's own alignment.
When a match's `durationSeconds` is too short to fit the widest swept window
twice (`durationSeconds <= 2 * slack`, i.e. ≤ 360s with `slack = 180`), the
code does this instead:

```ts
const earliest = slack;
const latest = Math.max(earliest, row.durationSeconds - slack);
if (latest <= earliest) return row; // <-- returns the UNCHANGED real row
const offset = earliest + rng() * (latest - earliest);
return { ...row, timeSeconds: offset };
```

For any episode whose match is this short, the "placebo" row is not a
placebo at all — it is the real episode, unchanged, still anchored to the
real death second. That silently reintroduces exactly the real signal the
control exists to remove, for however many rows happen to fall in this
bucket. Nothing in the function, its call sites, or its tests exercises or
documents this branch: `tradeOutcomeBar.test.ts`'s fixtures always use
`durationSeconds` in the 1,500–3,500s range (`baseEpisode`'s default 2400,
`buildLargeFixture`'s `1500 + rng() * 2000`), so line 862 has never been hit
by a test. In this specific dataset the branch is very unlikely to fire in
practice (a laning-phase death implies the game reached at least the death's
own `timeSeconds`, and a ranked Dota match ending inside 6 minutes total is
exceptionally rare), which is presumably why it slipped through — but the
function is exported and explicitly reserved for reuse by a future
"deductive retry" of this exact route (`docs/DATA-VERDICTS.md`'s
`trade-outcome` corpse row: "a DEDUCTIVE retry ... is a DIFFERENT
instrument, NOT foreclosed by this row"), so the gap is worth closing before
it is inherited silently.

**Fix:** Either exclude rows that cannot be placebo-offset from the placebo
population (so the placebo's own `n` differs honestly from the real run's,
the same "printed and not read" discipline the rest of this module already
applies to thin cells), or assert/log when this branch is taken so a future
run cannot silently include unshifted rows in its "placebo" delta. Add a
fixture test with a short `durationSeconds` (e.g. 300s) to pin whichever
behavior is chosen:

```ts
it("excludes (or flags) episodes whose match is too short to placebo-offset", () => {
  const short = baseEpisode({ durationSeconds: 300, timeSeconds: 100 });
  const [placebo] = placeboOffset([short], mulberry32(1));
  // whichever contract is chosen, assert it explicitly here
});
```

## Info

### IN-01: A test fixture still quotes the withdrawn causal title as example text

**File:** `packages/core/src/analysis/lessons/deathAttribution.test.ts:203`

**Issue:** This diff withdraws `laningDeaths`'s causal title
("left the lane playing without you") in favour of a count-only one
("Multiple/Two deaths in the laning phase") — confirmed correctly done in
`detectors.ts`/`i18n/detectors.ts` and validated by
`detectors.test.ts`/`analyze.test.ts`. A hand-built `CoachInsight` fixture in
`deathAttribution.test.ts` (unrelated to this diff, not exercising the real
detector) still hardcodes the OLD title string as its example `title` value
when testing `validateReportLessonGate`. This does not affect test
reliability — the gate validator does not care about title content — and it
is not part of this phase's file list, so it is not a required fix here. It
is included only because the review's own project-specific criteria asked to
check "no other surface still asserts the withdrawn cause"; a future reader
skimming this fixture could momentarily mistake the quoted string for
current product copy.

**Fix:** Optional — replace the fixture's `title` with a present-tense
example (e.g. `"Multiple deaths in the laning phase"`) the next time this
file is touched, so no stale product copy survives in test fixtures.

---

_Reviewed: 2026-08-21T14:52:37Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
