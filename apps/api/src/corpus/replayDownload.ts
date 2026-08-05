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
): ReplayDownloader {
  return {
    async download(url, destPath) {
      const response = await fetchImpl(url);
      if (response.status === EXPIRED_STATUS) return "expired";
      if (!response.ok || response.body === null) {
        throw new Error(
          `replay CDN responded with HTTP ${response.status} — not the 502 that means expired, so this match keeps its retry`,
        );
      }
      // Written under a `.part` name and renamed only once the last byte has
      // landed. The rename is what makes "the file exists" mean "the file is
      // COMPLETE" — which a caller now relies on to skip a download it already
      // paid for. Without it, a run killed mid-transfer would leave a truncated
      // replay that looks finished and parses as a corrupt one forever.
      const partPath = `${destPath}.part`;
      try {
        await pipeline(
          Readable.fromWeb(
            response.body as Parameters<typeof Readable.fromWeb>[0],
          ),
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
    },
  };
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
