import type { Meta, StoryObj } from "@storybook/react-vite";

import { RelationValue } from "./RelationValue";

/**
 * One matrix cell. The relation is STRUCTURAL — who applied it versus who
 * bore it — and it is stated in words as well as in colour, so nothing
 * depends on seeing red against green (D-05).
 */
const meta = {
  title: "Data/RelationValue",
  component: RelationValue,
  args: {
    relation: "enemy",
    valueLabel: "41.0",
    relationLabel: "наклав на ворога",
    unitLabel: "секунд",
  },
} satisfies Meta<typeof RelationValue>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Enemy: Story = {};

export const Relations: Story = {
  render: () => (
    <div className="flex items-start gap-8">
      <RelationValue
        relation="self"
        valueLabel="1 980.0"
        relationLabel="на себе"
        unitLabel="секунд"
      />
      <RelationValue
        relation="ally"
        valueLabel="472.5"
        relationLabel="на свого"
        unitLabel="секунд"
      />
      <RelationValue
        relation="enemy"
        valueLabel="41.0"
        relationLabel="на ворога"
        unitLabel="секунд"
      />
    </div>
  ),
};

/** With a share, the cell grows a hairline bar under the figure. */
export const WithShare: Story = {
  render: () => (
    <div className="flex items-start gap-8">
      <RelationValue
        relation="enemy"
        valueLabel="41.0"
        relationLabel="на ворога"
        unitLabel="секунд"
        share={1}
      />
      <RelationValue
        relation="enemy"
        valueLabel="20.3"
        relationLabel="на ворога"
        unitLabel="секунд"
        share={0.5}
      />
      <RelationValue
        relation="enemy"
        valueLabel="4.9"
        relationLabel="на ворога"
        unitLabel="секунд"
        share={0.12}
      />
    </div>
  ),
};
