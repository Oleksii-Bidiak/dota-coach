import type { ReactNode } from "react";

/**
 * What the chip is saying, not what colour it is. The four tones cover every
 * badge the report speaks in: a win or a strength, a loss or a major problem,
 * something worth watching, and a state with no verdict attached. Exported so
 * a caller can map its own domain enum onto them in one table.
 */
export type ChipTone = "positive" | "negative" | "attention" | "neutral";

export interface ChipProps {
  children: ReactNode;
  tone: ChipTone;
}

const TONES: Record<ChipTone, string> = {
  positive: "bg-emerald-900 text-emerald-300",
  negative: "bg-rose-950 text-rose-300",
  attention: "bg-amber-950 text-amber-300",
  neutral: "bg-slate-800 text-slate-400",
};

/** A short status badge: win/loss, insight severity, focus verdict. */
export function Chip({ children, tone }: ChipProps) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
