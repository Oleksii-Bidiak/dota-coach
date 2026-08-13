import { useId } from "react";

export type InputTone = "positive" | "negative" | "attention";

export interface InputProps {
  /**
   * The field's name, and its accessible name. REQUIRED even when it is not
   * drawn: a placeholder is not a label — it disappears the moment someone
   * types, and it is not announced as a name by every screen reader.
   */
  label: string;
  /** Draw the label as a placeholder only, keeping it as the accessible name. */
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Explanation or error text under the field. */
  hint?: string;
  /** Only ever set to say something is WRONG — a valid field has no tone. */
  tone?: InputTone;
  /** Figures line up under each other; prose does not. */
  mono?: boolean;
  disabled?: boolean;
  className?: string;
}

const BORDERS: Record<InputTone, string> = {
  positive: "border-positive-line",
  negative: "border-negative-line",
  attention: "border-attention-line",
};

const HINT_INK: Record<InputTone, string> = {
  positive: "text-positive",
  negative: "text-negative",
  attention: "text-attention",
};

/**
 * One text field, its name and its hint, as a single unit.
 *
 * The label WRAPS the control rather than pointing at it by id: an id that has
 * to be unique is a thing every caller can forget, and forgetting it costs the
 * field its accessible name silently. Wrapping cannot be forgotten.
 *
 * **The hint sits OUTSIDE that wrapper, and it was measured rather than
 * reasoned:** a hint inside the label becomes part of the field's accessible
 * NAME, so «Steam ID» announces as «Steam ID Тільки цифри» and no test can
 * address it by the name it actually has. It is a description, so it is
 * `aria-describedby` — which is also what `SteamIdForm` already does by hand.
 *
 * The focus ring is not declared here — `:focus-visible` is global in
 * `theme.css`, so a field cannot end up with a different ring from a button.
 */
export function Input({
  label,
  hideLabel = false,
  value,
  onChange,
  placeholder,
  hint,
  tone,
  mono = false,
  disabled = false,
  className = "",
}: InputProps) {
  const hintId = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className="flex flex-col gap-1.5">
        <span
          className={
            hideLabel
              ? "sr-only"
              : "font-mono text-label-sm tracking-label-sm text-dim uppercase"
          }
        >
          {label}
        </span>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={tone === "negative" ? true : undefined}
          aria-describedby={hint === undefined ? undefined : hintId}
          className={`h-9 border bg-panel px-3 text-copy-sm text-hi transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
            tone === undefined ? "border-hairline-hi" : BORDERS[tone]
          } ${mono ? "font-mono tabular-nums" : "font-sans"}`}
        />
      </label>
      {hint !== undefined && (
        <span
          id={hintId}
          className={`text-copy-2xs ${
            tone === undefined ? "text-dim" : HINT_INK[tone]
          }`}
        >
          {hint}
        </span>
      )}
    </div>
  );
}
