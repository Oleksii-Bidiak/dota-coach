import {
  RELATION_BAR_BG,
  RELATION_TEXT,
  type CasterRelation,
} from "./casterRelationPalette";

export interface RelationValueProps {
  relation: CasterRelation;
  /** The value's own already-formatted label — the ONLY visible text (ADR-0011: every string is rendered at display time, never inside `packages/ui`). */
  valueLabel: string;
  /** The relation's own words, already resolved by the caller (e.g. one of the six matrix heading strings) — present for assistive technology, never painted. */
  relationLabel: string;
  /**
   * The unit `valueLabel` no longer paints (07.1-06.6). The matrix states its
   * unit ONCE, above the table, because sixty repetitions of «с» cost the
   * hero column 14px each and said nothing the heading had not — but a screen
   * reader hears one cell at a time and would otherwise hear a bare number.
   * Absent ⇒ the accessible name is exactly what it was.
   */
  unitLabel?: string;
  /**
   * This value's share of its own row, 0..1 (07.1-06.6) — drawn as a 2px bar
   * beneath the number, in the relation's own ink. Same vocabulary as
   * `RelationBreakdown`'s track, which is the point: the disclosure already
   * taught the reader that a filled bar means "this much of the row", so the
   * cell can say it too without inventing anything.
   *
   * DECORATION, `aria-hidden` — the number above it is the real value and the
   * breakdown behind the row disclosure is the real arithmetic. Absent ⇒ no
   * bar, byte-identical to the pre-07.1-06.6 component.
   */
  share?: number;
}

/**
 * The only place a PER-CELL caster-relation colour reaches a screen
 * (07.1-06.5 Task 2) — `RelationPanel`'s replacement now that a merged table
 * exists: one ability row can hold both an ally cell and an enemy cell at
 * once, so a component-level `relation` prop can no longer describe a whole
 * region, only a single value. This component IS that single value.
 *
 * The eye sees only `valueLabel`, painted in the relation's ink — `self` and
 * `ally` share the same friendly colour, `enemy` reads differently
 * (`casterRelationPalette.ts`'s own map, unchanged, imported here and
 * nowhere the caller can reach — the caller passes a relation, never a
 * class) — plus, since 07.1-06.6, an optional share bar under it in the same
 * ink. `relationLabel` and `unitLabel` sit beside them on this package's
 * existing visually-hidden idiom (`DataTable`'s `hideCaption`, `sr-only`) —
 * present in the accessible name, never painted — so a table cell built
 * around this component carries the number, its unit AND the relation's own
 * words in its one accessible name, and a reader who cannot see colour loses
 * nothing.
 *
 * Importing `casterRelationPalette` here is also what lets this component
 * join `polarityFence.test.ts`'s glob-discovered `packages/ui` colour set
 * with no edit to the discovery rule.
 */
export function RelationValue({
  relation,
  valueLabel,
  relationLabel,
  unitLabel,
  share,
}: RelationValueProps) {
  const spoken =
    unitLabel === undefined ? relationLabel : `${unitLabel}, ${relationLabel}`;
  if (share === undefined) {
    return (
      <span className={RELATION_TEXT[relation]}>
        {valueLabel} <span className="sr-only">{spoken}</span>
      </span>
    );
  }
  return (
    <span
      className={`flex flex-col items-end gap-1 ${RELATION_TEXT[relation]}`}
    >
      <span>
        {valueLabel} <span className="sr-only">{spoken}</span>
      </span>
      <span
        aria-hidden="true"
        className={`h-0.5 ${RELATION_BAR_BG[relation]}`}
        // The one number this package is allowed to compute with: a width
        // percentage is not a viewport decision, it is this value's own share
        // of its own row, handed in already divided.
        style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }}
      />
    </span>
  );
}
