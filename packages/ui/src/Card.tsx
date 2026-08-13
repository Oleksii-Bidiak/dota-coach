import type { ReactNode } from "react";

export interface CardProps {
  children: ReactNode;
  /**
   * Colour intent. `neutral` is the default surface; the others tint border
   * and background for the three severities the report already speaks in.
   */
  tone?: "neutral" | "positive" | "negative" | "attention";
  /**
   * Inner spacing. A prop rather than a caller class: passing `p-4` while the
   * component also emits `p-3` puts both in the class list, and CSS order —
   * not the order they were written — picks the winner.
   */
  padding?: "sm" | "md";
  /** Extra classes for layout the caller owns (flex, width, text colour). */
  className?: string;
}

/**
 * Depth is material, not shadow: a toned panel carries an inset glow of its
 * own tone, never an outer box-shadow. `neutral` gets none — a panel with no
 * verdict attached should not glow as if it had one.
 */
const TONES: Record<NonNullable<CardProps["tone"]>, string> = {
  neutral: "border-hairline bg-panel",
  positive: "border-positive-line bg-positive-fill glow-positive",
  negative: "border-negative-line bg-negative-fill glow-negative",
  attention: "border-attention-line bg-attention-fill glow-attention",
};

const PADDINGS: Record<NonNullable<CardProps["padding"]>, string> = {
  sm: "p-3",
  md: "p-4",
};

/**
 * The bordered surface every panel in the app is built from. Presentational
 * only — no state, no platform APIs — so the same component can back a React
 * Native view later.
 *
 * Square by design: radius is 0 across the whole system, and the one exception
 * is hero art at 2px (`rounded-art`).
 */
export function Card({
  children,
  tone = "neutral",
  padding = "sm",
  className = "",
}: CardProps) {
  return (
    <div className={`border ${PADDINGS[padding]} ${TONES[tone]} ${className}`}>
      {children}
    </div>
  );
}
