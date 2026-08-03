/**
 * Storage seam for the playback capture (SPEC-0026). One CLI is the only
 * writer; the absence of a row is load-bearing (it keeps a match a retry
 * candidate), which is why there is no "empty" marker to write — see the
 * `match_playback` schema comment.
 */
export interface PlaybackStore {
  /**
   * Corpus matches of `cohort` whose match started at or after
   * `sinceEpochSeconds`, **oldest first** (SPEC-0036 §c.4, amending
   * SPEC-0026's newest-first). Reads the corpus provenance labels joined to
   * the cached match payloads — a match the corpus never ingested is not a
   * candidate, so capture always runs AFTER `corpus:ingest`.
   */
  listCandidates(cohort: string, sinceEpochSeconds: number): Promise<number[]>;
  /**
   * Of `matchIds`, the ones whose last EMPTY answer is at or after
   * `sinceEpochMs` — the weekly retry cadence (SPEC-0036 §c.5). Absence of a
   * `match_playback` row stays the retry state; this only says "not yet".
   */
  recentEmptyAttempts(
    matchIds: number[],
    sinceEpochMs: number,
  ): Promise<Set<number>>;
  /** Records an empty answer. Last write wins — only the newest one matters. */
  markEmptyAttempt(matchId: number, atEpochMs: number): Promise<void>;
  /** Existence only — never pulls the ~800 KB jsonb to answer "have it?". */
  hasPlayback(matchIds: number[]): Promise<Set<number>>;
  /**
   * Counts for the coverage line (SPEC-0036 §e): in-window corpus matches of
   * `cohort`, and how many of them have stored playback. Empty captures count
   * as UNCAPTURED — that is the honest number, and the one a subscriber is
   * actually asking about.
   */
  coverage(
    cohort: string,
    sinceEpochSeconds: number,
  ): Promise<{ inWindow: number; captured: number }>;
  /** First write wins, ever — a stored capture is immutable (ADR-0006). */
  putPlayback(matchId: number, raw: unknown): Promise<void>;
  /**
   * The stored raw payload, for `mapStratzPlayback` (SPEC-0021 freeze
   * frames). Undefined = never captured / past the window — data, not error.
   */
  getPlayback(matchId: number): Promise<unknown>;
}

/** In-memory adapter — tests without Postgres. */
export function createMemoryPlaybackStore(
  candidates: { matchId: number; cohort: string; startEpochSeconds: number }[],
): PlaybackStore & {
  stored: Map<number, unknown>;
  emptyAttempts: Map<number, number>;
} {
  const stored = new Map<number, unknown>();
  const emptyAttempts = new Map<number, number>();

  return {
    stored,
    emptyAttempts,

    listCandidates(cohort, sinceEpochSeconds) {
      return Promise.resolve(
        candidates
          .filter(
            (row) =>
              row.cohort === cohort &&
              row.startEpochSeconds >= sinceEpochSeconds,
          )
          // Oldest first: the match nearest the window edge is the one a
          // stopped run loses forever (SPEC-0036 §c.4).
          .sort(
            (a, b) =>
              a.startEpochSeconds - b.startEpochSeconds ||
              a.matchId - b.matchId,
          )
          .map((row) => row.matchId),
      );
    },

    recentEmptyAttempts(matchIds, sinceEpochMs) {
      return Promise.resolve(
        new Set(
          matchIds.filter(
            (id) => (emptyAttempts.get(id) ?? -Infinity) >= sinceEpochMs,
          ),
        ),
      );
    },

    markEmptyAttempt(matchId, atEpochMs) {
      emptyAttempts.set(matchId, atEpochMs);
      return Promise.resolve();
    },

    hasPlayback(matchIds) {
      return Promise.resolve(new Set(matchIds.filter((id) => stored.has(id))));
    },

    coverage(cohort, sinceEpochSeconds) {
      const inWindow = candidates.filter(
        (row) =>
          row.cohort === cohort && row.startEpochSeconds >= sinceEpochSeconds,
      );
      return Promise.resolve({
        inWindow: inWindow.length,
        captured: inWindow.filter((row) => stored.has(row.matchId)).length,
      });
    },

    putPlayback(matchId, raw) {
      if (!stored.has(matchId)) stored.set(matchId, raw);
      return Promise.resolve();
    },

    getPlayback(matchId) {
      return Promise.resolve(stored.get(matchId));
    },
  };
}
