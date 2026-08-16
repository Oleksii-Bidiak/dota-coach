import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import { LANING_END_SECONDS } from "./phases";

/**
 * Decision freeze-frames (SPEC-0021): the viewer's laning deaths, frozen
 * FRAME_LEAD_SECONDS early, with every hero's last-known position. The
 * builder asserts nothing — no verdict, no threshold, no prescription; the
 * honesty rule is that positions are omniscient ground truth while vision is
 * not in the data, so the product may ask "where were they?" and never
 * "you should have seen".
 */

/**
 * Format decision, not a calibrated threshold (SPEC-0021): five seconds
 * shows the approach — a rotating enemy is mid-map — not the fight itself.
 * The frame asserts nothing, so it carries no fire-rate obligation.
 */
export const FRAME_LEAD_SECONDS = 5;

/** Thin-slice cap (SPEC-0021 scope): laning deaths only, at most three. */
export const MAX_FRAMES = 3;

// Shared position semantics moved to `analysis/positions.ts` (SPEC-0072);
// re-exported here only until this file dies with the freeze-frames layer.
export { lastKnownAt, MAP_COORD_MAX, MAP_COORD_MIN } from "./positions";
import {
  lastKnownAt as lastKnownAtShared,
  normalizeMapCoord,
} from "./positions";

/**
 * One hero's dot on a frame. `x`/`y` are normalized to 0..1 in Dota
 * orientation — y grows northward; the renderer flips it for SVG.
 */
export interface FramePosition {
  heroId: number;
  isRadiant: boolean;
  isSelf: boolean;
  x: number;
  y: number;
}

/** One death, frozen FRAME_LEAD_SECONDS early, with all ten heroes placed. */
export interface DeathFreezeFrame {
  deathTimeSeconds: number;
  frameTimeSeconds: number;
  victimHeroId: number;
  /** Present only when the death event named an attacker — never guessed. */
  killerHeroId?: number;
  /** Exactly ten entries — a frame with fewer is never built. */
  positions: FramePosition[];
}

export interface FreezeFrameDeaths {
  /** Match-clock seconds of each death, ascending. */
  deathTimes: number[];
  /** Per-death attribution, when the payload carries it. */
  deathEvents?: { timeSeconds: number; killerHeroId?: number }[];
}

/** `lastKnownAt` over a player's stream — the shape the frame builder walks. */
function lastKnownPosition(
  player: PlayerPlayback,
  timeSeconds: number,
): { x: number; y: number } | undefined {
  return lastKnownAtShared(player.positions, timeSeconds);
}

/**
 * Builds up to MAX_FRAMES frames from the viewer's laning deaths, ascending.
 * A death whose frame moment lacks a position for ANY of the ten players is
 * skipped (honest silence, SPEC-0027 completeness rule) and the next laning
 * death is considered instead.
 */
export function buildDeathFreezeFrames(
  playback: MatchPlayback,
  viewer: { steamAccountId: number },
  deaths: FreezeFrameDeaths,
): DeathFreezeFrame[] {
  // A frame is exactly ten heroes; a partial lobby payload builds nothing.
  if (playback.players.length !== 10) return [];
  const self = playback.players.find(
    (player) => player.steamAccountId === viewer.steamAccountId,
  );
  if (self === undefined) return [];

  const laningDeaths = deaths.deathTimes.filter(
    (timeSeconds) => timeSeconds <= LANING_END_SECONDS,
  );

  const frames: DeathFreezeFrame[] = [];
  for (const deathTimeSeconds of laningDeaths) {
    if (frames.length >= MAX_FRAMES) break;
    const frameTimeSeconds = deathTimeSeconds - FRAME_LEAD_SECONDS;

    const positions: FramePosition[] = [];
    for (const player of playback.players) {
      const at = lastKnownPosition(player, frameTimeSeconds);
      if (at === undefined) break;
      positions.push({
        heroId: player.heroId,
        isRadiant: player.isRadiant,
        isSelf: player.steamAccountId === viewer.steamAccountId,
        x: normalizeMapCoord(at.x),
        y: normalizeMapCoord(at.y),
      });
    }
    if (positions.length !== playback.players.length) continue;

    const killerHeroId = deaths.deathEvents?.find(
      (event) => event.timeSeconds === deathTimeSeconds,
    )?.killerHeroId;

    frames.push({
      deathTimeSeconds,
      frameTimeSeconds,
      victimHeroId: self.heroId,
      ...(killerHeroId === undefined ? {} : { killerHeroId }),
      positions,
    });
  }
  return frames;
}
