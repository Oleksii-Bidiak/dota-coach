import type { ReactNode } from "react";

import { TONE_BORDER, TONE_TEXT, type Tone } from "./tones";

export interface ToastProps {
  message: string;
  tone?: Tone;
  /** The mono label above the message. */
  label?: string;
  /** At most one — a toast with two choices is a dialog. */
  action?: ReactNode;
  onClose?: () => void;
  /** The dismiss control's accessible name; `×` is a symbol, not a word. */
  closeLabel?: string;
}

const GLOWS: Record<Tone, string> = {
  positive: "glow-positive",
  negative: "glow-negative",
  attention: "glow-attention",
  // A message with no verdict attached should not glow as if it had one.
  neutral: "",
};

/**
 * Something that just happened, said once and out of the way.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * `role="status"` rather than `alert`: a toast reports a completed action, and
 * `alert` interrupts whatever a screen reader was saying. Anything that MUST
 * interrupt is not a toast.
 *
 * It positions nothing. Where toasts stack, and how long one lives, are
 * decisions for the app that owns the viewport — this package has no viewport.
 */
export function Toast({
  message,
  tone = "neutral",
  label,
  action,
  onClose,
  closeLabel,
}: ToastProps) {
  return (
    <div
      role="status"
      className={`flex w-[360px] max-w-full items-start gap-3 border bg-panel p-4 ${TONE_BORDER[tone]} ${GLOWS[tone]}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {label !== undefined && (
          <span
            className={`font-mono text-label-sm tracking-label-sm uppercase ${TONE_TEXT[tone]}`}
          >
            {label}
          </span>
        )}
        <span className="text-copy-2xs text-body">{message}</span>
        {action}
      </div>
      {onClose !== undefined && (
        <button
          type="button"
          aria-label={closeLabel ?? "×"}
          onClick={onClose}
          className="font-mono text-copy-2xs text-dim hover:text-hi"
        >
          ×
        </button>
      )}
    </div>
  );
}
