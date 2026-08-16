import type { EpisodeFacts } from "../domain/episodeFacts";
import type { MatchPlayback } from "../domain/playback";
import { lastKnownAt, normalizeMapCoord } from "./positions";

export type { ReconstructionMarkKind } from "../i18n/reconstruction";
export { reconstructionMarkLabel } from "../i18n/reconstruction";
import type { ReconstructionMarkKind } from "../i18n/reconstruction";

/**
 * The episode 2D reconstruction (SPEC-0072, ADR-0020 §8): the banked position
 * streams of one death's window, shaped for playback on a schematic map. The
 * builder asserts nothing — no verdict, no vision claim ever («де вони були»,
 * never «ти мав бачити» — the SPEC-0021 honesty rule, carried over).
 */

/**
 * Format decisions (founder 2026-08-16), the FRAME_LEAD_SECONDS class: the
 * view asserts nothing, so they carry no fire-rate obligation. Thirty seconds
 * before the death shows the APPROACH — rotations still mid-map — which is
 * exactly what a static frame could not.
 */
export const RECONSTRUCTION_LEAD_SECONDS = 30;
export const RECONSTRUCTION_TAIL_SECONDS = 5;

/**
 * A dot fades once its track has no further sample within this long —
 * ≈ 2.5 median sample gaps. It communicates «семплів більше немає» and
 * claims nothing about why; only the victim's death is ever claimed, because
 * only the victim's death is in the data this view reads.
 */
export const SAMPLE_HOLD_SECONDS = 4;

export interface ReconstructionSample {
  timeSeconds: number;
  /** Normalized 0..1 on the measured band, Dota orientation (y north). */
  x: number;
  y: number;
}

export interface ReconstructionTrack {
  heroId: number;
  isRadiant: boolean;
  isSelf: boolean;
  /** At least one sample; the first sits at the window start when the stream
   * reaches back that far (`lastKnownAt` semantics). */
  samples: ReconstructionSample[];
}

export interface ReconstructionMark {
  kind: ReconstructionMarkKind;
  timeSeconds: number;
  clockSeconds: number;
}

export interface EpisodeReconstruction {
  /** Join key to the report's episode card (SPEC-0070 carries it). */
  clockSeconds: number;
  deathTimeSeconds: number;
  windowStartSeconds: number;
  windowEndSeconds: number;
  victimHeroId: number;
  tracks: ReconstructionTrack[];
  /** Heroes WITHOUT a position stream — the UI must state them: a map that
   * silently renders seven of ten claims the other three were absent. */
  missingHeroIds: number[];
  marks: ReconstructionMark[];
}

/**
 * A track's position at an instant, for the scrubber: linear interpolation
 * between banked samples — presentation smoothing of a ~1.5 s cadence,
 * claiming nothing finer. Past the last sample the dot HOLDS (last-known
 * semantics) and turns `stale` once {@link SAMPLE_HOLD_SECONDS} pass with no
 * further sample — the renderer fades it. Undefined before the first sample.
 */
export function trackPositionAt(
  track: ReconstructionTrack,
  timeSeconds: number,
): { x: number; y: number; stale: boolean } | undefined {
  const samples = track.samples;
  const first = samples[0];
  if (first === undefined || timeSeconds < first.timeSeconds) return undefined;
  for (let i = 1; i < samples.length; i += 1) {
    const b = samples[i]!;
    if (timeSeconds <= b.timeSeconds) {
      const a = samples[i - 1]!;
      const span = b.timeSeconds - a.timeSeconds;
      const f = span === 0 ? 0 : (timeSeconds - a.timeSeconds) / span;
      return {
        x: a.x + f * (b.x - a.x),
        y: a.y + f * (b.y - a.y),
        stale: false,
      };
    }
  }
  const last = samples[samples.length - 1]!;
  return {
    x: last.x,
    y: last.y,
    stale: timeSeconds > last.timeSeconds + SAMPLE_HOLD_SECONDS,
  };
}

/**
 * One reconstruction per episode, keyed by `clockSeconds`. `playback` is
 * either source — vendor capture or our parse — the two are indistinguishable
 * by construction (SPEC-0037 ⚠ Q2).
 */
export function buildEpisodeReconstructions(
  playback: MatchPlayback,
  viewerHeroId: number,
  episodes: readonly EpisodeFacts[],
): EpisodeReconstruction[] {
  return episodes.map((episode) => {
    const death = episode.timeSeconds;
    const windowStart = Math.max(0, death - RECONSTRUCTION_LEAD_SECONDS);
    const windowEnd = death + RECONSTRUCTION_TAIL_SECONDS;
    // Clock and game time differ by the pre-horn offset; marks reuse it so
    // both stamps on a mark are consistent by construction.
    const clockOffset = episode.clockSeconds - death;

    const tracks: ReconstructionTrack[] = [];
    const missingHeroIds: number[] = [];
    for (const player of playback.players) {
      const stream = player.positions;
      if (stream === undefined || stream.length === 0) {
        missingHeroIds.push(player.heroId);
        continue;
      }
      const samples: ReconstructionSample[] = [];
      const entry = lastKnownAt(stream, windowStart);
      if (entry !== undefined) {
        samples.push({
          timeSeconds: windowStart,
          x: normalizeMapCoord(entry.x),
          y: normalizeMapCoord(entry.y),
        });
      }
      for (const sample of stream) {
        // Strictly after the window start: the entry sample above already
        // covers an exact hit, and `lastKnownAt` returned it if it exists.
        if (sample.timeSeconds <= windowStart) continue;
        if (sample.timeSeconds > windowEnd) break;
        samples.push({
          timeSeconds: sample.timeSeconds,
          x: normalizeMapCoord(sample.x),
          y: normalizeMapCoord(sample.y),
        });
      }
      // A stream that never reaches the window (all samples later, or the
      // hero had no position yet) yields no dot to draw — stated as missing
      // rather than silently skipped.
      if (samples.length === 0) {
        missingHeroIds.push(player.heroId);
        continue;
      }
      tracks.push({
        heroId: player.heroId,
        isRadiant: player.isRadiant,
        isSelf: player.heroId === viewerHeroId,
        samples,
      });
    }

    const marks: ReconstructionMark[] = [];
    if (episode.damage !== undefined) {
      marks.push({
        kind: "burst-start",
        timeSeconds: episode.damage.burstStartSeconds,
        clockSeconds: episode.damage.burstStartSeconds + clockOffset,
      });
    }
    marks.push({
      kind: "death",
      timeSeconds: death,
      clockSeconds: episode.clockSeconds,
    });

    return {
      clockSeconds: episode.clockSeconds,
      deathTimeSeconds: death,
      windowStartSeconds: windowStart,
      windowEndSeconds: windowEnd,
      victimHeroId: episode.victimHeroId,
      tracks,
      missingHeroIds,
      marks,
    };
  });
}
