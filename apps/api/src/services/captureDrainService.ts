import { HIGH_MMR_COHORT } from "../corpus/highMmrIngest";
import {
  accountCohort,
  ingestAccountCohort,
  type CorpusRunSummary,
} from "../corpus/ingest";
import type { IngestRun, IngestRunStore } from "../corpus/ingestRunStore";
import {
  capturePlayback,
  EMPTY_RETRY_INTERVAL_MS,
  type PlaybackCaptureSummary,
} from "../corpus/playbackCapture";
import type { PlaybackStore } from "../corpus/playbackStore";
import type { CorpusContext } from "../corpus/run";
import {
  drainOrder,
  type EntitlementStore,
} from "../entitlements/entitlementStore";
import type { CorpusContextFactory } from "./ingestRunService";

/**
 * The capture drain (SPEC-0036 §c): keep the playback we have PROMISED people
 * up to date, inside the measured call budget.
 *
 * One code path behind three triggers — the daily timer, the admin button and
 * the `--entitled` CLI — because the thing that must not drift between them is
 * the ORDER work is done in, and an order that exists in three copies is an
 * order that exists in none.
 *
 * The run row is the lock and it is SHARED with corpus ingests: both spend the
 * same free-tier quota, so they may never overlap.
 */

export type CaptureRequest =
  /** One account, entitled or not — an operator asking on purpose. */
  | { steamAccountId: number }
  /** The Immortal etalon on its own. */
  | { cohort: "high-mmr" }
  /** Every entitled account in drain order, then the etalon. */
  | { all: true };

/** What one cohort's turn produced. */
export interface CohortDrainResult {
  cohort: string;
  /**
   * Absent for the etalon: `high-mmr` is filled by a counted ladder ingest,
   * not by the incremental per-account one, so there is nothing to run here.
   */
  ingest?: CorpusRunSummary;
  capture: PlaybackCaptureSummary;
}

export interface CaptureDrainSummary {
  cohorts: CohortDrainResult[];
  /**
   * Entitled accounts the run never got to, IN DRAIN ORDER — the visible half
   * of a visible stop (§c.6). A budget stop that only said "stopped" would
   * hide exactly the thing an operator needs: who did not get their capture.
   */
  notReached: number[];
  stoppedEarly?: "max-calls" | "budget" | "rate-limit";
}

export interface CaptureDrainDeps {
  runs: IngestRunStore;
  entitlements: EntitlementStore;
  /**
   * Injected rather than built from `context.db`: the drain's storage seam is
   * not the vendor context's business, and a service that reached for a
   * connection itself could not be tested without one.
   */
  playback: PlaybackStore;
  /** Injected for the same reason as the ingest's: a route test must not be
   * able to spend live quota through a fire-and-forget background task. */
  createContext: CorpusContextFactory;
  log: (message: string) => void;
  /** Ceiling for one tick (env `CAPTURE_DAILY_CALL_CAP`). */
  maxCalls?: number;
  now?: () => number;
}

/** The label the drain's run row is stored under. */
export function captureRunCohort(request: CaptureRequest): string {
  if ("steamAccountId" in request) return accountCohort(request.steamAccountId);
  if ("cohort" in request) return request.cohort;
  // Not a corpus cohort — the drain spans many. Named so the console can tell
  // a full drain from a single-account one at a glance.
  return "entitled";
}

/**
 * Inserts the run row (which is the lock) and returns as soon as it exists.
 * The drain itself runs detached — a full tick is up to two hours of paced,
 * sequential vendor calls, and a request that waited for it would time out.
 *
 * Throws `RunInProgressError` when an ingest or another drain holds the lock.
 * Returns the row plus the promise the background work settles on, so the CLI
 * (and a test) can await what the endpoint deliberately does not.
 */
export async function startCaptureDrain(
  deps: CaptureDrainDeps,
  request: CaptureRequest,
): Promise<{ run: IngestRun; completed: Promise<void> }> {
  const run = await deps.runs.start(
    captureRunCohort(request),
    undefined,
    "capture",
  );
  return { run, completed: execute(deps, run.id, request) };
}

