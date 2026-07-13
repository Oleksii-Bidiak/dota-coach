import { describe, expect, it } from "vitest";

import { DotaClientError } from "../errors";
import {
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzMatchFacts,
  mapStratzRecentMatches,
} from "./map";

function rawPlayer(overrides: Record<string, unknown> = {}) {
  return {
    steamAccountId: 111,
    heroId: 1,
    isRadiant: true,
    isVictory: true,
    position: "POSITION_1",
    kills: 8,
    deaths: 4,
    assists: 10,
    goldPerMinute: 512,
    experiencePerMinute: 560,
    numLastHits: 220,
    numDenies: 12,
    networth: 21000,
    heroDamage: 25000,
    towerDamage: 5200,
    imp: 14,
    stats: {
      lastHitsPerMinute: [3, 4, 5, 6, 5, 6, 7, 6, 5, 8, 9, 10],
      deathEvents: [{ time: 380 }, { time: 250 }],
      wards: [
        { time: 300, type: 0 },
        { time: 900, type: 1 },
        { time: 1500, type: 0 },
      ],
    },
    ...overrides,
  };
}

function rawMatch(overrides: Record<string, unknown> = {}) {
  return {
    id: 7654321001,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: 1751500000,
    lobbyType: "RANKED",
    rank: 54,
    players: [rawPlayer()],
    ...overrides,
  };
}

describe("mapStratzMatch", () => {
  it("maps the vendor payload to the core Match", () => {
    const match = mapStratzMatch(rawMatch());
    expect(match.matchId).toBe(7654321001);
    expect(match.isRanked).toBe(true);
    expect(match.bracket).toBe("legend");
    const player = match.players[0]!;
    expect(player.role).toBe("pos1");
    expect(player.won).toBe(true);
    expect(player.lastHits).toBe(220);
    expect(player.deathTimes).toEqual([250, 380]); // sorted ascending
    expect(player.observerWardsPlaced).toBe(2); // sentry excluded
    expect(player.lastHitsAtTen).toBe(55); // sum of first 10 per-minute values
  });

  it("maps death events with killer identity (SPEC-0005 §1)", () => {
    const match = mapStratzMatch(
      rawMatch({
        players: [
          rawPlayer({
            stats: {
              deathEvents: [
                { time: 380, attacker: 17 },
                { time: 250, attacker: null }, // tower/neutral death
              ],
            },
          }),
        ],
      }),
    );
    const player = match.players[0]!;
    expect(player.deathEvents).toEqual([
      { timeSeconds: 250, killerHeroId: undefined },
      { timeSeconds: 380, killerHeroId: 17 },
    ]);
    expect(player.deathTimes).toEqual([250, 380]); // still derived, ascending
  });

  it("accepts pre-0005 cached payloads whose death events carry no attacker", () => {
    const match = mapStratzMatch(rawMatch());
    expect(match.players[0]!.deathEvents).toEqual([
      { timeSeconds: 250, killerHeroId: undefined },
      { timeSeconds: 380, killerHeroId: undefined },
    ]);
  });

  it("reads a cumulative last-hit series via the reconciliation guard", () => {
    const cumulative = [3, 7, 12, 18, 23, 29, 36, 42, 47, 55, 64, 70];
    const match = mapStratzMatch(
      rawMatch({
        players: [rawPlayer({ stats: { lastHitsPerMinute: cumulative } })],
      }),
    );
    expect(match.players[0]!.lastHitsAtTen).toBe(64);
  });

  it("omits cs@10 when the series cannot be reconciled with the total", () => {
    const impossible = Array.from({ length: 12 }, () => 100);
    const match = mapStratzMatch(
      rawMatch({
        players: [
          rawPlayer({
            numLastHits: 50,
            stats: { lastHitsPerMinute: impossible },
          }),
        ],
      }),
    );
    expect(match.players[0]!.lastHitsAtTen).toBeUndefined();
  });

  it("degrades unparsed extras to undefined instead of guessing", () => {
    const match = mapStratzMatch(
      rawMatch({
        lobbyType: null,
        rank: null,
        players: [
          rawPlayer({
            position: null,
            stats: null,
            imp: null,
            networth: null,
          }),
        ],
      }),
    );
    expect(match.isRanked).toBeUndefined();
    expect(match.bracket).toBeUndefined();
    const player = match.players[0]!;
    expect(player.role).toBeUndefined();
    expect(player.deathTimes).toBeUndefined();
    expect(player.lastHitsAtTen).toBeUndefined();
    expect(player.observerWardsPlaced).toBeUndefined();
    expect(player.imp).toBeUndefined();
  });

  it("throws a typed error on an unexpected vendor shape", () => {
    expect(() => mapStratzMatch({ nonsense: true })).toThrowError(
      DotaClientError,
    );
    try {
      mapStratzMatch({ nonsense: true });
    } catch (error) {
      expect((error as DotaClientError).code).toBe("VENDOR_ERROR");
    }
  });
});

