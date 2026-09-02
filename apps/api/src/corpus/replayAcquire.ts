import { DotaClientError, type ReplaySource } from "@dotacoach/dota-client";

import { planReplayAcquisition, type ReplayPlanDeps } from "./replayPlan";
import {
  isCdnRefusal,
  isMatchScopedFailure,
  replayUrl,
  type ReplayDownloader,
} from "./replayDownload";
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

/** Where a `.dem` lives between its download and a successful parse. */
export interface ReplayFileStore {
  pathFor(matchId: number): string;
  /** Must never throw for a file that is already gone. */
  remove(path: string): Promise<void>;
  /**
   * Is a COMPLETE replay already on disk for this match?
   *
   * Only complete ones are visible: the downloader writes under a `.part` name
   * and renames at the end, so an interrupted transfer leaves nothing this can
   * see. Without that guarantee a truncated file would be reused as if it were
   * finished and would parse as a corrupt replay every run, forever.
   */
  exists(path: string): Promise<boolean>;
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
   * Replays already on disk from an earlier run whose parse failed — taken
   * straight to the parser, no transfer. On the operator's link a replay is
   * ten minutes, so this number is the whole point of keeping them.
   */
  reused: number;
  /**
   * Deletions. ~~The invariant is now `deleted === parsed`: a `.dem` is
   * removed only once its row is stored, so every parsed match gives its
   * file back and nothing else does.~~ (Struck 2026-09-02, D-05:
   * preservation now defaults ON, so most successful parses no longer
   * delete at all.) The invariant is now `deleted + preserved === parsed`:
   * every parsed match either gives its file back or keeps it on disk, and
   * there is no third outcome.
   */
  deleted: number;
  /**
   * Kept on disk after a SUCCESSFUL parse (D-05, 2026-09-02) — the default
   * outcome as of this change; `--preserve-dem`/`--no-preserve-dem` control
   * it. This is deliberately NOT `retained`: `retained` means the parse
   * FAILED and the download is waiting for a retry. Folding a successful
   * preservation into that counter would hide a climbing parser-failure
   * rate behind a policy change. A preserved `.dem` costs ~56 MB against
   * `DOTACOACH_DATA_BUDGET_GB` (default 20 GB) and buys a future parser
   * widening a free re-parse via `pnpm replay:reparse-local` — 0 vendor
   * calls, 0 transfer.
   */
  preserved: number;
  /**
   * Downloads kept on disk because the parse failed. These are NOT a leak —
   * they are a paid-for transfer waiting for the next run — but they are the
   * number to watch: one that climbs run after run means the parser is failing
   * on real replays rather than on a flaky launch, and the disk gate will
   * eventually refuse the whole run.
   */
  retained: number;
  /** HTTP 502 — the replay is gone from Valve forever. Permanent loss. */
  expired: number;
  /** No salt available this run. Retried next run. */
  noSalt: number;
  /**
   * Downloaded but the parse threw. Always paired with `retained`: the `.dem`
   * stays on disk, so a retry costs a parse and not a transfer.
   */
  failed: number;
  /**
   * The CDN refused us (403/418) rather than missing the file. Counted apart
   * from `failed` because the operator's move differs completely: a failure
   * retries next week, a refusal never will, and reading one as the other is
   * how a queue spends a call a week forever (measured 2026-08-11 — 45 of 45
   * in one cohort).
   */
  unreachable: number;
  stoppedEarly?: "max-calls" | "budget" | "rate-limit";
}

const emptySummary = (): ReplayAcquisitionSummary => ({
  requested: 0,
  downloaded: 0,
  parsed: 0,
  reused: 0,
  deleted: 0,
  preserved: 0,
  retained: 0,
  expired: 0,
  noSalt: 0,
  failed: 0,
  unreachable: 0,
});

