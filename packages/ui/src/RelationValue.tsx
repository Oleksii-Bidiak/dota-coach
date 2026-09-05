import { RELATION_TEXT, type CasterRelation } from "./casterRelationPalette";

export interface RelationValueProps {
  relation: CasterRelation;
  /** The value's own already-formatted label — the ONLY visible text (ADR-0011: every string is rendered at display time, never inside `packages/ui`). */
  valueLabel: string;
  /** The relation's own words, already resolved by the caller (e.g. one of the six matrix heading strings) — present for assistive technology, never painted. */
  relationLabel: string;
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
 * class). `relationLabel` sits beside it on this package's existing
 * visually-hidden idiom (`DataTable`'s `hideCaption`, `sr-only`) — present in
 * the accessible name, never painted — so a table cell built around this
 * component carries both the number AND the relation's own words in its one
 * accessible name, and a reader who cannot see colour loses nothing.
 *
 * Importing `casterRelationPalette` here is also what lets this component
 * join `polarityFence.test.ts`'s glob-discovered `packages/ui` colour set
 * with no edit to the discovery rule.
 */
export function RelationValue({
  relation,
  valueLabel,
  relationLabel,
}: RelationValueProps) {
  return (
    <span className={RELATION_TEXT[relation]}>
      {valueLabel} <span className="sr-only">{relationLabel}</span>
    </span>
  );
}
