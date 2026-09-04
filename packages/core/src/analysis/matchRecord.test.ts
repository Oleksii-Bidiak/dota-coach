import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "../domain/match";
import type { DerivedMatchMetadataPlayer } from "../domain/replayDerived";
import {
  composeEconomyCurves,
  composeMatchRecord,
  matchRecordCoverage,
  toMinuteIndex,
} from "./matchRecord";

function player(over: Partial<PlayerPerformance> = {}): PlayerPerformance {
  return {
    steamAccountId: 0,
    heroId: 0,
    isRadiant: true,
    won: true,
    kills: 0,
    deaths: 0,
    assists: 0,
    goldPerMinute: 0,
    experiencePerMinute: 0,
    lastHits: 0,
    denies: 0,
    ...over,
  };
}

/**
 * Ten players in vendor order: radiant hero ids 1-5 (steam 100-104), then
 * dire hero ids 6-10 (steam 200-204) — the per-side ordering
 * `matchRecord.ts`'s `sideIndex` pairs against `metadata` sorted ascending
 * by `playerSlot`. See `sideIndex`'s own doc comment for why this is an
 * ASSUMPTION about vendor ordering, not a proven per-row identity.
 */
function tenPlayerMatch(
  over: Partial<Record<number, Partial<PlayerPerformance>>> = {},
): Match {
  const players: PlayerPerformance[] = [];
  for (let i = 0; i < 5; i++) {
    players.push(
      player({
        steamAccountId: 100 + i,
        heroId: i + 1,
        isRadiant: true,
        ...(over[i] ?? {}),
      }),
    );
  }
  for (let i = 0; i < 5; i++) {
    players.push(
      player({
        steamAccountId: 200 + i,
        heroId: i + 6,
        isRadiant: false,
        ...(over[5 + i] ?? {}),
      }),
    );
  }
  return {
    matchId: 1,
    didRadiantWin: true,
    durationSeconds: 2000,
    startDateTime: 1_700_000_000,
    players,
  };
}

/**
 * One `matchMetadataPlayers` row. `playerSlot` is the only join key this
 * fixture needs — `matchRecord.ts`'s `sideIndex` splits on it (0-4 Radiant,
 * 128-132 Dire) and sorts ascending within each side.
 */
function metadataRow(
  playerSlot: number,
  over: Partial<DerivedMatchMetadataPlayer> = {},
): DerivedMatchMetadataPlayer {
  return {
    matchId: 1,
    teamNumber: playerSlot < 128 ? 2 : 3,
    playerSlot,
    ...over,
  };
}

describe("composeMatchRecord — Task 1, the parity floor", () => {
  it("returns exactly ten rows for a ten-player match, metadata undefined", () => {
    const record = composeMatchRecord(tenPlayerMatch());
    expect(record.rows).toHaveLength(10);
  });

  it("renders an absent networth as undefined, never as 0", () => {
    const match = tenPlayerMatch({ 0: { networth: undefined } });
    const record = composeMatchRecord(match);
    expect(record.rows[0]!.networth).toBeUndefined();
  });

  it("copies heroId, isRadiant, steamAccountId and networth verbatim", () => {
    const match = tenPlayerMatch({
      0: { heroId: 42, isRadiant: true, steamAccountId: 555, networth: 12345 },
    });
    const record = composeMatchRecord(match);
    expect(record.rows[0]).toEqual({
      heroId: 42,
      isRadiant: true,
      steamAccountId: 555,
      networth: 12345,
      // The rest of PlayerPerformance's REQUIRED fields, at `player()`'s
      // own defaults — `toEqual` ignores `undefined`-valued keys (level,
      // heroDamage, towerDamage, lane, role), but not MISSING ones, so the
      // always-present fields must be named here too.
      kills: 0,
      deaths: 0,
      assists: 0,
      goldPerMinute: 0,
      experiencePerMinute: 0,
      lastHits: 0,
      denies: 0,
    });
  });
});

