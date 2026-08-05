/**
 * Storage seam for replay acquisition (SPEC-0037 §A). One operator CLI is the
 * only writer — no HTTP route may reach this, which is a fair-play boundary
 * and not merely a layering preference (§Fair-play).
 *
 * The state model mirrors the playback pair deliberately: absence of a derived
 * row is what keeps a match a candidate, so an outcome marker lives in its own
 * table rather than as a sentinel in the output.
 */

/**
 * How the last acquisition attempt ended. `expired` is TERMINAL: the CDN
 * answered 502, the `.dem` is gone forever, and a replay cannot be
 * re-requested — re-asking would spend a vendor call on a certainty.
 */
export const REPLAY_ATTEMPT_STATUSES = [
  "expired",
  "no-salt",
  "failed",
] as const;

export type ReplayAttemptStatus = (typeof REPLAY_ATTEMPT_STATUSES)[number];

/** Statuses that take a match out of the candidate pool permanently. */
export const isTerminalAttempt = (status: ReplayAttemptStatus): boolean =>
  status === "expired";

export interface ReplayStore {
  /**
   * Corpus matches of `cohort` that started at or after `sinceEpochSeconds`,
   * **oldest first** — the SPEC-0036 §c.4 drain order, and here it is not a
   * preference but the entire point: the oldest match is the one about to 502,
   * while a fresh one still has weeks of retry runway.
   *
   * Deliberately a near-copy of `PlaybackStore.listCandidates` rather than a
   * shared helper: the two windows already differ (60 days vs 57) and are
   * measured against different vendors. Second occurrence — a third one is
   * what should trigger extraction, not this one.
   */
  listCandidates(cohort: string, sinceEpochSeconds: number): Promise<number[]>;
  /**
   * Of `matchIds`, the ones already parsed. Existence only — never pulls the
   * ~1–2 MB jsonb to answer "have it?".
   */
  hasDerived(matchIds: number[]): Promise<Set<number>>;
  /**
   * The last recorded outcome per match, for the ones that have one. A Map
   * rather than a Set of terminals because the run summary has to distinguish
   * "gone forever" from "will be retried" — collapsing them would hide
   * permanent loss, which is the one thing this spec exists to surface.
   */
  lastAttempts(matchIds: number[]): Promise<Map<number, ReplayAttemptStatus>>;
}

/** In-memory adapter — tests without Postgres. */
export function createMemoryReplayStore(
  candidates: { matchId: number; cohort: string; startEpochSeconds: number }[],
): ReplayStore & {
  derived: Set<number>;
  attempts: Map<number, ReplayAttemptStatus>;
} {
  const derived = new Set<number>();
  const attempts = new Map<number, ReplayAttemptStatus>();

  return {
    derived,
    attempts,

    listCandidates(cohort, sinceEpochSeconds) {
      return Promise.resolve(
        candidates
          .filter(
            (row) =>
              row.cohort === cohort &&
              row.startEpochSeconds >= sinceEpochSeconds,
          )
          .sort(
            (a, b) =>
              a.startEpochSeconds - b.startEpochSeconds ||
              a.matchId - b.matchId,
          )
          .map((row) => row.matchId),
      );
    },

    hasDerived(matchIds) {
      return Promise.resolve(new Set(matchIds.filter((id) => derived.has(id))));
    },

    lastAttempts(matchIds) {
      const found = new Map<number, ReplayAttemptStatus>();
      for (const id of matchIds) {
        const status = attempts.get(id);
        if (status !== undefined) found.set(id, status);
      }
      return Promise.resolve(found);
    },
  };
}
