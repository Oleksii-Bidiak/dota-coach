import { eq, sql, type SQL } from "drizzle-orm";

import type { createDb } from "../db";
import { derivedPayload, derivedStreamColumn } from "../db/derivedPayload";
import { matchReplayDerived } from "../db/schema";
import type { DerivedStreamKey } from "./streamManifest";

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

  /**
   * A per-stream door (01.5-06, the D-23 tracer): projects ONLY the
   * requested stream columns via `derivedStreamColumn`, never the whole
   * composed payload `getDerived` builds. `match_replay_derived` stands at
   * gigabytes and that composition OOM-killed the Postgres backend on a
   * fully-banked row (STATE.md, dated 2026-08-29) — a caller that needs
   * exactly one stream must have a door that costs exactly one stream.
   *
   * `positions` is always in the returned object, whether or not the caller
   * asked for it — `readParsedReplay`'s own `readDerivedPlayback` call
   * requires it unconditionally to identify the row, on every read path
   * that goes through the shared door. Callers never see this addition;
   * they request only the streams they actually read.
   *
   * Same absence contract as `getDerived`: `undefined` = never parsed —
   * data, not error.
   */
  getStreams(
    matchId: number,
    keys: readonly DerivedStreamKey[],
  ): Promise<unknown>;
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
    async getStreams(matchId, keys) {
      const requested: readonly DerivedStreamKey[] = keys.includes("positions")
        ? keys
        : [...keys, "positions"];
      // The same `case when col is null then '{}' else jsonb_build_object(...)
      // end` merge `derivedPayload()` uses, but folded starting from an
      // EMPTY object rather than the `raw` residue column — this door never
      // reads `raw`, so it never risks the whole-payload cost `raw` can
      // still carry for a row parsed before SPEC-0085's per-column split.
      // Only the columns actually requested are ever named in the query.
      const composed = requested.reduce<SQL<unknown>>(
        (acc, key) => {
          const column = derivedStreamColumn(key);
          return sql`(${acc} || case when ${column} is null then '{}'::jsonb else jsonb_build_object(${key}::text, ${column}) end)`;
        },
        sql`'{}'::jsonb`,
      );
      const rows = await db
        .select({ raw: composed })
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
    getStreams(matchId, keys) {
      const stored = rows.get(matchId);
      if (stored === undefined) return Promise.resolve(undefined);
      const requested: readonly DerivedStreamKey[] = keys.includes("positions")
        ? keys
        : [...keys, "positions"];
      const source = stored as Record<string, unknown>;
      // A memory adapter that returned every key regardless of `keys` would
      // let a unit test pass on behaviour production does not have — the
      // Postgres adapter above genuinely narrows the SQL projection, so this
      // one narrows the object too.
      const projected: Record<string, unknown> = {};
      for (const key of requested) {
        if (key in source) projected[key] = source[key];
      }
      return Promise.resolve(projected);
    },
  };
}
