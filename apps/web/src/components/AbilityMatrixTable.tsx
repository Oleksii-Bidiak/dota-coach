import {
  abilityMatrixCellAt,
  abilityMatrixCellShare,
  abilityMatrixScopedTotal,
  abilityRowBreakdown,
  displayNameForKey,
  matrixCellValue,
  selectAbilityMatrixRows,
  type AbilityMatrixLensDirection,
  type MatrixMode,
} from "@dotacoach/core";
import {
  DataTable,
  RelationBreakdown,
  RelationValue,
  type DataColumn,
  type DataTableExpansion,
} from "@dotacoach/ui";
import type { AbilityMatrixRow, CasterRelation } from "../api";
import { AbilityLabel } from "./AbilityIcon";
import { HeroPortrait } from "./HeroPortrait";
import { optionalNumeric } from "./dataTableHelpers";

/**
 * The ability × hero matrix's presentational half (Phase 7.1, `07.1-CONTEXT.md`
 * D-01/D-04/D-05/D-06) — reusable by 07.1-07 («Шкода») and 07.1-08
 * («Лікування») on the same written ROADMAP ruling `abilityMatrix.ts` cites
 * for its own rule-of-three exemption.
 *
 * **ONE PANEL per instance, three of them stacked (07.1-06.7, founder ruling
 * 2026-09-10).** 07.1-06.5 merged the three into one table on a measurement
 * that was true and beside the point — 409 distinct (row, bearer) pairs on
 * `8978267656`, 0 in more than one relation block — which proved the merge
 * lossless in DATA and said nothing about reading it. What merging cost was
 * measured afterwards: the as-caster grid is 22.3–34.7% full and its own sort
 * put Drum of Endurance (2 719s) and Devour (1 980s) above Infernal Blade
 * (90.3s). The panels are back, and STACKED rather than side by side, because
 * side by side does not fit: enemy 931px and ally 798px into a 491px slot,
 * overlapping by 421px, against 866 and 733 of 1000 stacked
 * (`node apps/web/scripts/detail-form-width/measure.mjs`). D-04's structural colour
 * now lives on the CELL rather than the panel — `RelationValue`
 * (`@dotacoach/ui`) is the only place it reaches a screen, per cell, via
 * `abilityMatrixCellAt`. Still never a POLARITY colour (D-05: a tone that
 * meant a verdict would be exactly the claim this phase refuses) — the
 * relation is structural, not a verdict.
 *
 * **The relation is stated in words before it is stated in colour:** the
 * panel's own heading says which blocks it holds, every cell's accessible
 * name ends with the relation's own heading (`RelationValue`'s
 * `relationLabel`), and the one panel that mixes both inks draws colour keys
 * built from those same headings (`EffectMatrixSection.tsx`). One vocabulary
 * — the six `self`/`ally`/`enemy` heading strings, both directions — never a
 * second.
 *
 * **The ability column carries an icon and its display name (D-03, wired
 * 07.1-02)** via `AbilityLabel` — falling back to the raw datafeed key when
 * no name is verified, with the raw key always reachable via a tooltip.
 * Since 07.1-06.6 it is preceded by the CASTER's own portrait rather than
 * his name on a second line — criterion C-2 unchanged (the row's identity is
 * the (ability, caster) pair, named on every row in BOTH directions), only
 * its ink. See `AbilityRowLabel` for why the source cannot leave the row.
 *
 * **No em dashes, no repeated unit (07.1-06.6, founder 2026-09-06: «хочеться
 * якось гарніше»); the vertical rules came BACK in 07.1-06.7 (D-15).** Each
 * is a measurement rather than a taste: a portrait heading is 44px against 74
 * for a wrapped name; 386 of 890 cells carried a value in the merged grid, so
 * the other 504 dashes were the loudest thing on screen; the unit printed
 * sixty times cost the hero column 14px each. Everything dropped from the
 * paint moved into the accessible name instead of disappearing. The rule
 * returned because a scoped panel is 5–7 columns and mostly full, which is a
 * different picture from the half-empty twelve it was removed from.
 *
 * **The `lens` prop (07.1-06.2 Task 2/3, founder ruling 2026-09-05) decides
 * WHICH already-built rows the table shows** — `selectAbilityMatrixRows`
 * (`@dotacoach/core`) is a LENS over the whole matrix, never a narrower
 * computation. It lost its relation parameter in 07.1-06.5 and got it back in
 * 07.1-06.7, where `panel.relations` rides straight through: `rows`/`heroIds`
 * still describe the full ten-hero response, and only the rows RENDERED are
 * filtered and ordered to this hero, this direction and this panel's blocks.
 * This component still computes nothing of its own — the cell lookup, the
 * panel total, the row selection and the breakdown are four named functions,
 * three of them in `@dotacoach/core`.
 *
 * **`lens.heroId`'s own column carries a SELECTED mark (07.1-06.3 Task 1,
 * founder ruling 2026-09-05: «лишити всі 10, підсвітити його»).**
 * `columnsFor` compares each hero column's own id against `lens.heroId` and
 * hands the result to `DataColumn.selected` — `DataTable` (`@dotacoach/ui`)
 * owns the actual mark (a token surface tint plus a header treatment,
 * announced via `aria-current`), never this file. All ten heroes keep a
 * column — five in each as-caster panel since 07.1-06.7 — and only the
 * reader's own hero is marked, in the one panel that holds his side.
 *
 * **The `mode` prop (D-02) switches every cell — and the total column —
 * between the magnitude and the tally for the SAME `MatrixCell`** — seconds
 * against casts on «Ефекти», damage against hits on «Шкода» (07.1-07 Task
 * 2). Both numbers are already on the response this
 * component receives; the mode never triggers a fetch and this component
 * still computes nothing beyond picking which already-present field a
 * column reads. The toggle CONTROL itself lives one level up, in
 * `EffectMatrixSection.tsx`.
 *
 * No fetching, no `useQuery` — a caller passes `rows`/`heroIds` off an
 * already-fetched response and this component computes nothing beyond
 * building `DataColumn`s (`.claude/rules/analysis-quality.md`: the renderer
 * computes nothing).
 */

