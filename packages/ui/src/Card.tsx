import type { ReactNode } from "react";

export interface CardProps {
  children: ReactNode;
  /**
   * Colour intent. `neutral` is the default surface; the others tint border
   * and background for the three severities the report already speaks in.
   */
  tone?: "neutral" | "positive" | "negative" | "attention";
  /** Extra classes for spacing or layout the caller owns. */
  className?: string;
}

const TONES: Record<NonNullable<CardProps["tone"]>, string> = {
  neutral: "border-slate-800 bg-slate-900/60",
  positive: "border-emerald-900 bg-emerald-950/40",
  negative: "border-rose-900 bg-rose-950/40",
  attention: "border-amber-900 bg-amber-950/40",
};

/**
 * The bordered surface every panel in the app is built from. Presentational
 * only — no state, no platform APIs — so the same component can back a React
 * Native view later.
 */
export function Card({
  children,
  tone = "neutral",
  className = "",
}: CardProps) {
  return (
    <div className={`rounded-lg border p-3 ${TONES[tone]} ${className}`}>
      {children}
    </div>
  );
}
