/**
 * Storage seam for replay acquisition (SPEC-0037 §A). One operator CLI is the
 * only writer — no HTTP route may reach this, which is a fair-play boundary
 * and not merely a layering preference (§Fair-play).
 *
 * The state model mirrors the playback pair deliberately: absence of a derived
 * row is what keeps a match a candidate, so an outcome marker lives in its own
 * table rather than as a sentinel in the output.
 */

import { assertDerivedShape } from "./readDerivedPlayback";
import { PARSER_VERSION } from "./replayParse";

/**
 * How the last acquisition attempt ended. `expired` is TERMINAL: the CDN
 * answered 502, the `.dem` is gone forever, and a replay cannot be
 * re-requested — re-asking would spend a vendor call on a certainty.
 */
export const REPLAY_ATTEMPT_STATUSES = [
  "expired",
  "no-salt",
  "failed",
  "unreachable",
] as const;

export type ReplayAttemptStatus = (typeof REPLAY_ATTEMPT_STATUSES)[number];

/**
 * Statuses that take a match out of the candidate pool.
 *
 * `expired` is permanent: the file is gone. `unreachable` is **not a claim
 * about the file** — it is a claim about this network's reach, measured
 * 2026-08-11 and recorded here because the two look identical from inside a
 * run and cost very different things to get wrong.
 *
 * What was measured: the replay host is not one CDN. Clusters that answer from
 * `Google-Edge-Cache` served every replay we hold (271, 153, 184 → HTTP 200),
 * while clusters 413/414/417 answer from `Lego Server` and `Tengine` and
 * refuse with 418, 403 and connect timeouts. All three refusing matches are
 * STRATZ `regionId` 2; all three serving ones are regions 3, 5 and 8. Corpus
 * wide, region 2 accounts for **211 of 274 acquisition failures** and parses
 * at 11%, and **all 45 matches still queued in `public:CRUSADER_ARCHON` are
 * region 2** — a queue that would spend a vendor call per match per week
 * forever to hear the same refusal.
 *
 * So it is terminal for the POOL and reversible in fact: if the operator's
 * network reaches those hosts later, `clearAttempt` puts the match back. That
 * is the difference this status exists to keep — `failed` retries forever and
 * `expired` says a file died that is still there.
 */
export const isTerminalAttempt = (status: ReplayAttemptStatus): boolean =>
  status === "expired" || status === "unreachable";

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
   * Of `matchIds`, the ones whose cached `startDateTime` is still at or after
   * `sinceEpochSeconds` — the same in-window predicate `listCandidates`
   * applies, but for an EXPLICIT id list rather than a cohort (01.3-15 Task
   * 5, the `--match` door SPEC-0089's designed sample is acquired through).
   * An id with no cached row at all (never ingested) is simply absent from
   * the result, exactly as a cohort candidate without `startDateTime` is
   * "simply not a candidate" — see `listCandidates`'s own comment.
   */
  matchesInWindow(
    matchIds: number[],
    sinceEpochSeconds: number,
  ): Promise<Set<number>>;
  /**
   * Of `matchIds`, the ones already parsed **by a parser that extracted
   * everything today's one does**. Existence only — never pulls the ~500 kB
   * jsonb to answer "have it?".
   *
   * The qualifier is load-bearing since SPEC-0037 §F: a row holding only
   * positions is not done, and counting it as done would quietly retire the
   * matches whose replays are still downloadable. A row that records WHY a
   * stream is missing (`creepDeathsUnavailable`) is done — the parser looked,
   * and asking again next week changes nothing but the bandwidth bill.
   */
  hasDerived(matchIds: number[]): Promise<Set<number>>;
  /**
   * Of `matchIds`, the ones that HAVE a derived row whose `parser_version`
   * differs from the version this code runs today (SPEC-0091, 01.4-01) — a
   * DIFFERENT question from `hasDerived`'s ("was this match EVER successfully
   * parsed"), never a second opinion on it. An id with NO derived row at all
   * is absent from the result, not stale — that is `hasDerived`'s business.
   *
   * Exact STRING INEQUALITY only, never an ordering comparison: the version is
   * an authoring-date label stamped onto banked rows and matched by equality,
   * not a sort key (`replayParse.ts:178-183` — the current value deliberately
   * reads chronologically earlier than one it already superseded once). A NULL
   * `parser_version` counts as stale, the same way an absent stream in a
   * decomposed row reads as unattempted.
   *
   * Deliberately no version parameter: the store owns the CURRENT version,
   * exactly as `derivedIsComplete()` owns the definition of "parsed" — which
   * keeps `PARSER_VERSION`, and through it `node:fs/promises` and
   * `goParserLauncher`'s transitive imports, out of `replayPlan.ts`.
   */
  staleDerived(matchIds: number[]): Promise<Set<number>>;
  /**
   * The last recorded outcome per match, for the ones that have one. A Map
   * rather than a Set of terminals because the run summary has to distinguish
   * "gone forever" from "will be retried" — collapsing them would hide
   * permanent loss, which is the one thing this spec exists to surface.
   */
  lastAttempts(matchIds: number[]): Promise<Map<number, ReplayAttemptStatus>>;
  /**
   * Last write wins. This said "first write wins, ever — re-parsing cannot
   * happen anyway, because the `.dem` is gone by then" until SPEC-0037 §F
   * re-downloaded the corpus to teach the parser creep deaths. A derived row is
   * a function of a replay and our parser, so it re-derives when the parser
   * does; ADR-0006's store-once rule is about vendor payloads, which are facts.
   */
  putDerived(matchId: number, raw: unknown): Promise<void>;
  /**
   * The stored payload, for `readDerivedPlayback`. Undefined = never parsed —
   * data, not error, exactly like `PlaybackStore.getPlayback`.
   */
  getDerived(matchId: number): Promise<unknown>;
  /**
   * Records how an attempt ended. Last write wins: only the newest outcome
   * matters, and a match that recovers from `no-salt` to parsed simply stops
   * being asked about.
   */
  markAttempt(
    matchId: number,
    status: ReplayAttemptStatus,
    detail?: string,
  ): Promise<void>;
  /**
   * Drops a match's attempt row once it has parsed successfully.
   *
   * Not tidiness. Measured on the first bulk run (2026-08-05): 85 rows still
   * said `no-salt` for matches that were parsed on the next pass, because
   * `no-salt` is the NORMAL first outcome — a match is requested on one run
   * and collected on the next. The planner reads `hasDerived` first so nothing
   * behaved wrongly, but the table itself was stating something false, and a
   * diagnostic table nobody can trust is worse than none.
   */
  clearAttempt(matchId: number): Promise<void>;
  /**
   * Remembers which Valve CDN host this match's replay came from (SPEC-0052).
   *
   * First write wins — the cluster a match was served from is a fact about that
   * match, so a second observation is the same fact. It is recorded BEFORE the
   * download rather than after a successful parse, because the reach report
   * most needs the cluster of the matches that did NOT parse.
   *
   * Kept out of `markAttempt` on purpose: that row is deleted the moment a
   * match parses, and a cluster that vanishes on success is useless to a rate
   * whose numerator is exactly the successes.
   */
  observeCluster(matchId: number, cluster: number): Promise<void>;
}

