/**
 * The stream-coverage pair, as DATA rather than a formatted string
 * (01.5-06, D-21).
 *
 * `formatCoveragePair` in `apps/api/src/corpus/streamManifest.ts` renders
 * SPEC-0085's literal — "N of M rows banked <stream> / K of M in total" —
 * as one English sentence for the CLI. The «Шкода» match view needs the
 * SAME numbers in Ukrainian, and ADR-0011 already prescribes the shape for
 * that: store structured findings, render every string at display time.
 * This module is the ONE computation both renderers read; a caller that
 * wants a sentence still writes its own words, but neither caller may
 * compute a SECOND set of numbers — that would be the exact "one
 * flattering figure" criterion 3 exists to forbid.
 *
 * **There is no division here, and there never will be.** The pair is two
 * (numerator, denominator) readings over the SAME population — `banked` of
 * `population`, and `bankedAny` of the same `population` — never a ratio,
 * never a percentage. `replayReach.ts`'s own `rate` already records why a
 * rate over an empty denominator is unanswerable rather than zero; this
 * function sidesteps the question entirely by never computing one.
 * `population: 0` returns zeroes on both halves rather than dividing or
 * throwing, exactly as `formatCoveragePair`'s existing behaviour already
 * does — this module only gives that behaviour a name and a home.
 */

/** The four raw counts one coverage sentence is built from. */
export interface CoveragePairInput {
  stream: string;
  banked: number;
  bankedAny: number;
  population: number;
}

/**
 * The structured pair a renderer reads. Deliberately the SAME shape as
 * `CoveragePairInput` — the "computation" is naming and typing the finding,
 * not transforming it; the transformation into a sentence, in whichever
 * language, is the renderer's job alone.
 */
export interface CoveragePair {
  stream: string;
  banked: number;
  bankedAny: number;
  population: number;
}

export function computeCoveragePair(input: CoveragePairInput): CoveragePair {
  return {
    stream: input.stream,
    banked: input.banked,
    bankedAny: input.bankedAny,
    population: input.population,
  };
}
