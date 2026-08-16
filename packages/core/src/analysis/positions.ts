import type { PositionSample } from "../domain/playback";

/**
 * The shared read semantics of every tier-3 position consumer (SPEC-0021,
 * kept through SPEC-0072's supersession): freeze-frames' successors, the
 * dead-map finder, the lane-duel judge and the api extraction must all read
 * a position the same way, or two features could disagree about where a
 * hero stood.
 */

/**
 * The occupied band of STRATZ's ~0..255 minimap grid — a measured vendor
 * property, not a game constant: min 60 / max 196 across all nine golden
 * captures, 141,295 position samples, 2026-07-30. Values are clamped after
 * normalization so an outlier can never leave the map.
 */
export const MAP_COORD_MIN = 60;
export const MAP_COORD_MAX = 196;

/** Grid value → 0..1 on the measured band, clamped. Dota orientation. */
export function normalizeMapCoord(value: number): number {
  const scaled = (value - MAP_COORD_MIN) / (MAP_COORD_MAX - MAP_COORD_MIN);
  return Math.min(1, Math.max(0, scaled));
}

/**
 * Last sample at or before `timeSeconds` — last-known-position semantics:
 * sample gaps mean the hero stood still (measured: median dt 1 s), so the
 * most recent sample IS the position. Undefined when the moment predates
 * the player's first sample.
 */
export function lastKnownAt(
  positions: readonly PositionSample[] | undefined,
  timeSeconds: number,
): { x: number; y: number } | undefined {
  if (positions === undefined || positions.length === 0) return undefined;
  // Sorted ascending by the SPEC-0027 mapper guarantee — scan from the end.
  for (let i = positions.length - 1; i >= 0; i -= 1) {
    const sample = positions[i]!;
    if (sample.timeSeconds <= timeSeconds) {
      return { x: sample.x, y: sample.y };
    }
  }
  return undefined;
}
