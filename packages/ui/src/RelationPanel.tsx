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
    <section aria-label={heading} className="mt-4">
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
