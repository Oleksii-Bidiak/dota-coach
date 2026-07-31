import { describe, expect, it } from "vitest";

import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import {
  buildDeathFreezeFrames,
  FRAME_LEAD_SECONDS,
  MAP_COORD_MAX,
  MAP_COORD_MIN,
  MAX_FRAMES,
} from "./freezeFrames";

const VIEWER = 111;

function player(
  heroId: number,
  options: {
    steamAccountId?: number;
    isRadiant?: boolean;
    positions?: { timeSeconds: number; x: number; y: number }[];
  } = {},
): PlayerPlayback {
  return {
    steamAccountId: options.steamAccountId ?? heroId * 1000,
    heroId,
    isRadiant: options.isRadiant ?? heroId <= 5,
    positions: options.positions ?? [
      { timeSeconds: -60, x: 128, y: 128 },
      { timeSeconds: 300, x: 100, y: 150 },
    ],
  };
}

function tenPlayers(
  overrides: Partial<Record<number, Parameters<typeof player>[1]>> = {},
): PlayerPlayback[] {
  return Array.from({ length: 10 }, (_, index) => {
    const heroId = index + 1;
    const options = overrides[heroId] ?? {};
    if (heroId === 1) {
      return player(heroId, { steamAccountId: VIEWER, ...options });
    }
    return player(heroId, options);
  });
}

function match(players: PlayerPlayback[]): MatchPlayback {
  return { matchId: 42, durationSeconds: 2400, players };
}

describe("buildDeathFreezeFrames", () => {
  it("freezes a laning death FRAME_LEAD_SECONDS early with all ten heroes", () => {
    const frames = buildDeathFreezeFrames(
      match(tenPlayers()),
      {
        steamAccountId: VIEWER,
      },
      { deathTimes: [434] },
    );

    expect(frames).toHaveLength(1);
    const frame = frames[0]!;
    expect(frame.deathTimeSeconds).toBe(434);
    expect(frame.frameTimeSeconds).toBe(434 - FRAME_LEAD_SECONDS);
    expect(frame.victimHeroId).toBe(1);
    expect(frame.positions).toHaveLength(10);
    expect(frame.positions.filter((p) => p.isSelf)).toHaveLength(1);
    for (const p of frame.positions) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1);
    }
  });

  it("caps at MAX_FRAMES and ignores post-laning deaths", () => {
    const frames = buildDeathFreezeFrames(
      match(tenPlayers()),
      {
        steamAccountId: VIEWER,
      },
      { deathTimes: [100, 200, 300, 400, 900] },
    );

    expect(frames).toHaveLength(MAX_FRAMES);
    expect(frames.map((f) => f.deathTimeSeconds)).toEqual([100, 200, 300]);
  });

  it("skips a death when any hero lacks a sample, and fills from later deaths", () => {
    // Hero 7's first sample is at 250 — the 100s death cannot place them.
    const frames = buildDeathFreezeFrames(
      match(
        tenPlayers({
          7: { positions: [{ timeSeconds: 250, x: 128, y: 128 }] },
        }),
      ),
      { steamAccountId: VIEWER },
      { deathTimes: [100, 300] },
    );

    expect(frames.map((f) => f.deathTimeSeconds)).toEqual([300]);
  });

  it("uses last-known-position semantics: a stationary gap is not missing data", () => {
    // Hero 3 has no sample between 10s and the frame moment — the 10s
    // position holds.
    const frames = buildDeathFreezeFrames(
      match(
        tenPlayers({
          3: {
            positions: [
              { timeSeconds: 10, x: MAP_COORD_MIN, y: MAP_COORD_MAX },
            ],
          },
        }),
      ),
      { steamAccountId: VIEWER },
      { deathTimes: [500] },
    );

    const hero3 = frames[0]!.positions.find((p) => p.heroId === 3)!;
    expect(hero3.x).toBe(0);
    expect(hero3.y).toBe(1);
  });

  it("clamps out-of-band coordinates onto the map", () => {
    const frames = buildDeathFreezeFrames(
      match(
        tenPlayers({
          4: {
            positions: [
              { timeSeconds: 0, x: MAP_COORD_MIN - 20, y: MAP_COORD_MAX + 20 },
            ],
          },
        }),
      ),
      { steamAccountId: VIEWER },
      { deathTimes: [500] },
    );

    const hero4 = frames[0]!.positions.find((p) => p.heroId === 4)!;
    expect(hero4.x).toBe(0);
    expect(hero4.y).toBe(1);
  });

  it("names the killer only when the death event carries one", () => {
    const frames = buildDeathFreezeFrames(
      match(tenPlayers()),
      {
        steamAccountId: VIEWER,
      },
      {
        deathTimes: [200, 400],
        deathEvents: [
          { timeSeconds: 200, killerHeroId: 9 },
          { timeSeconds: 400 },
        ],
      },
    );

    expect(frames[0]!.killerHeroId).toBe(9);
    expect(frames[1]!.killerHeroId).toBeUndefined();
  });

  it("builds nothing without the viewer, ten players, or laning deaths", () => {
    const players = tenPlayers();
    expect(
      buildDeathFreezeFrames(
        match(players),
        { steamAccountId: 999 },
        {
          deathTimes: [100],
        },
      ),
    ).toEqual([]);
    expect(
      buildDeathFreezeFrames(
        match(players.slice(0, 9)),
        {
          steamAccountId: VIEWER,
        },
        { deathTimes: [100] },
      ),
    ).toEqual([]);
    expect(
      buildDeathFreezeFrames(
        match(players),
        { steamAccountId: VIEWER },
        {
          deathTimes: [700, 900],
        },
      ),
    ).toEqual([]);
  });
});
