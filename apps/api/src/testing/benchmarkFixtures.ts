/**
 * `heroStats` payloads shaped like the live response (SPEC-0009): cumulative
 * minute buckets, a per-position series and a separately-selected pooled
 * series. Shared by the route tests, which would otherwise each hand-roll a
 * vendor shape and silently stop exercising the benchmark path when it drifts.
 *
 * Growth is LINEAR and the sample CONSTANT — unrealistic on purpose, so a test
 * can predict the value at any minute: `valueAt35 * minute / 35`.
 */

const LAST_MINUTE = 35;

interface Series {
  /** Average cumulative last hits at minute 35. */
  csAt35: number;
  /** Average cumulative deaths at minute 35. */
  deathsAt35: number;
  matchCount: number;
}

function buckets(heroId: number, series: Series, position?: string) {
  return Array.from({ length: LAST_MINUTE + 1 }, (_, time) => ({
    heroId,
    ...(position === undefined ? {} : { position }),
    time,
    matchCount: series.matchCount,
    cs: (series.csAt35 * time) / LAST_MINUTE,
    deaths: (series.deathsAt35 * time) / LAST_MINUTE,
  }));
}

/**
 * By default every position carries the SAME numbers as the pooled series, so
 * threading a role through changes nothing numerically — a test that wants to
 * prove role filtering matters passes `roleSeries` explicitly.
 */
export function benchmarkPayload(
  pooled: Series,
  options: {
    heroId?: number;
    roleSeries?: Partial<Record<string, Series>>;
  } = {},
): unknown {
  const heroId = options.heroId ?? 1;
  const positions = [
    "POSITION_1",
    "POSITION_2",
    "POSITION_3",
    "POSITION_4",
    "POSITION_5",
  ];
  return {
    heroStats: {
      byRole: positions.flatMap((position) =>
        buckets(heroId, options.roleSeries?.[position] ?? pooled, position),
      ),
      pooled: buckets(heroId, pooled),
    },
  };
}

/** A response with both selections present but empty — shape OK, nothing usable. */
export const emptyBenchmarkPayload: unknown = {
  heroStats: { byRole: [], pooled: [] },
};
