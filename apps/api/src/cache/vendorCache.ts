/**
 * Cache port for raw vendor payloads (ADR-0006): match payloads are immutable
 * and cached forever; benchmarks carry an age and get re-fetched when stale.
 * All methods resolve `undefined` on a miss.
 */
export interface VendorCache {
  getMatch(matchId: number): Promise<unknown>;
  putMatch(matchId: number, raw: unknown): Promise<void>;
  getBenchmark(
    heroId: number,
    bracket: string,
    maxAgeMs: number,
  ): Promise<unknown>;
  putBenchmark(heroId: number, bracket: string, raw: unknown): Promise<void>;
}

/**
 * In-memory adapter — dev without Postgres and integration tests. Same
 * contract as the Postgres adapter, nothing survives a restart.
 */
export function createMemoryVendorCache(
  now: () => number = () => Date.now(),
): VendorCache {
  const matches = new Map<number, unknown>();
  const benchmarks = new Map<string, { raw: unknown; fetchedAt: number }>();
  const benchmarkKey = (heroId: number, bracket: string): string =>
    `${heroId}:${bracket}`;

  return {
    getMatch: (matchId) => Promise.resolve(matches.get(matchId)),
    putMatch: (matchId, raw) => {
      matches.set(matchId, raw);
      return Promise.resolve();
    },
    getBenchmark: (heroId, bracket, maxAgeMs) => {
      const entry = benchmarks.get(benchmarkKey(heroId, bracket));
      if (entry === undefined || now() - entry.fetchedAt > maxAgeMs) {
        return Promise.resolve(undefined);
      }
      return Promise.resolve(entry.raw);
    },
    putBenchmark: (heroId, bracket, raw) => {
      benchmarks.set(benchmarkKey(heroId, bracket), { raw, fetchedAt: now() });
      return Promise.resolve();
    },
  };
}
