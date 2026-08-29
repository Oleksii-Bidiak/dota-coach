import {
  drainOrder,
  type CaptureEntitlement,
} from "../entitlements/entitlementStore";
import { HIGH_MMR_COHORT } from "./highMmrIngest";
import { accountCohort } from "./ingest";
import { isTerminalAttempt, type ReplayStore } from "./replayStore";

/**
 * Replay acquisition planning (SPEC-0037 §A).
 *
 * **Zero vendor calls here is structural, not a promise:** the only dependency
 * is a storage port, and a port that cannot reach a vendor cannot spend one.
 * That is the same construction SPEC-0036 used to keep the entitlement module
 * call-free, and it is why the dry-run acceptance criterion is testable at all.
 *
 * It is also why this module is SEPARATE from `replayAcquire.ts`, which does
 * the downloading: the moment planning and acquiring share a file, the import
 * pin below can no longer distinguish them, and the guarantee degrades from
 * structural to "somebody will notice".
 */

/**
 * Measured vendor property, not a game constant, and not a calibrated
 * threshold: SPEC-0033 got HTTP 200 at 1 day and at 14 days, and **502 at 57
 * days**, so a `.dem` lives somewhere in (14, 57) days. The exact edge is
 * unknown and a bisection costs vendor calls.
 *
 * 57 is deliberately the GENEROUS end. The authority on whether a replay still
 * exists is the CDN's own 502, not this filter — and being generous is cheap
 * in exactly one direction: a dead match costs one refused download, recorded
 * `expired` and never retried, while a filter set too tight would silently
 * drop matches that were still there. A window that errs toward asking is the
 * only kind that cannot lose data it could have had.
 */
export const REPLAY_WINDOW_DAYS = 57;

/**
 * Whose replays a full run walks, in order: every ENTITLED account by the
 * SPEC-0036 §c.3 drain order, then the etalon last.
 *
 * Etalon-last is founder decision D-3 carried over unchanged: our own
 * reference corpus may never take a turn away from someone paying for theirs.
 */
export function replayAcquisitionCohorts(
  entitlements: CaptureEntitlement[],
  nowMs: number,
): string[] {
  const accounts = drainOrder(entitlements, nowMs).map((row) =>
    accountCohort(row.steamAccountId),
  );
  return [...accounts, HIGH_MMR_COHORT];
}

export interface ReplayCohortPlan {
  cohort: string;
  /** In-window corpus matches for the cohort. */
  candidates: number;
  /** Already parsed — skipped with no vendor call (§A edge cases). */
  alreadyParsed: number;
  /**
   * Recorded `expired`: the CDN answered 502, the file is gone forever, and it
   * will never be asked about again. Counted separately from every other
   * skip, because permanent loss is the one number this spec exists to make
   * visible — folding it into "skipped" is how a run that lost data reads
   * like a run that had nothing to do.
   */
  permanentlyLost: number;
  /**
   * Recorded `unreachable`: a CDN that refuses this network, not a missing
   * file. Kept apart from `permanentlyLost` because merging them would report
   * a live replay as destroyed — and the two have opposite fixes. This number
   * shrinks by changing where we ask from, never by asking again.
   */
  unreachable: number;
  /** Attempted before without a terminal outcome — still queued. */
  retrying: number;
  /** What the run would acquire, oldest first. */
  queue: number[];
}

export interface ReplayAcquisitionPlan {
  windowDays: number;
  cohorts: ReplayCohortPlan[];
  /** Total matches the run would acquire across every cohort. */
  queued: number;
}

export interface ReplayPlanDeps {
  replays: ReplayStore;
  /** Injectable clock so the window edge is testable. */
  now?: () => number;
}

/**
 * The synthetic "cohort" name a `--match` request reports under (01.3-15,
 * SPEC-0089's designed sample). Not a real corpus cohort — `requireKnownCohort`
 * in the CLI is never consulted for this path — but every consumer of
 * `ReplayCohortPlan` (the printer, the summary) already keys off `.cohort`,
 * so a named placeholder reuses that shape instead of inventing a second one.
 */
export const EXPLICIT_MATCH_LIST_COHORT = "match-list";

/**
 * Plans an explicit id list (SPEC-0089 §G) rather than a cohort's own
 * candidates. Applies every guard `listCandidates`'s callers get — the
 * in-window filter, `hasDerived`, terminal attempts — but does NOT re-sort
 * the survivors: the caller's own order is preserved on purpose, because
 * SPEC-0089 §G's Chen-first ordering is a deliberate departure from
 * oldest-first that a re-sort here would silently undo.
 */
