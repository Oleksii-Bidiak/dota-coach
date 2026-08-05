import { DotaClientError, type ReplaySource } from "@dotacoach/dota-client";

import { planReplayAcquisition, type ReplayPlanDeps } from "./replayPlan";
import { replayUrl, type ReplayDownloader } from "./replayDownload";
import type { ReplayParser } from "./replayParse";
import type { ReplayStore } from "./replayStore";
import { stopOrThrow } from "./runStop";

/**
 * The acquisition loop (SPEC-0037 §A): request → download → parse → delete.
 *
 * Sequential by construction, never parallel: this is a free third-party API
 * and a 56 MB transfer per match, and the rule against bursting a shared free
 * tier is not negotiable for a bulk job that runs unattended for hours.
 *
 * The disk gate (`dataBudget.ts`) is passed by the CALLER before this is
 * entered — the brake exists ahead of the engine on purpose, so "refuses
 * before downloading anything" cannot be undone by reordering two lines here.
 */

/** Where a transient `.dem` lives while it is being parsed. */
export interface ReplayFileStore {
  pathFor(matchId: number): string;
  /** Must never throw for a file that is already gone — see the `finally`. */
  remove(path: string): Promise<void>;
}

export interface ReplayAcquireDeps extends ReplayPlanDeps {
  replays: ReplayStore;
  salts: ReplaySource;
  downloader: ReplayDownloader;
  parser: ReplayParser;
  files: ReplayFileStore;
  /** Every OpenDota call goes through this (ADR-0012). */
  budget: { consume(vendor: string): Promise<void> };
  log: (message: string) => void;
}

export interface ReplayAcquisitionSummary {
  /** Parse jobs asked for. These carry no salt YET — next run collects them. */
  requested: number;
  downloaded: number;
  parsed: number;
  /**
   * Counted separately from `downloaded` even though every download is
   * deleted: this number IS the evidence that the `finally` ran. If it ever
   * drifts below `downloaded`, 56 MB files are accumulating somewhere.
   */
  deleted: number;
  /** HTTP 502 — the replay is gone from Valve forever. Permanent loss. */
  expired: number;
  /** No salt available this run. Retried next run. */
  noSalt: number;
  /** Downloaded but the parse threw. Retryable; the `.dem` was still deleted. */
  failed: number;
  stoppedEarly?: "max-calls" | "budget" | "rate-limit";
}

const emptySummary = (): ReplayAcquisitionSummary => ({
  requested: 0,
  downloaded: 0,
  parsed: 0,
  deleted: 0,
  expired: 0,
  noSalt: 0,
  failed: 0,
});

export async function acquireReplays(
  deps: ReplayAcquireDeps,
  request: { cohorts: string[]; maxMatches?: number },
): Promise<ReplayAcquisitionSummary> {
  const plan = await planReplayAcquisition(deps, request);
  const summary = emptySummary();
  // A ceiling in MATCHES rather than calls, unlike every other CLI here. The
  // scarce thing in this loop is not quota — it is a 56 MB transfer and a
  // parse per match, so "how many matches" is the number an operator can
  // actually reason about before starting something that runs for hours.
  const ceiling = request.maxMatches ?? Number.POSITIVE_INFINITY;
  let touched = 0;

  for (const cohort of plan.cohorts) {
    if (cohort.queue.length > 0) {
      deps.log(`${cohort.cohort}: ${cohort.queue.length} to acquire`);
    }
    for (const matchId of cohort.queue) {
      if (touched >= ceiling) {
        deps.log(`stopping at --max-matches ${ceiling}`);
        return { ...summary, stoppedEarly: "max-calls" };
      }
      touched += 1;
      try {
        // One line per match BEFORE the work, not after. A replay is ~65 MB
        // and the measured link to Valve's CDN runs at 0.11 MB/s, so a single
        // match occupies this loop for ~10 minutes — and with no line at all a
        // healthy run is indistinguishable from a hang, which cost an hour of
        // diagnosis on 2026-08-06 before the throughput was measured.
        deps.log(
          `[${touched}/${cohort.queue.length}] match ${matchId}: requesting`,
        );
        await acquireOne(deps, matchId, summary);
      } catch (error) {
        // A budget or per-run ceiling stop is clean: everything parsed stays
        // parsed and the next run resumes from here. Anything else is real.
        return stopReplayRun(error, summary, deps.log);
      }
    }
  }
  return summary;
}

/**
 * Vendor rate limiting is a clean stop, not a crash — checked here BEFORE
 * delegating to the shared helper, exactly as `publicIngest` does.
 *
 * It matters most for the run this loop is built for: hours, unattended, over
 * hundreds of matches. Letting a 429 escape would replace the summary — which
 * is the only record of what was parsed and what was permanently lost — with a
 * stack trace, and the operator would not know where to resume.
 */
function stopReplayRun(
  error: unknown,
  summary: ReplayAcquisitionSummary,
  log: (message: string) => void,
): ReplayAcquisitionSummary {
  if (error instanceof DotaClientError && error.code === "RATE_LIMITED") {
    log(`${error.message} — stopping; everything parsed stays parsed.`);
    return { ...summary, stoppedEarly: "rate-limit" };
  }
  return stopOrThrow(error, summary, log);
}

async function acquireOne(
  deps: ReplayAcquireDeps,
  matchId: number,
  summary: ReplayAcquisitionSummary,
): Promise<void> {
  // Outside every catch below: a budget refusal must end the RUN, not be
  // recorded against the match as if the match were at fault.
  await deps.budget.consume("opendota");
  const facts = await deps.salts.fetchReplayFacts(matchId);

  if (facts.salt === undefined || facts.cluster === undefined) {
    await deps.budget.consume("opendota");
    await deps.salts.requestMatchParse(matchId);
    await deps.replays.markAttempt(
      matchId,
      "no-salt",
      "parse requested; OpenDota's queue takes 2–5 minutes",
    );
    summary.requested += 1;
    summary.noSalt += 1;
    return;
  }

  const path = deps.files.pathFor(matchId);
  let downloaded = false;
  try {
    const outcome = await deps.downloader.download(
      replayUrl(matchId, facts.salt, facts.cluster),
      path,
    );
    if (outcome === "expired") {
      await deps.replays.markAttempt(
        matchId,
        "expired",
        "HTTP 502 from the replay CDN — the file is gone and cannot be re-requested",
      );
      summary.expired += 1;
      deps.log(`match ${matchId}: EXPIRED — permanently lost`);
      return;
    }
    downloaded = true;
    summary.downloaded += 1;
    deps.log(`match ${matchId}: downloaded, parsing`);

    await deps.replays.putDerived(matchId, await deps.parser.parse(path));
    // `no-salt` is the NORMAL first outcome — requested on one run, collected
    // on the next — so leaving the row behind would make the attempts table
    // claim a parsed match had failed.
    await deps.replays.clearAttempt(matchId);
    summary.parsed += 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await deps.replays.markAttempt(matchId, "failed", message);
    summary.failed += 1;
    deps.log(`match ${matchId}: ${message}`);
  } finally {
    // The one line this whole storage policy hangs on. A failed parse that
    // leaves a 56 MB file behind fills the disk in a week, and the failure
    // that causes it is exactly the case nobody tests by hand.
    if (downloaded) {
      await deps.files.remove(path);
      summary.deleted += 1;
    }
  }
}
