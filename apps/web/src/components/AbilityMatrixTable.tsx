import {
  abilityRowBreakdown,
  displayNameForKey,
  selectAbilityMatrixRows,
  type AbilityMatrixLensDirection,
} from "@dotacoach/core";
import {
  DataTable,
  RelationBreakdown,
  RelationPanel,
  type DataColumn,
  type DataTableExpansion,
} from "@dotacoach/ui";
import type {
  AbilityMatrixCell,
  AbilityMatrixRow,
  CasterRelation,
} from "../api";
import { AbilityLabel } from "./AbilityIcon";
import { optionalNumeric } from "./dataTableHelpers";

/**
 * The ability × hero matrix's presentational half (Phase 7.1, `07.1-CONTEXT.md`
 * D-01/D-04/D-05/D-06) — reusable by 07.1-07 («Шкода») and 07.1-08
 * («Лікування») on the same written ROADMAP ruling `abilityMatrix.ts` cites
 * for its own rule-of-three exemption.
 *
 * **THREE blocks, one per caster relation (D-04)** — Valve's own «ЕФЕКТИ»
 * layout (`.planning/reference/screens/04-effects-disable-durations.jpg`):
 * self, ally, enemy, each its own labelled region and its own `DataTable`, so
 * the split is legible to a screen reader and a keyboard — not only to an
 * eye. Direction is named in the heading's WORDS and, since 07.1-06.1 Task 3
 * (founder ruling 2026-09-05 item 2), carried by a RELATION colour too —
 * enemy-cast reads red, self-/ally-cast reads green — via `RelationPanel`
 * from `@dotacoach/ui`, the ONLY place that colour reaches a screen. This
 * component makes no colour decision of its own: it hands the relation to
 * `RelationPanel` and renders nothing else about it. Still never a POLARITY
 * colour (D-05: a tone that meant a verdict would be exactly the claim this
 * phase refuses) — the relation is structural, not a verdict.
 *
 * **The ability column carries an icon and its display name (D-03, wired
 * 07.1-02)** via `AbilityLabel` — falling back to the raw datafeed key when
 * no name is verified, with the raw key always reachable via a tooltip. Since
 * 07.1-06.2 Task 3 it also carries the CASTER's resolved name on its own
 * line beneath — criterion C-2, the reason this task exists: the row's
 * identity is the (ability, caster) pair, and the caster is named on every
 * row, in BOTH directions.
 *
 * **The `lens` prop (07.1-06.2 Task 2/3, founder ruling 2026-09-05) decides
 * WHICH already-built rows each panel shows** — `selectAbilityMatrixRows`
 * (`@dotacoach/core`) is a LENS over the whole matrix, never a narrower
 * computation: `rows`/`heroIds` still describe the full ten-hero response,
 * and only the rows RENDERED per panel are filtered/ordered to the selected
 * hero and direction. This component still computes nothing of its own — a
 * named function in core, the same discipline `expansionFor` already keeps
 * with `abilityRowBreakdown`.
 *
 * **`lens.heroId`'s own column carries a SELECTED mark, in every panel and
 * both directions (07.1-06.3 Task 1, founder ruling 2026-09-05: «лишити всі
 * 10, підсвітити його»).** `columnsFor` compares each hero column's own id
 * against `lens.heroId` and hands the result to `DataColumn.selected` —
 * `DataTable` (`@dotacoach/ui`) owns the actual mark (a token surface tint
 * plus a header treatment, announced via `aria-current`), never this file.
 * All ten columns keep rendering; only the reader's own hero is marked.
 *
 * **The `mode` prop (D-02) switches every cell — and the total column —
 * between the seconds total and the occurrence count for the SAME
 * `AbilityMatrixCell`.** Both numbers are already on the response this
 * component receives; the mode never triggers a fetch and this component
 * still computes nothing beyond picking which already-present field a
 * column reads. The toggle CONTROL itself lives one level up, in
 * `EffectMatrixSection.tsx` — one control governs all three blocks, on
 * Valve's own «ЕФЕКТИ» layout where a single toggle governs the whole tab.
 *
 * No fetching, no `useQuery` — a caller passes `rows`/`heroIds` off an
 * already-fetched response and this component computes nothing beyond
 * building `DataColumn`s (`.claude/rules/analysis-quality.md`: the renderer
 * computes nothing).
 */

/**
 * Panel order (07.1-06.3 Task 2, founder ruling 2026-09-05): allies, then
 * enemies, then self — self LAST, always, regardless of direction. A
 * self-cast has the SAME hero as caster and as bearer, so the self panel is
 * byte-identical in both readings — it is the one panel a direction toggle
 * can never change. Putting it FIRST (the pre-07.1-06.3 order) taught the
 * founder the toggle was broken: he flipped it, looked at the panel that
 * never moves, and reported that nothing changed. Do not "restore" the
 * self→ally→enemy progression that looks more natural — it is the defect.
 */
