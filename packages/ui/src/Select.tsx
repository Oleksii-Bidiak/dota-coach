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
 */
export function Select({
  label,
  options,
  value,
  onChange,
  hint,
  disabled = false,
}: SelectProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
        {label}
      </span>
      <span className="relative block">
        <select
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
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
      {hint !== undefined && (
        <span className="text-copy-2xs text-dim">{hint}</span>
      )}
    </label>
  );
}
