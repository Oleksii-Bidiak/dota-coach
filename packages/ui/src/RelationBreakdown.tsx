import type { ReactNode } from "react";

import {
  RELATION_BAR_BG,
  RELATION_TEXT,
  type CasterRelation,
} from "./casterRelationPalette";
import type { ReportLayout } from "./reportLayout";

/** One target's row in the breakdown — every label is already formatted by the caller (ADR-0011: render every string at display time, never in `packages/ui`). */
export interface RelationBreakdownRow {
  /** The target's own display name — already resolved by the caller. */
  name: string;
  /**
   * This row's OWN relation (07.1-06.5 Task 2) — moved off the component and
   * onto each row, because a merged table's row can target allies and
   * enemies at once: a single component-level relation would paint an enemy
   * target the friendly colour. Each row's track is coloured independently.
   */
  relation: CasterRelation;
  /** The rounded percentage, already formatted (e.g. "41.0%") — Task 5's rounding contract. */
  shareLabel: string;
  /** The absolute value, already formatted (e.g. "51" or "3.2s"). */
  valueLabel: string;
  /** The EXACT, unrounded share the bar's width is drawn from — never re-derived from `shareLabel`. */
  share: number;
  /**
   * Optional node before the name — the target's own portrait (07.1-06.6).
   * Supplied by the caller for the same reason `HeroSelectRailEntry.portrait`
   * is: this package must not gain an image or CDN dependency it would have
   * to port twice.
   */
  leading?: ReactNode;
  /**
   * How many applications this target took, already formatted (07.1-06.7).
   * Optional because the value and the count come off `abilityRowBreakdown`
   * in two different modes: a caller that wants both calls it twice and zips
   * by hero. Absent on every row ⇒ the wide layout renders no «разів» column
   * at all, rather than a column of blanks.
   */
  countLabel?: string;
}

export interface RelationBreakdownProps {
  /** The list's own accessible name — e.g. the ability row this breakdown belongs to. */
  label: string;
  rows: readonly RelationBreakdownRow[];
  /**
   * Which shape the breakdown takes (07.1-06.7, founder 2026-09-10: «зараз
   * треба тільки факти і статистика, оформи гарне табличне рішення»).
   *
   * `"phone"` — the bars this component has always drawn, and the DEFAULT, so
   * every existing caller is byte-identical.
   *
   * `"wide"` — a real table: target, value, optionally casts, share. Four
   * aligned figures read better than four bars when there is room for them,
   * and there is no room on a 358px content box, which is why this is a
   * layout parameter and not a preference.
   *
   * A viewport decision arrives here as a NAMED PARAMETER and never as a
   * media query (`packages/ui/CLAUDE.md`) — `StatStrip` and `VerdictBand`
   * already take `ReportLayout` for the same reason.
   */
  layout?: ReportLayout;
  /**
   * Column headings for the wide layout. Required there and ignored on the
   * phone, because this package holds no dictionary — every word a reader
   * sees is a prop (ADR-0011). `count` may be omitted when no row carries a
   * `countLabel`; `share` is unused when `showShare` is false.
   */
  columnLabels?: {
    target: string;
    value: string;
    count?: string;
    share?: string;
  };
  /**
   * Paint the rounded percentage beside the bar. Default `true` — every
   * existing caller is byte-identical.
   *
   * `false` on a phone (07.1-06.6): four fields do not fit 358px, and the
   * percentage is the one the bar already draws. `shareLabel` stays in the
   * accessible name either way, so nothing is lost to a screen reader — a
   * narrow screen is a viewport decision, and per `packages/ui/CLAUDE.md` it
   * arrives here as a named parameter rather than a media query.
   */
  showShare?: boolean;
}

