import type { PositionSample } from "../domain/playback";

/**
 * Per-second position and liveness for one hero, filled forward from the
 * sampled stream.
 *
 * Extracted from `spaceCreation.ts` when `giftedSpace.ts` needed the same
 * thing, for the reason `regions.ts` already states about `regionRuns`: a
 * second copy of this loop is how two features come to disagree about where a
 * hero was standing — and here they would also disagree about when a hero was
 * DEAD, which decides whether presence counts at all.
 */
export interface Track {
  /** Fill-forward position per match second; undefined before first sample. */
  pos: ({ x: number; y: number } | undefined)[];
  /**
   * Dead-mask: from each death until the player's next position sample —
   * the stream pauses while dead and resumes at respawn for most deaths
   * (median gap 29 s ending ~62 units away, measured SPEC-0030), so the next
   * sample IS the return to the map.
   */
  dead: boolean[];
}

export function buildTrack(
  positions: readonly PositionSample[],
  deathTimes: readonly number[],
  duration: number,
): Track {
  const pos = new Array<{ x: number; y: number } | undefined>(duration + 1);
  let cursor = 0;
  let last: { x: number; y: number } | undefined;
  for (let t = 0; t <= duration; t += 1) {
    while (cursor < positions.length && positions[cursor]!.timeSeconds <= t) {
      const sample = positions[cursor]!;
      last = { x: sample.x, y: sample.y };
      cursor += 1;
    }
    pos[t] = last;
  }
  const dead = new Array<boolean>(duration + 1).fill(false);
  for (const d of deathTimes) {
    const next = positions.find((s) => s.timeSeconds > d);
    const until = Math.min(next?.timeSeconds ?? duration, duration);
    for (let t = Math.max(0, Math.floor(d)); t <= until; t += 1) {
      dead[t] = true;
    }
  }
  return { pos, dead };
}

/** Euclidean distance on the map plane. */
export const trackDistance = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.hypot(a.x - b.x, a.y - b.y);
