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
    // **No `min-w-0` here, and that is a decision with a measurement behind
    // it.** `07.1-06.4` added one to stop the DOCUMENT scrolling sideways
    // (2646px against a 1585px viewport). It worked, and it cost more than
    // it saved: with the floor removed, the three panels this section is a
    // flex item of collapsed to 226-236px each while their tables still
    // declared `min-w-[960px]`, so every panel's content spilled over its
    // neighbour — measured 2026-09-05, `contentSpillsPastPanel: true` on all
    // three, `anyPanelContentOverlapsTheNext: true`, and not one column
    // header fitting inside its own panel. Overlapping tables are worse than
    // an outer scrollbar, so the reset was reverted.
    //
    // The real problem is not a missing class: three ten-column tables want
    // ~2880px and the viewport has ~1000px. Something must scroll, and WHICH
    // thing scrolls is a layout decision, not a CSS default to correct.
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