async function planExplicitMatchIds(
  deps: ReplayPlanDeps,
  matchIds: number[],
  since: number,
  refreshStale: boolean,
): Promise<ReplayCohortPlan> {
  const inWindow = await deps.replays.matchesInWindow(matchIds, since);
  // Preserves the caller's order — filtering, never sorting.
  const candidates = matchIds.filter((id) => inWindow.has(id));
  const parsed = await deps.replays.hasDerived(candidates);
  const attempts = await deps.replays.lastAttempts(candidates);
  // Only called when the flag is set (SPEC-0091, 01.4-01) — the unflagged
  // path costs exactly what it costs today, zero extra query included.
  const stale = refreshStale
    ? await deps.replays.staleDerived(candidates)
    : new Set<number>();

  const plan: ReplayCohortPlan = {
    cohort: EXPLICIT_MATCH_LIST_COHORT,
    candidates: candidates.length,
    alreadyParsed: 0,
    permanentlyLost: 0,
    unreachable: 0,
    retrying: 0,
    queue: [],
  };

  for (const matchId of candidates) {
    if (parsed.has(matchId) && !stale.has(matchId)) {
      plan.alreadyParsed += 1;
      continue;
    }
    const attempt = attempts.get(matchId);
    if (attempt !== undefined && isTerminalAttempt(attempt)) {
      if (attempt === "unreachable") plan.unreachable += 1;
      else plan.permanentlyLost += 1;
      continue;
    }
    if (attempt !== undefined) plan.retrying += 1;
    plan.queue.push(matchId);
  }
  return plan;
}

/**
 * What a run WOULD do, without doing any of it. Shared by `--dry-run` and (in
 * the acquisition loop that follows) by the run itself, so the plan an
 * operator reads and the work that happens cannot describe different things.
 *
 * `matchIds`, when present, BYPASSES cohort listing entirely (01.3-15's
 * `--match` door) — `cohorts` is ignored on that branch. A designed sample is
 * a list of match ids, not a cohort, and `planExplicitMatchIds` applies the
 * same window/parsed/terminal guards without re-deriving a cohort membership
 * these ids never had.
 *
 * `refreshStale`, when present, is threaded ONLY to `planExplicitMatchIds`
 * (SPEC-0091, 01.4-01 — D-02) — the cohort branch below is never touched by
 * it, structurally rather than by discipline: the two branches already share
 * nothing but `ReplayCohortPlan`'s output shape.
 */
export async function planReplayAcquisition(
  deps: ReplayPlanDeps,
  request: { cohorts: string[]; matchIds?: number[]; refreshStale?: boolean },
): Promise<ReplayAcquisitionPlan> {
  const now = deps.now ?? (() => Date.now());
  const since = Math.floor(now() / 1000) - REPLAY_WINDOW_DAYS * 24 * 60 * 60;

  const cohorts: ReplayCohortPlan[] = [];

  if (request.matchIds !== undefined) {
    cohorts.push(
      await planExplicitMatchIds(
        deps,
        request.matchIds,
        since,
        request.refreshStale === true,
      ),
    );
  } else {
    for (const cohort of request.cohorts) {
      const candidates = await deps.replays.listCandidates(cohort, since);
      const parsed = await deps.replays.hasDerived(candidates);
      const attempts = await deps.replays.lastAttempts(candidates);

      const plan: ReplayCohortPlan = {
        cohort,
        candidates: candidates.length,
        alreadyParsed: 0,
        permanentlyLost: 0,
        unreachable: 0,
        retrying: 0,
        queue: [],
      };

      for (const matchId of candidates) {
        if (parsed.has(matchId)) {
          plan.alreadyParsed += 1;
          continue;
        }
        const attempt = attempts.get(matchId);
        if (attempt !== undefined && isTerminalAttempt(attempt)) {
          // Both leave the pool; only one of them means the file is gone.
          if (attempt === "unreachable") plan.unreachable += 1;
          else plan.permanentlyLost += 1;
          continue;
        }
        if (attempt !== undefined) plan.retrying += 1;
        plan.queue.push(matchId);
      }
      cohorts.push(plan);
    }
  }

  return {
    windowDays: REPLAY_WINDOW_DAYS,
    cohorts,
    queued: cohorts.reduce((sum, plan) => sum + plan.queue.length, 0),
  };
}