/**
 * D-02's toggle: which of `MatrixCell`'s two already-present fields a column
 * reads. Declared in `packages/core`'s `matrixRow.ts` since 07.1-07 Task 2 —
 * the same union that `abilityRowBreakdown` and `selectAbilityMatrixRows`
 * already take, so it can no longer drift from the functions it is passed to.
 * Re-exported here because every 07.1-06.x caller imports it from this file.
 */
export type { MatrixMode };

/** The selected hero and the reading direction (07.1-06.2 Task 2/3) — the mode is a sibling prop, not part of this shape, since it also governs cell formatting independent of the lens. */
export interface AbilityMatrixTableLens {
  heroId: number;
  direction: AbilityMatrixLensDirection;
}

export interface AbilityMatrixLabels {
  ability: string;
  total: string;
  /** The three relation headings for THIS PANEL's direction — read per cell (as `relationLabel`) and, on the one panel that mixes both inks, folded into its colour keys. Two panels share a direction and therefore share a trio; the third reads the as-bearer wording. */
  self: string;
  ally: string;
  enemy: string;
  /**
   * This panel has nothing for the selected hero. Takes the selected hero's
   * own resolved name; which PANEL is empty is already baked in by the caller
   * (`EffectMatrixSection.tsx` builds one label set per panel and resolves
   * `abilityMatrixLensEmpty`'s second argument itself) — this component only
   * ever needs to know WHICH hero was empty, never how to name the panel it
   * is rendering.
   */
  lensEmpty: (heroName: string) => string;
  heroName: (heroId: number) => string;
  /**
   * The cell's magnitude, formatted in THIS stream's own unit — seconds on
   * «Ефекти», damage on «Шкода» (07.1-07 Task 2). The unit left the type and
   * stayed here, in the labels the caller passes, which is where it always
   * belonged: `MatrixCell.magnitude` is a number and the words for it are a
   * display fact.
   */
  magnitude: (value: number) => string;
  count: (value: number) => string;
  /**
   * The list shape's two column headings (07.1-06.7). «На нього наклали» has
   * no hero columns, so it shows the magnitude AND the tally side by side
   * rather than letting `mode` pick one — a row there is one caster's whole
   * contribution and the two numbers answer different questions about it.
   */
  magnitudeColumn: string;
  countColumn: string;
  /** The disclosure table's own two remaining headings (07.1-06.7). */
  breakdownTargetColumn: string;
  shareColumn: string;
  /** The unit the cell stopped painting, spoken per cell (07.1-06.6) — see `RelationValue`'s own `unitLabel`. */
  magnitudeUnit: (value: number) => string;
  countUnit: (value: number) => string;
  /** 07.1-06.1 Task 4 — the row disclosure's accessible name, given the ability's resolved display name (or raw key) and, since 07.1-06.2 Task 3, the caster's resolved name — two rows can now share an ability and two disclosures with one accessible name are two controls a screen reader cannot tell apart. */
  expandLabel: (abilityName: string, casterName: string) => string;
  /**
   * The expanded breakdown list's own accessible name (07.1-06.5 Task 3 —
   * no longer a panel heading, since there is no panel). Names the ROW it
   * belongs to instead — the ability and its caster, the SAME two facts
   * `expandLabel`'s disclosure control already resolves for this row.
   */
  breakdownLabel: (abilityName: string, casterName: string) => string;
  /** A breakdown entry's share, already rounded to one decimal place with a percent sign. */
  sharePercent: (share: number) => string;
  /** The caster, as the accessible name of his portrait at the head of every row (07.1-06.6) — the words survive the move from text to art. */
  casterLabel: (casterName: string) => string;
  /**
   * A display name for a key no snapshot can answer for, because the key is
   * OURS rather than Valve's — `PLAIN_ATTACK` on the damage stream (07.1-07
   * Task 5). `undefined` for every other key, which is every key on
   * «Ефекти», so that screen passes nothing and is unchanged.
   *
   * It is on the SHARED labels rather than on a damage-only copy of this
   * component for the reason the plan names: a prop that is new here is a
   * prop the effects view will also want the day its «без назви здібності»
   * rows get a word.
   */
  abilityName?: (abilityKey: string) => string | undefined;
}

