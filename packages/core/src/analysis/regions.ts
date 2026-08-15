import type { PositionSample } from "../domain/playback";
import { MAP_COORD_MAX, MAP_COORD_MIN } from "./freezeFrames";

/**
 * Map regions (SPEC-0029): the vocabulary that lets tier-3 findings say WHERE.
 * Seven regions on the occupied minimap band — three lanes, two jungles, two
 * bases. The lane literals are IDENTICAL to `assignedLane`'s so the two
 * vocabularies can never drift apart.
 *
 * The LAYOUT (corner bases, diagonal mid, edge lanes, jungles between) is a
 * category-2 map fact — verified against the corpus heatmaps (patch
 * 7.36–7.39-era captures, `rotationProbe.ts`): laning hotspots sit at the
 * NW/SE corner bends, mid on the main diagonal, bases in the SW/NE corners.
 * The WIDTHS are category-3, calibrated by the probe (see each constant).
 */

/** The three lanes — literals shared with `assignedLane` (deathAttribution). */
export type LaneRegion = "top" | "mid" | "bottom";

export type MapRegion =
  LaneRegion | "radiant_jungle" | "dire_jungle" | "radiant_base" | "dire_base";

export const isLaneRegion = (region: MapRegion): region is LaneRegion =>
  region === "top" || region === "mid" || region === "bottom";

/** Grid units of the occupied band — the one denominator that turns a
 * distance into "share of the map" for user text (136). */
export const MAP_WIDTH_GRID_UNITS = MAP_COORD_MAX - MAP_COORD_MIN;

/**
 * Side-lane corridor width along the map edges. Calibrated (rotationProbe,
 * 2026-08-01, 127 covered matches): lanes do NOT hug the band edges — laning
 * hotspots sit 20–40 units inset at the corner bends, so at 28 the cores'
 * minute-2..8 agreement with `assignedLane` is 92.9% and the median longest
 * own-lane run is 311 s, where 24 gives 85.5%/224 s (side-lane dwells too
 * fragile to detect) and 32 gives 95.2% but over-covers: mid-game (12..20
 * min) samples — half of which are jungle farming — read 85.1% "lane" vs
 * 75.1% at 28.
 */
export const LANE_CORRIDOR_WIDTH = 28;

/**
 * Half-width of the mid corridor around the main diagonal. Calibrated with
 * the corridor above: overall agreement 92.8–93.0% at 18 vs 91.4–91.7% at 14
 * (pos2's median own-lane run 311 s at 28/18); 22 adds only 0.4% while
 * widening the band to 44 units — jungle camps next to mid start reading as
 * "lane".
 */
export const MID_HALF_WIDTH = 18;

/**
 * Depth of the base corner triangles (u+v from the corner). The laning
 * metrics are insensitive to it (base share of laning samples 0.2–1.0%
 * across 30–50); 40 is the middle value. What it feeds is the walk-back
 * clause: 10.3% of raw rotation source-run hits at travel≤60 pass through a
 * base and are not rotations (SPEC-0029 clause 4).
 */
export const BASE_DEPTH = 40;

const clampToBand = (value: number): number =>
  Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, value));

/**
 * Region of a raw-grid position. Total: positions are clamped into the
 * occupied band first (the SPEC-0021 rule — an outlier can never leave the
 * map). `u`/`v` grow east/north from the SW (Radiant) corner; precedence is
 * bases > mid > side lanes > jungles, so every corner tie resolves the same
 * way every time.
 */
export function regionAt(x: number, y: number): MapRegion {
  const u = clampToBand(x) - MAP_COORD_MIN;
  const v = clampToBand(y) - MAP_COORD_MIN;
  const width = MAP_WIDTH_GRID_UNITS;
  if (u + v <= BASE_DEPTH) return "radiant_base";
  if (2 * width - u - v <= BASE_DEPTH) return "dire_base";
  if (Math.abs(u - v) <= MID_HALF_WIDTH) return "mid";
  if (v > u && Math.min(u, width - v) <= LANE_CORRIDOR_WIDTH) return "top";
  if (u > v && Math.min(v, width - u) <= LANE_CORRIDOR_WIDTH) return "bottom";
  return u + v < width ? "radiant_jungle" : "dire_jungle";
}

/**
 * Which team's half of the map a raw-grid position sits in. The boundary is
 * the river diagonal (`u + v = width`) — the SAME cut `regionAt` splits the
 * jungles on, tie included (a point exactly on the river reads "dire", as
 * `regionAt`'s `<` does), so «enemy half» can never disagree with the region
 * vocabulary about where the river is.
 */
export function mapHalfOf(x: number, y: number): "radiant" | "dire" {
  const u = clampToBand(x) - MAP_COORD_MIN;
  const v = clampToBand(y) - MAP_COORD_MIN;
  return u + v < MAP_WIDTH_GRID_UNITS ? "radiant" : "dire";
}

/** A point in normalized map space: 0..1 with y growing north — the same
 * orientation `FramePosition` already arrives in (SPEC-0021). */
export interface NormalizedPoint {
  x: number;
  y: number;
}

/** One contiguous area of a region, closed (the last point joins the first). */
export interface RegionPolygon {
  region: MapRegion;
  points: NormalizedPoint[];
}

