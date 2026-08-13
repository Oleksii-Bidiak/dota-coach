import type { ReactNode } from "react";

/**
 * What the figure MEANS, never what colour it is. `undefined` is the default
 * and reads as "a number with no verdict attached" — which most figures are.
 */
export type StatCellTone = "positive" | "negative" | "attention" | "neutral";

export interface StatCellProps {
  /** The mono label above the figure. Short — it is a name, not a sentence. */
  label: string;
  /** The figure itself. A string, because "4/14/19" and "46%" are figures. */
  value: ReactNode;
  /** The reference the figure is read against: "проти 55", "23 з 50". */
  secondary?: ReactNode;
  tone?: StatCellTone;
  /** Layout the caller owns (width, grid placement). */
  className?: string;
}

const TONES: Record<StatCellTone, string> = {
  positive: "text-positive",
  negative: "text-negative",
  attention: "text-attention",
  neutral: "text-neutral",
};

/**
 * A mono label over one figure — the cell every stat strip is built from.
 *
 * `tabular-nums` is not decoration: a column of figures whose digits are
 * different widths cannot be scanned vertically, which is the only reason to
 * put them in a column.
 *
 * The reference lives beside the figure rather than under it, because a number
 * without the thing it is compared to is the stat recitation this product
 * exists to not be (`.claude/rules/analysis-quality.md`).
 */
export function StatCell({
  label,
  value,
  secondary,
  tone,
  className = "",
}: StatCellProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
        {label}
      </span>
      <span
        className={`font-mono text-num tabular-nums ${
          tone === undefined ? "text-hi" : TONES[tone]
        }`}
      >
        {value}
        {secondary !== undefined && (
          <span className="text-copy-2xs text-neutral"> / {secondary}</span>
        )}
      </span>
    </div>
  );
}