const RELATIONS: readonly CasterRelation[] = ["ally", "enemy", "self"];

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
  self: string;
  ally: string;
  enemy: string;
  /**
   * A panel that has nothing for the selected hero in the current direction
   * — never the whole-match "no ability entries" line (07.1-06.2 Task 3).
   * Takes the SAME resolved heading `headingFor` already built for this
   * panel (07.1-06.4 Task 2) — never a second name for the relation, so a
   * heading and its own empty line cannot drift apart. Built this way
   * because the previous shared, direction-agnostic string ("nothing here
   * in this direction") read as a claim about the WHOLE direction when it
   * sat on the ally panel `07.1-06.3` moved first: the founder selected
   * Spectre, read it there, and concluded 133 enemy effects were missing —
   * only her ally panel was ever empty.
   */
  lensEmpty: (heading: string) => string;
  heroName: (heroId: number) => string;
  seconds: (value: number) => string;
  count: (value: number) => string;
  /** 07.1-06.1 Task 4 — the row disclosure's accessible name, given the ability's resolved display name (or raw key) and, since 07.1-06.2 Task 3, the caster's resolved name — two rows can now share an ability and two disclosures with one accessible name are two controls a screen reader cannot tell apart. */
  expandLabel: (abilityName: string, casterName: string) => string;
  /** The expanded breakdown list's own accessible name, given the panel heading it belongs to. */
  breakdownLabel: (heading: string) => string;
  /** A breakdown entry's share, already rounded to one decimal place with a percent sign. */
  sharePercent: (share: number) => string;
  /** The caster's resolved name, printed under the ability name on every row, in both directions (07.1-06.2 Task 3, criterion C-2). */
  casterLabel: (casterName: string) => string;
  /**
   * The table's OWN accessible name (07.1-06.2 Task 4, defect one — the
   * panel heading printed twice). Composes the panel heading into a name
   * describing the TABLE — never the bare heading, which is what the
   * caller's own `RelationPanel` region is already named. A screen reader
   * then hears the region's name and the table's name as two different
   * things; the eye sees the heading once, since the caption itself is
   * hidden from paint.
   */
  tableName: (heading: string) => string;
}

export interface AbilityMatrixTableProps {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: AbilityMatrixMode;
  lens: AbilityMatrixTableLens;
}

