import type { ReactNode } from "react";

import { TONE_BORDER, TONE_FILL, TONE_TEXT, type Tone } from "./tones";

export type CalloutTone = Tone;

export interface CalloutProps {
  children: ReactNode;
  tone?: CalloutTone;
  /** The mono label that names what the block is saying. */
  label?: string;
  /** ONE action, on the right. Two actions mean the block is a screen. */
  action?: ReactNode;
  className?: string;
}

/**
 * A block that says one thing to the reader, in one tone, with at most one
 * action — the app's single notice shape.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * It carries no ARIA role of its own, and that is the documented pattern rather
 * than an omission: whether a notice is an `alert` (it interrupts) or a
 * `status` (it merely appeared) is a fact about the moment, not about the
 * block, so the caller wraps it — see `ErrorNote` in `apps/web`, which is a
 * `role="alert"` around a negative surface.
 *
 * Depth stays flat: unlike `Card`, a callout gets no inset glow. A block that
 * glows AND fills reads as two levels of emphasis for one message.
 */
export function Callout({
  children,
  tone = "neutral",
  label,
  action,
  className = "",
}: CalloutProps) {
  return (
    <div
      className={`flex items-start gap-4 border p-4 ${TONE_BORDER[tone]} ${TONE_FILL[tone]} ${className}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {label !== undefined && (
          <span
            className={`font-mono text-label-sm tracking-label-sm uppercase ${TONE_TEXT[tone]}`}
          >
            {label}
          </span>
        )}
        <span className="max-w-[66ch] text-copy-sm text-body">{children}</span>
      </div>
      {action}
    </div>
  );
}
