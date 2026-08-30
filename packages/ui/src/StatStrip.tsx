import type { ReportLayout } from "./reportLayout";
import { StatCell, type StatCellProps } from "./StatCell";

export interface StatStripProps {
  /** One measured fact per cell, already resolved by the caller (SPEC-0083: a fact absent from a report renders no cell for it — never a fabricated value). */
  cells: readonly StatCellProps[];
  /**
   * SPEC-0083 § Mobile contract: 2 columns on `phone`, 4 on `wide`. Replaces
   * the former Tailwind `sm` breakpoint variant of the 4-column grid — one
   * mechanism, the named layout parameter, not a mechanism plus a prefix.
   */
  layout: ReportLayout;
}

/**
 * The verdict band's row of measured facts (SPEC-0083) — a 2-column phone,
 * 4-column wide grid of `StatCell`s. Presentational only: this component
 * draws however many cells it is given (0 renders nothing) and invents
 * nothing on its own — the caller decides which facts the report actually
 * carries.
 *
 * Moved into `packages/ui` from `apps/web/src/components/ReportView.tsx`
 * (Phase 1.2 Plan 07), the `full` scope's stat-strip container — `StatCell`
 * itself already lived here since SPEC-0062.
 */
export function StatStrip({ cells, layout }: StatStripProps) {
  if (cells.length === 0) return null;
  return (
    <div
      className={
        layout === "wide"
          ? "dc-hairline-grid grid-cols-4"
          : "dc-hairline-grid grid-cols-2"
      }
    >
      {cells.map((cell) => (
        <StatCell key={cell.label} {...cell} />
      ))}
    </div>
  );
}
