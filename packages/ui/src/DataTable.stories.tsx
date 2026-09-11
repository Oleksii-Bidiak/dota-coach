import type { Meta, StoryObj } from "@storybook/react-vite";

import { DataTable } from "./DataTable";
import { RelationBreakdown } from "./RelationBreakdown";
import { RelationValue } from "./RelationValue";

/**
 * A real `<table>`, which is where this port departs from the drawn design
 * most: the drawn version is a CSS grid of divs, which looks identical and
 * tells a screen reader nothing.
 *
 * `component` is deliberately not bound here — `DataTable` is generic over its
 * row, and pinning it to one row type in `Meta` would type every story to that
 * row. The stories render it directly instead.
 */
const meta: Meta = { title: "Data/DataTable" };

export default meta;
type Story = StoryObj;

interface AbilityRow {
  key: string;
  ability: string;
  kind?: string;
  values: (number | null)[];
  total: number;
}

const HEROES = ["Drow Ranger", "Lion", "Shadow Fiend", "Tiny", "Rubick"];

const ROWS: AbilityRow[] = [
  {
    key: "infernal",
    ability: "Infernal Blade",
    kind: "stun",
    values: [25.4, 26.2, 18.7, 6.4, 13.6],
    total: 90.3,
  },
  {
    key: "lvl",
    ability: "Lvl ? Pain",
    values: [26.3, 24.3, 13.6, 11.2, 12.3],
    total: 87.7,
  },
  {
    key: "doom",
    ability: "Doom",
    kind: "silence",
    values: [4.9, 2.2, 41.0, 20.3, 9.3],
    total: 77.7,
  },
  {
    key: "dust",
    ability: "Dust of Appearance",
    values: [null, 5.8, null, null, 2.9],
    total: 8.7,
  },
];

const seconds = (value: number) => value.toFixed(1) + " с";

function columns() {
  return [
    {
      key: "ability",
      label: "Здібність",
      render: (row: AbilityRow) => (
        <span className="flex items-center gap-2">
          <span>{row.ability}</span>
          {row.kind !== undefined && (
            <span className="border border-hairline-hi px-1 font-mono text-label-sm tracking-label-sm text-dim uppercase">
              {row.kind}
            </span>
          )}
        </span>
      ),
    },
    ...HEROES.map((hero, index) => ({
      key: hero,
      label: hero.split(" ")[0],
      labelText: hero,
      mono: true,
      align: "right" as const,
      selected: hero === "Shadow Fiend",
      render: (row: AbilityRow) => {
        const value = row.values[index];
        if (value === null || value === undefined) return null;
        return (
          <RelationValue
            relation="enemy"
            valueLabel={seconds(value)}
            relationLabel="наклав на ворога"
            share={value / row.total}
          />
        );
      },
    })),
    {
      key: "total",
      label: "Усього",
      mono: true,
      align: "right" as const,
      render: (row: AbilityRow) => seconds(row.total),
    },
  ];
}

/** The shipped look since 07.1-06.6: a hairline under each row, no vertical rules. */
export const Rows: Story = {
  render: () => (
    <div className="w-[62rem]">
      <DataTable
        label="Здібності Doom по ворожих героях"
        columns={columns()}
        rows={ROWS}
        rowKey={(row: AbilityRow) => row.key}
        empty="Для цього героя нічого немає"
        rule="rows"
      />
    </div>
  ),
};

/** `rule="grid"` puts the hairline back around every cell (D-15). */
export const Grid: Story = {
  render: () => (
    <div className="w-[62rem]">
      <DataTable
        label="Здібності Doom по ворожих героях"
        columns={columns()}
        rows={ROWS}
        rowKey={(row: AbilityRow) => row.key}
        empty="Для цього героя нічого немає"
      />
    </div>
  ),
};

/** Each row opens IN PLACE, onto the same arithmetic the phone card shows. */
export const WithDisclosure: Story = {
  render: () => (
    <div className="w-[62rem]">
      <DataTable
        label="Здібності Doom по ворожих героях"
        columns={columns()}
        rows={ROWS}
        rowKey={(row: AbilityRow) => row.key}
        empty="Для цього героя нічого немає"
        rule="rows"
        expansion={{
          expandLabel: (row: AbilityRow) => "Розклад: " + row.ability,
          canExpand: (row: AbilityRow) =>
            row.values.some((one) => one !== null),
          renderExpansion: (row: AbilityRow) => (
            <div className="w-[min(100vw-2rem,40rem)]">
              <RelationBreakdown
                label={row.ability + " · розклад по цілях"}
                rows={HEROES.map((hero, index) => ({
                  hero,
                  value: row.values[index],
                }))
                  .filter((one) => one.value !== null)
                  .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
                  .map((one) => ({
                    name: one.hero,
                    relation: "enemy" as const,
                    valueLabel: seconds(one.value ?? 0),
                    shareLabel:
                      Math.round(((one.value ?? 0) / row.total) * 100) + "%",
                    share: (one.value ?? 0) / row.total,
                  }))}
              />
            </div>
          ),
        }}
      />
    </div>
  ),
};

/** Nothing is an empty SENTENCE, never an empty grid. */
export const Empty: Story = {
  render: () => (
    <div className="w-[62rem]">
      <DataTable
        label="Здібності Spectre по ворожих героях"
        columns={columns()}
        rows={[]}
        rowKey={(row: AbilityRow) => row.key}
        empty="Spectre не наклала нічого на ворогів у цьому вікні"
        rule="rows"
      />
    </div>
  ),
};
