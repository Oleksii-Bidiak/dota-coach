import { createWriteStream } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/**
 * Fetching a `.dem` from Valve's public replay CDN (SPEC-0037 §C).
 *
 * **Deliberately NOT under the call budget.** Same class as the Valve
 * datafeed (`packages/dota-client/src/valve/client.ts`): no key, free, Valve's
 * own host. The budget exists to protect a metered quota, and there is none
 * here. What DOES constrain this is bandwidth and disk — covered by the
 * sequential loop and by the ⚠ Q4 refusal, which is a better fit than a call
 * counter that would read "1" for a 56 MB transfer.
 */

export type DownloadOutcome = "ok" | "expired";

/**
 * The transfer failed for a transport reason and every attempt was spent.
 *
 * Typed so the acquisition loop can tell it apart from a programming error:
 * this one is recorded against the MATCH and the run continues, while an
 * untyped throw still ends the run loudly. Without the distinction one
 * connect timeout to a CDN host ends a four-hour run and takes the summary —
 * the only record of what was parsed and what was permanently lost — with it.
 */
export class ReplayDownloadError extends Error {
  constructor(
    readonly attempts: number,
    override readonly cause: unknown,
  ) {
    super(
      `replay download failed after ${attempts} attempts: ${describe(cause)}`,
    );
    this.name = "ReplayDownloadError";
  }
}

/**
 * Three, the same count and the same reasoning as the parser's launch retry
 * (`PARSER_ATTEMPTS`, 2026-08-06): the failure is environmental rather than
 * about this particular replay, so repeating the identical request is exactly
 * the right response. Measured 2026-08-06 on the public-cohort run — Valve's
 * CDN resolves to eight hosts and a connect timeout to one of them killed two
 * runs inside seven matches.
 */
const DOWNLOAD_ATTEMPTS = 3;

/** Backoff between attempts. Short: this is a dropped connection, not a quota. */
const RETRY_DELAY_MS = 2000;

const describe = (error: unknown): string => {
  const cause = (error as { cause?: { code?: string } } | undefined)?.cause;
  const code = cause?.code;
  const message = error instanceof Error ? error.message : String(error);
  return code === undefined ? message : `${message} (${code})`;
};

/**
 * The CDN answered with a status that is neither 200 nor the 502 that means
 * expired — measured in the wild: **HTTP 403** on a public-cohort replay.
 *
 * Typed for the same reason as the transport error, and NOT retried inside
 * the run: a status is the CDN's verdict on this URL, so repeating the
 * request spends the same seconds to hear the same answer. The next run asks
 * again, which is what the original comment here always intended by "this
 * match keeps its retry" — the code just used to end the run instead.
 */
export class ReplayStatusError extends Error {
  constructor(readonly status: number) {
    // States the status and nothing about what happens next. It used to end
    // with "so this match keeps its retry", which was the CALLER's policy
    // living in the error text — and when the caller learned to retire a
    // refusal (2026-08-11) the log printed both verdicts in one line.
    super(
      `replay CDN responded with HTTP ${status}, which is not the 502 that means expired`,
    );
    this.name = "ReplayStatusError";
  }
}

/**
 * Statuses that mean "this host will not serve US", as opposed to "this file
 * is not here".
 *
 * Measured 2026-08-11, and the measurement is the only reason this list is
 * short and specific. The replay hosts are not one CDN: the clusters that
 * served every replay we hold answer from `Google-Edge-Cache`, while clusters
 * 413/414/417 answer from `Lego Server` (Tencent) and `Tengine` (Alibaba) and
 * return these. A wrong salt on a Google cluster returns **502**, which is why
 * that status cannot be added here and why it means something else entirely.
 *
 * Kept as a status list rather than a region list on purpose: the refusal is
 * the evidence, and a region is an inference from it. A match refused this way
 * is recorded `unreachable` and leaves the pool; nothing claims its file is
 * gone, and `clearAttempt` puts it back if the network changes.
 */
const CDN_REFUSAL_STATUSES = new Set([403, 418]);

/** Whether a failed download was a refusal by the host rather than a miss. */
export function isCdnRefusal(error: unknown): boolean {
  return (
    error instanceof ReplayStatusError && CDN_REFUSAL_STATUSES.has(error.status)
  );
}

