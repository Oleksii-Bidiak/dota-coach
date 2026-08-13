import { useId } from "react";

import { TONE_BORDER, TONE_TEXT, type Tone } from "./tones";

export type TextareaTone = Exclude<Tone, "neutral">;

export interface TextareaProps {
  /** The field's name, and its accessible name. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  hint?: string;
  tone?: TextareaTone;
  maxLength?: number;
  /** Show «typed / allowed». Only meaningful beside a `maxLength`. */
  counter?: boolean;
  disabled?: boolean;
}

/**
 * Several lines of the player's own words.
 *
 * **No screen uses this yet** (SPEC-0062 §b) — the story box and the feedback
 * box each still write their own textarea, and merging them is a decision about
 * those two screens.
 *
 * The counter is derived from `value`, never from a second piece of state: the
 * design system's version kept its own length in `useState` and updated it in
 * `onChange`, which drifts the moment a caller clears the field from outside.
 *
 * The hint sits OUTSIDE the label wrapper, for the reason measured on `Input`:
 * inside it, it becomes part of the field's accessible NAME instead of its
 * description.
 */
export function Textarea({
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
  hint,
  tone,
  maxLength,
  counter = false,
  disabled = false,
}: TextareaProps) {
  const hintId = useId();
  const showsFooter = hint !== undefined || counter;
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {label}
        </span>
        <textarea
          rows={rows}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={tone === "negative" ? true : undefined}
          aria-describedby={showsFooter ? hintId : undefined}
          className={`max-w-[60ch] resize-y border bg-panel px-3 py-2.5 text-copy-sm text-hi transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
            tone === undefined ? "border-hairline-hi" : TONE_BORDER[tone]
          }`}
        />
      </label>
      {showsFooter && (
        <span
          id={hintId}
          className={`flex justify-between gap-3 text-copy-2xs ${
            tone === undefined ? "text-dim" : TONE_TEXT[tone]
          }`}
        >
          <span>{hint}</span>
          {counter && (
            <span className="font-mono tabular-nums">
              {value.length}
              {maxLength === undefined ? "" : ` / ${maxLength}`}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
