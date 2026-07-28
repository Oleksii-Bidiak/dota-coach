import { ingestHighMmrCohort } from "../corpus/highMmrIngest";
import { accountCohort, ingestAccountCohort } from "../corpus/ingest";
import type { IngestRun, IngestRunStore } from "../corpus/ingestRunStore";
import { ingestPublicCohort } from "../corpus/publicIngest";
import type { CorpusContext, createCorpusContext } from "../corpus/run";

/**
 * Starts and supervises a corpus ingest on behalf of the operator console
 * (SPEC-0011). The CLI still calls the ingest functions directly; this adds
 * the run row, the background execution and the outcome recording around them.
 */

export type IngestRequest =
  | { cohort: "account"; steamAccountId: number; maxCalls?: number }
  | { cohort: "public"; count: number; maxCalls?: number }
  | { cohort: "high-mmr"; count: number; maxCalls?: number };

/**
 * How a run gets its vendor clients and budget. Injected rather than imported:
 * `createCorpusContext` reads process env and builds a REAL STRATZ client, so
 * a service that called it directly would make a route test capable of
 * spending live quota through a fire-and-forget background task.
 */
export type CorpusContextFactory = typeof createCorpusContext;

/** The label the run is stored and deduplicated under. */
export function cohortLabel(request: IngestRequest): string {
  return request.cohort === "account"
    ? accountCohort(request.steamAccountId)
    : request.cohort;
}

const requestedCount = (request: IngestRequest): number | undefined =>
  request.cohort === "account" ? undefined : request.count;

export interface IngestRunDeps {
  runs: IngestRunStore;
  createContext: CorpusContextFactory;
  log: (message: string) => void;
}

/**
 * Inserts the run row (which is the lock) and returns as soon as it exists.
 * The ingest itself runs detached: a full history takes minutes to an hour,
 * and a request that waits for it is a timeout waiting to happen.
 *
 * Throws `RunInProgressError` when another run holds the lock — the caller
 * turns that into 409. Returns the row plus the promise the background work
 * settles on, so a test can await what production deliberately does not.
 */
export async function startIngestRun(
  deps: IngestRunDeps,
  request: IngestRequest,
): Promise<{ run: IngestRun; completed: Promise<void> }> {
  const run = await deps.runs.start(
    cohortLabel(request),
    requestedCount(request),
  );
  return { run, completed: execute(deps, run.id, request) };
}

async function execute(
  deps: IngestRunDeps,
  runId: string,
  request: IngestRequest,
): Promise<void> {
  let context: CorpusContext | undefined;
  try {
    context = await deps.createContext({
      // An operator may only LOWER the ceiling. `createCorpusContext` caps at
      // DEFAULT_RUN_CALL_CAP and trims to the interactive floor, so passing a
      // larger number changes nothing — the console cannot outspend the CLI.
      maxCalls: request.maxCalls,
      log: deps.log,
    });
    const ingestDeps = {
      ...context.deps,
      onProgress: (summary: {
        discovered: number;
        alreadyCached: number;
        fetched: number;
        skipped: number;
      }) => {
        void deps.runs.heartbeat(runId, summary);
      },
    };

    const summary =
      request.cohort === "account"
        ? await ingestAccountCohort(ingestDeps, {
            steamAccountId: request.steamAccountId,
          })
        : request.cohort === "public"
          ? await ingestPublicCohort(ingestDeps, { count: request.count })
          : await ingestHighMmrCohort(ingestDeps, { count: request.count });

    await deps.runs.finish(runId, {
      // `stoppedEarly` is a clean stop — the call ceiling or the daily budget
      // did its job — so it is not a failure, and re-running continues.
      status: summary.stoppedEarly === undefined ? "done" : "stopped",
      summary,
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
