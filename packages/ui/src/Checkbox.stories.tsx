import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Checkbox } from "./Checkbox";

/** The box and its label are one control — the whole label is the hit area. */
const meta = {
  title: "Forms/Checkbox",
  component: Checkbox,
  args: { label: "Показувати секунди", checked: false, onChange: () => {} },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {};

export const Checked: Story = { args: { checked: true } };

export const Disabled: Story = { args: { checked: true, disabled: true } };

/** A description carries the consequence, not a restatement of the label. */
export const WithDescription: Story = {
  render: function WithDescriptionStory() {
    const [typed, setTyped] = useState(true);
    const [auras, setAuras] = useState(false);
    return (
      <div className="flex max-w-[30rem] flex-col gap-4">
        <Checkbox
          label="Рахувати лише типізований контроль"
          description="Прапорці stun / silence / motion самої Valve. Без них рейтинг міряє чужі аури."
          checked={typed}
          onChange={setTyped}
        />
        <Checkbox
          label="Показувати аури"
          description="29 рядків зі 145 несуть disableKind; решта — це аури й предмети."
          checked={auras}
          onChange={setAuras}
        />
      </div>
    );
  },
};