export async function acquireReplays(
  deps: ReplayAcquireDeps,
  request: {
    cohorts: string[];
    matchIds?: number[];
    maxMatches?: number;
    refreshStale?: boolean;
    /**
     * Keep the `.dem` after a successful parse rather than delete it.
     * Defaults to `true` (D-05, 2026-09-02): the corpus was evaporating on
     * every successful parse, bounding every future parser widening to a
     * full re-download inside ADR-0013's 57-day window. Costs ~56 MB per
     * match against `DOTACOACH_DATA_BUDGET_GB` (default 20 GB cap) — the
     * CLI's `--no-preserve-dem` is the opt-out for an operator short of
     * disk.
     */
    preserveDem?: boolean;
  },
): Promise<ReplayAcquisitionSummary> {
  const plan = await planReplayAcquisition(deps, request);
  const summary = emptySummary();
  const preserveDem = request.preserveDem ?? true;
  // A ceiling in MATCHES rather than calls, unlike every other CLI here. The
  // scarce thing in this loop is not quota — it is a 56 MB transfer and a
  // parse per match, so "how many matches" is the number an operator can
  // actually reason about before starting something that runs for hours.
  const ceiling = request.maxMatches ?? Number.POSITIVE_INFINITY;
  let touched = 0;
  const totalQueued = plan.cohorts.reduce(
    (total, cohort) => total + cohort.queue.length,
    0,
  );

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
        //
        // `touched` counts across ALL cohorts because the ceiling does, so the
        // denominator has to as well: pairing it with this cohort's queue
        // length printed `[57/12]` on a multi-cohort `--entitled` run — a
        // progress line that reads as a bug in the very output that exists to
        // prove the run is healthy.
        deps.log(`[${touched}/${totalQueued}] match ${matchId}: requesting`);
        await acquireOne(deps, matchId, summary, preserveDem);
      } catch (error) {
        // ONE match failing is that match's problem, not the run's. Measured
        // 2026-08-06 on the first public-cohort runs, twice, in two different
        // guises: a connect timeout to one of Valve's eight CDN hosts, and an
        // HTTP 403 on a single replay. Each ended a multi-hour acquisition and
        // took the summary with it — the very outcome the rate-limit branch
        // below exists to prevent, for the same reason. Recorded against the
        // match, exactly like a parse failure, so the next run retries it.
        if (isMatchScopedFailure(error) || isVendorErrorOnOneMatch(error)) {
          const message =
            error instanceof Error ? error.message : String(error);
          // The 403 in the comment above was not an accident, and neither was
          // the timeout beside it — measured 2026-08-11. A refusal (403/418)
          // comes from clusters served by Tencent and Alibaba rather than by
          // Google-Edge-Cache, and it repeats forever: every one of the 45
          // matches then queued in `public:CRUSADER_ARCHON` was one, and
          // retrying them costs a vendor call each, weekly, to hear the same
          // answer. Recorded as `unreachable` so the pool lets them go —
          // a statement about our reach, never about the file.
          const refused = isCdnRefusal(error);
          await deps.replays.markAttempt(
            matchId,
            refused ? "unreachable" : "failed",
            message,
          );
          if (refused) summary.unreachable += 1;
          else summary.failed += 1;
          deps.log(
            `match ${matchId}: ${message} — ${
              refused
                ? "this CDN refuses us; leaving the pool as unreachable"
                : "skipped, will retry"
            }`,
          );
          continue;
        }
        // A budget or per-run ceiling stop is clean: everything parsed stays
        // parsed and the next run resumes from here. Anything else is real.
        return stopReplayRun(error, summary, deps.log);
      }
    }
  }
  return summary;
}

/**
 * A vendor HTTP error while looking up ONE match's salt belongs to that MATCH.
 *
 * The third instance of a shape this loop has now been bitten by three times.
 * SPEC-0040 fixed the first two — a CDN connect timeout and an unexpected HTTP
 * status — but only on the DOWNLOAD, and `isMatchScopedFailure` classifies by
 * our own error types plus a transport `cause.code`. A `DotaClientError` from
 * `fetchReplayFacts` has neither, so it walked straight out of the loop: on
 * 2026-08-09 OpenDota answered **HTTP 521** on the first salt call of a
 * 637-match run and killed the whole thing before a single row landed.
 *
 * `RATE_LIMITED` is deliberately NOT here. It is a statement about the RUN
 * rather than about one match — continuing would hammer an API that has just
 * asked us to stop — and `stopReplayRun` below already turns it into a clean
 * early stop that keeps the summary. Widening this to every `DotaClientError`
 * would silently convert that stop into 600 more requests.
 */
