import type { Meta, StoryObj } from "@storybook/react-vite";

import { RelationBreakdown } from "./RelationBreakdown";

/**
 * What one ability did, target by target — the SAME arithmetic behind a
 * desktop row's disclosure and a phone card, so a reader who learns one
 * learns the other.
 */
const meta = {
  title: "Data/RelationBreakdown",
  component: RelationBreakdown,
  args: {
    label: "Doom · розклад по цілях",
    rows: [
      {
        name: "Shadow Fiend",
        relation: "enemy",
        valueLabel: "41.0 с",
        shareLabel: "53%",
        share: 1,
      },
      {
        name: "Tiny",
        relation: "enemy",
        valueLabel: "20.3 с",
        shareLabel: "26%",
        share: 0.5,
      },
      {
        name: "Rubick",
        relation: "enemy",
        valueLabel: "9.3 с",
        shareLabel: "12%",
        share: 0.23,
      },
      {
        name: "Drow Ranger",
        relation: "enemy",
        valueLabel: "4.9 с",
        shareLabel: "6%",
        share: 0.12,
      },
      {
        name: "Lion",
        relation: "enemy",
        valueLabel: "2.2 с",
        shareLabel: "3%",
        share: 0.05,
      },
    ],
  },
} satisfies Meta<typeof RelationBreakdown>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ByTarget: Story = {};

/** The phone drops the percentage: the bar already IS the percentage. */
export const WithoutShare: Story = { args: { showShare: false } };

/** One row can hold effects of more than one relation — the colour says which. */
export const MixedRelations: Story = {
  args: {
    label: "Drum of Endurance · розклад по цілях",
    rows: [
      {
        name: "Doom",
        relation: "self",
        valueLabel: "1 525.4 с",
        shareLabel: "54%",
        share: 1,
      },
      {
        name: "Lina",
        relation: "ally",
        valueLabel: "472.5 с",
        shareLabel: "17%",
        share: 0.31,
      },
      {
        name: "Lich",
        relation: "ally",
        valueLabel: "323.4 с",
        shareLabel: "11%",
        share: 0.21,
      },
      {
        name: "Zeus",
        relation: "ally",
        valueLabel: "294.7 с",
        shareLabel: "10%",
        share: 0.19,
      },
      {
        name: "Spectre",
        relation: "ally",
        valueLabel: "103.5 с",
        shareLabel: "4%",
        share: 0.07,
      },
    ],
  },
};

/**
 * The wide layout (07.1-06.7): a real table when there is room for one.
 * Column headings are props — this package holds no dictionary.
 */
export const WideTable: Story = {
  args: {
    layout: "wide",
    columnLabels: {
      target: "Ціль",
      value: "Секунд",
      count: "Разів",
      share: "Частка",
    },
    rows: [
      {
        name: "Shadow Fiend",
        relation: "enemy",
        valueLabel: "41.0",
        countLabel: "4",
        shareLabel: "53%",
        share: 1,
      },
      {
        name: "Tiny",
        relation: "enemy",
        valueLabel: "20.3",
        countLabel: "4",
        shareLabel: "26%",
        share: 0.5,
      },
      {
        name: "Rubick",
        relation: "enemy",
        valueLabel: "9.3",
        countLabel: "2",
        shareLabel: "12%",
        share: 0.23,
      },
      {
        name: "Drow Ranger",
        relation: "enemy",
        valueLabel: "4.9",
        countLabel: "1",
        shareLabel: "6%",
        share: 0.12,
      },
      {
        name: "Lion",
        relation: "enemy",
        valueLabel: "2.2",
        countLabel: "1",
        shareLabel: "3%",
        share: 0.05,
      },
    ],
  },
};

/** No row carries a count ⇒ the «разів» column is absent, not blank. */
export const WideWithoutCounts: Story = {
  args: {
    layout: "wide",
    columnLabels: { target: "Ціль", value: "Секунд", share: "Частка" },
  },
};
