/**
 * Cache port for raw vendor payloads (ADR-0006): match payloads are immutable
 * and cached forever; benchmarks carry an age and get re-fetched when stale.
 * All methods resolve `undefined` on a miss.
 */
export interface VendorCache {
  getMatch(matchId: number): Promise<unknown>;
  putMatch(matchId: number, raw: unknown): Promise<void>;
  /**
   * Which of these matches are already cached (SPEC-0004 ingest). Existence
   * only — a bulk ingest must not pull thousands of jsonb payloads just to
   * learn it has nothing to fetch.
   */
  hasMatches(matchIds: number[]): Promise<Set<number>>;
  getBenchmark(
    heroId: number,
    bracket: string,
    maxAgeMs: number,
  ): Promise<unknown>;
  putBenchmark(heroId: number, bracket: string, raw: unknown): Promise<void>;
  /** Newest-first raw history rows for a player (SPEC-0002). */
  getPlayerSummaries(steamAccountId: number, limit: number): Promise<unknown[]>;
  /** First write wins per (player, match) — summaries are immutable. */
  putPlayerSummaries(
    steamAccountId: number,
    rows: { matchId: number; raw: unknown }[],
  ): Promise<void>;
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
  const summaries = new Map<number, Map<number, unknown>>();
  const benchmarkKey = (heroId: number, bracket: string): string =>
    `${heroId}:${bracket}`;

  return {
    getPlayerSummaries: (steamAccountId, limit) => {
      const rows = summaries.get(steamAccountId) ?? new Map<number, unknown>();
      // Match ids grow over time, so id-descending = newest first.
      const ordered = [...rows.entries()]
        .sort(([a], [b]) => b - a)
        .slice(0, limit)
        .map(([, raw]) => raw);
      return Promise.resolve(ordered);
    },
    putPlayerSummaries: (steamAccountId, rows) => {
      const existing =
        summaries.get(steamAccountId) ?? new Map<number, unknown>();
      for (const row of rows) {
        if (!existing.has(row.matchId)) existing.set(row.matchId, row.raw);
      }
      summaries.set(steamAccountId, existing);
      return Promise.resolve();
    },
    getMatch: (matchId) => Promise.resolve(matches.get(matchId)),
    putMatch: (matchId, raw) => {
      matches.set(matchId, raw);
      return Promise.resolve();
    },
    hasMatches: (matchIds) =>
      Promise.resolve(new Set(matchIds.filter((id) => matches.has(id)))),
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
