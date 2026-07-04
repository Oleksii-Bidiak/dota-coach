import type { Bracket, Role } from "../domain/player";

/**
 * Metrics a bracket benchmark can carry. All per-match averages for the
 * player's bracket (and hero), sourced per ADR-0005. Partial on purpose: a
 * source that can't provide a metric simply omits it and the analyzer skips
 * the comparison rather than inventing one.
 */
export type BenchmarkMetric =
  "gpm" | "xpm" | "lastHits" | "kills" | "deaths" | "assists";

/** Bracket-scoped per-hero averages the analyzer compares a player against. */
export interface HeroBenchmark {
  heroId: number;
  bracket: Bracket;
  /** Present when the source aggregates per position; absent = all roles pooled. */
  role?: Role;
  metrics: Partial<Record<BenchmarkMetric, number>>;
  /** Matches behind the averages — small samples deserve scepticism. */
  sampleSize?: number;
}

/** A player value next to its benchmark, with the relative gap. */
export interface MetricDelta {
  value: number;
  benchmark: number;
  /** Percent above (+) or below (−) the benchmark, rounded to an integer — e.g. −22. */
  deltaPct: number;
}

/**
 * Compares a match value to its bracket benchmark. Direction is the caller's
 * concern (fewer deaths is good, fewer last hits is not). Returns undefined
 * when the benchmark is absent or degenerate — no comparison without a real
 * reference (spec 0001: numbers are never fabricated).
 */
export function compareToBenchmark(
  value: number,
  benchmark: number | undefined,
): MetricDelta | undefined {
  if (
    benchmark === undefined ||
    !Number.isFinite(benchmark) ||
    benchmark <= 0
  ) {
    return undefined;
  }
  return {
    value,
    benchmark,
    deltaPct: Math.round(((value - benchmark) / benchmark) * 100),
  };
}