/**
 * A row's per-target breakdown (07.1-06.1 Task 4, founder ruling 2026-09-05
 * item 3) — the accordion content `screens/photo_2026-08-20_15-49-36.jpg`
 * shows beneath an expanded ability row: name, a track filled to the
 * target's share, the rounded percentage, and the absolute value.
 *
 * **The track is DECORATION, marked `aria-hidden`.** The percentage and the
 * absolute are already real, readable text right beside it — a
 * `role="progressbar"` here would have a screen reader announce a number the
 * reader can already hear a moment later. This is why this component does
 * NOT reuse `ProgressBar` (which owns exactly that role and those
 * `aria-value*` attributes for the ONE bar per measurement it draws) —
 * `ProgressBar` stays untouched, with its own accessible contract intact,
 * because merging the two would put two colour axes (tone vs. caster
 * relation) on one component, which is the drift Task 3's threat register
 * (`T-7.1-06.1-C`) exists to name.
 *
 * Colour comes from `casterRelationPalette`'s bar entry, read PER ROW
 * (07.1-06.5 Task 2 — previously one relation for the whole list, now each
 * row's own `relation` field) — this is the SECOND consumer of that map
 * (`RelationValue` is the first), which is why the map is a module rather
 * than a constant folded into one component.
 */
export function RelationBreakdown({
  label,
  rows,
  showShare = true,
  layout = "phone",
  columnLabels,
}: RelationBreakdownProps) {
  if (layout === "wide") {
    const showCount = rows.some((row) => row.countLabel !== undefined);
    return (
      <table
        aria-label={label}
        className="w-full border border-hairline border-separate border-spacing-px bg-hairline text-left"
      >
        <thead>
          <tr>
            <th
              scope="col"
              className="bg-void px-3 py-2 font-mono text-label-sm font-normal tracking-label-sm text-dim uppercase"
            >
              {columnLabels?.target ?? label}
            </th>
            <th
              scope="col"
              className="bg-void px-3 py-2 text-right font-mono text-label-sm font-normal tracking-label-sm text-dim uppercase"
            >
              {columnLabels?.value ?? ""}
            </th>
            {showCount && (
              <th
                scope="col"
                className="bg-void px-3 py-2 text-right font-mono text-label-sm font-normal tracking-label-sm text-dim uppercase"
              >
                {columnLabels?.count ?? ""}
              </th>
            )}
            {showShare && (
              <th
                scope="col"
                className="bg-void px-3 py-2 text-right font-mono text-label-sm font-normal tracking-label-sm text-dim uppercase"
              >
                {columnLabels?.share ?? ""}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td className="bg-panel px-3 py-2 text-copy-sm text-body">
                <span className="flex items-center gap-2">
                  {row.leading}
                  {row.name}
                </span>
              </td>
              <td
                className={`bg-panel px-3 py-2 text-right font-mono text-copy-2xs tabular-nums ${RELATION_TEXT[row.relation]}`}
              >
                {row.valueLabel}
              </td>
              {showCount && (
                <td className="bg-panel px-3 py-2 text-right font-mono text-copy-2xs tabular-nums text-dim">
                  {row.countLabel}
                </td>
              )}
              {showShare && (
                <td className="bg-panel px-3 py-2 text-right font-mono text-copy-2xs tabular-nums text-hi">
                  {row.shareLabel}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center gap-3">
          {row.leading}
          <span className="w-28 shrink-0 truncate text-copy-xs text-body">
            {row.name}
          </span>
          <span className="flex h-1.5 flex-1 border border-hairline bg-raised">
            <span
              aria-hidden="true"
              className={RELATION_BAR_BG[row.relation]}
              style={{ width: `${row.share * 100}%` }}
            />
          </span>
          <span
            className={
              showShare
                ? "w-14 shrink-0 text-right font-mono text-copy-3xs tabular-nums text-hi"
                : "sr-only"
            }
          >
            {row.shareLabel}
          </span>
          <span className="w-16 shrink-0 text-right font-mono text-copy-3xs tabular-nums text-dim">
            {row.valueLabel}
          </span>
        </li>
      ))}
    </ul>
  );
}
