import {
  composeEconomyCurves,
  composeMatchRecord,
  heroName,
  type EconomyCurves,
  type MatchRecordRow,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import { readDerivedMatchMetadataPlayers } from "../corpus/readDerivedPlayback";

/**
 * «Табло» (Phase 7, D-07). The parity-FLOOR tracer's service layer, in
 * `damageService.ts`'s own shape — but `no-parse` here is NOT `damageService`'s
 * "nothing to show": D-05 makes the floor structurally uncuttable, so the ten
 * rows come from `deps.cache` alone and render regardless of `coverage`.
 * `no-metadata-stream` is the stream-specific member — never `damageService`'s
 * `no-damage-stream` reused — for a row parsed before this stream existed.
 */
export type MatchRecordCoverage =
  "ok" | "no-match" | "no-parse" | "no-metadata-stream";

/** A row with the display name attached, so the web stays thin. */
export interface MatchRecordResponseRow extends MatchRecordRow {
  heroName: string;
}

export interface MatchRecordResult {
  coverage: MatchRecordCoverage;
  rows: MatchRecordResponseRow[];
  /**
   * D-13's economy tab (07-05 Task 2): the same `matchMetadataPlayers` read
   * this service already does for `rows` above, reused rather than a second
   * endpoint or a second read of the same column.
   */
  curves: EconomyCurves;
}

export async function buildMatchRecord(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
): Promise<MatchRecordResult> {
  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined || rawMatch === null) {
    return {
      coverage: "no-match",
      rows: [],
      curves: { netWorth: [], level: [] },
    };
  }
  const match = mapStratzMatch(rawMatch);

  const withFloor = (
    coverage: MatchRecordCoverage,
    metadata?: ReturnType<typeof readDerivedMatchMetadataPlayers>,
  ): MatchRecordResult => ({
    coverage,
    rows: composeMatchRecord(match, metadata).rows.map((row) => ({
      ...row,
      heroName: heroName(row.heroId),
    })),
    curves: composeEconomyCurves(match, metadata),
  });

  // D-05: the ten floor rows come from `match` alone — `composeMatchRecord`
  // renders them with `metadata` undefined, never an empty list, the moment
  // the replay was never parsed at all. This is the one line that must
  // never become `{ coverage: "no-parse", rows: [] }` — that would delete
  // the parity floor on every match whose replay is unparsed, which
  // `matchRecordRoutes.test.ts` pins by name.
  if (deps.replays === undefined) return withFloor("no-parse");

  // The narrow SELECT (01.5-06) — never the composed payload that OOM-killed
  // Postgres on a fully-banked row (STATE.md, 2026-08-29).
  const raw = await deps.replays.getStreams(matchId, ["matchMetadataPlayers"]);
  if (raw === undefined) return withFloor("no-parse");

  const metadata = readDerivedMatchMetadataPlayers(raw, matchId);
  if (metadata === undefined) return withFloor("no-metadata-stream");

  return withFloor("ok", metadata);
}
