import type { ReactNode } from "react";

export interface StickyBandProps {
  /** The controls that must stay reachable while the page scrolls. */
  children: ReactNode;
  /**
   * Extra classes for spacing the CALLER owns. Deliberately not a `padding`
   * enum: this component decides one thing (that its children stay put) and
   * a second knob would make it a layout component.
   */
  className?: string;
}

/**
 * Keeps its children at the top of the scroll context while everything below
 * them moves (founder, 2026-09-10: «спробуй реалізувати рядки з табами, лінза,
 * вікно липкими, щоб при скролі лишались на виду, на десктопі також»).
 *
 * **It measures nothing.** No `matchMedia`, no `ResizeObserver`, no media
 * query and no responsive utility prefix — `packages/ui/CLAUDE.md` bans all
 * four, and `apps/web/src/useReportLayout.ts` stays the ONE place in this
 * workspace that resolves a viewport. `position: sticky` is not a
 * measurement: the browser keeps the element in view without anybody asking
 * how wide the window is, which is exactly why it ports.
 *
 * **`bg-void` is not decoration.** A sticky element with a transparent
 * background lets the content it is supposed to cover show through it as the
 * page scrolls, which reads as a rendering fault rather than as a pinned
 * bar. The hairline beneath it is the design language's own way of saying
 * «this edge is structural», the same rule every panel border follows.
 *
 * **`z-10` and nothing higher.** The band must sit above the tables it
 * covers and below anything modal; `Dialog` owns the top of this stack and
 * this component must never compete with it.
 *
 * The caller decides WHAT stays — this component has no opinion about tabs,
 * a hero rail or a slider, and takes no prop naming any of them.
 */
export function StickyBand({ children, className = "" }: StickyBandProps) {
  return (
    <div
      className={`sticky top-0 z-10 border-b border-hairline bg-void ${className}`}
    >
      {children}
    </div>
  );
}