function isVendorErrorOnOneMatch(error: unknown): boolean {
  return (
    error instanceof DotaClientError &&
    (error.code === "VENDOR_ERROR" || error.code === "NOT_FOUND")
  );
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
  preserveDem: boolean,
): Promise<void> {
  const path = deps.files.pathFor(matchId);
  // A replay an earlier run downloaded and could not parse is worth more than
  // a vendor call: it skips the transfer AND the salt lookup, since the only
  // thing the salt is for is building the download URL.
  if (await deps.files.exists(path)) {
    deps.log(
      `match ${matchId}: replay already on disk, parsing without a call`,
    );
    summary.reused += 1;
    await parseAndStore(deps, matchId, path, summary, preserveDem);
    return;
  }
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

  // Before the download, not after a successful parse (SPEC-0052 §C): the
  // reach report most needs the cluster of the matches that did NOT parse —
  // a refusal is recorded by the loop's catch, which no longer holds `facts`.
  await deps.replays.observeCluster(matchId, facts.cluster);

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
  summary.downloaded += 1;
  deps.log(`match ${matchId}: downloaded, parsing`);
  await parseAndStore(deps, matchId, path, summary, preserveDem);
}

/**
 * Parses a replay that is ON DISK and, once its row is stored, either
 * PRESERVES it or deletes it — never before the row is stored (founder
 * decision, 2026-08-06).
 *
 * This reverses the rule SPEC-0037 §C called the line the whole storage policy
 * hangs on — "a failed parse that leaves a 56 MB file behind fills the disk in
 * a week". What changed is the measured price of the alternative: deleting on
 * failure threw away six fully downloaded replays in one run when Application
 * Control refused the parser launch, and on the operator's link that was an
 * hour of transfer for nothing.
 *
 * The disk argument is answered by machinery that already exists rather than by
 * hoping: `guardDataBudget` refuses to start a run whose `data/` directory is
 * over the cap, so retained (or preserved) replays cannot silently fill a
 * disk — they stop the next run instead, with a message naming them.
 *
 * **Since D-05 (2026-09-02) the delete on a SUCCESSFUL parse is itself
 * conditional**: preservation defaults ON, so most successful parses skip
 * the delete entirely and the file survives for a future
 * `pnpm replay:reparse-local` at 0 vendor calls. `--no-preserve-dem`
 * restores the original delete-after-store behaviour.
 */
/**
 * Bound on how much of a caught error's message is ever logged or stored as
 * an attempt's `detail` (2026-09-02, discovered debugging `--refresh-stale`).
 *
 * Drizzle's own `DrizzleQueryError` embeds the ENTIRE failed query,
 * including every bound parameter, into `.message` — for a large-payload
 * write that is tens to hundreds of MB, not a normal error string. Passing
 * that whole thing on to `markAttempt`'s `detail` column risks a SECOND
 * failure on the attempt record itself, and constructing THAT failure's own
 * error message (which re-embeds the already-huge `detail` parameter) can
 * exceed V8's absolute max string length — an uncatchable `RangeError`
 * thrown from inside error-formatting code that no `catch` in this loop can
 * see, which is the exact chain that turned one failed write into a silent,
 * unrecoverable process hang. A few KB is plenty to identify a failure.
 */
const MAX_ATTEMPT_DETAIL_LENGTH = 4000;

async function parseAndStore(
  deps: ReplayAcquireDeps,
  matchId: number,
  path: string,
  summary: ReplayAcquisitionSummary,
  preserveDem: boolean,
): Promise<void> {
  try {
    await deps.replays.putDerived(matchId, await deps.parser.parse(path));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const detail = message.slice(0, MAX_ATTEMPT_DETAIL_LENGTH);
    await deps.replays.markAttempt(matchId, "failed", detail);
    summary.failed += 1;
    summary.retained += 1;
    deps.log(
      `match ${matchId}: ${detail}` +
        (message.length > detail.length
          ? ` … (${message.length.toLocaleString("en-US")} chars total, truncated)`
          : "") +
        " — replay kept for the next run",
    );
    return;
  }
  // `no-salt` is the NORMAL first outcome — requested on one run, collected
  // on the next — so leaving the row behind would make the attempts table
  // claim a parsed match had failed.
  await deps.replays.clearAttempt(matchId);
  summary.parsed += 1;
  // After the row, never before: a delete that ran first would turn a failed
  // write into a lost replay, which is the whole failure this change exists to
  // stop. The delete itself is now conditional (D-05) — preservation is the
  // default, so most successful parses reach `preserved` instead.
  if (preserveDem) {
    summary.preserved += 1;
    deps.log(
      `match ${matchId}: parsed — replay kept on disk (0 calls next time)`,
    );
    return;
  }
  await deps.files.remove(path);
  summary.deleted += 1;
}