/**
 * One of the three stacked panels (07.1-06.7, Wave 6.11). A panel is a SCOPE
 * over one dataset, never a second dataset: `relations` is handed straight to
 * the lens, which filters on the block `casterRelation` already classified a
 * cell into at build time.
 *
 * **Measured 2026-09-10, and the reason there are three of them STACKED rather
 * than side by side:** side by side the enemy panel wants 931 px and the ally
 * panel 798 into a 491 px slot, they overlap by 421 px and the document
 * scrolls sideways; stacked they want 866 and 733 of 1000 with zero clipped
 * cells of 155. Re-checkable with
 * `node apps/web/scripts/detail-form-width/measure.mjs`.
 */
interface AbilityMatrixPanelBase {
  /** Which relation blocks this panel shows — the lens scope, verbatim. */
  relations: readonly CasterRelation[];
  /**
   * Whether a row opens with the caster's portrait.
   *
   * `false` in the two as-caster panels: the hero rail above already fixed
   * him, and repeating the same portrait on every row said nothing — measured
   * 65 px per panel (founder, 2026-09-10: «в лінзі і так він обраний і ні до
   * чого дублювати його іконку»). `true` in the as-bearer panel, where the
   * caster VARIES and the portrait is the only thing telling two rows of the
   * same item apart — which is what keeps C-2 true.
   */
  showCaster: boolean;
  /** This panel's own accessible name and visible heading. */
  heading: string;
}

/**
 * The shape is NAMED, not inferred from an empty column list. A panel whose
 * side happens to contribute no hero — a fixture, or a roster the response
 * came back short on — would otherwise silently turn a grid into a list, and
 * the reader would meet two different tables for the same question with
 * nothing on screen saying why.
 */
export type AbilityMatrixPanel = AbilityMatrixPanelBase &
  (
    | { shape: "grid"; columnHeroIds: readonly number[] }
    /** «На нього наклали»: no hero columns at all, because the bearer is fixed by the lens and what varies is the caster. */
    | { shape: "list" }
  );

export interface AbilityMatrixTableProps {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: MatrixMode;
  lens: AbilityMatrixTableLens;
  panel: AbilityMatrixPanel;
}

/** The current direction's own heading text for one relation — read straight off `labels`, never re-derived: `self`/`ally`/`enemy` already carry the resolved string for whichever direction is active. */
function headingForRelation(
  labels: AbilityMatrixLabels,
  relation: CasterRelation,
): string {
  switch (relation) {
    case "self":
      return labels.self;
    case "ally":
      return labels.ally;
    case "enemy":
      return labels.enemy;
  }
}

/** The ability's resolved display name, falling back to the raw datafeed key — `AbilityLabel`'s own `displayNameForKey(...) ?? abilityKey` fallback, restated here for the disclosure's accessible name and the caster line. */
function abilityNameFor(
  abilityKey: string,
  labels: AbilityMatrixLabels,
): string {
  return (
    labels.abilityName?.(abilityKey) ?? displayNameForKey(abilityKey) ?? abilityKey
  );
}