/**
 * The seven regions as drawable polygons — so a renderer can draw the map the
 * detectors actually think in without restating a single threshold.
 *
 * Every vertex is expressed in the SAME constants `regionAt` branches on, so
 * a re-calibration moves the drawing with the classifier. What is NOT derived
 * is the LAYOUT (which cut meets which corridor where): it assumes
 * `MID_HALF_WIDTH < BASE_DEPTH` and that the corridors leave an interior
 * pocket, both true today. The grid-agreement test in `regions.test.ts` is
 * the rail — it asserts that exactly one polygon contains each sampled point
 * and that its region is the one `regionAt` returns — so a widened constant
 * that breaks the layout fails there instead of shipping a map that disagrees
 * with the analysis.
 *
 * Each jungle comes back as TWO polygons: a side's offlane-side and
 * safelane-side forests are genuinely separate areas, exactly as `regionAt`
 * splits them across the river diagonal.
 */
export function regionPolygons(): RegionPolygon[] {
  const base = BASE_DEPTH / MAP_WIDTH_GRID_UNITS;
  const half = MID_HALF_WIDTH / MAP_WIDTH_GRID_UNITS;
  const lane = LANE_CORRIDOR_WIDTH / MAP_WIDTH_GRID_UNITS;
  const at = (x: number, y: number): NormalizedPoint => ({ x, y });

  // The mid band's four corners — where its two edges meet the base cuts.
  const midRadiantNorth = at((base - half) / 2, (base + half) / 2);
  const midRadiantSouth = at((base + half) / 2, (base - half) / 2);
  const midDireNorth = at((2 - base - half) / 2, (2 - base + half) / 2);
  const midDireSouth = at((2 - base + half) / 2, (2 - base - half) / 2);

  // Each side lane is an L: a leg along the map edge, bending at the corner.
  const topInnerSouth = at(lane, lane + half);
  const topInnerCorner = at(lane, 1 - lane);
  const topInnerNorth = at(1 - lane - half, 1 - lane);
  const bottomInnerWest = at(lane + half, lane);
  const bottomInnerCorner = at(1 - lane, lane);
  const bottomInnerEast = at(1 - lane, 1 - lane - half);

  // Where the river (u + v = width) crosses the mid band — the seam that
  // splits each interior pocket into its Radiant and Dire forests.
  const riverTopSide = at((1 - half) / 2, (1 + half) / 2);
  const riverBottomSide = at((1 + half) / 2, (1 - half) / 2);

  return [
    { region: "radiant_base", points: [at(0, 0), at(base, 0), at(0, base)] },
    {
      region: "dire_base",
      points: [at(1, 1), at(1 - base, 1), at(1, 1 - base)],
    },
    {
      region: "mid",
      points: [midRadiantSouth, midDireSouth, midDireNorth, midRadiantNorth],
    },
    {
      region: "top",
      points: [
        midRadiantNorth,
        topInnerSouth,
        topInnerCorner,
        topInnerNorth,
        midDireNorth,
        at(1 - base, 1),
        at(0, 1),
        at(0, base),
      ],
    },
    {
      region: "bottom",
      points: [
        midRadiantSouth,
        bottomInnerWest,
        bottomInnerCorner,
        bottomInnerEast,
        midDireSouth,
        at(1, 1 - base),
        at(1, 0),
        at(base, 0),
      ],
    },
    {
      region: "radiant_jungle",
      points: [topInnerSouth, riverTopSide, topInnerCorner],
    },
    {
      region: "dire_jungle",
      points: [riverTopSide, topInnerNorth, topInnerCorner],
    },
    {
      region: "radiant_jungle",
      points: [bottomInnerWest, bottomInnerCorner, riverBottomSide],
    },
    {
      region: "dire_jungle",
      points: [riverBottomSide, bottomInnerCorner, bottomInnerEast],
    },
  ];
}

/**
 * A hero standing at a region boundary flickers between regions sample to
 * sample, shredding the dwell runs the rotation finder needs. Excursions
 * shorter than this, bounded by the SAME region on both sides, are absorbed
 * into it. Calibrated (rotationProbe): median longest own-lane laning run is
 * 174 s unmerged, 294 s at 8, 311 s at 12, 321 s at 16 — 12 is where the
 * curve flattens.
 */
export const FLICKER_MERGE_SECONDS = 12;

/** A maximal stretch of samples classified into one region. */
export interface RegionRun {
  region: MapRegion;
  /** Match-clock seconds of the run's first/last sample. */
  startSeconds: number;
  endSeconds: number;
  /** Real samples in the run — a dwell claim needs ≥2, not one sighting. */
  sampleCount: number;
}

/**
 * Compresses a position stream (ascending, SPEC-0027 guarantee) into region
 * runs up to `untilSeconds`, merging sub-`FLICKER_MERGE_SECONDS` excursions.
 * The one way every consumer reads region presence — a second copy of this
 * loop is how two features disagree about where a hero was standing.
 */
export function regionRuns(
  positions: readonly PositionSample[],
  untilSeconds: number,
): RegionRun[] {
  const runs: RegionRun[] = [];
  for (const sample of positions) {
    if (sample.timeSeconds > untilSeconds) break;
    const region = regionAt(sample.x, sample.y);
    const last = runs[runs.length - 1];
    if (last !== undefined && last.region === region) {
      last.endSeconds = sample.timeSeconds;
      last.sampleCount += 1;
    } else {
      runs.push({
        region,
        startSeconds: sample.timeSeconds,
        endSeconds: sample.timeSeconds,
        sampleCount: 1,
      });
    }
  }
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 1; i < runs.length - 1; i += 1) {
      const run = runs[i]!;
      const previous = runs[i - 1]!;
      const next = runs[i + 1]!;
      if (
        run.endSeconds - run.startSeconds < FLICKER_MERGE_SECONDS &&
        previous.region === next.region
      ) {
        previous.endSeconds = next.endSeconds;
        previous.sampleCount += run.sampleCount + next.sampleCount;
        runs.splice(i, 2);
        merged = true;
        i -= 1;
      }
    }
  }
  return runs;
}
