import {
  Chip,
  DataTable,
  SectionHeading,
  type DataColumn,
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
 * self, ally, enemy, each its own labelled `<section>` and its own
 * `DataTable`, so the split is legible to a screen reader and a keyboard —
 * not only to an eye. Direction is named in the heading's WORDS and carried
 * by a `Chip tone="neutral"` mark beside it — never by a valenced colour
 * (D-05: a tone that meant a verdict would be exactly the polarity claim
 * this phase refuses).
 *
 * **The ability column carries an icon and its display name (D-03, wired
 * 07.1-02)** via `AbilityLabel` — falling back to the raw datafeed key when
 * no name is verified, with the raw key always reachable via a tooltip.
 *
 * No fetching, no `useQuery` — a caller passes `rows`/`heroIds` off an
 * already-fetched response and this component computes nothing beyond
 * building `DataColumn`s (`.claude/rules/analysis-quality.md`: the renderer
 * computes nothing).
 */

const RELATIONS: readonly CasterRelation[] = ["self", "ally", "enemy"];

export interface AbilityMatrixLabels {
  ability: string;
  total: string;
  self: string;
  ally: string;
  enemy: string;
  empty: string;
  heroName: (heroId: number) => string;
  seconds: (value: number) => string;
}

export interface AbilityMatrixTableProps {
  rows: readonly AbilityMatrixRow[];
  heroIds: readonly number[];
  labels: AbilityMatrixLabels;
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

function columnsFor(
  relation: CasterRelation,
  heroIds: readonly number[],
  labels: AbilityMatrixLabels,
): DataColumn<AbilityMatrixRow>[] {
  const heroColumns = heroIds.map((heroId) =>
    optionalNumeric<AbilityMatrixRow>(
      String(heroId),
      labels.heroName(heroId),
      (row) => cellFor(row, relation, heroId)?.totalSeconds,
      labels.seconds,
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
      (row) => row.totals[relation].totalSeconds,
      labels.seconds,
    ),
  ];
}

export function AbilityMatrixTable({
  rows,
  heroIds,
  labels,
}: AbilityMatrixTableProps) {
  return (
    <>
      {RELATIONS.map((relation) => {
        const heading = headingFor(labels, relation);
        return (
          <section aria-label={heading} className="mt-4" key={relation}>
            <SectionHeading level="sub">
              {heading} <Chip tone="neutral">●</Chip>
            </SectionHeading>
            {/* WR-01: this wrapper inherits the shared overflow-x-auto +
                min-w- floor every wide table in this codebase already uses
                (`07.1-CONTEXT.md` § Deferred) — not a new instance of the
                unresolved rule tension, just this table's own copy of it. */}
            <div className="overflow-x-auto">
              <div className="min-w-[960px]">
                <DataTable
                  label={heading}
                  columns={columnsFor(relation, heroIds, labels)}
                  rows={rows}
                  rowKey={(row) => row.abilityKey}
                  empty={labels.empty}
                />
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