/** A row's identity is the (ability, caster) pair (07.1-06.2 Task 1) — the row key and the disclosure target must agree, or two same-ability rows from different casters collide (React drops a row; `aria-controls` points at the wrong content). */
function rowKeyFor(row: AbilityMatrixRow): string {
  return `${row.abilityKey}|${row.sourceHeroId}`;
}

/**
 * A row's identity, on ONE line: the caster's portrait, a hairline, the
 * ability's own icon and name — who | what.
 *
 * **The caster stays in the row and stops being text (07.1-06.6, founder
 * 2026-09-06).** He asked for «Джерело: Doom» to go, and in the same breath
 * said why it cannot go entirely: «здібностей багато, предмети можуть бути
 * однаковими у декількох персонажів, то ж все одно треба буде якось
 * показувати, хто є джерелом, це база». Both are true, and a portrait
 * satisfies both — in the as-bearer direction two rows can name the same
 * item («Blade Mail» cast by him, «Blade Mail» cast by an enemy) and the
 * portrait is the only thing telling them apart, while in the as-caster
 * direction the lens fixes the caster and the repetition costs 20px instead
 * of a second line on every row.
 *
 * Criterion C-2 is therefore intact rather than waived: the source is still
 * named on every row, in both directions, and `casterLabel` keeps its own
 * words in the portrait's accessible name.
 */
function AbilityRowLabel({
  row,
  labels,
  showCaster,
}: {
  row: AbilityMatrixRow;
  labels: AbilityMatrixLabels;
  showCaster: boolean;
}) {
  const casterLabel = labels.casterLabel(labels.heroName(row.sourceHeroId));
  if (!showCaster) {
    // 07.1-06.7 — the lens already fixed the caster, so the row stops
    // repeating him. C-2 is not waived: in THIS direction he is named once,
    // above, by the control that selected him.
    return (
      <AbilityLabel
        abilityKey={row.abilityKey}
        name={labels.abilityName?.(row.abilityKey)}
      />
    );
  }
  return (
    <span className="flex items-center gap-2">
      <span title={casterLabel} aria-label={casterLabel} role="img">
        <HeroPortrait heroId={row.sourceHeroId} />
      </span>
      <span aria-hidden="true" className="h-5 w-px flex-none bg-hairline" />
      <AbilityLabel
        abilityKey={row.abilityKey}
        name={labels.abilityName?.(row.abilityKey)}
      />
    </span>
  );
}

/**
 * One panel's columns (07.1-06.7): either the ability, this side's hero
 * columns and the panel's own total, or — when the panel names no hero
 * columns — the ability, its magnitude and its tally.
 *
 * A hero column can no longer go through `optionalNumeric` alone: each cell
 * needs its own RELATION as well as its value, so this reads the cell
 * through `abilityMatrixCellAt` (`@dotacoach/core`) and renders it through
 * `RelationValue` (`@dotacoach/ui`) with the relation's own heading as its
 * accessible words. An absent cell paints nothing and carries no colour —
 * absence is not a relation. The total column stays on `optionalNumeric` and
 * stays uncoloured: it spans the panel's blocks, so colouring it would
 * assert one of them.
 */
