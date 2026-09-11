import type { ReactNode } from "react";

export interface RadioProps {
  label: string;
  description?: string;
  /** Ties this option to its siblings — one name, one choice. */
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  disabled?: boolean;
  /**
   * A picture that IS the option (07.1-06.7) — a hero's portrait, a swatch,
   * a glyph. Present ⇒ it replaces both the painted square and the painted
   * text: `label` stops being drawn and stays the option's accessible name,
   * which is what a screen reader hears either way.
   *
   * The reason this lives here rather than in the caller is the one the
   * component's own doc gives: the real `<input>` is what makes arrow-key
   * navigation within a group work, and a caller drawing its own picture
   * around its own input would be the second radio implementation this file
   * exists to prevent. Selected/unselected are painted here too, in tokens,
   * so two callers cannot end up with two different «this one is chosen».
   */
  visual?: ReactNode;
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
  visual,
}: RadioProps) {
  const input = (
    <input
      type="radio"
      name={name}
      value={value}
      checked={checked}
      disabled={disabled}
      onChange={() => onChange(value)}
      className="sr-only"
    />
  );
  if (visual !== undefined) {
    return (
      <label
        className={`flex items-center ${
          disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer"
        }`}
      >
        {input}
        <span
          className={`flex transition-opacity ${
            checked
              ? "outline outline-1 outline-offset-1 outline-accent"
              : "opacity-45 hover:opacity-100"
          }`}
        >
          {visual}
        </span>
        <span className="sr-only">{label}</span>
      </label>
    );
  }
  return (
    <label
      className={`flex gap-2.5 ${description === undefined ? "items-center" : "items-start"} ${
        disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer"
      }`}
    >
      {input}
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
