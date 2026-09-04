import type { AbilityMatrix, EffectsEntry, MatchEffectsResponse } from "../api";

/**
 * `MatchEffectsResponse` fixture builders, shared across the five test files
 * that construct one (Phase 7.1, 07.1-01 Task 2) — extracted on the third
 * real duplication (`.claude/rules/code-quality.md`'s rule of three):
 * `ScoreboardSection.test.tsx`, `EffectsSection.test.tsx`,
 * `App.routes.test.tsx`, `MatchEffectsView.test.tsx` and
 * `matchRecordCriterionSix.test.tsx` all built this literal by hand before
 * `matrix` became a required field on it.
 *
 * Each caller overrides only what its own assertion is about — a test whose
 * subject is the declared/actual table passes `entries` and leaves
 * `matrix` at its empty default; a test whose subject IS the matrix passes
 * `matrix` and leaves `entries` empty.
 */

/** Empty but never partially built — `effectsService.ts`'s own `EMPTY_MATRIX` shape, mirrored here for fixtures. */
export function emptyAbilityMatrix(
  over: Partial<AbilityMatrix> = {},
): AbilityMatrix {
  return {
    rows: [],
    heroIds: [],
    population: 0,
    unnamedCount: 0,
    illusionCount: 0,
    noSourceCount: 0,
    ...over,
  };
}

export function matchEffectsResponse(
  over: Partial<MatchEffectsResponse> & { entries?: EffectsEntry[] } = {},
): MatchEffectsResponse {
  return {
    coverage: "ok",
    entries: [],
    matrix: emptyAbilityMatrix(),
    ...over,
  };
}
