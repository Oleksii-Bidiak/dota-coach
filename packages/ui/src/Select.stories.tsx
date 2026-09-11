import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Select } from "./Select";

const HEROES = [
  { value: "69", label: "Doom" },
  { value: "25", label: "Lina" },
  { value: "22", label: "Zeus" },
  { value: "31", label: "Lich" },
  { value: "67", label: "Spectre" },
];

/** A choice out of a known set. Options are data; the label is the name. */
const meta = {
  title: "Forms/Select",
  component: Select,
  args: {
    label: "Лінза",
    options: HEROES,
    value: "69",
    onChange: () => {},
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { hint: "Сітка показує лише ефекти обраного героя" },
};

export const Disabled: Story = { args: { disabled: true } };

export const Live: Story = {
  render: function LiveStory() {
    const [hero, setHero] = useState("69");
    const name = HEROES.find((one) => one.value === hero)?.label ?? "";
    return (
      <div className="flex w-[24rem] flex-col gap-3">
        <Select
          label="Лінза"
          options={HEROES}
          value={hero}
          onChange={setHero}
        />
        <p className="text-copy-2xs text-dim">Обрано: {name}</p>
      </div>
    );
  },
};
