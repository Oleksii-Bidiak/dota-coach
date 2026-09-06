import {
  abilityMatrixCellAt,
  abilityMatrixCellShare,
  abilityMatrixRowTotal,
  abilityRowBreakdown,
  displayNameForKey,
  selectAbilityMatrixRows,
  type AbilityMatrixLensDirection,
} from "@dotacoach/core";
import {
  DataTable,
  RelationBreakdown,
  RelationValue,
  type DataColumn,
  type DataTableExpansion,
} from "@dotacoach/ui";
import type {
  AbilityMatrixCell,
  AbilityMatrixRow,
  CasterRelation,
} from "../api";
import { AbilityLabel } from "./AbilityIcon";
import { HeroPortrait } from "./HeroPortrait";
import { optionalNumeric } from "./dataTableHelpers";

/**
 * The ability × hero matrix's presentational half (Phase 7.1, `07.1-CONTEXT.md`
 * D-01/D-04/D-05/D-06) — reusable by 07.1-07 («Шкода») and 07.1-08
 * («Лікування») on the same written ROADMAP ruling `abilityMatrix.ts` cites
 * for its own rule-of-three exemption.
 *
 * **ONE table, not three panels (07.1-06.5, founder ruling 2026-09-05,
 * after being shown the measurement: 409 distinct (row, bearer) pairs on
 * `8978267656`, 0 in more than one relation block, 0 disagreeing with the
 * relation re-derived from the two hero ids and their team flags).**
 * `self`/`ally`/`enemy` is a PARTITION of one dataset, not three datasets —
 * so three 960px panels (Valve's own «ЕФЕКТИ» layout,
 * `.planning/reference/screens/04-effects-disable-durations.jpg`) carried
 * nothing a single merged table cannot carry itself, and cost a horizontal
 * scrollbar the merge removes (broken window 26). D-04's structural colour
 * now lives on the CELL rather than the panel — `RelationValue`
 * (`@dotacoach/ui`) is the only place it reaches a screen, per cell, via
 * `abilityMatrixCellAt`. Still never a POLARITY colour (D-05: a tone that
 * meant a verdict would be exactly the claim this phase refuses) — the
 * relation is structural, not a verdict.
 *
 * **The relation is stated in words three times, only the third is
 * colour:** the row already names its caster (criterion C-2) and the column
 * names the bearer; every hero cell's accessible name ends with the
 * relation's own heading (`RelationValue`'s `relationLabel`); and two colour
 * keys above the table (`EffectMatrixSection.tsx`) compose the same heading
 * strings into what each colour means. One vocabulary — the six
 * `self`/`ally`/`enemy` heading strings (both directions) — never a second.
 *
 * **The ability column carries an icon and its display name (D-03, wired
 * 07.1-02)** via `AbilityLabel` — falling back to the raw datafeed key when
 * no name is verified, with the raw key always reachable via a tooltip.
 * Since 07.1-06.6 it is preceded by the CASTER's own portrait rather than
 * his name on a second line — criterion C-2 unchanged (the row's identity is
 * the (ability, caster) pair, named on every row in BOTH directions), only
 * its ink. See `AbilityRowLabel` for why the source cannot leave the row.
 *
 * **Twelve columns, no vertical rules, no em dashes, no repeated unit
 * (07.1-06.6, founder 2026-09-06: «хочеться якось гарніше»).** Each is a
 * measurement rather than a taste: a portrait heading is 44px against 74 for
 * a wrapped name; 386 of 890 cells carry a value, so the other 504 dashes
 * were the loudest thing on screen; the unit printed sixty times cost the
 * hero column 14px each. Every one of them moved into the accessible name
 * instead of disappearing.
 *
 * **The `lens` prop (07.1-06.2 Task 2/3, founder ruling 2026-09-05) decides
 * WHICH already-built rows the table shows** — `selectAbilityMatrixRows`
 * (`@dotacoach/core`) is a LENS over the whole matrix, never a narrower
 * computation, and lost its relation parameter in 07.1-06.5: `rows`/
 * `heroIds` still describe the full ten-hero response, and only the rows
 * RENDERED are filtered/ordered to the selected hero and direction. This
 * component still computes nothing of its own — the cell lookup, the row
 * total, the row selection and the breakdown are four named functions in
 * `@dotacoach/core`.
 *
 * **`lens.heroId`'s own column carries a SELECTED mark (07.1-06.3 Task 1,
 * founder ruling 2026-09-05: «лишити всі 10, підсвітити його»).**
 * `columnsFor` compares each hero column's own id against `lens.heroId` and
 * hands the result to `DataColumn.selected` — `DataTable` (`@dotacoach/ui`)
 * owns the actual mark (a token surface tint plus a header treatment,
 * announced via `aria-current`), never this file. All ten columns keep
 * rendering; only the reader's own hero is marked.
 *
 * **The `mode` prop (D-02) switches every cell — and the total column —
 * between the seconds total and the occurrence count for the SAME
 * `AbilityMatrixCell`.** Both numbers are already on the response this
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

/** D-02's toggle: which of `AbilityMatrixCell`'s two already-present fields a column reads. */
export type AbilityMatrixMode = "duration" | "count";