describe("composeMatchRecord — Task 2, D-19's full column order", () => {
  it("returns kills, deaths and assists verbatim", () => {
    const match = tenPlayerMatch({ 0: { kills: 3, deaths: 9, assists: 11 } });
    const record = composeMatchRecord(match);
    expect(record.rows[0]).toMatchObject({ kills: 3, deaths: 9, assists: 11 });
  });

  it("returns level as metadata.levelUpTimes.length", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0, { levelUpTimes: Array(17).fill(0) })];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.level).toBe(17);
  });

  it("returns level as undefined when metadata is present but levelUpTimes is absent", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0)];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.level).toBeUndefined();
  });

  it("returns all ten rows with every vendor-cache field populated and every metadata-sourced field undefined when metadata is entirely absent", () => {
    const match = tenPlayerMatch({ 0: { kills: 3, deaths: 9, assists: 11 } });
    const record = composeMatchRecord(match);
    expect(record.rows).toHaveLength(10);
    expect(record.rows[0]).toMatchObject({ kills: 3, deaths: 9, assists: 11 });
    expect(record.rows[0]!.level).toBeUndefined();
  });

  it("renders a genuinely zero denies as 0, distinguishable from undefined", () => {
    const match = tenPlayerMatch({ 0: { denies: 0 } });
    const record = composeMatchRecord(match);
    expect(record.rows[0]!.denies).toBe(0);
    expect(record.rows[0]!.denies).not.toBeUndefined();
  });
});

describe("composeMatchRecord — 07-03 Task 1, the — vs 0 convention on the above-parity columns", () => {
  it("renders an undefined campsStacked as undefined, never 0", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0)];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.campsStacked).toBeUndefined();
  });

  it("renders a genuinely zero campsStacked as 0, distinguishable from undefined", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0, { campsStacked: 0 })];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.campsStacked).toBe(0);
    expect(record.rows[0]!.campsStacked).not.toBeUndefined();
  });

  it("copies a present campsStacked verbatim", () => {
    const match = tenPlayerMatch();
    const metadata = [metadataRow(0, { campsStacked: 7 })];
    const record = composeMatchRecord(match, metadata);
    expect(record.rows[0]!.campsStacked).toBe(7);
  });

  it("holds the same undefined/0/verbatim convention for netWorthRank and observerWardsPlaced", () => {
    const undefinedCase = composeMatchRecord(tenPlayerMatch(), [
      metadataRow(0),
    ]);
    expect(undefinedCase.rows[0]!.netWorthRank).toBeUndefined();
    expect(undefinedCase.rows[0]!.observerWardsPlaced).toBeUndefined();

    const zeroCase = composeMatchRecord(tenPlayerMatch(), [
      metadataRow(0, { netWorthRank: 0, observerWardsPlaced: 0 }),
    ]);
    expect(zeroCase.rows[0]!.netWorthRank).toBe(0);
    expect(zeroCase.rows[0]!.observerWardsPlaced).toBe(0);

    const presentCase = composeMatchRecord(tenPlayerMatch(), [
      metadataRow(0, { netWorthRank: 3, observerWardsPlaced: 12 }),
    ]);
    expect(presentCase.rows[0]!.netWorthRank).toBe(3);
    expect(presentCase.rows[0]!.observerWardsPlaced).toBe(12);
  });

  it("never converts an absent metadata field into 0 — every above-parity field is undefined on all ten rows when metadata is entirely absent", () => {
    const record = composeMatchRecord(tenPlayerMatch());
    expect(record.rows).toHaveLength(10);
    for (const row of record.rows) {
      expect(row.campsStacked).toBeUndefined();
      expect(row.netWorthRank).toBeUndefined();
      expect(row.observerWardsPlaced).toBeUndefined();
      expect(row.sentryWardsPlaced).toBeUndefined();
      expect(row.wardsDewarded).toBeUndefined();
      expect(row.couriersKilled).toBeUndefined();
      expect(row.supportGoldSpent).toBeUndefined();
      expect(row.rampages).toBeUndefined();
      expect(row.tripleKills).toBeUndefined();
      expect(row.aegisSnatched).toBeUndefined();
      expect(row.rapiersPurchased).toBeUndefined();
    }
  });

  it("copies every above-parity field verbatim off DerivedMatchMetadataPlayer", () => {
    const metadata = [
      metadataRow(0, {
        netWorthRank: 1,
        campsStacked: 2,
        observerWardsPlaced: 3,
        sentryWardsPlaced: 4,
        wardsDewarded: 5,
        couriersKilled: 6,
        supportGoldSpent: 7,
        rampages: 8,
        tripleKills: 9,
        aegisSnatched: 10,
        rapiersPurchased: 11,
      }),
    ];
    const record = composeMatchRecord(tenPlayerMatch(), metadata);
    expect(record.rows[0]).toMatchObject({
      netWorthRank: 1,
      campsStacked: 2,
      observerWardsPlaced: 3,
      sentryWardsPlaced: 4,
      wardsDewarded: 5,
      couriersKilled: 6,
      supportGoldSpent: 7,
      rampages: 8,
      tripleKills: 9,
      aegisSnatched: 10,
      rapiersPurchased: 11,
    });
  });
});

