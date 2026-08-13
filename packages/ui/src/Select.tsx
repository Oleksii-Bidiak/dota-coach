import { useId } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  /** The field's name, and its accessible name. */
  label: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  disabled?: boolean;
}

/**
 * One choice out of many, closed.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * A native `<select>`, kept native on purpose: it is the one control where the
 * platform's own implementation is better than anything we would write — a
 * touch keyboard, type-ahead, and a list that never falls off the bottom of a
 * phone. Only the chevron is ours, and it is `aria-hidden`, because the control
 * already announces itself as a listbox.
 *
 * The hint sits OUTSIDE the label wrapper for the reason measured on `Input`:
 * inside it, the hint becomes part of the field's accessible NAME, so «Роль»
 * announces as «Роль оберіть одну з опцій». It is a description, so it is
 * `aria-describedby`. This file got it wrong first time round and review
 * caught it — the same defect, in the third of three fields.
 */
export function Select({
  label,
  options,
  value,
  onChange,
  hint,
  disabled = false,
}: SelectProps) {
  const hintId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {label}
        </span>
        <span className="relative block">
          <select
            value={value}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            aria-describedby={hint === undefined ? undefined : hintId}
            className="h-9 w-full appearance-none border border-hairline-hi bg-panel pr-8 pl-3 text-copy-sm text-hi transition-colors disabled:cursor-not-allowed disabled:opacity-35"
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 -mt-1 h-[7px] w-[7px] rotate-45 border-r border-b border-dim"
          />
        </span>
      </label>
      {hint !== undefined && (
        <span id={hintId} className="text-copy-2xs text-dim">
          {hint}
        </span>
      )}
    </div>
  );
}
