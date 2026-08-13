import type { ReactNode } from "react";

export type BadgeTone = "positive" | "negative" | "attention" | "neutral";

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
}

const TONES: Record<BadgeTone, string> = {
  positive: "border-positive-line bg-positive-fill text-positive",
  negative: "border-negative-line bg-negative-fill text-negative",
  attention: "border-attention-line bg-attention-fill text-attention",
  neutral: "border-neutral-line bg-neutral-fill text-neutral",
};

/**
 * A count or a one-word state, sized to sit inside a line of text.
 *
 * It is NOT a `Chip`, and the difference is worth keeping: a chip is a status
 * the eye stops on (win, severity), a badge rides along beside something else
 * and stays small — «немає рангу» next to a title, a count next to a tab.
 * Same tone table, deliberately, so the two never disagree about what
 * `negative` looks like.
 */
export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return (
    <span
      className={`inline-flex min-w-5 items-center justify-center border px-1.5 py-px font-mono text-label-sm font-bold tabular-nums ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
