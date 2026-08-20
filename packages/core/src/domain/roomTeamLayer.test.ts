import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "./match";
import { composeRoomTeamLayer, neutralNetworthSwing } from "./roomTeamLayer";

function player(
  overrides: Partial<PlayerPerformance> & {
    heroId: number;
    isRadiant: boolean;
  },
): PlayerPerformance {
  return {
    steamAccountId: 100 + overrides.heroId,
    won: overrides.isRadiant,
    kills: 0,
    deaths: 0,
    assists: 0,
    goldPerMinute: 400,
    experiencePerMinute: 500,
    lastHits: 100,
    denies: 5,
    ...overrides,
  };
}

function matchWith(
  players: PlayerPerformance[],
  extra?: Partial<Match>,
): Match {
  return {
    matchId: 42,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: 1_700_000_000,
    players,
    ...extra,
  };
}

describe("composeRoomTeamLayer", () => {
  it("sums the kill score per side and keeps the vendor's lineup order", () => {
    const layer = composeRoomTeamLayer(
      matchWith([
        player({ heroId: 1, isRadiant: true, kills: 5 }),
        player({ heroId: 2, isRadiant: true, kills: 3 }),
        player({ heroId: 3, isRadiant: false, kills: 7 }),
      ]),
    );
    expect(layer.radiantKills).toBe(8);
    expect(layer.direKills).toBe(7);
    expect(layer.lineup).toEqual([
      { heroId: 1, isRadiant: true },
      { heroId: 2, isRadiant: true },
      { heroId: 3, isRadiant: false },
    ]);
    expect(layer.didRadiantWin).toBe(true);
    expect(layer.durationSeconds).toBe(2400);
  });

  it("flattens all players' deaths into one ascending chronology", () => {
    const layer = composeRoomTeamLayer(
      matchWith([
        player({
          heroId: 1,
          isRadiant: true,
          deaths: 2,
          deathEvents: [
            { timeSeconds: 600, killerHeroId: 3 },
            { timeSeconds: 120 },
          ],
        }),
        player({
          heroId: 3,
          isRadiant: false,
          deaths: 1,
          deathEvents: [{ timeSeconds: 300, killerHeroId: 1 }],
        }),
      ]),
    );
    expect(layer.deaths).toEqual([
      { timeSeconds: 120, victimHeroId: 1 },
      { timeSeconds: 300, victimHeroId: 3, killerHeroId: 1 },
      { timeSeconds: 600, victimHeroId: 1, killerHeroId: 3 },
    ]);
    expect(layer.deathsCoverage).toBe("full");
  });

  it("carries a death position only when the source resolved both axes (SPEC-0077)", () => {
    const layer = composeRoomTeamLayer(
      matchWith([
        player({
          heroId: 1,
          isRadiant: true,
          deaths: 2,
          deathEvents: [
            { timeSeconds: 120, positionX: 100, positionY: 140 },
            { timeSeconds: 300, positionX: 90 }, // half a position is no position
          ],
        }),
      ]),
    );
    expect(layer.deaths[0]).toEqual({
      timeSeconds: 120,
      victimHeroId: 1,
      positionX: 100,
      positionY: 140,
    });
    expect(layer.deaths[1]).toEqual({ timeSeconds: 300, victimHeroId: 1 });
  });

  it("a deathless match is full coverage with an empty chronology", () => {
    const layer = composeRoomTeamLayer(
      matchWith([player({ heroId: 1, isRadiant: true })]),
    );
    expect(layer.deaths).toEqual([]);
    expect(layer.fights).toEqual([]);
    expect(layer.deathsCoverage).toBe("full");
  });

  it("clusters chained deaths into fights at the shipped constants (SPEC-0077)", () => {
    const layer = composeRoomTeamLayer(
      matchWith(
        [
          player({
            heroId: 1,
            isRadiant: true,
            deaths: 2,
            deathEvents: [
              { timeSeconds: 600, killerHeroId: 3 },
              { timeSeconds: 1200 }, // alone — never a fight
            ],
          }),
          player({
            heroId: 3,
            isRadiant: false,
            deaths: 1,
            deathEvents: [{ timeSeconds: 610, killerHeroId: 1 }],
          }),
        ],
        // Leads for minutes 0..21: swing = leads[11] - leads[10].
        { radiantNetworthLeads: Array.from({ length: 22 }, (_, m) => m * 300) },
      ),
    );
    expect(layer.fights).toEqual([
      {
        startSeconds: 600,
        endSeconds: 610,
        startIndex: 0,
        endIndex: 1,
        radiantDeaths: 1,
        direDeaths: 1,
        networthSwing: 300,
      },
    ]);
  });

  it("names partial coverage when one dead player has no death events", () => {
    const layer = composeRoomTeamLayer(
      matchWith([
        player({
          heroId: 1,
          isRadiant: true,
          deaths: 1,
          deathEvents: [{ timeSeconds: 90 }],
        }),
        // Died, but the payload predates per-death events — the chronology
        // is silently missing this player without the coverage flag.
        player({ heroId: 2, isRadiant: false, deaths: 3 }),
      ]),
    );
    expect(layer.deaths).toHaveLength(1);
    expect(layer.deathsCoverage).toBe("partial");
  });

  it("names none when every dead player lacks death events", () => {
    const layer = composeRoomTeamLayer(
      matchWith([
        player({ heroId: 1, isRadiant: true, deaths: 2 }),
        player({ heroId: 2, isRadiant: false, deaths: 1 }),
      ]),
    );
    expect(layer.deaths).toEqual([]);
    expect(layer.deathsCoverage).toBe("none");
  });

  it("summarises the lead series neutrally — peak by absolute size, radiant-signed", () => {
    expect(neutralNetworthSwing([0, 2_000, -5_000, -3_000])).toEqual({
      peakLead: -5_000,
      peakLeadMinute: 2,
      finalLead: -3_000,
    });
    expect(neutralNetworthSwing([])).toBeUndefined();
  });

  it("passes the net-worth series through and omits it when absent", () => {
    const withSeries = composeRoomTeamLayer(
      matchWith([player({ heroId: 1, isRadiant: true })], {
        radiantNetworthLeads: [0, 250, -100],
      }),
    );
    expect(withSeries.radiantNetworthLeads).toEqual([0, 250, -100]);

    const without = composeRoomTeamLayer(
      matchWith([player({ heroId: 1, isRadiant: true })]),
    );
    expect(without.radiantNetworthLeads).toBeUndefined();
    expect("radiantNetworthLeads" in without).toBe(false);
  });
});