function columnsFor(
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
  mode: MatrixMode,
  selectedHeroId: number,
  panel: AbilityMatrixPanel,
): DataColumn<AbilityMatrixRow>[] {
  const format = mode === "magnitude" ? labels.magnitude : labels.count;

  const unit = mode === "magnitude" ? labels.magnitudeUnit : labels.countUnit;

  // The LIST shape (07.1-06.7): «на нього наклали» has no hero columns,
  // because the bearer is the lens and the caster is what changes. The
  // magnitude and the tally both show — a row here is one caster's whole
  // contribution, and the two numbers answer different questions about it.
  //
  // The magnitude column still speaks in the caster's RELATION, through the
  // same `RelationValue` a hero cell uses: this is the one panel where a
  // reader is looking at a mixed list — an ally's aura and an enemy's stun
  // land in it side by side — so the colour is the only thing separating
  // them at a glance, and its words are the only thing separating them for
  // a reader who cannot see it.
  if (panel.shape === "list") {
    return [
      {
        key: "ability",
        label: labels.ability,
        render: (row) => (
          <AbilityRowLabel
            row={row}
            labels={labels}
            showCaster={panel.showCaster}
          />
        ),
      },
      {
        key: "magnitude",
        label: labels.magnitudeColumn,
        mono: true,
        align: "right",
        render: (row) => {
          const lookup = abilityMatrixCellAt(row, selectedHeroId);
          const magnitude = lookup?.cell.magnitude;
          if (lookup === undefined || magnitude === undefined) return null;
          return (
            <RelationValue
              relation={lookup.relation}
              valueLabel={labels.magnitude(magnitude)}
              relationLabel={headingForRelation(labels, lookup.relation)}
              unitLabel={labels.magnitudeUnit(magnitude)}
            />
          );
        },
      },
      {
        key: "casts",
        label: labels.countColumn,
        mono: true,
        align: "right",
        render: (row) => {
          const cell = abilityMatrixCellAt(row, selectedHeroId)?.cell;
          return cell === undefined ? null : labels.count(cell.count);
        },
      },
    ];
  }
  const heroColumns: DataColumn<AbilityMatrixRow>[] = panel.columnHeroIds.map(
    (heroId) => ({
      key: String(heroId),
      // 07.1-06.6 (founder 2026-09-06: «портрети ок») — the column is headed by
      // the hero's own art. Measured the same day: «SHADOW FIEND» at
      // `text-label-sm` wants 74px and still wraps to two ragged lines, a 24px
      // portrait wants 44, and the selector strip directly above the table
      // pairs every portrait with its name, so the mapping is taught on screen.
      // `labelText` keeps the column named for anyone who cannot see it.
      label: <HeroPortrait heroId={heroId} />,
      labelText: labels.heroName(heroId),
      mono: true,
      align: "right",
      // 07.1-06.3 Task 1 — the selected hero's own column, findable at a
      // glance (founder ruling 2026-09-05: «лишити всі 10, підсвітити
      // його»). All ten columns still render; only this one carries the
      // mark.
      selected: heroId === selectedHeroId,
      render: (row) => {
        const lookup = abilityMatrixCellAt(row, heroId);
        if (lookup === undefined) return null;
        const value = matrixCellValue(lookup.cell, mode);
        // 07.1-06.6 — absence paints NOTHING. Half the cells of this grid carry
        // no value (386 non-empty of 890, measured on 8978267656), and six
        // dozen em dashes were the loudest thing on the screen while saying
        // nothing the empty cell does not.
        if (value === undefined) return null;
        const { relation } = lookup;
        return (
          <RelationValue
            relation={relation}
            valueLabel={format(value)}
            relationLabel={headingForRelation(labels, relation)}
            unitLabel={unit(value)}
            share={abilityMatrixCellShare(row, heroIds, heroId, mode)}
          />
        );
      },
    }),
  );
  return [
    {
      key: "ability",
      label: labels.ability,
      render: (row) => (
        <AbilityRowLabel
          row={row}
          labels={labels}
          showCaster={panel.showCaster}
        />
      ),
    },
    ...heroColumns,
    optionalNumeric<AbilityMatrixRow>(
      "total",
      labels.total,
      (row) =>
        matrixCellValue(abilityMatrixScopedTotal(row, panel.relations), mode),
      format,
    ),
  ];
}

/**
 * 07.1-06.1 Task 4's disclosure: `abilityRowBreakdown` (`@dotacoach/core`)
 * supplies the per-target arithmetic — since 07.1-06.5 Task 1 across ALL
 * three relation blocks at once, each entry carrying its own relation — this
 * only maps its output onto `RelationBreakdown`'s already-resolved label
 * shape, no computation of its own beyond picking which already-present
 * field `mode` reads.
 *
 * **`canExpand` reads the SAME function whose output `renderExpansion`
 * shows (07.1-06.2 Task 4, defect two)** — a row with an empty breakdown in
 * the current mode offers no disclosure at all; the button and the content
 * it would open can never disagree, because both come from one call.
 */
