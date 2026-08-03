import { describe, expect, it } from "vitest";

import { MAP_COORD_MIN } from "./freezeFrames";
import {
  BASE_DEPTH,
  FLICKER_MERGE_SECONDS,
  isLaneRegion,
  MAP_WIDTH_GRID_UNITS,
  regionAt,
  regionPolygons,
  regionRuns,
  type NormalizedPoint,
} from "./regions";

describe("regionAt", () => {
  it("puts the corners in the bases", () => {
    expect(regionAt(60, 60)).toBe("radiant_base");
    expect(regionAt(196, 196)).toBe("dire_base");
  });

  it("puts the main diagonal in mid", () => {
    expect(regionAt(128, 128)).toBe("mid");
    expect(regionAt(100, 110)).toBe("mid"); // |u−v| = 10 ≤ 18
  });

  it("puts the NW side in top and the SE side in bottom", () => {
    expect(regionAt(65, 150)).toBe("top"); // west edge
    expect(regionAt(120, 190)).toBe("top"); // north edge
    expect(regionAt(150, 65)).toBe("bottom"); // south edge
    expect(regionAt(190, 120)).toBe("bottom"); // east edge
  });

  it("puts the interior between corridors in the side's jungle", () => {
    // u=45, v=90: off the diagonal by 45, >28 from west edge? min(u, W−v)=
    // min(45, 46)=45 > 28 → jungle; u+v=135 < 136 → radiant side.
    expect(regionAt(105, 150)).toBe("radiant_jungle");
    expect(regionAt(150, 105)).toBe("radiant_jungle"); // mirrored, u+v<136
    expect(regionAt(152, 106)).toBe("dire_jungle"); // one step over the axis
  });

  it("resolves base precedence over lanes at the corners", () => {
    // (60,96): u=0, v=36 → u+v=36 ≤ 40 → base wins over the top corridor.
    expect(regionAt(60, 96)).toBe("radiant_base");
    expect(regionAt(60, 96 + BASE_DEPTH)).toBe("top");
  });

  it("clamps outliers into the band instead of inventing regions", () => {
    expect(regionAt(0, 0)).toBe("radiant_base");
    expect(regionAt(255, 255)).toBe("dire_base");
    expect(regionAt(0, 255)).toBe("top");
  });

  it("classifies the probe's laning hotspots into their lanes", () => {
    // The measured minute-2..8 hotspots (rotationProbe heatmaps): top laners
    // around (u≈20, v≈100), bottom laners around (u≈110, v≈30).
    expect(regionAt(80, 160)).toBe("top");
    expect(regionAt(170, 90)).toBe("bottom");
  });
});

describe("isLaneRegion", () => {
  it("accepts exactly the three lanes", () => {
    expect(isLaneRegion("top")).toBe(true);
    expect(isLaneRegion("mid")).toBe(true);
    expect(isLaneRegion("bottom")).toBe(true);
    expect(isLaneRegion("radiant_jungle")).toBe(false);
    expect(isLaneRegion("dire_base")).toBe(false);
  });
});

describe("regionPolygons", () => {
  const polygons = regionPolygons();

  /** Ray casting — a point exactly on an edge may land either way, which is
   * why the agreement test below skips the boundaries. */
  const contains = (
    polygon: readonly NormalizedPoint[],
    x: number,
    y: number,
  ): boolean => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const a = polygon[i]!;
      const b = polygon[j]!;
      if (
        a.y > y !== b.y > y &&
        x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
      ) {
        inside = !inside;
      }
    }
    return inside;
  };

  const shoelaceArea = (polygon: readonly NormalizedPoint[]): number => {
    let doubled = 0;
    for (let i = 0; i < polygon.length; i += 1) {
      const point = polygon[i]!;
      const next = polygon[(i + 1) % polygon.length]!;
      doubled += point.x * next.y - next.x * point.y;
    }
    return Math.abs(doubled) / 2;
  };

  /** Normalized 0..1 back to the raw grid `regionAt` takes. */
  const raw = (value: number): number =>
    MAP_COORD_MIN + value * MAP_WIDTH_GRID_UNITS;

  it("names every region the classifier can return", () => {
    expect(new Set(polygons.map((polygon) => polygon.region))).toEqual(
      new Set([
        "radiant_base",
        "dire_base",
        "mid",
        "top",
        "bottom",
        "radiant_jungle",
        "dire_jungle",
      ]),
    );
  });

  it("tiles the whole map — the areas sum to 1, so there is no hole", () => {
    const total = polygons.reduce(
      (sum, polygon) => sum + shoelaceArea(polygon.points),
      0,
    );
    expect(total).toBeCloseTo(1, 10);
  });

  it("draws exactly what regionAt classifies", () => {
    // The one defect this drawing can have is disagreeing with the analysis,
    // and it is invisible by eye. Sample a dense grid and demand that exactly
    // ONE polygon covers each point (which also rules out overlap). Points
    // whose classification is unstable within EPSILON are skipped: those sit
    // on a region border, where `<=` vs `<` is arbitrary.
    const STEP = 1 / 160;
    const EPSILON = 1 / 400;
    let checked = 0;
    for (let x = STEP / 2; x < 1; x += STEP) {
      for (let y = STEP / 2; y < 1; y += STEP) {
        const here = regionAt(raw(x), raw(y));
        const onBorder = [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ].some(
          ([dx, dy]) =>
            regionAt(raw(x + dx! * EPSILON), raw(y + dy! * EPSILON)) !== here,
        );
        if (onBorder) continue;
        const covering = polygons.filter((polygon) =>
          contains(polygon.points, x, y),
        );
        expect(covering.map((polygon) => polygon.region)).toEqual([here]);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(20000);
  });
});

describe("regionRuns", () => {
  const at = (timeSeconds: number, x: number, y: number) => ({
    timeSeconds,
    x,
    y,
  });

  it("compresses consecutive same-region samples into one run", () => {
    const runs = regionRuns(
      [at(0, 128, 128), at(10, 129, 129), at(20, 128, 127), at(30, 65, 150)],
      1000,
    );
    expect(runs).toHaveLength(2);
    expect(runs[0]).toMatchObject({
      region: "mid",
      startSeconds: 0,
      endSeconds: 20,
      sampleCount: 3,
    });
    expect(runs[1]!.region).toBe("top");
  });

  it("ignores samples past the cutoff", () => {
    const runs = regionRuns([at(0, 128, 128), at(500, 65, 150)], 100);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.region).toBe("mid");
  });

  it("absorbs a sub-tolerance excursion bounded by the same region", () => {
    // Mid for 60 s, a 5 s flicker across the corridor line, mid again — the
    // dwell the rotation finder needs must survive as ONE run.
    const runs = regionRuns(
      [
        at(0, 128, 128),
        at(60, 128, 128),
        at(62, 105, 150), // radiant_jungle, 5 s
        at(67, 105, 150),
        at(70, 128, 128),
        at(120, 128, 128),
      ],
      1000,
    );
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      region: "mid",
      startSeconds: 0,
      endSeconds: 120,
      sampleCount: 6,
    });
  });

  it("keeps an excursion at or past the tolerance as its own run", () => {
    const runs = regionRuns(
      [
        at(0, 128, 128),
        at(60, 128, 128),
        at(62, 105, 150),
        at(62 + FLICKER_MERGE_SECONDS, 105, 150),
        at(80, 128, 128),
      ],
      1000,
    );
    expect(runs.map((r) => r.region)).toEqual(["mid", "radiant_jungle", "mid"]);
  });
});
