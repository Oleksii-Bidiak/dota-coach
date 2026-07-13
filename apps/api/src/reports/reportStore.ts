import type { Report } from "@dotacoach/core";

/** One served report, exactly as the user saw it. */
export interface StoredReport {
  id: string;
  steamAccountId: number;
  matchId: number;
  report: Report;
  createdAt: Date;
}

/**
 * Report persistence port (SPEC-0006). Rows are append-only: an LLM narrative
 * is non-deterministic, so regenerating a report must not silently change what
 * the user was shown. Postgres adapter for production, in-memory for
 * dev/tests — the same split as the vendor cache and the session store.
 */
export interface ReportStore {
  /** Newest stored row for this match — the cache read (0 LLM calls). */
  getLatestForMatch(
    steamAccountId: number,
    matchId: number,
  ): Promise<StoredReport | undefined>;
  insert(
    steamAccountId: number,
    matchId: number,
    report: Report,
  ): Promise<StoredReport>;
  /**
   * The report whose focus is the one currently being tracked: the one for the
   * player's most recent MATCH that carried a structured focus. Ordering by
   * match (not by when the report was generated) keeps follow-through honest —
   * "games since" must mean games played after the match we judged.
   *
   * @param beforeMatchId when set, only reports about EARLIER matches count,
   *   so a report for match M is judged against the focus that preceded it
   */
  getLatestWithFocus(
    steamAccountId: number,
    beforeMatchId?: number,
  ): Promise<StoredReport | undefined>;
}

/** In-memory adapter — dev without Postgres and integration tests. */
export function createMemoryReportStore(
  now: () => Date = () => new Date(),
): ReportStore {
  const rows: StoredReport[] = [];
  let nextId = 1;

  /** Newest match first; for the same match, the newest row first. */
  const newestFirst = (a: StoredReport, b: StoredReport): number =>
    b.matchId - a.matchId || b.createdAt.getTime() - a.createdAt.getTime();

  return {
    getLatestForMatch: (steamAccountId, matchId) =>
      Promise.resolve(
        rows
          .filter(
            (row) =>
              row.steamAccountId === steamAccountId && row.matchId === matchId,
          )
          .sort(newestFirst)[0],
      ),

    insert: (steamAccountId, matchId, report) => {
      const stored: StoredReport = {
        id: `mem-${nextId++}`,
        steamAccountId,
        matchId,
        report,
        createdAt: now(),
      };
      rows.push(stored);
      return Promise.resolve(stored);
    },

    getLatestWithFocus: (steamAccountId, beforeMatchId) =>
      Promise.resolve(
        rows
          .filter(
            (row) =>
              row.steamAccountId === steamAccountId &&
              row.report.focus !== undefined &&
              (beforeMatchId === undefined || row.matchId < beforeMatchId),
          )
          .sort(newestFirst)[0],
      ),
  };
}
