import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "../domain/match";
import type {
  DerivedItemPurchase,
  DerivedMatchMetadataPlayer,
} from "../domain/replayDerived";
import {
  composeItemisationTimeline,
  computeTimelinePosition,
  type ItemisationTimeline,
} from "./itemisationTimeline";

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
 * Ten players, radiant hero ids 1-5 (steam 100-104), dire hero ids 6-10
 * (steam 200-204) — the same fixture shape `matchRecord.test.ts` uses, so
 * the two files' assumptions about vendor ordering stay in step.
 */
function tenPlayerMatch(
  over: Partial<Record<number, Partial<PlayerPerformance>>> = {},
  durationSeconds = 2000,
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
    durationSeconds,
    startDateTime: 1_700_000_000,
    players,
  };
}

/** One `matchMetadataPlayers` row. `playerSlot` is the only join key this
 * fixture needs, the same `sideIndex` convention `matchRecord.test.ts` uses. */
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

function purchase(
  buyerHeroId: number,
  clockSeconds: number,
  item = "item_blink",
): DerivedItemPurchase {
  return { timeSeconds: clockSeconds, clockSeconds, item, buyerHeroId };
}

describe("composeItemisationTimeline — Task 1, ten rows on one axis", () => {
  it("returns exactly ten rows for a ten-player match, including players with no purchases at all", () => {
    const timeline = composeItemisationTimeline(
      tenPlayerMatch(),
      undefined,
      undefined,
    );
    expect(timeline.rows).toHaveLength(10);
    for (const row of timeline.rows) expect(row.purchases).toEqual([]);
  });

  it("returns a pre-horn purchase at clockSeconds: -35 verbatim, not clamped to 0", () => {
    const timeline = composeItemisationTimeline(
      tenPlayerMatch(),
      [purchase(1, -35, "item_tango")],
      undefined,
    );
    const row = timeline.rows.find((r) => r.heroId === 1)!;
    expect(row.purchases).toEqual([{ item: "item_tango", clockSeconds: -35 }]);
  });

  it("returns purchases within a row ascending by clockSeconds", () => {
    const timeline = composeItemisationTimeline(
      tenPlayerMatch(),
      [
        purchase(1, 600, "item_boots"),
        purchase(1, 120, "item_tango"),
        purchase(1, 300, "item_wraith_band"),
      ],
      undefined,
    );
    const row = timeline.rows.find((r) => r.heroId === 1)!;
    expect(row.purchases.map((p) => p.clockSeconds)).toEqual([120, 300, 600]);
  });

  it("carries levelUps and abilityUpgrades verbatim, undefined when the metadata row does not carry them", () => {
    const metadata = [
      metadataRow(0, {
        levelUpTimes: [90, 190],
        abilityUpgrades: [1, 2],
      }),
    ];
    const timeline = composeItemisationTimeline(
      tenPlayerMatch(),
      undefined,
      metadata,
    );
    expect(timeline.rows[0]!.levelUps).toEqual([90, 190]);
    expect(timeline.rows[0]!.abilityUpgrades).toEqual([1, 2]);
    // Hero 2 (rows[1]) is the next radiant slot; no metadata row exists for
    // it, so both fields stay undefined — never an empty array.
    expect(timeline.rows[1]!.levelUps).toBeUndefined();
    expect(timeline.rows[1]!.abilityUpgrades).toBeUndefined();
  });

  it("returns a single axis spanning every row's earliest and latest purchase, shared by every row", () => {
    const timeline = composeItemisationTimeline(
      tenPlayerMatch(),
      [purchase(1, 100), purchase(6, 1800)],
      undefined,
    );
    expect(timeline.axis).toEqual({ fromSeconds: 100, toSeconds: 1800 });
  });

  it("returns an axis spanning the match's own duration when no player has purchases, not 0..0", () => {
    const timeline = composeItemisationTimeline(
      tenPlayerMatch({}, 2300),
      [],
      undefined,
    );
    expect(timeline.axis).toEqual({ fromSeconds: 0, toSeconds: 2300 });
  });
});

describe("composeItemisationTimeline — the shared axis is a top-level object only", () => {
  it("carries axis once at the top level; no row carries an axis, fromSeconds or toSeconds key", () => {
    const timeline = composeItemisationTimeline(
      tenPlayerMatch(),
      [purchase(1, 100)],
      undefined,
    );
    expect(Object.keys(timeline).sort()).toEqual(["axis", "rows"]);
    for (const row of timeline.rows) {
      expect(Object.keys(row).sort()).toEqual(
        [
          "abilityUpgrades",
          "heroId",
          "isRadiant",
          "levelUps",
          "purchases",
          "steamAccountId",
        ].sort(),
      );
    }
  });
});

describe("computeTimelinePosition — the fraction of the shared axis one moment sits at", () => {
  const axis: ItemisationTimeline["axis"] = {
    fromSeconds: 100,
    toSeconds: 200,
  };

  it("returns 0 at the lower bound, 1 at the upper bound, 0.5 at the midpoint", () => {
    expect(computeTimelinePosition(100, axis)).toBe(0);
    expect(computeTimelinePosition(200, axis)).toBe(1);
    expect(computeTimelinePosition(150, axis)).toBe(0.5);
  });

  it("returns the same fraction for the same second regardless of which row the event came from", () => {
    // The function takes only a second and the shared axis — no row-specific
    // input exists to vary, which IS the property: two different rows'
    // events at the same second land at the same fraction by construction.
    const fromRowA = computeTimelinePosition(150, axis);
    const fromRowB = computeTimelinePosition(150, axis);
    expect(fromRowA).toBe(fromRowB);
    expect(fromRowA).toBe(0.5);
  });

  it("returns a negative fraction for a pre-horn moment on an axis whose lower bound is 0", () => {
    const zeroFloorAxis = { fromSeconds: 0, toSeconds: 100 };
    expect(computeTimelinePosition(-35, zeroFloorAxis)).toBeCloseTo(-0.35);
  });

  it("returns 0 rather than dividing by zero when the axis's two bounds are equal", () => {
    const degenerateAxis = { fromSeconds: 500, toSeconds: 500 };
    expect(computeTimelinePosition(500, degenerateAxis)).toBe(0);
    expect(computeTimelinePosition(300, degenerateAxis)).toBe(0);
  });
});
