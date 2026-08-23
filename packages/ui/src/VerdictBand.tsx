import { SectionHeading } from "./SectionHeading";
import { StatStrip } from "./StatStrip";
import type { StatCellProps } from "./StatCell";

export interface VerdictBandProps {
  /** The region's accessible name AND the printed section heading (SPEC-0083: one label serves both). */
  label: string;
  /** The rank-state line (SPEC-0054), already resolved copy — the one place a report's calibration state always shows. */
  matchHeaderText: string;
  /** The insight-derived headline; absent when the report has no insights (SPEC-0083's own edge case — never `undefined` text). */
  headlineText?: string;
  narrative: string;
  cells: readonly StatCellProps[];
}

/**
 * The report's verdict band (SPEC-0083) — a labelled region holding the
 * rank-state line, the insight-derived headline, the narrative paragraph and
 * the stat strip. Presentational only: every string arrives already
 * resolved, and `cells` is this package's own `StatCellProps` shape, never a
 * `packages/core` domain type.
 *
 * Moved into `packages/ui` from `apps/web/src/components/ReportView.tsx`
 * (Phase 1.2 Plan 07, the `full` scope) — `apps/web` still computes WHICH
 * insight is the headline and WHICH facts become cells; this component only
 * draws what it is handed.
 */
export function VerdictBand({
  label,
  matchHeaderText,
  headlineText,
  narrative,
  cells,
}: VerdictBandProps) {
  return (
    <section aria-label={label} className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <SectionHeading level="sub">{label}</SectionHeading>
        {/* Neither line here is the document's `<h1>` — `AppShell.tsx`'s
            `screenName` already holds that role (documented verbatim as "the
            document's only h1"). This band used to render `headlineText` as a
            second `<h1>`, giving every report page two top-level headings
            (CR-01, 01.2 code review). Demoted one level each: `matchHeaderText`
            to `<h3>` (alongside the `<SectionHeading level="sub">` `<h3>`
            above it), `headlineText` to `<h2>`. */}
        <h3 className="font-serif text-verdict-min text-hi">
          {matchHeaderText}
        </h3>
        {headlineText !== undefined && (
          <h2 className="max-w-[24ch] font-serif text-verdict text-hi">
            {headlineText}
          </h2>
        )}
        <p className="mt-1 text-body">{narrative}</p>
      </header>
      <StatStrip cells={cells} />
    </section>
  );
}