/** The selected hero and the reading direction (07.1-06.2 Task 2/3) — the mode is a sibling prop, not part of this shape, since it also governs cell formatting independent of the lens. */
export interface AbilityMatrixTableLens {
  heroId: number;
  direction: AbilityMatrixLensDirection;
}

export interface AbilityMatrixLabels {
  ability: string;
  total: string;
  /** The three relation headings for the CURRENT direction — read per cell (as `relationLabel`) AND folded into `legend`. Never a panel heading any more (07.1-06.5): there is no panel left to name. */
  self: string;
  ally: string;
  enemy: string;
  /**
   * The (now single) table has nothing for the selected hero in the current
   * direction (07.1-06.5 Task 3). Takes the selected hero's own resolved
   * name; the direction is already baked in by the caller (`EffectMatrixSection.tsx`
   * knows which direction is active and resolves `abilityMatrixLensEmpty`'s
   * second argument itself) — this component only ever needs to know WHICH
   * hero was empty, never how to phrase the direction.
   */
  lensEmpty: (heroName: string) => string;
  heroName: (heroId: number) => string;
  seconds: (value: number) => string;
  count: (value: number) => string;
  /** The unit the cell stopped painting, spoken per cell (07.1-06.6) — see `RelationValue`'s own `unitLabel`. */
  durationUnit: (value: number) => string;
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
   * The table's OWN accessible name (07.1-06.2 Task 4, defect one — the
   * panel heading printed twice). **No longer a function of a heading
   * (07.1-06.5 Task 3)** — a merged table has exactly one identity, not one
   * per panel.
   */
  tableName: string;
}

export interface AbilityMatrixTableProps {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: AbilityMatrixMode;
  lens: AbilityMatrixTableLens;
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

/** Reads the field `mode` selects off an already-computed cell — never recomputed, always presence-tested (`=== undefined`, never truthiness). */
function cellValueFor(
  cell: AbilityMatrixCell | undefined,
  mode: AbilityMatrixMode,
): number | undefined {
  if (cell === undefined) return undefined;
  return mode === "duration" ? cell.totalSeconds : cell.count;
}

/** The ability's resolved display name, falling back to the raw datafeed key — `AbilityLabel`'s own `displayNameForKey(...) ?? abilityKey` fallback, restated here for the disclosure's accessible name and the caster line. */
function abilityNameFor(abilityKey: string): string {
  return displayNameForKey(abilityKey) ?? abilityKey;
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
}: {
  row: AbilityMatrixRow;
  labels: AbilityMatrixLabels;
}) {
  const casterLabel = labels.casterLabel(labels.heroName(row.sourceHeroId));
  return (
    <span className="flex items-center gap-2">
      <span title={casterLabel} aria-label={casterLabel} role="img">
        <HeroPortrait heroId={row.sourceHeroId} />
      </span>
      <span aria-hidden="true" className="h-5 w-px flex-none bg-hairline" />
      <AbilityLabel abilityKey={row.abilityKey} />
    </span>
  );
}

