import { RELATION_BAR_BG, type CasterRelation } from "./casterRelationPalette";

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
}

export interface RelationBreakdownProps {
  /** The list's own accessible name — e.g. the ability row this breakdown belongs to. */
  label: string;
  rows: readonly RelationBreakdownRow[];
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
export function RelationBreakdown({ label, rows }: RelationBreakdownProps) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center gap-3">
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
          <span className="w-14 shrink-0 text-right font-mono text-copy-3xs tabular-nums text-hi">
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