async function execute(
  deps: CaptureDrainDeps,
  runId: string,
  request: CaptureRequest,
): Promise<void> {
  const now = deps.now ?? (() => Date.now());
  let context: CorpusContext | undefined;
  try {
    context = await deps.createContext({
      maxCalls: deps.maxCalls,
      log: deps.log,
    });
    const summary = await drain(deps, context, runId, request, now);
    await deps.runs.finish(runId, {
      // A clean stop is not a failure: everything captured stays captured and
      // the next tick resumes from the accounts this one never reached.
      status: summary.stoppedEarly === undefined ? "done" : "stopped",
      summary: rollUp(summary),
      detail: summary,
      callsSpent: context.metered.callsSpent(),
    });
  } catch (error) {
    await deps.runs.finish(runId, {
      status: "failed",
      callsSpent: context?.metered.callsSpent(),
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    await context?.close();
  }
}

/**
 * The four scalar columns on the run row describe the CAPTURE half — that is
 * what the drain exists to do, and it is what the console's run line reads.
 * The ingest half and the per-account breakdown live in the structured
 * summary, where they cannot be mistaken for capture numbers.
 */
function rollUp(summary: CaptureDrainSummary): CorpusRunSummary {
  const total = (pick: (result: CohortDrainResult) => number): number =>
    summary.cohorts.reduce((sum, result) => sum + pick(result), 0);
  return {
    cohort: "capture",
    discovered: total((result) => result.capture.candidates),
    alreadyCached: total((result) => result.capture.alreadyStored),
    fetched: total((result) => result.capture.captured),
    skipped: total((result) => result.capture.skipped),
    ...(summary.stoppedEarly === undefined
      ? {}
      : { stoppedEarly: summary.stoppedEarly }),
  };
}

async function drain(
  deps: CaptureDrainDeps,
  context: CorpusContext,
  runId: string,
  request: CaptureRequest,
  now: () => number,
): Promise<CaptureDrainSummary> {
  const accounts = await targetAccounts(deps, request, now());
  // The etalon is appended LAST, always (founder decision D-3): it is our own
  // reference corpus, and it may never take a call away from someone who is
  // paying for their own.
  const wantsEtalon =
    "all" in request || ("cohort" in request && request.cohort === "high-mmr");

  const summary: CaptureDrainSummary = { cohorts: [], notReached: [] };

  for (const [index, steamAccountId] of accounts.entries()) {
    const cohort = accountCohort(steamAccountId);
    deps.log(`drain: ${cohort} (${index + 1}/${accounts.length})`);

    // D-1: ingest first. Capture candidates come from `corpus_labels`, so an
    // entitled stranger whose history was never ingested would have zero
    // candidates forever — a promise silently kept by doing nothing.
    const ingest = await ingestAccountCohort(
      { ...context.deps, onProgress: () => heartbeat(deps, runId, summary) },
      { steamAccountId },
    );
    if (ingest.stoppedEarly !== undefined) {
      summary.cohorts.push({ cohort, ingest, capture: emptyCapture(cohort) });
      summary.stoppedEarly = ingest.stoppedEarly;
      summary.notReached = accounts.slice(index + 1);
      return summary;
    }

    const capture = await capturePlayback(
      {
        playbackSource: context.stratz,
        playback: deps.playback,
        log: deps.log,
        now,
      },
      { cohort, retryEmptyAfterMs: EMPTY_RETRY_INTERVAL_MS },
    );
    summary.cohorts.push({ cohort, ingest, capture });
    // Stamped even on a stopped capture: the account HAD its turn, and not
    // stamping it would send the same account to the head of the queue
    // tomorrow while the tail never moves.
    await deps.entitlements.markDrained(steamAccountId, new Date(now()));
    heartbeat(deps, runId, summary);

    if (capture.stoppedEarly !== undefined) {
      summary.stoppedEarly = capture.stoppedEarly;
      summary.notReached = accounts.slice(index + 1);
      return summary;
    }
  }

  if (wantsEtalon) {
    const capture = await capturePlayback(
      {
        playbackSource: context.stratz,
        playback: deps.playback,
        log: deps.log,
        now,
      },
      {
        cohort: HIGH_MMR_COHORT,
        retryEmptyAfterMs: EMPTY_RETRY_INTERVAL_MS,
      },
    );
    summary.cohorts.push({ cohort: HIGH_MMR_COHORT, capture });
    if (capture.stoppedEarly !== undefined) {
      summary.stoppedEarly = capture.stoppedEarly;
    }
  }
  return summary;
}

/** Which accounts this request drains, already in order. */
async function targetAccounts(
  deps: CaptureDrainDeps,
  request: CaptureRequest,
  nowMs: number,
): Promise<number[]> {
  if ("steamAccountId" in request) return [request.steamAccountId];
  if ("cohort" in request) return [];
  const entitled = await deps.entitlements.list();
  return drainOrder(entitled, nowMs).map((row) => row.steamAccountId);
}

const emptyCapture = (cohort: string): PlaybackCaptureSummary => ({
  cohort,
  candidates: 0,
  alreadyStored: 0,
  captured: 0,
  empty: 0,
  emptySkipped: 0,
  skipped: 0,
});

/**
 * Keeps the lock alive and the console honest. Fire-and-forget on purpose: a
 * failed heartbeat write must not abort a drain that is otherwise fine — the
 * stale sweep is the backstop for a run that really did die.
 */
function heartbeat(
  deps: CaptureDrainDeps,
  runId: string,
  summary: CaptureDrainSummary,
): void {
  void deps.runs.heartbeat(runId, rollUp(summary));
}
