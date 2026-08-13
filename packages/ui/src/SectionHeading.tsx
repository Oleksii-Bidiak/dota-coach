import type { ReactNode } from "react";

export interface SectionHeadingProps {
  children: ReactNode;
  /**
   * `section` is a top-level panel heading (h2); `sub` labels a block inside
   * one (h3). The level is semantic — it decides the document outline a
   * screen reader reads, not just the size.
   */
  level?: "section" | "sub";
  className?: string;
}

/**
 * The small uppercase label every panel is titled with. Extracted because the
 * exact same class string appeared on four headings and drifted a shade either
 * way depending on who wrote it — which is the argument for a token layer in
 * miniature, three months before there was one.
 */
export function SectionHeading({
  children,
  level = "section",
  className = "",
}: SectionHeadingProps) {
  // Mono uppercase: a section label reports what a block IS, which is the
  // mono voice — a label set in serif reads as a headline and steals the one
  // verdict a surface is allowed.
  const shared = "font-mono uppercase";
  if (level === "sub") {
    return (
      <h3
        className={`${shared} text-label-sm tracking-label-sm text-dim ${className}`}
      >
        {children}
      </h3>
    );
  }
  return (
    <h2 className={`${shared} text-label tracking-label text-dim ${className}`}>
      {children}
    </h2>
  );
}