/** In-memory adapter — tests without Postgres. */
export function createMemoryReplayStore(
  candidates: { matchId: number; cohort: string; startEpochSeconds: number }[],
): ReplayStore & {
  derived: Map<number, unknown>;
  attempts: Map<number, ReplayAttemptStatus>;
  clusters: Map<number, number>;
  derivedVersions: Map<number, string>;
} {
  const derived = new Map<number, unknown>();
  const attempts = new Map<number, ReplayAttemptStatus>();
  const clusters = new Map<number, number>();
  // The version each putDerived call stamped — mirrors the Postgres adapter's
  // parser_version column, so a memory-store test can only produce a STALE
  // row the way production does: by writing an older version directly, never
  // by putDerived behaving differently (SPEC-0091, 01.4-01).
  const derivedVersions = new Map<number, string>();

  return {
    derived,
    attempts,
    clusters,
    derivedVersions,

    observeCluster(matchId, cluster) {
      // First write wins, mirroring the Postgres adapter's DO NOTHING.
      if (!clusters.has(matchId)) clusters.set(matchId, cluster);
      return Promise.resolve();
    },

    // `async` so a refusal is a REJECTED promise, not a synchronous throw:
    // the Postgres adapter is async and would reject, and two adapters that
    // fail in different shapes is how a caller's try/catch ends up correct
    // against one of them.
    async putDerived(matchId, raw) {
      // Mirrors the Postgres adapter's write-time shape check for the same
      // reason its `hasDerived` mirrors the jsonb predicate: a memory adapter
      // that accepted payloads the real store refuses would let the
      // acquisition tests pass on behaviour production does not have.
      assertDerivedShape(raw, matchId);
      derived.set(matchId, raw);
      // Mirrors the Postgres adapter's unconditional parser_version stamp on
      // every write (putDerived is last-write-wins) — a memory adapter that
      // stamped a different version, or none, would let a test pass on
      // behaviour production does not have.
      derivedVersions.set(matchId, PARSER_VERSION);
    },

    getDerived(matchId) {
      return Promise.resolve(derived.get(matchId));
    },

    markAttempt(matchId, status) {
      attempts.set(matchId, status);
      return Promise.resolve();
    },

    clearAttempt(matchId) {
      attempts.delete(matchId);
      return Promise.resolve();
    },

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

    matchesInWindow(matchIds, sinceEpochSeconds) {
      // Any cohort row for the id answers — the window question is about the
      // match, not about which cohort happened to label it, and a designed
      // sample's ids were never labelled with a cohort of their own to begin
      // with (mirrors the Postgres adapter's plain `matches` lookup).
      const byId = new Map(candidates.map((row) => [row.matchId, row]));
      const inWindow = new Set<number>();
      for (const matchId of matchIds) {
        const row = byId.get(matchId);
        if (row !== undefined && row.startEpochSeconds >= sinceEpochSeconds) {
          inWindow.add(matchId);
        }
      }
      return Promise.resolve(inWindow);
    },

    hasDerived(matchIds) {
      // Mirrors the Postgres predicate, including its creep-deaths clause —
      // a memory adapter that answered a different question would let a test
      // pass on behaviour the real store does not have.
      const complete = (raw: unknown): boolean =>
        typeof raw === "object" &&
        raw !== null &&
        ("creepDeaths" in raw || "creepDeathsUnavailable" in raw);
      return Promise.resolve(
        new Set(matchIds.filter((id) => complete(derived.get(id)))),
      );
    },

    staleDerived(matchIds) {
      // Of the ids present in `derived` (a derived row exists), the ones
      // whose stamped version is not today's — a missing `derivedVersions`
      // entry counts as stale, mirroring a NULL parser_version column.
      return Promise.resolve(
        new Set(
          matchIds.filter(
            (id) =>
              derived.has(id) && derivedVersions.get(id) !== PARSER_VERSION,
          ),
        ),
      );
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
