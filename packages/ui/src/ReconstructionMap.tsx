/**
 * One contiguous area of the map, in the same normalized space as the dots.
 * Structural on purpose — `packages/ui` must not depend on `packages/core`
 * (RN portability), so the geometry arrives as plain data from a caller that
 * does. `region` names a MEANING; the palette lives here.
 */
export interface MapRegionShape {
  region: string;
  points: { x: number; y: number }[];
}

/**
 * Dota's y grows northward, SVG's downward — the flip lives in exactly one
 * exported, unit-testable place. (Moved here from the freeze-frame map it
 * survived — SPEC-0072.)
 */
export function toSvgPoint(x: number, y: number): { cx: number; cy: number } {
  return { cx: x * 100, cy: (1 - y) * 100 };
}

/** Normalized polygon → an SVG `points` attribute, through the same flip. */
export function toPolygonPoints(
  points: readonly { x: number; y: number }[],
): string {
  return points
    .map((point) => {
      const { cx, cy } = toSvgPoint(point.x, point.y);
      return `${cx},${cy}`;
    })
    .join(" ");
}

/**
 * The episode reconstruction's map surface (SPEC-0072) — one animation frame
 * of it. Presentational only: positions arrive normalized (0..1, Dota
 * orientation) and already interpolated; the caller owns the clock, the
 * scrubber and the playback loop. No Valve assets: team halves, river and the
 * region silhouette are drawn here from theme tokens.
 *
 * Generalizes the freeze-frame map it replaces with the two states a MOVING
 * view needs: `faded` (the stream has no further sample — the dot dims,
 * claiming nothing about why) and `dead` (the victim at/after the death
 * instant — the ONE death the data states).
 */

export interface ReconstructionDot {
  /** Stable key. */
  id: number | string;
  /** Full accessible label, already localized. */
  label: string;
  side: "self" | "ally" | "enemy";
  /** Normalized 0..1, Dota orientation (y up). */
  x: number;
  y: number;
  /** No further samples in the stream — dimmed, not removed. */
  faded?: boolean;
  /** The victim's death marker. */
  dead?: boolean;
}

export interface ReconstructionMapProps {
  /** Accessible name of the whole map, already localized. */
  label: string;
  dots: ReconstructionDot[];
  /** Decorative silhouette — the same shapes the analysis reasons about. */
  regions?: MapRegionShape[];
}

const VIEW = 100;

/** Same meaning-to-colour mapping the report speaks in everywhere else. */
const DOT_FILL: Record<ReconstructionDot["side"], string> = {
  self: "fill-hi",
  ally: "fill-positive",
  enemy: "fill-negative",
};

const REGION_FILL: Record<string, string> = {
  radiant_base: "fill-positive/40",
  radiant_jungle: "fill-positive/15",
  dire_base: "fill-negative/40",
  dire_jungle: "fill-negative/15",
  top: "fill-neutral/20",
  mid: "fill-neutral/20",
  bottom: "fill-neutral/20",
};

export function ReconstructionMap({
  label,
  dots,
  regions = [],
}: ReconstructionMapProps) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      className="aspect-square w-full max-w-sm border border-hairline"
    >
      {/* Radiant's bottom-left triangle, Dire's top-right, river between. */}
      <polygon
        points={`0,${VIEW} ${VIEW},${VIEW} 0,0`}
        className="fill-positive-fill"
      />
      <polygon
        points={`${VIEW},0 ${VIEW},${VIEW} 0,0`}
        className="fill-negative-fill"
      />
      <g aria-hidden="true">
        {regions.map((shape, index) => (
          <polygon
            key={`${shape.region}-${index}`}
            points={toPolygonPoints(shape.points)}
            className={REGION_FILL[shape.region] ?? "fill-transparent"}
          />
        ))}
      </g>
      <line
        x1="0"
        y1="0"
        x2={VIEW}
        y2={VIEW}
        className="stroke-hairline-hi"
        strokeWidth="3"
      />
      {dots.map((dot) => {
        const { cx, cy } = toSvgPoint(dot.x, dot.y);
        return (
          <g
            key={dot.id}
            role="img"
            aria-label={dot.label}
            className={dot.faded === true ? "opacity-35" : undefined}
          >
            {dot.dead === true ? (
              /* The death cross: the one claim the data makes. */
              <g className="stroke-negative" strokeWidth="1.6">
                <line x1={cx - 3} y1={cy - 3} x2={cx + 3} y2={cy + 3} />
                <line x1={cx - 3} y1={cy + 3} x2={cx + 3} y2={cy - 3} />
              </g>
            ) : (
              <circle
                cx={cx}
                cy={cy}
                r="3.2"
                className={`${DOT_FILL[dot.side]} stroke-void`}
                strokeWidth={dot.side === "self" ? 1.4 : 0.7}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
