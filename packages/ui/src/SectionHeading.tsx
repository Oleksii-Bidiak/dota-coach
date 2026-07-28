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
 * exact same class string appeared on four headings and drifted between
 * `text-slate-500` and `text-slate-400` depending on who wrote it.
 */
export function SectionHeading({
  children,
  level = "section",
  className = "",
}: SectionHeadingProps) {
  const shared = "text-sm font-semibold uppercase tracking-wide";
  if (level === "sub") {
    return (
      <h3 className={`${shared} text-slate-400 ${className}`}>{children}</h3>
    );
  }
  return (
    <h2 className={`${shared} text-slate-500 ${className}`}>{children}</h2>
  );
}
