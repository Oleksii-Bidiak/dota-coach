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
    // Kept deliberately after SPEC-0051 stopped selecting it: every one of the
    // 2,436 cached raw payloads still carries this field, and the cache is
    // immutable history that must keep parsing.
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
    // Timestamps and sentries both survive the mapping now (SPEC-0025); the
    // pre-0025 shape kept only the observer count.
    expect(player.wardEvents).toEqual([
      { timeSeconds: 300, kind: "observer" },
      { timeSeconds: 900, kind: "sentry" },
      { timeSeconds: 1500, kind: "observer" },
    ]);
    expect(player.lastHitsAtTen).toBe(55); // sum of first 10 per-minute values
  });

  it("drops the whole ward array on a ward type it cannot name", () => {
    const match = mapStratzMatch(
      rawMatch({
        players: [
          rawPlayer({
            stats: {
              lastHitsPerMinute: [3, 4],
              deathEvents: [],
              wards: [
                { time: 300, type: 0 },
                { time: 900, type: 7 },
              ],
            },
          }),
        ],
      }),
    );
    // Guessing a kind is worse than silence in both directions: filed as a
    // sentry it understates vision, dropped from the observer series it invents
    // a blackout. `verify:wards` asserts type 7 has never actually appeared.
    expect(match.players[0]?.wardEvents).toBeUndefined();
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

  it("carries death positions and leaves an unresolved one absent (SPEC-0077)", () => {
    const match = mapStratzMatch(
      rawMatch({
        players: [
          rawPlayer({
            stats: {
              deathEvents: [
                { time: 380, attacker: 17, positionX: 126, positionY: 118 },
                { time: 250, attacker: null, positionX: null, positionY: null },
              ],
            },
          }),
        ],
      }),
    );
    const events = match.players[0]!.deathEvents!;
    expect(events[0]).toMatchObject({ timeSeconds: 250 });
    expect(events[0]!.positionX).toBeUndefined();
    expect(events[0]!.positionY).toBeUndefined();
    expect(events[1]).toMatchObject({
      timeSeconds: 380,
      positionX: 126,
      positionY: 118,
    });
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
    expect(player.wardEvents).toBeUndefined();
  });

  it("parses a cached payload that still carries imp, and drops it (SPEC-0051)", () => {
    // The acceptance criterion: we stopped SELECTING the field, we did not
    // rewrite the append-only cache. A stored row still has it; the domain
    // object must not, and nothing may throw on the way through.
    const match = mapStratzMatch(rawMatch());
    const player = match.players[0]!;
    expect(player).not.toHaveProperty("imp");
    expect(Object.keys(player)).not.toContain("imp");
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
  /** Cumulative buckets, shaped like the live payload (SPEC-0009). */
  const buckets = (
    heroId: number,
    options: {
      position?: string;
      matchCount: number;
      csAt35: number;
      deathsAt35: number;
    },
  ) =>
    Array.from({ length: 36 }, (_, time) => ({
      heroId,
      ...(options.position === undefined ? {} : { position: options.position }),
      time,
      matchCount: options.matchCount,
      cs: (options.csAt35 * time) / 35,
      deaths: (options.deathsAt35 * time) / 35,
    }));

  const payload = {
    heroStats: {
      byRole: [
        ...buckets(1, {
          position: "POSITION_3",
          matchCount: 5000,
          csAt35: 233,
          deathsAt35: 5.6,
        }),
        ...buckets(1, {
          position: "POSITION_5",
          matchCount: 47, // under the floor
          csAt35: 146,
          deathsAt35: 7.4,
        }),
        ...buckets(2, {
          position: "POSITION_3",
          matchCount: 9000,
          csAt35: 999,
          deathsAt35: 1,
        }), // other hero — ignored
      ],
      pooled: buckets(1, { matchCount: 9353, csAt35: 250, deathsAt35: 5.2 }),
    },
  };

  it("returns the pooled series when no role is asked for", () => {
    const benchmark = mapStratzHeroBenchmark(payload, 1, "legend");

    expect(benchmark?.bracket).toBe("legend");
    expect(benchmark?.role).toBeUndefined();
    expect(benchmark?.minutes).toHaveLength(36);
    expect(benchmark?.poolSize).toBe(9353);
    expect(benchmark?.minutes[10]).toMatchObject({ minute: 10 });
    expect(benchmark?.minutes.at(-1)?.lastHits).toBeCloseTo(250);
  });

  it("uses the role series when that pool clears the floor, and labels it", () => {
    const benchmark = mapStratzHeroBenchmark(payload, 1, "legend", "pos3");

    expect(benchmark?.role).toBe("pos3");
    expect(benchmark?.poolSize).toBe(5000);
    expect(benchmark?.minutes.at(-1)?.lastHits).toBeCloseTo(233);
  });

  it("falls back to the pooled series when the role pool is too small", () => {
    const benchmark = mapStratzHeroBenchmark(payload, 1, "legend", "pos5");

    // 47 games is below ROLE_MIN_SAMPLE: pooled numbers, and no role label —
    // a labelled role is a promise about the population behind the numbers.
    expect(benchmark?.role).toBeUndefined();
    expect(benchmark?.poolSize).toBe(9353);
    expect(benchmark?.minutes.at(-1)?.lastHits).toBeCloseTo(250);
  });

  it("falls back when the role row is missing entirely (the vendor drops rows)", () => {
    const benchmark = mapStratzHeroBenchmark(payload, 1, "legend", "pos1");

    expect(benchmark?.role).toBeUndefined();
    expect(benchmark?.poolSize).toBe(9353);
  });

  it("never derives the pooled series by summing the position rows", () => {
    // A response whose parts cannot add up to the whole: if the mapper summed
    // the role rows it could not return the pooled numbers.
    const benchmark = mapStratzHeroBenchmark(payload, 1, "legend");

    expect(benchmark?.minutes.at(-1)?.deaths).toBeCloseTo(5.2);
    expect(benchmark?.poolSize).toBe(9353);
  });

  it("returns undefined when there is nothing usable — never a fake benchmark", () => {
    expect(
      mapStratzHeroBenchmark(
        { heroStats: { byRole: [], pooled: [] } },
        1,
        "legend",
      ),
    ).toBeUndefined();
    // Buckets exist but carry no metric at all.
    expect(
      mapStratzHeroBenchmark(
        {
          heroStats: {
            byRole: [],
            pooled: [{ heroId: 1, time: 0, matchCount: 10 }],
          },
        },
        1,
        "legend",
      ),
    ).toBeUndefined();
  });

  it("rejects a pre-SPEC-0009 cached payload instead of misreading it", () => {
    // The old shape carried a single `stats` list of per-game averages. Reading
    // it as a minute series would produce confident, wrong numbers.
    expect(() =>
      mapStratzHeroBenchmark(
        { heroStats: { stats: [{ heroId: 1, matchCount: 400, cs: 180 }] } },
        1,
        "legend",
      ),
    ).toThrow(DotaClientError);
  });
});

describe("the vendor's observed lane and role (SPEC-0040)", () => {
  const mapOne = (over: Record<string, unknown>) =>
    mapStratzMatch(rawMatch({ players: [rawPlayer(over)] })).players[0]!;

  it("maps all three lanes and all three roles", () => {
    expect(mapOne({ lane: "SAFE_LANE", role: "CORE" })).toMatchObject({
      lane: "safe",
      laneRole: "core",
    });
    expect(mapOne({ lane: "MID_LANE", role: "LIGHT_SUPPORT" })).toMatchObject({
      lane: "mid",
      laneRole: "light-support",
    });
    expect(mapOne({ lane: "OFF_LANE", role: "HARD_SUPPORT" })).toMatchObject({
      lane: "off",
      laneRole: "hard-support",
    });
  });

  it("omits rather than guesses when the vendor sent nothing", () => {
    // The whole reason these fields matter is that they survive where
    // `position` does not — so an absent one must stay absent, never become a
    // default that a detector would read as observed fact.
    const player = mapOne({ lane: null, role: null });
    expect(player.lane).toBeUndefined();
    expect(player.laneRole).toBeUndefined();
  });

  it("omits an unrecognised value instead of passing it through", () => {
    const player = mapOne({ lane: "JUNGLE", role: "WHATEVER" });
    expect(player.lane).toBeUndefined();
    expect(player.laneRole).toBeUndefined();
  });

  it("carries them even when position is null — the public-cohort case", () => {
    // Measured 2026-08-06: STRATZ resolves `position` for 1% of public
    // rank-band player-slots and `lane`/`role` for 89.5%. Without this the
    // bracket table could only ever describe the founder's own brackets.
    const player = mapOne({ position: null, lane: "OFF_LANE", role: "CORE" });
    expect(player.role).toBeUndefined();
    expect(player.lane).toBe("off");
    expect(player.laneRole).toBe("core");
  });
});