/**
 * The twelve columns of the merged table: the ability, then the ten hero
 * columns, then the total (07.1-06.5 Task 3). A hero column can no longer go
 * through `optionalNumeric` alone — each cell needs its own RELATION as well
 * as its value, so this reads the cell through `abilityMatrixCellAt`
 * (`@dotacoach/core`) and renders it through `RelationValue`
 * (`@dotacoach/ui`) with the relation's own heading as its accessible
 * words. An absent cell keeps the em dash and no colour — absence is not a
 * relation. The total column stays on `optionalNumeric`, reading
 * `abilityMatrixRowTotal`, and stays uncoloured — it spans all three
 * relations, so colouring it would assert one.
 */
function columnsFor(
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
  mode: AbilityMatrixMode,
  selectedHeroId: number,
): DataColumn<AbilityMatrixRow>[] {
  const format = mode === "duration" ? labels.seconds : labels.count;
  const unit = mode === "duration" ? labels.durationUnit : labels.countUnit;
  const heroColumns: DataColumn<AbilityMatrixRow>[] = heroIds.map((heroId) => ({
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
      const value = cellValueFor(lookup.cell, mode);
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
  }));
  return [
    {
      key: "ability",
      label: labels.ability,
      render: (row) => <AbilityRowLabel row={row} labels={labels} />,
    },
    ...heroColumns,
    optionalNumeric<AbilityMatrixRow>(
      "total",
      labels.total,
      (row) => cellValueFor(abilityMatrixRowTotal(row), mode),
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
  mode: AbilityMatrixMode,
): DataTableExpansion<AbilityMatrixRow> {
  const format = mode === "duration" ? labels.seconds : labels.count;
  return {
    expandLabel: (row) =>
      labels.expandLabel(
        abilityNameFor(row.abilityKey),
        labels.heroName(row.sourceHeroId),
      ),
    canExpand: (row) => abilityRowBreakdown(row, heroIds, mode).length > 0,
    renderExpansion: (row) => {
      const entries = abilityRowBreakdown(row, heroIds, mode);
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
              abilityNameFor(row.abilityKey),
              labels.heroName(row.sourceHeroId),
            )}
            rows={entries.map((entry) => ({
              name: labels.heroName(entry.heroId),
              relation: entry.relation,
              shareLabel: labels.sharePercent(entry.share),
              valueLabel: format(entry.value),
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
}: AbilityMatrixTableProps) {
  // The lens, not a narrower computation (07.1-06.2 Task 2/3, no relation
  // parameter since 07.1-06.5 Task 1) — `rows`/`heroIds` above still
  // describe the whole ten-hero response; only which rows the table shows
  // is filtered/ordered.
  const tableRows = selectAbilityMatrixRows(rows, {
    heroId: lens.heroId,
    direction: lens.direction,
    mode,
  });
  return (
    // 07.1-06.6 — the hero selector moved ABOVE this table
    // (`EffectMatrixSection.tsx`), which hands the grid the 280px the
    // sidebar was taking; with portrait headings instead of wrapped names
    // all twelve columns fit 1016px at 1280. The `overflow-x-auto`/`min-w-`
    // pair stays as the floor for the widths between the phone boundary and
    // a full desktop, and it is `relative` because a scroller that is not a
    // containing block lets its own `sr-only` labels escape into the page —
    // measured 2026-09-06, `scrollerContainment.test.ts`.
    <div className="relative overflow-x-auto">
      <div className="min-w-[800px]">
        <DataTable
          // 07.1-06.2 Task 4, defect one — the table's own name describes
          // the GRID; the caption stays present for assistive technology
          // but is not painted.
          label={labels.tableName}
          hideCaption
          // 07.1-06.6 — no vertical rules. The figures are right-aligned
          // mono, so the grid was drawing what the alignment already said.
          rule="rows"
          columns={columnsFor(heroIds, labels, mode, lens.heroId)}
          rows={tableRows}
          rowKey={rowKeyFor}
          empty={labels.lensEmpty(labels.heroName(lens.heroId))}
          expansion={expansionFor(heroIds, labels, mode)}
        />
      </div>
    </div>
  );
}
