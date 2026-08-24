import { eq } from "drizzle-orm";

import type { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived } from "../db/schema";

/**
 * Read-only access to a banked parse (SPEC-0039), and a SEPARATE module from
 * `replayStore` on purpose.
 *
 * The report path needs exactly one thing — the stored payload for a match —
 * while the acquisition store is a whole surface: candidates, downloads,
 * attempts, writes. `replayAcquisitionBoundary.test.ts` pins that surface out
 * of `app.ts`, `server.ts` and every route, for two reasons that have nothing
 * to do with this reader: a ~56 MB download is a denial-of-wallet vector on a
 * request path, and a user-triggered acquisition is the seam a «parse my live
 * game» feature would one day arrive through.
 *
 * Wiring the report path to that store would have satisfied the types and
 * broken the boundary — the pin caught exactly that, on the first attempt. So
 * the reader is its own module with its own interface, and the pin stays as
 * strict as it was: nothing reachable from a request can start, plan,
 * download, parse or record an acquisition, because none of those verbs exist
 * here. The pin now covers this file too, including a check that it never
 * grows a writer.
 *
 * Since SPEC-0085 (01.3-07) the stored row carries one column per stream, so
 * this reader composes them back into one payload with `derivedPayload()` —
 * still a single read, still nothing more.
 *
 * (The module paths it forbids are deliberately not spelled out above — the
 * pin is a substring search over the source, and naming them in prose would
 * trip it.)
 */
export interface DerivedReplayReader {
  /**
   * The stored `match_replay_derived` payload, for `readDerivedPlayback` /
   * `readDerivedCreepDeaths`. Undefined = never parsed — data, not error,
   * exactly like `PlaybackStore.getPlayback`.
   */
  getDerived(matchId: number): Promise<unknown>;
}

export function createPostgresDerivedReplayReader(
  db: ReturnType<typeof createDb>,
): DerivedReplayReader {
  return {
    async getDerived(matchId) {
      const rows = await db
        .select({ raw: derivedPayload() })
        .from(matchReplayDerived)
        .where(eq(matchReplayDerived.matchId, matchId))
        .limit(1);
      return rows[0]?.raw;
    },
  };
}

/** In-memory adapter — tests without Postgres. */
export function createMemoryDerivedReplayReader(
  rows: Map<number, unknown> = new Map(),
): DerivedReplayReader & { rows: Map<number, unknown> } {
  return {
    rows,
    getDerived(matchId) {
      return Promise.resolve(rows.get(matchId));
    },
  };
}
