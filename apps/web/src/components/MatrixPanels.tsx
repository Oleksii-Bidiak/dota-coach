import type {
  AbilityMatrixLensDirection,
  MatrixMode,
} from "@dotacoach/core";

import { RelationValue } from "@dotacoach/ui";

import type { AbilityMatrixRow, CasterRelation } from "../api";
import { useReportLayout } from "../useReportLayout";
import { AbilityMatrixCards } from "./AbilityMatrixCards";
import {
  AbilityMatrixTable,
  type AbilityMatrixLabels,
  type AbilityMatrixPanel,
} from "./AbilityMatrixTable";


/**
 * The stack of relation panels — the rule of three, discharged (Phase 7.1,
 * `07.1-08` Task 4).
 *
 * `EffectMatrixSection` wrote this loop; `DamageMatrixSection` copied it,
 * which `07.1-07`'s own plan licensed on the grounds that the SECOND
 * instance does not get to extract. «Лікування» is the third, so it does.
 *
 * **What is shared here is the part that must never diverge, not merely the
 * part that looked alike.** Inside this component is the decision of WHICH
 * shape a reader gets — the grid on a desktop, the cards on a phone — and
 * that branch has already produced a real defect once: for a day
 * `AbilityMatrixCards` summed the whole row while `AbilityMatrixTable` summed
 * the panel, so the two shapes of one lens disagreed about what a row was
 * worth, and the founder found it («математика не вяжиться», 2026-09-10).
 * Three call sites choosing that branch independently is three chances to
 * reintroduce it.
 *
 * **What is deliberately NOT shared**, and the reason each stays put:
 *
 * - **The section shell** — heading, the `coverage !== "ok"` card, the
 *   no-roster card. It looks alike and is not the same: «Ефекти» carries an
 *   unverified-label footer neither other view has, and each names its own
 *   stream in its own absence sentence. Wrapping three different shells in
 *   one component means a `footer?` prop and a `noStreamText` prop, which is
 *   configuration standing in for a shared decision.
 * - **The coverage lines.** Three streams, three sets of holes, three
 *   denominators. `AbilityMatrix` counts an unnamed ability as a hole while
 *   `DamageMatrix` and `HealMatrix` count that same absence as a ROW. One
 *   component over those would have to be told everything.
 * - **The panel definitions and `labelsFor`.** They ARE the difference
 *   between the three screens: which blocks, which words, which columns.
 *   «Лікування» has two panels where the others have three, on a
 *   measurement (0 enemy heals of ~24,000 entries) — a component that fixed
 *   the panel list would have made that impossible to express.
 */
export interface MatrixPanelsProps {
  /** Each panel's scope, shape and direction — the caller's own list, which is what differs between the three screens. */
  panels: readonly (AbilityMatrixPanel & {
    direction: AbilityMatrixLensDirection;
  })[];
  /** The whole ten-hero response. The lens filters; this is never pre-narrowed. */
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  /** The hero every panel is read through — the PAGE's lens, resolved by the caller. */
  lensHeroId: number;
  /** Which of a cell's two numbers is being read, from the page's pinned band. */
  mode: MatrixMode;
  /** One label set per panel, so two panels can never disagree about a relation's words. */
  labelsFor: (
    panel: AbilityMatrixPanel & { direction: AbilityMatrixLensDirection },
  ) => AbilityMatrixLabels;
  /** The three relation headings for a direction — the same trio the labels carry, needed separately by the legend. */
  headingsFor: (direction: AbilityMatrixLensDirection) => {
    self: string;
    ally: string;
    enemy: string;
  };
  /** «Своїм» — the merged key drawn when a panel mixes the self and ally inks. */
  friendlyKey: (selfHeading: string, allyHeading: string) => string;
}

/**
 * One key of the colour legend (07.1-06.6) — a swatch in the relation's own
 * ink beside the relation's own words, replacing the sentence «Зелений: … /
 * … Червоний: …».
 *
 * The swatch goes through `RelationValue`, not through a class of this
 * file's own: `packages/ui` owns which ink a relation speaks in, and a
 * caller that could pick its own hex is how two greens end up different
 * greens. The visible text is the relation's heading; the value slot carries
 * a block glyph that is the swatch itself, so the key and the cells it
 * explains are painted by one component.
 */
function RelationKey({
  relation,
  text,
}: {
  relation: CasterRelation;
  text: string;
}) {
  return (
    <span className="flex items-center gap-2 text-copy-xs text-dim">
      <span aria-hidden="true" className="text-copy-2xs">
        <RelationValue relation={relation} valueLabel="■" relationLabel="" />
      </span>
      {text}
    </span>
  );
}