function expansionFor(
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
  mode: MatrixMode,
  panel: AbilityMatrixPanel,
): DataTableExpansion<AbilityMatrixRow> {
  const format = mode === "magnitude" ? labels.magnitude : labels.count;
  // 07.1-06.7 — the breakdown is scoped to the panel it opened inside, or a
  // row in the enemy panel would list the allies it also touched.
  const inPanel = (entry: { relation: CasterRelation }) =>
    panel.relations.includes(entry.relation);
  return {
    expandLabel: (row) =>
      labels.expandLabel(
        abilityNameFor(row.abilityKey, labels),
        labels.heroName(row.sourceHeroId),
      ),
    canExpand: (row) =>
      abilityRowBreakdown(row, heroIds, mode).filter(inPanel).length > 0,
    renderExpansion: (row) => {
      const entries = abilityRowBreakdown(row, heroIds, mode).filter(inPanel);
      const casts = new Map(
        abilityRowBreakdown(row, heroIds, "count").map((one) => [
          one.heroId,
          one.value,
        ]),
      );
      return (
        // 07.1-06.2 Task 4, defect three — the width bound lives HERE, in
        // apps/web, never inside packages/ui (`packages/ui/CLAUDE.md`: a
        // viewport-dependent decision is a named parameter, never resolved
        // inside that package). `2rem` is `AppShell`'s own `px-4` at narrow
        // widths; `40rem` caps the reading width on a desktop where the
        // table is far wider than a comfortable line.
        <div className="w-[min(100vw-2rem,40rem)]">
          <RelationBreakdown
            label={labels.breakdownLabel(
              abilityNameFor(row.abilityKey, labels),
              labels.heroName(row.sourceHeroId),
            )}
            layout="wide"
            columnLabels={{
              target: labels.breakdownTargetColumn,
              value:
                mode === "magnitude"
                  ? labels.magnitudeColumn
                  : labels.countColumn,
              count: mode === "magnitude" ? labels.countColumn : undefined,
              share: labels.shareColumn,
            }}
            rows={entries.map((entry) => ({
              name: labels.heroName(entry.heroId),
              relation: entry.relation,
              shareLabel: labels.sharePercent(entry.share),
              valueLabel: format(entry.value),
              countLabel:
                mode === "magnitude"
                  ? labels.count(casts.get(entry.heroId) ?? 0)
                  : undefined,
              share: entry.share,
            }))}
          />
        </div>
      );
    },
  };
}

export function AbilityMatrixTable({
  rows,
  heroIds,
  labels,
  mode,
  lens,
  panel,
}: AbilityMatrixTableProps) {
  // The lens, not a narrower computation (07.1-06.2 Task 2/3) — `rows` and
  // `heroIds` above still describe the whole ten-hero response. Since
  // 07.1-06.7 the lens also carries THIS panel's relation scope, so a panel
  // asks for its own slice instead of the caller pre-filtering rows and
  // teaching a second place what «ally» means.
  const tableRows = selectAbilityMatrixRows(rows, {
    heroId: lens.heroId,
    direction: lens.direction,
    mode,
    relations: panel.relations,
  });
  return (
    // 07.1-06.6 — the hero selector moved ABOVE this table
    // (`EffectMatrixSection.tsx`), which handed the grid the 280px the
    // sidebar was taking, and portrait headings replaced wrapped names (44px
    // against 74). Both still hold; what no longer holds is the twelve
    // columns they were measured against — a panel is 5–7 wide since
    // 07.1-06.7. It is `relative` because a scroller that is not a
    // containing block lets its own `sr-only` labels escape into the page —
    // measured 2026-09-06, `scrollerContainment.test.ts`.
    //
    // The rail stays, as the last resort at a width nobody measured; the
    // `min-w-[800px]` that used to sit inside it is gone with the merge that
    // needed it (07.1-06.7). A scoped panel's own min-content IS its width —
    // 866, 733 and 596 px measured 2026-09-10 — and forcing the 596 px list
    // to 800 stretched a three-column table across a gap for no reason.
    <div className="relative overflow-x-auto">
      <DataTable
        // 07.1-06.2 Task 4, defect one — the table's own name is now the
        // PANEL's heading (07.1-06.7): three tables need three identities,
        // and the heading is already the words the reader saw. The caption
        // stays present for assistive technology but is not painted, so
        // nothing is printed twice.
        label={panel.heading}
        hideCaption
        // 07.1-06.7 (D-15, founder 2026-09-07) — the hairline is back
        // around every cell. 06.6 dropped it because a twelve-column grid
        // that was half empty made the rules the loudest thing on screen;
        // a scoped panel is 5–7 columns and mostly full, so the rule reads
        // as structure again rather than as noise.
        rule="grid"
        columns={columnsFor(heroIds, labels, mode, lens.heroId, panel)}
        rows={tableRows}
        rowKey={rowKeyFor}
        empty={labels.lensEmpty(labels.heroName(lens.heroId))}
        expansion={expansionFor(heroIds, labels, mode, panel)}
      />
    </div>
  );
}
