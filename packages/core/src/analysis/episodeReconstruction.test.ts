import { describe, expect, it } from "vitest";

import type { EpisodeFacts } from "../domain/episodeFacts";
import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import {
  buildEpisodeReconstructions,
  RECONSTRUCTION_LEAD_SECONDS,
  RECONSTRUCTION_TAIL_SECONDS,
  trackPositionAt,
} from "./episodeReconstruction";
import { MAP_COORD_MAX, MAP_COORD_MIN } from "./positions";

/** Samples every 1.5 s from t=0 to `until`, walking east along the band. */
const walking = (until: number) =>
  Array.from({ length: Math.floor(until / 1.5) + 1 }, (_, i) => ({
    timeSeconds: i * 1.5,
    x: MAP_COORD_MIN + (i % 68),
    y: MAP_COORD_MIN + 10,
  }));

const player = (
  heroId: number,
  isRadiant: boolean,
  positions?: PlayerPlayback["positions"],
): PlayerPlayback => ({
  steamAccountId: 1000 + heroId,
  heroId,
  isRadiant,
  ...(positions === undefined ? {} : { positions }),
});

const playback = (players: PlayerPlayback[]): MatchPlayback => ({
  matchId: 1,
  durationSeconds: 2400,
  players,
});

const episode = (
  timeSeconds: number,
  over: Partial<EpisodeFacts> = {},
): EpisodeFacts => ({
  deathIndex: 0,
  victimHeroId: 14,
  slot: 0,
  timeSeconds,
  clockSeconds: timeSeconds - 90, // a 90 s pre-horn offset, like a real match
  preHorn: false,
  partial: false,
  ...over,
});

describe("buildEpisodeReconstructions (SPEC-0072 §A)", () => {
  it("windows [t−30, t+5], keyed by the episode's clockSeconds", () => {
    const [r] = buildEpisodeReconstructions(
      playback([player(14, true, walking(700))]),
      14,
      [episode(600)],
    );
    expect(r?.windowStartSeconds).toBe(600 - RECONSTRUCTION_LEAD_SECONDS);
    expect(r?.windowEndSeconds).toBe(600 + RECONSTRUCTION_TAIL_SECONDS);
    expect(r?.clockSeconds).toBe(510);
    expect(r?.victimHeroId).toBe(14);
  });

  it("clamps the window at the match start", () => {
    const [r] = buildEpisodeReconstructions(
      playback([player(14, true, walking(60))]),
      14,
      [episode(10)],
    );
    expect(r?.windowStartSeconds).toBe(0);
  });

  it("starts every track at the window start via last-known position", () => {
    const [r] = buildEpisodeReconstructions(
      playback([player(14, true, walking(700))]),
      14,
      [episode(600)],
    );
    const track = r?.tracks[0];
    expect(track?.samples[0]?.timeSeconds).toBe(570);
    // No sample leaks past either bound.
    for (const sample of track?.samples ?? []) {
      expect(sample.timeSeconds).toBeGreaterThanOrEqual(570);
      expect(sample.timeSeconds).toBeLessThanOrEqual(605);
    }
    // 570 is exactly on the 1.5 s grid — the entry sample must not duplicate.
    expect(track?.samples.filter((s) => s.timeSeconds === 570)).toHaveLength(1);
  });

  it("names a hero without a stream in missingHeroIds instead of a track", () => {
    const [r] = buildEpisodeReconstructions(
      playback([player(14, true, walking(700)), player(21, false)]),
      14,
      [episode(600)],
    );
    expect(r?.tracks.map((t) => t.heroId)).toEqual([14]);
    expect(r?.missingHeroIds).toEqual([21]);
  });

  it("treats a stream that never reaches the window as missing too", () => {
    const lateStream = [{ timeSeconds: 900, x: 100, y: 100 }];
    const [r] = buildEpisodeReconstructions(
      playback([player(14, true, walking(700)), player(21, false, lateStream)]),
      14,
      [episode(600)],
    );
    expect(r?.missingHeroIds).toEqual([21]);
  });

  it("marks the death always, the burst start only when measured", () => {
    const bare = buildEpisodeReconstructions(
      playback([player(14, true, walking(700))]),
      14,
      [episode(600)],
    )[0];
    expect(bare?.marks.map((m) => m.kind)).toEqual(["death"]);

    const withBurst = buildEpisodeReconstructions(
      playback([player(14, true, walking(700))]),
      14,
      [
        episode(600, {
          damage: {
            burstStartSeconds: 594,
            burstLengthSeconds: 6,
            takenBySource: [],
            takenTotal: 900,
            dealtTotal: 0,
          },
        }),
      ],
    )[0];
    expect(withBurst?.marks.map((m) => m.kind)).toEqual([
      "burst-start",
      "death",
    ]);
    // Both stamps stay consistent through the same pre-horn offset.
    const burst = withBurst?.marks[0];
    expect(burst?.timeSeconds).toBe(594);
    expect(burst?.clockSeconds).toBe(504);
  });

  it("normalizes onto the measured band and clamps outliers", () => {
    const stream = [
      { timeSeconds: 570, x: MAP_COORD_MIN, y: MAP_COORD_MAX },
      { timeSeconds: 600, x: MAP_COORD_MIN - 30, y: MAP_COORD_MAX + 30 },
    ];
    const [r] = buildEpisodeReconstructions(
      playback([player(14, true, stream)]),
      14,
      [episode(600)],
    );
    const samples = r?.tracks[0]?.samples ?? [];
    expect(samples[0]).toMatchObject({ x: 0, y: 1 });
    expect(samples[1]).toMatchObject({ x: 0, y: 1 });
  });

  it("interpolates between samples, holds past the end, then goes stale", () => {
    const track = {
      heroId: 14,
      isRadiant: true,
      isSelf: true,
      samples: [
        { timeSeconds: 570, x: 0.2, y: 0.4 },
        { timeSeconds: 573, x: 0.4, y: 0.4 },
      ],
    };
    expect(trackPositionAt(track, 569)).toBeUndefined();
    const mid = trackPositionAt(track, 571.5);
    expect(mid?.x).toBeCloseTo(0.3, 10);
    expect(mid?.stale).toBe(false);
    // Holds the last-known position, honestly un-stale within the hold…
    expect(trackPositionAt(track, 575)).toMatchObject({ x: 0.4, stale: false });
    // …and stale once SAMPLE_HOLD_SECONDS pass with nothing new.
    expect(trackPositionAt(track, 578)).toMatchObject({ x: 0.4, stale: true });
  });

  it("flags exactly the viewer's track as self", () => {
    const [r] = buildEpisodeReconstructions(
      playback([
        player(14, true, walking(700)),
        player(21, false, walking(700)),
      ]),
      14,
      [episode(600)],
    );
    expect(r?.tracks.find((t) => t.heroId === 14)?.isSelf).toBe(true);
    expect(r?.tracks.find((t) => t.heroId === 21)?.isSelf).toBe(false);
  });
});
