export interface SwitchProps {
  /** The switch's name. Required — a lone track has nothing to announce. */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * A setting that takes effect immediately.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * `role="switch"` on the real input, not a div with a click handler: the role
 * is what makes a screen reader say «on»/«off» instead of «checked», and the
 * input is what makes space and tab work without any code of ours.
 *
 * A switch differs from a `Checkbox` in WHEN it applies, not in how it looks:
 * a checkbox is a choice you submit, a switch is a change you have already
 * made. Anything that needs a Save button is a checkbox.
 */
export function Switch({
  label,
  checked,
  onChange,
  disabled = false,
}: SwitchProps) {
  return (
    <label
      className={`inline-flex items-center gap-2.5 ${
        disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer"
      }`}
    >
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`inline-flex h-[18px] w-[34px] border p-0.5 transition-colors ${
          checked
            ? "border-accent bg-accent-fill"
            : "border-hairline-hi bg-panel"
        }`}
      >
        <span
          className={`h-3 w-3 transition-transform ${
            checked ? "translate-x-4 bg-accent" : "bg-dim"
          }`}
        />
      </span>
      <span className="text-copy-sm text-body">{label}</span>
    </label>
  );
}