/**
 * One panel's colour keys — and only when the panel actually MIXES the two
 * inks (07.1-06.7).
 *
 * Until the panels split there was one legend per screen, because one merged
 * table held every relation at once. Now «наклав на ворогів» is red
 * throughout and «наклав на себе і своїх» is green throughout: a swatch
 * under either of those headings restates the heading a line above it, which
 * is a second vocabulary for a fact the reader already has. «На нього
 * наклали» is the one panel where the caster varies, so it is the one panel
 * where the colour carries information — and it is the only one that draws a
 * key.
 *
 * The words are still the panel's OWN heading strings, the same ones each
 * cell's accessible name reads. One vocabulary, never two.
 *
 * **Exported since 07.1-07 Task 5** so «Шкода» draws the SAME legend rather
 * than a second one — the paragraph above made reusable. The keys are built
 * from whatever headings the caller passes, so a legend can never name a
 * relation differently from the cells under it, on either screen.
 */
function PanelRelationKeys({
  relations,
  headings,
  friendlyKey,
}: {
  relations: readonly CasterRelation[];
  headings: { self: string; ally: string; enemy: string };
  friendlyKey: (selfHeading: string, allyHeading: string) => string;
}) {
  const hasSelf = relations.includes("self");
  const hasAlly = relations.includes("ally");
  const hasEnemy = relations.includes("enemy");
  if (!(hasSelf || hasAlly) || !hasEnemy) return null;
  const friendlyText =
    hasSelf && hasAlly
      ? friendlyKey(headings.self, headings.ally)
      : hasSelf
        ? headings.self
        : headings.ally;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
      <RelationKey relation="ally" text={friendlyText} />
      <RelationKey relation="enemy" text={headings.enemy} />
    </div>
  );
}


/**
 * Which of a panel's relations actually HAVE a cell in this match.
 *
 * The legend explains the inks a reader is looking at. A key for an ink that
 * never appears is not a harmless extra: it teaches the reader a category
 * exists. «Лікування» is where that became visible — its as-bearer panel is
 * scoped `["ally", "enemy"]` like every other as-bearer panel, and the enemy
 * half of it can never fire, because healing an enemy hero is not something
 * Dota does (0 of ~24,000 entries over five matches). Painting
 * «Лікували вороги» under a panel that can never contain one is the exact
 * furniture that screen drops a whole panel to avoid.
 *
 * The panel keeps its full SCOPE — narrowing `relations` would silently drop
 * a row the day a patch invents enemy healing, which is the failure mode
 * this phase exists against. Only the LEGEND narrows, and only to what is
 * on the page.
 *
 * Read off the whole response rather than the lens-selected rows on purpose:
 * a key describes the panel's palette, not one hero's slice of it, and a
 * legend that appeared and vanished as the reader changed hero would be its
 * own kind of noise.
 */
function relationsPresent(
  rows: readonly AbilityMatrixRow[],
  relations: readonly CasterRelation[],
): readonly CasterRelation[] {
  return relations.filter((relation) =>
    rows.some((row) => Object.keys(row.cells[relation]).length > 0),
  );
}

export function MatrixPanels({
  panels,
  rows,
  heroIds,
  lensHeroId,
  mode,
  labelsFor,
  headingsFor,
  friendlyKey,
}: MatrixPanelsProps) {
  // The ONE viewport read in this workspace (`useReportLayout.ts`) — and now
  // the one place all three screens read it, which is the point.
  const layout = useReportLayout();
  return (
    <div className="mt-3 flex flex-col gap-6">
      {panels.map((panel) => (
        <div key={panel.heading}>
          <p className="font-mono text-label tracking-label text-dim uppercase">
            {panel.heading}
          </p>
          <PanelRelationKeys
            relations={relationsPresent(rows, panel.relations)}
            headings={headingsFor(panel.direction)}
            friendlyKey={friendlyKey}
          />
          <div className="mt-2">
            {layout === "phone" ? (
              <AbilityMatrixCards
                rows={rows}
                heroIds={heroIds}
                mode={mode}
                lens={{ heroId: lensHeroId, direction: panel.direction }}
                labels={labelsFor(panel)}
                panel={panel}
              />
            ) : (
              <AbilityMatrixTable
                rows={rows}
                heroIds={heroIds}
                mode={mode}
                lens={{ heroId: lensHeroId, direction: panel.direction }}
                labels={labelsFor(panel)}
                panel={panel}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
