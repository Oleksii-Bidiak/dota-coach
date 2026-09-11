import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Radio } from "./Radio";

/** One of a set. `name` is what makes them a set at all. */
const meta = {
  title: "Forms/Radio",
  component: Radio,
  args: {
    label: "Він діяв",
    name: "direction",
    value: "as-caster",
    checked: true,
    onChange: () => {},
  },
} satisfies Meta<typeof Radio>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Checked: Story = {};

export const Unchecked: Story = { args: { checked: false } };

export const Group: Story = {
  render: function GroupStory() {
    const [direction, setDirection] = useState("as-caster");
    return (
      <fieldset className="flex max-w-[30rem] flex-col gap-3 border border-hairline p-4">
        <legend className="px-1 font-mono text-label-sm tracking-label-sm text-dim uppercase">
          Напрямок
        </legend>
        <Radio
          label="Він діяв"
          description="Що Doom наклав на інших"
          name="direction"
          value="as-caster"
          checked={direction === "as-caster"}
          onChange={setDirection}
        />
        <Radio
          label="На нього діяли"
          description="Що наклали на Doom"
          name="direction"
          value="as-bearer"
          checked={direction === "as-bearer"}
          onChange={setDirection}
        />
      </fieldset>
    );
  },
};
