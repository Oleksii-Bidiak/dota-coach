/**
 * Storage seam for the playback capture (SPEC-0026). One CLI is the only
 * writer; the absence of a row is load-bearing (it keeps a match a retry
 * candidate), which is why there is no "empty" marker to write — see the
 * `match_playback` schema comment.
 */
export interface PlaybackStore {
  /**
   * Corpus matches of `cohort` whose match started at or after
   * `sinceEpochSeconds`, newest first. Reads the corpus provenance labels
   * joined to the cached match payloads — a match the corpus never ingested
   * is not a candidate, so capture always runs AFTER `corpus:ingest`.
   */
  listCandidates(cohort: string, sinceEpochSeconds: number): Promise<number[]>;
  /** Existence only — never pulls the ~800 KB jsonb to answer "have it?". */
  hasPlayback(matchIds: number[]): Promise<Set<number>>;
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
): PlaybackStore & { stored: Map<number, unknown> } {
  const stored = new Map<number, unknown>();

  return {
    stored,

    listCandidates(cohort, sinceEpochSeconds) {
      return Promise.resolve(
        candidates
          .filter(
            (row) =>
              row.cohort === cohort &&
              row.startEpochSeconds >= sinceEpochSeconds,
          )
          .map((row) => row.matchId)
          .sort((a, b) => b - a),
      );
    },

    hasPlayback(matchIds) {
      return Promise.resolve(new Set(matchIds.filter((id) => stored.has(id))));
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
