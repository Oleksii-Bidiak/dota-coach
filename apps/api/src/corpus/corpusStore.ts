/**
 * Provenance for the dev corpus (SPEC-0004). Labels are the only thing the
 * ingest writes beyond the existing vendor cache: a match payload lives in
 * `matches` exactly once, and a label records which cohort wanted it.
 */
export interface CorpusStore {
  /** Idempotent — re-running an ingest re-labels nothing. */
  label(matchId: number, cohort: string): Promise<void>;
  /** Per-cohort corpus size, biggest first (`corpus:stats`). */
  stats(): Promise<CorpusCohortStat[]>;
}

export interface CorpusCohortStat {
  cohort: string;
  matches: number;
  /** Epoch ms of the newest label — the "last run" signal for this cohort. */
  lastAddedAt: number;
}

/** In-memory adapter — tests and dev without Postgres. */
export function createMemoryCorpusStore(
  now: () => number = () => Date.now(),
): CorpusStore {
  const labels = new Map<string, { cohort: string; addedAt: number }>();

  return {
    label(matchId, cohort) {
      const key = `${matchId}:${cohort}`;
      if (!labels.has(key)) labels.set(key, { cohort, addedAt: now() });
      return Promise.resolve();
    },

    stats() {
      const byCohort = new Map<string, CorpusCohortStat>();
      for (const { cohort, addedAt } of labels.values()) {
        const stat = byCohort.get(cohort) ?? {
          cohort,
          matches: 0,
          lastAddedAt: 0,
        };
        stat.matches += 1;
        stat.lastAddedAt = Math.max(stat.lastAddedAt, addedAt);
        byCohort.set(cohort, stat);
      }
      return Promise.resolve(
        [...byCohort.values()].sort((a, b) => b.matches - a.matches),
      );
    },
  };
}
