import {
  buildDeathFreezeFrames,
  heroName,
  type DeathFreezeFrame,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";

import type { PlaybackStore } from "../corpus/playbackStore";
import type { VendorCache } from "../cache/vendorCache";

/**
 * Freeze-frames (SPEC-0021) — a report companion with a hard contract:
 * ZERO vendor calls. The match comes from the Postgres cache only, playback
 * from `match_playback` only; absence of either is a `coverage` answer,
 * never a fetch. Capture stays an operator concern (SPEC-0026).
 */

export type FreezeFrameCoverage =
  "ok" | "no-playback" | "no-match" | "no-deaths";

/** A frame position enriched with the display name, so the web stays thin. */
export interface FreezeFrameResponseFrame extends Omit<
  DeathFreezeFrame,
  "positions"
> {
  victimHeroName: string;
  killerHeroName?: string;
  positions: (DeathFreezeFrame["positions"][number] & { heroName: string })[];
}

export interface FreezeFramesResult {
  coverage: FreezeFrameCoverage;
  frames: FreezeFrameResponseFrame[];
}

export async function buildFreezeFramesForMatch(
  deps: { cache: VendorCache; playback?: PlaybackStore },
  steamAccountId: number,
  matchId: number,
): Promise<FreezeFramesResult> {
  const none = (coverage: FreezeFrameCoverage): FreezeFramesResult => ({
    coverage,
    frames: [],
  });

  if (deps.playback === undefined) return none("no-playback");
  const rawPlayback = await deps.playback.getPlayback(matchId);
  if (rawPlayback === undefined) return none("no-playback");

  // Cache only — frames accompany a report, and a report already cached the
  // match. A missing row means "no report was ever built here", not "fetch".
  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined) return none("no-match");

  const match = mapStratzMatch(rawMatch);
  const self = match.players.find(
    (player) => player.steamAccountId === steamAccountId,
  );
  if (self?.deathTimes === undefined || self.deathTimes.length === 0) {
    return none("no-deaths");
  }

  const frames = buildDeathFreezeFrames(
    mapStratzPlayback(rawPlayback),
    { steamAccountId },
    { deathTimes: self.deathTimes, deathEvents: self.deathEvents },
  );
  if (frames.length === 0) return none("no-deaths");

  return {
    coverage: "ok",
    frames: frames.map((frame) => ({
      ...frame,
      victimHeroName: heroName(frame.victimHeroId),
      ...(frame.killerHeroId === undefined
        ? {}
        : { killerHeroName: heroName(frame.killerHeroId) }),
      positions: frame.positions.map((position) => ({
        ...position,
        heroName: heroName(position.heroId),
      })),
    })),
  };
}