describe("mapStratzRecentMatches", () => {
  const response = {
    player: {
      matches: [
        {
          id: 1,
          didRadiantWin: false,
          durationSeconds: 1900,
          startDateTime: 1751400000,
          players: [
            { heroId: 14, isVictory: true, kills: 5, deaths: 2, assists: 9 },
          ],
        },
      ],
    },
  };

  it("maps the picker rows", () => {
    expect(mapStratzRecentMatches(response)).toEqual([
      {
        matchId: 1,
        heroId: 14,
        won: true,
        durationSeconds: 1900,
        startDateTime: 1751400000,
        kills: 5,
        deaths: 2,
        assists: 9,
      },
    ]);
  });

  it("treats a null player as not found (private or wrong id)", () => {
    try {
      mapStratzRecentMatches({ player: null });
      expect.unreachable();
    } catch (error) {
      expect((error as DotaClientError).code).toBe("NOT_FOUND");
      expect((error as DotaClientError).message).toContain("public");
    }
  });
});

describe("mapStratzMatchFacts", () => {
  const rawHistoryRow = (overrides: Record<string, unknown> = {}) => ({
    id: 8_900_000_001,
    durationSeconds: 2650,
    startDateTime: 1751600000,
    rank: 63,
    players: [
      {
        heroId: 42,
        isVictory: true,
        position: "POSITION_3",
        kills: 6,
        deaths: 7,
        assists: 18,
        goldPerMinute: 433,
        partyId: null,
        imp: 4,
      },
    ],
    ...overrides,
  });

  it("maps a history row to MatchFacts (partyId null = known solo)", () => {
    const facts = mapStratzMatchFacts(rawHistoryRow());
    expect(facts).toEqual({
      matchId: 8_900_000_001,
      heroId: 42,
      won: true,
      startDateTime: 1751600000,
      durationSeconds: 2650,
      role: "pos3",
      kills: 6,
      deaths: 7,
      assists: 18,
      goldPerMinute: 433,
      imp: 4,
      lobbyAverageRank: 63,
      inParty: false,
    });
  });

  it("keeps party membership and degrades absent extras", () => {
    const row = rawHistoryRow();
    (row.players as Record<string, unknown>[])[0] = {
      heroId: 42,
      isVictory: false,
      kills: 2,
      deaths: 9,
      assists: 5,
      partyId: 12345,
    };
    const facts = mapStratzMatchFacts(row);
    expect(facts.inParty).toBe(true);
    expect(facts.role).toBeUndefined();
    expect(facts.goldPerMinute).toBeUndefined();
    expect(facts.imp).toBeUndefined();
  });

  it("throws a typed error on vendor drift", () => {
    try {
      mapStratzMatchFacts({ id: "not-a-number" });
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(DotaClientError);
      expect((error as DotaClientError).code).toBe("VENDOR_ERROR");
    }
  });
});

describe("mapStratzHeroBenchmark", () => {
  it("weights rows by matchCount and reports the sample size", () => {
    const benchmark = mapStratzHeroBenchmark(
      {
        heroStats: {
          stats: [
            { heroId: 1, matchCount: 100, cs: 150, deaths: 8 },
            { heroId: 1, matchCount: 300, cs: 190, deaths: 6 },
            { heroId: 2, matchCount: 900, cs: 999 }, // other hero — ignored
          ],
        },
      },
      1,
      "legend",
    );
    expect(benchmark?.bracket).toBe("legend");
    expect(benchmark?.metrics.lastHits).toBe(180);
    expect(benchmark?.metrics.deaths).toBe(6.5);
    // Live-verified 2026-07-04: STRATZ heroStats carries no per-minute
    // gold/XP — the mapper must not invent them.
    expect(benchmark?.metrics.gpm).toBeUndefined();
    expect(benchmark?.metrics.xpm).toBeUndefined();
    expect(benchmark?.sampleSize).toBe(400);
  });

  it("returns undefined when there is nothing usable — never a fake benchmark", () => {
    expect(
      mapStratzHeroBenchmark({ heroStats: { stats: [] } }, 1, "legend"),
    ).toBeUndefined();
    expect(
      mapStratzHeroBenchmark(
        { heroStats: { stats: [{ heroId: 1 }] } },
        1,
        "legend",
      ),
    ).toBeUndefined();
  });
});
