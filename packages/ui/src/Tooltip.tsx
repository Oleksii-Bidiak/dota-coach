import { useId, useState, type ReactNode } from "react";

export type TooltipSide = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  /** The short thing being explained. Never the only place it is said. */
  label: string;
  children: ReactNode;
  side?: TooltipSide;
}

const SIDES: Record<TooltipSide, string> = {
  top: "bottom-full left-1/2 -translate-x-1/2 -translate-y-1.5",
  bottom: "top-full left-1/2 -translate-x-1/2 translate-y-1.5",
  left: "right-full top-1/2 -translate-x-1.5 -translate-y-1/2",
  right: "left-full top-1/2 translate-x-1.5 -translate-y-1/2",
};

/**
 * A word of explanation on hover — and on FOCUS, which is the half the design
 * system's version was missing.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * A hover-only tooltip does not exist for a keyboard, and it does not exist on
 * a touch screen either. So it opens on focus as well, and its content is tied
 * to the wrapped control with `aria-describedby` rather than merely appearing
 * near it.
 *
 * The rule that comes with it: **nothing may live only in a tooltip.** It
 * explains something already on the screen; it is not a place to put a fact.
 */
export function Tooltip({ label, children, side = "top" }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span
      className="relative inline-flex"
      aria-describedby={id}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`pointer-events-none absolute z-10 border border-hairline-hi bg-raised px-2 py-1 font-mono text-label tracking-label-sm whitespace-nowrap text-hi uppercase ${SIDES[side]}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
