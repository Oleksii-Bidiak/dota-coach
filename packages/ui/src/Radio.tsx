export interface RadioProps {
  label: string;
  description?: string;
  /** Ties this option to its siblings — one name, one choice. */
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * One option out of a set.
 *
 * First screen: Phase 7.1, 07.1-02, D-02 — the ability × hero matrix's
 * duration/count toggle. Valve's own «ЕФЕКТИ» tab has one radio group
 * governing all three relation blocks at once (`EffectMatrixSection.tsx`).
 *
 * Same construction as `Checkbox`: the real input keeps arrow-key navigation
 * within the group, which no custom implementation gets for free, and only its
 * paint is replaced.
 */
export function Radio({
  label,
  description,
  name,
  value,
  checked,
  onChange,
  disabled = false,
}: RadioProps) {
  return (
    <label
      className={`flex gap-2.5 ${description === undefined ? "items-center" : "items-start"} ${
        disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer"
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`inline-flex h-4 w-4 flex-none border p-[3px] bg-panel transition-colors ${
          description === undefined ? "" : "mt-0.5"
        } ${checked ? "border-accent" : "border-hairline-hi"}`}
      >
        {checked && <span className="flex-1 bg-accent" />}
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
