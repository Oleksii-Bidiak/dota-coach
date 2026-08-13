import { cloneElement, useId, useState, type ReactElement } from "react";

export type TooltipSide = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  /** The short thing being explained. Never the only place it is said. */
  label: string;
  /**
   * EXACTLY ONE element, and it must be the focusable control being explained
   * — the description is attached to it by id, not to a wrapper around it.
   */
  children: ReactElement<{ "aria-describedby"?: string }>;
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
 * a touch screen either. So it opens on focus as well — and the description is
 * attached to the CHILD, not to the wrapper. That distinction is the whole
 * feature and it was got wrong once: `aria-describedby` does not flow from an
 * ancestor down to whatever descendant has focus, so a wrapper carrying it
 * announces nothing. A screen reader reads a description only from the element
 * that is focused, which is why the id is cloned onto the child.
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
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {cloneElement(children, { "aria-describedby": open ? id : undefined })}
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
