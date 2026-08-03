/**
 * Stylized minimap for decision freeze-frames (SPEC-0021). Presentational
 * only: positions arrive normalized (0..1, Dota orientation — y grows
 * northward) and ALREADY filtered — the caller decides which dots exist
 * (hidden enemies are not passed in, so they are absent from the DOM, not
 * merely invisible). No Valve assets: the two team halves and the river are
 * drawn here, and the lane/jungle/base silhouette is DATA the caller passes
 * in, so the map shows exactly the regions the analysis reasons about
 * instead of a second, drifting idea of where a lane is.
 */

export interface FrameDot {
  /** Stable key. */
  id: number | string;
  /** Full accessible label, already localized (hero name + side + killer). */
  label: string;
  side: "self" | "ally" | "enemy";
  /** Highlights the dot that took the kill (revealed frames only). */
  isKiller?: boolean;
  /** Normalized 0..1, Dota orientation (y up). */
  x: number;
  y: number;
}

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

export interface FreezeFrameMapProps {
  /** Accessible name of the whole map, already localized. */
  label: string;
  dots: FrameDot[];
  /** Decorative silhouette. Omitted ⇒ bare team halves and the river. */
  regions?: MapRegionShape[];
}

const VIEW = 100;

/**
 * Dota's y grows northward, SVG's downward — the flip lives in exactly one
 * exported, unit-testable place.
 */
export function toSvgPoint(x: number, y: number): { cx: number; cy: number } {
  return { cx: x * VIEW, cy: (1 - y) * VIEW };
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

const DOT_FILL: Record<FrameDot["side"], string> = {
  self: "fill-sky-400",
  ally: "fill-emerald-500",
  enemy: "fill-rose-500",
};

/**
 * Bases carry their side's colour, forests the same colour darkened, lanes a
 * neutral road across both halves. A region name this map does not know draws
 * NOTHING rather than a wrong colour — a silent gap beats a lie about where a
 * new region sits.
 */
const REGION_FILL: Record<string, string> = {
  radiant_base: "fill-emerald-600/40",
  radiant_jungle: "fill-emerald-900/50",
  dire_base: "fill-rose-600/40",
  dire_jungle: "fill-rose-900/50",
  top: "fill-slate-400/20",
  mid: "fill-slate-400/20",
  bottom: "fill-slate-400/20",
};

export function FreezeFrameMap({
  label,
  dots,
  regions = [],
}: FreezeFrameMapProps) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      className="aspect-square w-full max-w-sm rounded-lg border border-slate-800"
    >
      {/* Radiant's bottom-left triangle, Dire's top-right, river between. */}
      <polygon
        points={`0,${VIEW} ${VIEW},${VIEW} 0,0`}
        className="fill-emerald-950/60"
      />
      <polygon
        points={`${VIEW},0 ${VIEW},${VIEW} 0,0`}
        className="fill-rose-950/50"
      />
      {/* Decorative: the dots and the map's own name are the whole accessible
          contract, and seven more labelled nodes would bury the heroes. */}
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
        className="stroke-sky-900"
        strokeWidth="3"
      />
      {dots.map((dot) => {
        const { cx, cy } = toSvgPoint(dot.x, dot.y);
        return (
          <g key={dot.id} role="img" aria-label={dot.label}>
            {dot.isKiller === true && (
              <circle
                cx={cx}
                cy={cy}
                r="5.4"
                className="fill-none stroke-amber-400"
                strokeWidth="1.4"
              />
            )}
            <circle
              cx={cx}
              cy={cy}
              r="3.2"
              className={`${DOT_FILL[dot.side]} ${
                dot.side === "self" ? "stroke-slate-100" : "stroke-slate-950"
              }`}
              strokeWidth={dot.side === "self" ? 1.4 : 0.7}
            />
          </g>
        );
      })}
    </svg>
  );
}
