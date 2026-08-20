import { describe, expect, it } from "vitest";

import { fightsForChronology } from "./fights";
import type { RoomDeathEntry, RoomLineupEntry } from "./roomTeamLayer";

const OPTIONS = { gapSeconds: 20, radiusGridUnits: 30 };

const LINEUP: RoomLineupEntry[] = [
  { heroId: 1, isRadiant: true },
  { heroId: 2, isRadiant: true },
  { heroId: 3, isRadiant: false },
  { heroId: 4, isRadiant: false },
];

function death(
  timeSeconds: number,
  victimHeroId: number,
  position?: [number, number],
): RoomDeathEntry {
  return {
    timeSeconds,
    victimHeroId,
    ...(position === undefined
      ? {}
      : { positionX: position[0], positionY: position[1] }),
  };
}

describe("fightsForChronology (SPEC-0077)", () => {
  it("chains deaths within the gap and counts them per side", () => {
    const fights = fightsForChronology({
      deaths: [
        death(600, 1, [100, 100]),
        death(610, 3, [105, 102]),
        death(625, 2, [98, 96]),
        // 90 s later — a new, single death: not a fight.
        death(715, 4, [100, 100]),
      ],
      lineup: LINEUP,
      options: OPTIONS,
    });
    expect(fights).toHaveLength(1);
    expect(fights[0]).toMatchObject({
      startSeconds: 600,
      endSeconds: 625,
      startIndex: 0,
      endIndex: 2,
      radiantDeaths: 2,
      direDeaths: 1,
    });
  });

  it("a singleton chain is never a fight", () => {
    const fights = fightsForChronology({
      deaths: [death(100, 1), death(500, 3)],
      lineup: LINEUP,
      options: OPTIONS,
    });
    expect(fights).toEqual([]);
  });

  it("rejects a positioned death outside the radius even inside the gap", () => {
    const fights = fightsForChronology({
      deaths: [
        death(600, 1, [100, 100]),
        death(605, 3, [102, 100]),
        // 5 s later but across the map — a different event.
        death(610, 2, [200, 200]),
        death(615, 4, [201, 199]),
      ],
      lineup: LINEUP,
      options: OPTIONS,
    });
    expect(fights).toHaveLength(2);
    expect(fights[0]).toMatchObject({ startIndex: 0, endIndex: 1 });
    expect(fights[1]).toMatchObject({ startIndex: 2, endIndex: 3 });
  });

  it("a death without a position joins by time alone and never moves the centroid", () => {
    const fights = fightsForChronology({
      deaths: [
        death(600, 1, [100, 100]),
        death(605, 3), // no position — joins by time
        // Within radius of the [100,100] centroid the position-less death
        // must not have dragged anywhere.
        death(610, 4, [110, 100]),
      ],
      lineup: LINEUP,
      options: OPTIONS,
    });
    expect(fights).toHaveLength(1);
    expect(fights[0]).toMatchObject({ startIndex: 0, endIndex: 2 });
  });

  it("signs the swing for both directions off the radiant-signed leads", () => {
    // Buckets: start 600 s → leads[10], after 615 s → leads[11].
    const leads = Array.from({ length: 15 }, (_, minute) => minute * 100);
    const radiantFavour = fightsForChronology({
      deaths: [death(600, 1, [100, 100]), death(615, 3, [101, 101])],
      lineup: LINEUP,
      radiantNetworthLeads: leads,
      options: OPTIONS,
    });
    expect(radiantFavour[0]!.networthSwing).toBe(100);

    const direFavour = fightsForChronology({
      deaths: [death(600, 1, [100, 100]), death(615, 3, [101, 101])],
      lineup: LINEUP,
      radiantNetworthLeads: leads.map((lead) => -lead),
      options: OPTIONS,
    });
    expect(direFavour[0]!.networthSwing).toBe(-100);
  });

  it("a fight without leads renders without a swing, never with a guess", () => {
    const fights = fightsForChronology({
      deaths: [death(600, 1), death(610, 3)],
      lineup: LINEUP,
      options: OPTIONS,
    });
    expect(fights[0]!.networthSwing).toBeUndefined();
    expect("networthSwing" in fights[0]!).toBe(false);
  });

  it("omits the swing when the series holds no bucket after the fight", () => {
    // Fight in minute 10; leads end at minute 10 — the clamped window
    // cannot span forward, so no swing.
    const fights = fightsForChronology({
      deaths: [death(600, 1), death(610, 3)],
      lineup: LINEUP,
      radiantNetworthLeads: Array.from({ length: 11 }, () => 500),
      options: OPTIONS,
    });
    expect(fights[0]!.networthSwing).toBeUndefined();
  });
});
