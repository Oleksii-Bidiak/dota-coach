import type { ReactNode } from "react";

export type IconButtonSize = "sm" | "md" | "lg";

export interface IconButtonProps {
  /** Whatever draws the glyph. This package ships no icons — see the note. */
  icon: ReactNode;
  /**
   * The button's accessible name. REQUIRED: a control whose whole content is a
   * picture has no name at all without one, and the caller is the only one who
   * knows what it does.
   */
  label: string;
  size?: IconButtonSize;
  /**
   * Pressed state — a filter that is ON, a panel that is open. **Absent means
   * this button is not a toggle at all**, and then no `aria-pressed` is
   * emitted: a close button announced as «toggle, off» is a lie about what
   * pressing it does. Defaulting this to `false` was the first version's bug.
   */
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

const BOXES: Record<IconButtonSize, string> = {
  sm: "w-7 h-7",
  md: "w-[34px] h-[34px]",
  lg: "w-[42px] h-[42px]",
};

/**
 * A square button whose whole content is one glyph.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * **It ships no icon of its own, deliberately.** The design system's icons come
 * from `assets/icon.js`, which pulls Lucide from unpkg, and this app has zero
 * external runtime calls — a decision SPEC-0059 already paid for once. Icons
 * are a separate decision about bundling SVG paths, not a port, so the glyph
 * arrives as a node from the caller.
 */
export function IconButton({
  icon,
  label,
  size = "md",
  active,
  disabled = false,
  onClick,
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center border transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${BOXES[size]} ${
        active === true
          ? "border-accent bg-accent-fill text-accent"
          : "border-hairline-hi bg-transparent text-dim hover:bg-raised hover:text-hi"
      }`}
    >
      {icon}
    </button>
  );
}
