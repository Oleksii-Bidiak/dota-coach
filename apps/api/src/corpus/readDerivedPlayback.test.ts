import type { Match } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import {
  DerivedReplayShapeError,
  readDerivedCreepDeaths,
  readDerivedPlayback,
} from "./readDerivedPlayback";

const match = {
  matchId: 8_845_485_881,
  durationSeconds: 2773,
  players: [
    { steamAccountId: 1_088_267_496, heroId: 8, isRadiant: false },
    { steamAccountId: 159_168_757, heroId: 11, isRadiant: true },
  ],
} as unknown as Pick<Match, "matchId" | "durationSeconds" | "players">;

describe("readDerivedPlayback", () => {
  it("joins the replay's heroes to the match's people", () => {
    // The join the replay cannot do on its own: a .dem knows heroes, only the
    // cached match knows who played them, and detectors address players by
    // steamAccountId.
    const playback = readDerivedPlayback(
      {
        positions: [
          { timeSeconds: 10, heroId: 8, x: 1, y: 2 },
          { timeSeconds: 10, heroId: 11, x: 3, y: 4 },
        ],
      },
      match,
    );

    expect(playback.players.map((p) => p.steamAccountId)).toEqual([
      1_088_267_496, 159_168_757,
    ]);
    expect(playback.matchId).toBe(8_845_485_881);
  });

  it("keeps the post-game tail rather than trimming to duration", () => {
    // Measured on the real row: positions run ~145 s past the reported
    // duration. Trimming would make the two sources look identical by
    // destroying data we have; §E measures whether it matters.
    const playback = readDerivedPlayback(
      { positions: [{ timeSeconds: 2918, heroId: 8, x: 1, y: 2 }] },
      match,
    );

    expect(playback.players[0]?.positions).toEqual([
      { timeSeconds: 2918, x: 1, y: 2 },
    ]);
  });

  it("refuses a payload that is not the shape we stored", () => {
    // "We wrote it" is not "it is the shape we think": the row crossed a
    // database and a migration to get here.
    expect(() =>
      readDerivedPlayback({ positions: [{ heroId: 8 }] }, match),
    ).toThrow(DerivedReplayShapeError);
  });

  it("names the match in the error, since the caller is a bulk loop", () => {
    let thrown: unknown;
    try {
      readDerivedPlayback({ nope: true }, match);
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error).message).toContain("8845485881");
  });
});

describe("readDerivedCreepDeaths", () => {
  const death = {
    timeSeconds: 29.8,
    clockSeconds: 29,
    target: "npc_dota_creep_badguys_melee",
    attackerHeroId: 35,
    attackerIsIllusion: false,
    isDeny: false,
    value: 45,
    lastHits: 1,
    eventLocation: 2,
    neutralCampType: 0,
  };

  it("reads the stream a §F-era parse stored", () => {
    expect(
      readDerivedCreepDeaths(
        { positions: [], creepDeaths: [death] },
        8845485881,
      ),
    ).toEqual([death]);
  });

  it("returns undefined for a row parsed before the combat log was read", () => {
    // Data, not error — the same way an absent playback stream is. Those rows
    // are replaced by re-acquisition, and until then "this source does not
    // carry it" is the true thing to say.
    expect(
      readDerivedCreepDeaths({ positions: [] }, 8845485881),
    ).toBeUndefined();
  });

  it("returns undefined when the parse recorded why the stream is missing", () => {
    // The Spirit Bear case. The consumer's question is "do I have creep
    // deaths?", and the answer is no in both shapes; the REASON is for the
    // operator, not for the decode table.
    expect(
      readDerivedCreepDeaths(
        {
          positions: [],
          creepDeathsUnavailable: "npc_dota_lone_druid_bear1×285",
        },
        8845485881,
      ),
    ).toBeUndefined();
  });

  it("keeps the owned-unit attacker, which a zod object would otherwise strip", () => {
    // The bear's 285 kills belong to the Lone Druid AND were not made by him.
    // A reader that dropped this field would put a hero at every one of them.
    const byBear = { ...death, attackerUnit: "npc_dota_lone_druid_bear1" };

    expect(
      readDerivedCreepDeaths({ creepDeaths: [byBear] }, 8849297323),
    ).toEqual([byBear]);
  });

  it("refuses a stream that is not the shape we stored, naming the match", () => {
    let thrown: unknown;
    try {
      readDerivedCreepDeaths(
        { creepDeaths: [{ ...death, target: 42 }] },
        8845485881,
      );
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DerivedReplayShapeError);
    expect((thrown as Error).message).toContain("8845485881");
  });
});