describe("composeMatchRecord — 07-03 Task 2, Valve's four scores", () => {
  it("copies farmScore, fightScore, pushScore and supportScore verbatim", () => {
    const metadata = [
      metadataRow(0, {
        farmScore: 55.5,
        fightScore: 12.1,
        pushScore: 33.3,
        supportScore: 0,
      }),
    ];
    const record = composeMatchRecord(tenPlayerMatch(), metadata);
    expect(record.rows[0]).toMatchObject({
      farmScore: 55.5,
      fightScore: 12.1,
      pushScore: 33.3,
      supportScore: 0,
    });
  });

  it("renders all four scores as undefined when metadata is absent, never 0", () => {
    const record = composeMatchRecord(tenPlayerMatch());
    expect(record.rows[0]!.farmScore).toBeUndefined();
    expect(record.rows[0]!.fightScore).toBeUndefined();
    expect(record.rows[0]!.pushScore).toBeUndefined();
    expect(record.rows[0]!.supportScore).toBeUndefined();
  });
});

describe("matchRecordCoverage — 07-03 Task 2, D-14's ten-player coverage pair", () => {
  it("returns population: 10 for a ten-row record, with every row carrying metadata", () => {
    const metadata = Array.from({ length: 5 }, (_, i) =>
      metadataRow(i, { netWorthRank: i + 1 }),
    ).concat(
      Array.from({ length: 5 }, (_, i) =>
        metadataRow(128 + i, { netWorthRank: i + 1 }),
      ),
    );
    const record = composeMatchRecord(tenPlayerMatch(), metadata);
    const pair = matchRecordCoverage(record, "matchMetadataPlayers");
    expect(pair).toEqual({
      stream: "matchMetadataPlayers",
      banked: 10,
      bankedAny: 10,
      population: 10,
    });
  });

  it("returns banked: 0, bankedAny: 0, population: 10 when no row carries metadata — zeroes, not a thrown error and not a rate", () => {
    const record = composeMatchRecord(tenPlayerMatch());
    const pair = matchRecordCoverage(record, "matchMetadataPlayers");
    expect(pair).toEqual({
      stream: "matchMetadataPlayers",
      banked: 0,
      bankedAny: 0,
      population: 10,
    });
  });

  it("returns exactly the keys stream, banked, bankedAny, population — no fifth key, and no rate", () => {
    const record = composeMatchRecord(tenPlayerMatch());
    const pair = matchRecordCoverage(record, "matchMetadataPlayers");
    expect(Object.keys(pair).sort()).toEqual(
      ["banked", "bankedAny", "population", "stream"].sort(),
    );
  });

  it("counts only rows that actually carry a metadata-sourced field, not the whole roster", () => {
    const metadata = [metadataRow(0, { netWorthRank: 1 })];
    const record = composeMatchRecord(tenPlayerMatch(), metadata);
    const pair = matchRecordCoverage(record, "matchMetadataPlayers");
    expect(pair.banked).toBe(1);
    expect(pair.bankedAny).toBe(1);
    expect(pair.population).toBe(10);
  });
});

