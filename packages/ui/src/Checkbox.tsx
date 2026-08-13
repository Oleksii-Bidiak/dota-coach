export interface CheckboxProps {
  label: string;
  /** A second line under the label — a consequence, a caveat. */
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * One box, its label, and optionally what ticking it means.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * The real `<input>` stays in the DOM and keeps every behaviour the browser
 * gives it — focus, space to toggle, form participation, the accessibility
 * tree — and only its PAINT is replaced. It is moved off-screen rather than
 * hidden, because `display:none` and `visibility:hidden` take a control out of
 * the tab order, which is how a custom checkbox becomes keyboard-unreachable.
 */
export function Checkbox({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: CheckboxProps) {
  return (
    <label
      className={`flex gap-2.5 ${description === undefined ? "items-center" : "items-start"} ${
        disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`inline-flex h-4 w-4 flex-none items-center justify-center border font-mono text-label-sm leading-none transition-colors ${
          description === undefined ? "" : "mt-0.5"
        } ${
          checked
            ? "border-accent bg-accent text-accent-on"
            : "border-hairline-hi bg-panel"
        }`}
      >
        {checked ? "×" : ""}
      </span>
      <span>
        <span className="text-copy-sm text-body">{label}</span>
        {description !== undefined && (
          <span className="mt-0.5 block text-copy-2xs text-dim">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