function headingFor(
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

function cellFor(
  row: AbilityMatrixRow,
  relation: CasterRelation,
  heroId: number,
): AbilityMatrixCell | undefined {
  return row.cells[relation][String(heroId)];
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

function columnsFor(
  relation: CasterRelation,
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
  mode: AbilityMatrixMode,
  selectedHeroId: number,
): DataColumn<AbilityMatrixRow>[] {
  const format = mode === "duration" ? labels.seconds : labels.count;
  const heroColumns = heroIds.map((heroId) =>
    optionalNumeric<AbilityMatrixRow>(
      String(heroId),
      labels.heroName(heroId),
      (row) => cellValueFor(cellFor(row, relation, heroId), mode),
      format,
      // 07.1-06.3 Task 1 — the selected hero's own column, findable at a
      // glance in every panel and both directions (founder ruling
      // 2026-09-05: «лишити всі 10, підсвітити його»). All ten columns
      // still render; only this one carries the mark.
      heroId === selectedHeroId,
    ),
  );
  return [
    {
      key: "ability",
      label: labels.ability,
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <AbilityLabel abilityKey={row.abilityKey} />
          {/* The caster, on every row, in BOTH directions (07.1-06.2 Task
              3, criterion C-2) — never inferred from the ability name. */}
          <span className="text-copy-2xs text-dim">
            {labels.casterLabel(labels.heroName(row.sourceHeroId))}
          </span>
        </div>
      ),
    },
    ...heroColumns,
    optionalNumeric<AbilityMatrixRow>(
      "total",
      labels.total,
      (row) => cellValueFor(row.totals[relation], mode),
      format,
    ),
  ];
}

/**
 * 07.1-06.1 Task 4's disclosure: `abilityRowBreakdown` (`@dotacoach/core`)
 * supplies the per-target arithmetic, this only maps its output onto
 * `RelationBreakdown`'s already-resolved label shape — no computation of its
 * own beyond picking which already-present field `mode` reads, the same
 * discipline `columnsFor` above already keeps.
 *
 * **`canExpand` reads the SAME function whose output `renderExpansion`
 * shows (07.1-06.2 Task 4, defect two)** — a row with an empty breakdown in
 * the current mode offers no disclosure at all; the button and the content
 * it would open can never disagree, because both come from one call. The
 * residual case Task 3's lens filtering does not remove: a row that has
 * cells in this block but no CLOSED span in duration mode — legitimately
 * empty, since absence is never a zero.
 */
function expansionFor(
  relation: CasterRelation,
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
  mode: AbilityMatrixMode,
  heading: string,
): DataTableExpansion<AbilityMatrixRow> {
  const format = mode === "duration" ? labels.seconds : labels.count;
  return {
    expandLabel: (row) =>
      labels.expandLabel(
        abilityNameFor(row.abilityKey),
        labels.heroName(row.sourceHeroId),
      ),
    canExpand: (row) =>
      abilityRowBreakdown(row, relation, heroIds, mode).length > 0,
    renderExpansion: (row) => {
      const entries = abilityRowBreakdown(row, relation, heroIds, mode);
      return (
        // 07.1-06.2 Task 4, defect three — the width bound lives HERE, in
        // apps/web, never inside packages/ui (`packages/ui/CLAUDE.md`: a
        // viewport-dependent decision is a named parameter, never resolved
        // inside that package). `2rem` is `AppShell`'s own `px-4` at narrow
        // widths; `40rem` caps the reading width on a desktop where the
        // table is far wider than a comfortable line.
        <div className="w-[min(100vw-2rem,40rem)]">
          <RelationBreakdown
            relation={relation}
            label={labels.breakdownLabel(heading)}
            rows={entries.map((entry) => ({
              name: labels.heroName(entry.heroId),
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
  return (
    // 07.1-06.1 Task 5 (founder ruling 2026-09-05 item 4, «щоб їх можна було
    // співставляти без переходу») — ONE horizontal rail owns the overflow
    // for all three panels together, so the PAGE BODY never scrolls
    // sideways (WR-01: this is the shared overflow-x-auto/min-w- idiom every
    // wide table in this codebase already uses, `07.1-CONTEXT.md` § Deferred
    // — not a new instance of the unresolved rule tension).
    //
    // **What actually makes "never scrolls sideways" true (07.1-06.4,
    // closing a regression `07.1-06.1` itself shipped):** `overflow-x-auto`
    // on this div is not sufficient by itself. A flex item with no
    // `min-width` reset never shrinks below its content's minimum, and each
    // `RelationPanel` below floors at `min-w-[960px]` — three of those,
    // unreset, pushed the document to 2646px at a 1585px viewport (and
    // 2486px at 1265px) before this fix. `RelationPanel`'s own root
    // `<section>` carries the `min-w-0` that closes that gap
    // (`packages/ui/src/RelationPanel.tsx`) — without it, this div's own
    // `overflow-x-auto` never gets content narrow enough to have anything
    // to clip.
    //
    // Inside it, the panels stack in a column at narrow widths and run as a
    // row above the app's existing wide breakpoint, on
    // `MatchTimelineView.tsx`'s own idiom (`lg:flex-row`) — a layout
    // change, never a merge of the three match VIEWS, whose addressing
    // SPEC-0060 fixes and this plan does not touch. Panel order is
    // `RELATIONS`' own — allies, enemies, self (07.1-06.3 Task 2, see that
    // constant's own doc comment for why).
    <div className="overflow-x-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {RELATIONS.map((relation) => {
          const heading = headingFor(labels, relation);
          // The lens, not a narrower computation (07.1-06.2 Task 2/3) —
          // `rows`/`heroIds` above still describe the whole ten-hero
          // response; only which rows THIS panel renders is filtered.
          const panelRows = selectAbilityMatrixRows(rows, relation, {
            heroId: lens.heroId,
            direction: lens.direction,
            mode,
          });
          return (
            <RelationPanel relation={relation} heading={heading} key={relation}>
              {/* Each panel keeps its own minimum width floor so the ten
                  hero columns stay readable, whether it is stacked or
                  running in the row. */}
              <div className="min-w-[960px]">
                <DataTable
                  // 07.1-06.2 Task 4, defect one — the table's own name
                  // describes the GRID, never the bare heading the region
                  // already carries; the caption stays present for
                  // assistive technology but is not painted, so the eye
                  // sees the heading exactly once.
                  label={labels.tableName(heading)}
                  hideCaption
                  columns={columnsFor(
                    relation,
                    heroIds,
                    labels,
                    mode,
                    lens.heroId,
                  )}
                  rows={panelRows}
                  rowKey={rowKeyFor}
                  // Built from THIS panel's own heading (07.1-06.4 Task 2)
                  // — the string names which panel is empty, never the
                  // direction as a whole.
                  empty={labels.lensEmpty(heading)}
                  expansion={expansionFor(
                    relation,
                    heroIds,
                    labels,
                    mode,
                    heading,
                  )}
                />
              </div>
            </RelationPanel>
          );
        })}
      </div>
    </div>
  );
}
