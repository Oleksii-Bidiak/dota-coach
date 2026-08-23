import type { ReactNode } from "react";

import { SectionHeading } from "./SectionHeading";

export interface FindingsBandProps {
  /** The region's accessible name AND the printed section heading. */
  label: string;
  /** The caller's own emptiness signal — never inferred from `children` (a fragment/array makes child-counting unreliable). */
  isEmpty: boolean;
  /** Shown instead of the list when `isEmpty` — "silence beats padding" (SPEC-0003), stated as a sentence rather than a blank panel. */
  emptyText: string;
  /** Thin-report spacing (SPEC-0061): a denser gap between rows. */
  compact?: boolean;
  /** The pre-built row elements (each already wrapped in its own list item by the caller). */
  children?: ReactNode;
}

/**
 * The report's findings band (SPEC-0083) — a labelled region wrapping either
 * an empty-state sentence or a list of pre-built rows. Presentational only:
 * this component neither knows what a finding is nor how many exist beyond
 * what `isEmpty`/`children` tell it — `apps/web` decides which insights
 * became rows and in what order.
 *
 * Moved into `packages/ui` from `apps/web/src/components/ReportView.tsx`
 * (Phase 1.2 Plan 07, the `full` scope).
 */
export function FindingsBand({
  label,
  isEmpty,
  emptyText,
  compact = false,
  children,
}: FindingsBandProps) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <SectionHeading level="sub">{label}</SectionHeading>
      {isEmpty ? (
        <p className="text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className={`flex flex-col ${compact ? "gap-px" : "gap-3"}`}>
          {children}
        </ul>
      )}
    </section>
  );
}
