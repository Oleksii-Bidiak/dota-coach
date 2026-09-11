import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Switch } from "./Switch";

/** A setting that takes effect at once — never a form field awaiting submit. */
const meta = {
  title: "Forms/Switch",
  component: Switch,
  args: {
    label: "Тривалість замість кількості",
    checked: true,
    onChange: () => {},
  },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const On: Story = {};

export const Off: Story = { args: { checked: false } };

export const Disabled: Story = { args: { checked: false, disabled: true } };

export const Live: Story = {
  render: function LiveStory() {
    const [on, setOn] = useState(false);
    return (
      <div className="flex flex-col gap-3">
        <Switch
          label="Показувати порожні клітинки"
          checked={on}
          onChange={setOn}
        />
        <p className="text-copy-2xs text-dim">
          {on ? "386 із 890 клітинок несуть значення" : "Порожні приховано"}
        </p>
      </div>
    );
  },
};
