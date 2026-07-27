import type { Bracket, Role } from "../domain/player";

/**
 * Metrics a bracket benchmark can carry. All per-match averages for the
 * player's bracket (and hero), sourced per ADR-0005. Partial on purpose: a
 * source that can't provide a metric simply omits it and the analyzer skips
 * the comparison rather than inventing one.
 */
export type BenchmarkMetric =
  "gpm" | "xpm" | "lastHits" | "kills" | "deaths" | "assists";

/**
 * The bracket's average game at one match minute, cumulative from 0:00
 * (SPEC-0009). `matchCount` is the games still running at this minute — the
 * sample behind these averages, and the reason a late minute is a smaller
 * sample than an early one.
 */
export interface BenchmarkMinute {
  /** Match-clock minute, 0–35. */
  minute: number;
  matchCount: number;
  /** Average cumulative last hits at this minute. */
  lastHits?: number;
  /** Average cumulative deaths at this minute. */
  deaths?: number;
}

/**
 * Upstream buckets stop at minute 35 (36 buckets, live-verified 2026-07-28), so
 * a longer game is compared over its first 35 minutes.
 */
export const MAX_BENCHMARK_MINUTE = 35;

/** Bracket-scoped per-hero averages the analyzer compares a player against. */
export interface HeroBenchmark {
  heroId: number;
  bracket: Bracket;
  /**
   * Present when this pool is role-filtered AND passed the sample floor;
   * absent = all roles pooled (SPEC-0009). Never compare a benchmark carrying a
   * role against one that doesn't — they are different populations.
   */
  role?: Role;
  /** Ascending by minute. Gaps are possible; never assume index === minute. */
  minutes: BenchmarkMinute[];
  /** Games in the pool at minute 0 — the honest pool size. */
  poolSize?: number;
  /**
   * @deprecated Migration shim (SPEC-0009): these are the LAST bucket, i.e.
   * "average by minute 35 among games that lasted that long" — which is exactly
   * what the pre-SPEC-0009 ungrouped query returned, so consumers reading it
   * keep their current behaviour bug-for-bug. Read `minutes` instead; this
   * field goes away once every consumer has migrated.
   */
  metrics: Partial<Record<BenchmarkMetric, number>>;
  /** @deprecated Migration shim — the survivor count at the last bucket. */
  sampleSize?: number;
}

/**
 * The match minute a player is compared at: their own clock, capped at the last
 * bucket the vendor publishes. Both sides of every benchmark comparison must
 * use this so they measure the same window (SPEC-0009 §B).
 */
export function comparisonMinute(durationSeconds: number): number {
  return Math.min(MAX_BENCHMARK_MINUTE, Math.floor(durationSeconds / 60));
}

/** The bucket at an exact minute, or undefined — never the nearest one. */
export function benchmarkAtMinute(
  benchmark: HeroBenchmark | undefined,
  minute: number,
): BenchmarkMinute | undefined {
  return benchmark?.minutes.find((bucket) => bucket.minute === minute);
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
