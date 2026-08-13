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
  positive: "border-positive-line bg-positive-fill text-positive",
  negative: "border-negative-line bg-negative-fill text-negative",
  attention: "border-attention-line bg-attention-fill text-attention",
  neutral: "border-neutral-line bg-neutral-fill text-neutral",
};

/**
 * A short status badge: win/loss, insight severity, focus verdict.
 *
 * Mono uppercase, because a chip is a label rather than prose — the same
 * register as a section heading or a metric name, and the register is what
 * tells a reader which of the three voices is speaking.
 */
export function Chip({ children, tone }: ChipProps) {
  return (
    <span
      className={`border px-2 py-0.5 font-mono text-label font-bold uppercase tracking-chip ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
