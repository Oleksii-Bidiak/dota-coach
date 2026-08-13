import type { ReactNode } from "react";

import { TONE_BORDER, TONE_FILL, TONE_TEXT, type Tone } from "./tones";

export type BadgeTone = Tone;

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
}

/**
 * A count or a one-word state, sized to sit inside a line of text.
 *
 * **No screen uses this yet** (SPEC-0062 §b) — the API is a transcription, not
 * something a usage has argued with.
 *
 * It is NOT a `Chip`, and the difference is worth keeping: a chip is a status
 * the eye stops on (win, severity), a badge rides along beside something else
 * and stays small — «немає рангу» next to a title, a count next to a tab. Same
 * tone maps, deliberately, so the two can never disagree about what `negative`
 * looks like.
 */
export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return (
    <span
      className={`inline-flex min-w-5 items-center justify-center border px-1.5 py-px font-mono text-label-sm font-bold tabular-nums ${TONE_BORDER[tone]} ${TONE_FILL[tone]} ${TONE_TEXT[tone]}`}
    >
      {children}
    </span>
  );
}
