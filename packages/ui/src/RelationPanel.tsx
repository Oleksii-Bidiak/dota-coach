import type { ReactNode } from "react";
import { RELATION_TEXT, type CasterRelation } from "./casterRelationPalette";
import { SectionHeading } from "./SectionHeading";

export interface RelationPanelProps {
  relation: CasterRelation;
  /** The heading's own text — also the region's accessible name. */
  heading: string;
  children: ReactNode;
}

/**
 * The ONLY place the caster-relation colour classes reach a screen
 * (07.1-06.1 Task 3, founder ruling 2026-09-05 item 2) — this is what makes
 * `.claude/rules/frontend.md`'s "colour lives in packages/ui, not in
 * callers" literally true here, rather than merely intended: a caller passes
 * the relation and a heading and gets a labelled region back with its
 * children below; it never imports `casterRelationPalette` itself and makes
 * no colour decision of its own.
 *
 * The heading names the direction in WORDS — the caller's own text, e.g.
 * "Applied to enemies" — and the mark beside it repeats that in colour,
 * never the other way round: a reader who cannot see colour still reads the
 * direction from the words alone. `self` and `ally` resolve to the SAME
 * friendly classes (see `casterRelationPalette.ts`), so this component never
 * distinguishes the two visually — only `enemy` reads differently.
 */
export function RelationPanel({
  relation,
  heading,
  children,
}: RelationPanelProps) {
  return (
    // `min-w-0` resets the flexbox `min-width: auto` default (07.1-06.4,
    // closing a regression `07.1-06.1` shipped) — this section is the flex
    // item `AbilityMatrixTable`'s own `lg:flex-row` arranges three of, side
    // by side, and each one's own content floors at `min-w-[960px]`
    // (`apps/web/src/components/AbilityMatrixTable.tsx`). Without this
    // reset a flex item never shrinks below its content's minimum, so three
    // uncapped 960px+ items pushed the whole DOCUMENT wider than the
    // viewport instead of staying inside the rail that already wraps them
    // in `overflow-x-auto` — measured before this fix at 2646px against a
    // 1585px viewport. A caller elsewhere with narrower or unconstrained
    // content is unaffected: `min-w-0` only removes a floor, it adds none.
    <section aria-label={heading} className="mt-4 min-w-0">
      <SectionHeading level="sub">
        {heading}{" "}
        <span aria-hidden="true" className={RELATION_TEXT[relation]}>
          ●
        </span>
      </SectionHeading>
      {children}
    </section>
  );
}