/**
 * Whether an error belongs to the MATCH rather than to the run.
 *
 * Two classes, both recorded against the match so the loop continues:
 *
 *  - transport: Node's `fetch` reports every one as a bare
 *    `TypeError: fetch failed` and puts the real reason in `cause.code`
 *    (`UND_ERR_CONNECT_TIMEOUT`, `ECONNRESET`, …). Matching the CAUSE keeps a
 *    genuine `TypeError` from our own code out of this path — it has no such
 *    cause and must still end the run.
 *  - an unexpected HTTP status, above.
 *
 * Both were found the same way and an hour apart in the same run: one connect
 * timeout and one 403 each ended a multi-hour acquisition and took the summary
 * with them.
 *
 * **The transport branch is deliberately not scoped to the download.** The
 * acquisition loop applies this to the whole per-match unit of work, so a
 * transport failure in the SALT lookup is absorbed the same way — which is
 * the point: it is the same class of problem and the same right answer (this
 * match retries next run). Nothing else in that unit throws with a
 * `cause.code`, so the widening costs no coverage of real bugs.
 */
export function isMatchScopedFailure(error: unknown): boolean {
  if (error instanceof ReplayDownloadError) return true;
  if (error instanceof ReplayStatusError) return true;
  const cause = (error as { cause?: { code?: unknown } } | undefined)?.cause;
  return typeof cause?.code === "string";
}

/** Only the transport is worth repeating inside one run. */
function isTransientTransportError(error: unknown): boolean {
  if (error instanceof ReplayStatusError) return false;
  const cause = (error as { cause?: { code?: unknown } } | undefined)?.cause;
  return typeof cause?.code === "string";
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export interface ReplayDownloader {
  /**
   * Writes the replay to `destPath`.
   *
   * `expired` means the file is gone from Valve forever and the match must
   * never be asked about again. Everything else that goes wrong THROWS, and
   * that asymmetry is the point: `expired` is a terminal verdict, so it is
   * only ever returned for the status we have actually measured to be
   * permanent (SPEC-0033: HTTP 200 at 1 and 14 days, **502 at 57**). Guessing
   * that some other status is also permanent would retire a match whose
   * replay was still there.
   */
  download(url: string, destPath: string): Promise<DownloadOutcome>;
}

/** HTTP 502 from the CDN — the measured signature of an expired replay. */
const EXPIRED_STATUS = 502;

export function createHttpReplayDownloader(
  fetchImpl: typeof fetch = fetch,
  { log }: { log?: (message: string) => void } = {},
): ReplayDownloader {
  return {
    async download(url, destPath) {
      let lastError: unknown;
      for (let attempt = 1; attempt <= DOWNLOAD_ATTEMPTS; attempt += 1) {
        try {
          return await attemptDownload(fetchImpl, url, destPath);
        } catch (error) {
          // Only the transport is retried. An HTTP status we decided is not
          // "expired" is a verdict about this replay, and repeating it would
          // just spend the same minutes to hear the same answer.
          if (!isTransientTransportError(error)) throw error;
          lastError = error;
          log?.(
            `download attempt ${attempt}/${DOWNLOAD_ATTEMPTS} failed: ${describe(error)}`,
          );
          if (attempt < DOWNLOAD_ATTEMPTS) await sleep(RETRY_DELAY_MS);
        }
      }
      throw new ReplayDownloadError(DOWNLOAD_ATTEMPTS, lastError);
    },
  };
}

async function attemptDownload(
  fetchImpl: typeof fetch,
  url: string,
  destPath: string,
): Promise<DownloadOutcome> {
  const response = await fetchImpl(url);
  if (response.status === EXPIRED_STATUS) return "expired";
  if (!response.ok || response.body === null) {
    throw new ReplayStatusError(response.status);
  }
  // Written under a `.part` name and renamed only once the last byte has
  // landed. The rename is what makes "the file exists" mean "the file is
  // COMPLETE" — which a caller now relies on to skip a download it already
  // paid for. Without it, a run killed mid-transfer would leave a truncated
  // replay that looks finished and parses as a corrupt one forever.
  const partPath = `${destPath}.part`;
  try {
    await pipeline(
      Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
      createWriteStream(partPath),
    );
    await rename(partPath, destPath);
  } catch (error) {
    // A half-written 56 MB file would be parsed as a corrupt replay and
    // recorded as a parse failure, blaming the wrong step.
    await rm(partPath, { force: true });
    throw error;
  }
  return "ok";
}

/**
 * The URL SPEC-0033 verified end to end:
 * `http://replay274.valve.net/570/8925566573_1473825276.dem.bz2` → 200.
 *
 * We assemble it ourselves rather than depending on OpenDota's `replay_url`,
 * which is what makes the GC route usable at all: the Game Coordinator hands
 * back a salt and a cluster and no URL.
 */
export function replayUrl(
  matchId: number,
  salt: number,
  cluster: number,
): string {
  return `http://replay${cluster}.valve.net/570/${matchId}_${salt}.dem.bz2`;
}
