import { abilityRowBreakdown, displayNameForKey } from "@dotacoach/core";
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
 * no name is verified, with the raw key always reachable via a tooltip.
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

const RELATIONS: readonly CasterRelation[] = ["self", "ally", "enemy"];

/** D-02's toggle: which of `AbilityMatrixCell`'s two already-present fields a column reads. */
export type AbilityMatrixMode = "duration" | "count";

export interface AbilityMatrixLabels {
  ability: string;
  total: string;
  self: string;
  ally: string;
  enemy: string;
  empty: string;
  heroName: (heroId: number) => string;
  seconds: (value: number) => string;
  count: (value: number) => string;
  /** 07.1-06.1 Task 4 — the row disclosure's accessible name, given the ability's resolved display name (or raw key). */
  expandLabel: (abilityName: string) => string;
  /** The expanded breakdown list's own accessible name, given the panel heading it belongs to. */
  breakdownLabel: (heading: string) => string;
  /** A breakdown entry's share, already rounded to one decimal place with a percent sign. */
  sharePercent: (share: number) => string;
}

export interface AbilityMatrixTableProps {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
  mode: AbilityMatrixMode;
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

function columnsFor(
  relation: CasterRelation,
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
  mode: AbilityMatrixMode,
): DataColumn<AbilityMatrixRow>[] {
  const format = mode === "duration" ? labels.seconds : labels.count;
  const heroColumns = heroIds.map((heroId) =>
    optionalNumeric<AbilityMatrixRow>(
      String(heroId),
      labels.heroName(heroId),
      (row) => cellValueFor(cellFor(row, relation, heroId), mode),
      format,
    ),
  );
  return [
    {
      key: "ability",
      label: labels.ability,
      render: (row) => <AbilityLabel abilityKey={row.abilityKey} />,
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

/** The ability's resolved display name, falling back to the raw datafeed key — `AbilityLabel`'s own `displayNameForKey(...) ?? abilityKey` fallback, restated here for the disclosure's accessible name. */
function abilityNameFor(abilityKey: string): string {
  return displayNameForKey(abilityKey) ?? abilityKey;
}

/**
 * 07.1-06.1 Task 4's disclosure: `abilityRowBreakdown` (`@dotacoach/core`)
 * supplies the per-target arithmetic, this only maps its output onto
 * `RelationBreakdown`'s already-resolved label shape — no computation of its
 * own beyond picking which already-present field `mode` reads, the same
 * discipline `columnsFor` above already keeps.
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
    expandLabel: (row) => labels.expandLabel(abilityNameFor(row.abilityKey)),
    renderExpansion: (row) => {
      const entries = abilityRowBreakdown(row, relation, heroIds, mode);
      return (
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
      );
    },
  };
}

export function AbilityMatrixTable({
  rows,
  heroIds,
  labels,
  mode,
}: AbilityMatrixTableProps) {
  return (
    // 07.1-06.1 Task 5 (founder ruling 2026-09-05 item 4, «щоб їх можна було
    // співставляти без переходу») — ONE horizontal rail owns the overflow
    // for all three panels together, so the PAGE BODY never scrolls
    // sideways (WR-01: this is the shared overflow-x-auto/min-w- idiom every
    // wide table in this codebase already uses, `07.1-CONTEXT.md` § Deferred
    // — not a new instance of the unresolved rule tension). Inside it, the
    // panels stack in a column at narrow widths and run as a row above the
    // app's existing wide breakpoint, on `MatchTimelineView.tsx`'s own
    // idiom (`lg:flex-row`) — a layout change, never a merge of the three
    // match VIEWS, whose addressing SPEC-0060 fixes and this plan does not
    // touch. Panel order is self, then ally, then enemy — unchanged.
    <div className="overflow-x-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {RELATIONS.map((relation) => {
          const heading = headingFor(labels, relation);
          return (
            <RelationPanel relation={relation} heading={heading} key={relation}>
              {/* Each panel keeps its own minimum width floor so the ten
                  hero columns stay readable, whether it is stacked or
                  running in the row. */}
              <div className="min-w-[960px]">
                <DataTable
                  label={heading}
                  columns={columnsFor(relation, heroIds, labels, mode)}
                  rows={rows}
                  rowKey={(row) => row.abilityKey}
                  empty={labels.empty}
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
