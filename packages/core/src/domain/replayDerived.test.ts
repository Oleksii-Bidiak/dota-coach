import { describe, expect, it } from "vitest";

import { mapReplayDerived, type DerivedReplay } from "./replayDerived";

const roster = [
  { steamAccountId: 1, heroId: 11, isRadiant: true },
  { steamAccountId: 2, heroId: 22, isRadiant: false },
];

const map = (derived: DerivedReplay) =>
  mapReplayDerived({
    matchId: 8_845_485_881,
    durationSeconds: 2400,
    derived,
    roster,
  });

describe("mapReplayDerived", () => {
  it("groups samples by hero and keeps the roster's order", () => {
    const playback = map({
      positions: [
        { timeSeconds: 10, heroId: 22, x: 5, y: 6 },
        { timeSeconds: 10, heroId: 11, x: 1, y: 2 },
      ],
    });

    expect(playback.matchId).toBe(8_845_485_881);
    expect(playback.players.map((p) => p.steamAccountId)).toEqual([1, 2]);
    expect(playback.players[0]?.positions).toEqual([
      { timeSeconds: 10, x: 1, y: 2 },
    ]);
    expect(playback.players[1]?.positions).toEqual([
      { timeSeconds: 10, x: 5, y: 6 },
    ]);
  });

  it("sorts each hero's samples ascending, as the type promises", () => {
    // The contract every consumer relies on instead of re-sorting. The parser
    // emits in clock order today; a mapper that trusted that would break
    // silently the day it stops.
    const playback = map({
      positions: [
        { timeSeconds: 30, heroId: 11, x: 3, y: 3 },
        { timeSeconds: 10, heroId: 11, x: 1, y: 1 },
        { timeSeconds: 20, heroId: 11, x: 2, y: 2 },
      ],
    });

    expect(playback.players[0]?.positions?.map((s) => s.timeSeconds)).toEqual([
      10, 20, 30,
    ]);
  });

  it("omits positions for a hero with no samples rather than sending an empty array", () => {
    // Absent means "no data". An empty array would claim the parser looked and
    // found the hero nowhere in the whole match, which is a different and
    // false statement — and it is the one a detector would act on.
    const playback = map({
      positions: [{ timeSeconds: 10, heroId: 11, x: 1, y: 2 }],
    });

    expect(playback.players[1]?.positions).toBeUndefined();
    expect(playback.players[1]).toMatchObject({
      steamAccountId: 2,
      heroId: 22,
      isRadiant: false,
    });
  });

  it("leaves the four non-position streams absent", () => {
    // A combination STRATZ never produces: it serves all five streams or none.
    // Absent is the honest encoding of "this source does not carry it", and
    // every detector treats an absent stream as a reason to stay silent.
    const playback = map({
      positions: [{ timeSeconds: 10, heroId: 11, x: 1, y: 2 }],
    });

    expect(playback.players[0]).toMatchObject({ positions: expect.any(Array) });
    expect(playback.players[0]?.csEvents).toBeUndefined();
    expect(playback.players[0]?.runeEvents).toBeUndefined();
    expect(playback.players[0]?.buybackEvents).toBeUndefined();
    expect(playback.players[0]?.itemPurchases).toBeUndefined();
  });

  it("ignores samples for a hero nobody in the roster played", () => {
    // Defensive rather than expected: a hero id the roster does not know is a
    // join that went wrong, and inventing an eleventh player to hold it would
    // put a phantom into every ten-player check downstream.
    const playback = map({
      positions: [
        { timeSeconds: 10, heroId: 11, x: 1, y: 2 },
        { timeSeconds: 10, heroId: 99, x: 9, y: 9 },
      ],
    });

    expect(playback.players).toHaveLength(2);
  });

  it("maps an empty parse to ten players with no positions, not to no players", () => {
    const playback = map({ positions: [] });

    expect(playback.players).toHaveLength(2);
    expect(playback.players.every((p) => p.positions === undefined)).toBe(true);
  });
});