describe("toMinuteIndex — the phase's one seconds-to-minute function (07-05 Task 2)", () => {
  it("floors a clock second to its whole minute", () => {
    expect(toMinuteIndex(460)).toBe(7);
    expect(toMinuteIndex(419)).toBe(6);
    expect(toMinuteIndex(0)).toBe(0);
  });
});

describe("composeEconomyCurves — 07-05 Task 2, the net-worth curve", () => {
  it("returns netWorth.length === 10 for a ten-player fixture where only three rows carry graphNetWorth", () => {
    const metadata = [
      metadataRow(0, { graphNetWorth: [500, 600, 700] }),
      metadataRow(1, { graphNetWorth: [400, 450] }),
      metadataRow(130, { graphNetWorth: [300, 320, 340, 360] }),
    ];
    const curves = composeEconomyCurves(tenPlayerMatch(), metadata);
    expect(curves.netWorth).toHaveLength(10);
    expect(
      curves.netWorth.filter((series) => series.points !== undefined),
    ).toHaveLength(3);
    expect(
      curves.netWorth.filter((series) => series.points === undefined),
    ).toHaveLength(7);
  });

  it("copies graphNetWorth verbatim — the array INDEX is the minute, a 43-entry array's last point is minute 42", () => {
    const netWorth43 = Array.from({ length: 43 }, (_, i) => i * 100);
    const metadata = [metadataRow(0, { graphNetWorth: netWorth43 })];
    const curves = composeEconomyCurves(tenPlayerMatch(), metadata);
    expect(curves.netWorth[0]!.points).toHaveLength(43);
    expect(curves.netWorth[0]!.points![42]).toBe(4200);
  });

  it("never converts an absent graphNetWorth into an empty array or zeros", () => {
    const metadata = [metadataRow(0)];
    const curves = composeEconomyCurves(tenPlayerMatch(), metadata);
    expect(curves.netWorth[0]!.points).toBeUndefined();
  });
});

describe("composeEconomyCurves — 07-05 Task 2, the D-11 LEVEL curve (STATE.md ruling X, 2026-09-04)", () => {
  it("derives a step function bucketed by toMinuteIndex — count of level-ups whose bucketed minute is at or below m", () => {
    // Level-ups at 0:30 (minute 0), 1:30 (minute 1), 3:10 (minute 3).
    const metadata = [metadataRow(0, { levelUpTimes: [30, 90, 190] })];
    const curves = composeEconomyCurves(tenPlayerMatch(), metadata);
    const points = curves.level[0]!.points!;
    expect(points[0]).toBe(1);
    expect(points[1]).toBe(2);
    expect(points[2]).toBe(2);
    expect(points[3]).toBe(3);
  });

  it("yields an absent level series, never a flat line at 1, when metadata carries no levelUpTimes", () => {
    const metadata = [metadataRow(0)];
    const curves = composeEconomyCurves(tenPlayerMatch(), metadata);
    expect(curves.level[0]!.points).toBeUndefined();
  });

  it("returns level.length === 10 always, on composeMatchRecord's own ten-row floor", () => {
    const curves = composeEconomyCurves(tenPlayerMatch());
    expect(curves.level).toHaveLength(10);
    expect(curves.netWorth).toHaveLength(10);
  });
});
