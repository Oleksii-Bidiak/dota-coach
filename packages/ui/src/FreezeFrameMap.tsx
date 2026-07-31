/**
 * Schematic minimap for decision freeze-frames (SPEC-0021). Presentational
 * only: positions arrive normalized (0..1, Dota orientation — y grows
 * northward) and ALREADY filtered — the caller decides which dots exist
 * (hidden enemies are not passed in, so they are absent from the DOM, not
 * merely invisible). No Valve assets: the map is two tinted triangles and a
 * river diagonal, which is all a "where was everyone" question needs.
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

export interface FreezeFrameMapProps {
  /** Accessible name of the whole map, already localized. */
  label: string;
  dots: FrameDot[];
}

const VIEW = 100;

/**
 * Dota's y grows northward, SVG's downward — the flip lives in exactly one
 * exported, unit-testable place.
 */
export function toSvgPoint(x: number, y: number): { cx: number; cy: number } {
  return { cx: x * VIEW, cy: (1 - y) * VIEW };
}

const DOT_FILL: Record<FrameDot["side"], string> = {
  self: "fill-sky-400",
  ally: "fill-emerald-500",
  enemy: "fill-rose-500",
};

export function FreezeFrameMap({ label, dots }: FreezeFrameMapProps) {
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
