import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Input } from "./Input";

/**
 * The label is a prop, never a placeholder standing in for one — a hint typed
 * into the label becomes the accessible NAME, which is how a field ends up
 * announced as its own help text.
 */
const meta = {
  title: "Forms/Input",
  component: Input,
  args: { label: "Steam ID", value: "", onChange: () => {} },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { placeholder: "1088267496" } };

export const Mono: Story = {
  args: { value: "8978267656", mono: true, label: "ID матчу" },
};

export const WithHint: Story = {
  args: { value: "1088267496", hint: "Steam32, як у профілі OpenDota" },
};

export const Tones: Story = {
  render: () => (
    <div className="flex w-[24rem] flex-col gap-4">
      <Input
        label="Прийнято"
        value="8978267656"
        onChange={() => {}}
        tone="positive"
        hint="Матч розпарсено"
        mono
      />
      <Input
        label="Перевір"
        value="897826765"
        onChange={() => {}}
        tone="attention"
        hint="Схоже, бракує цифри"
        mono
      />
      <Input
        label="Помилка"
        value="абв"
        onChange={() => {}}
        tone="negative"
        hint="ID матчу — це лише цифри"
      />
    </div>
  ),
};

export const Live: Story = {
  render: function LiveStory() {
    const [value, setValue] = useState("");
    return (
      <div className="w-[24rem]">
        <Input
          label="ID матчу"
          value={value}
          onChange={setValue}
          placeholder="8978267656"
          mono
          hint={value === "" ? "Порожньо" : value.length + " символів"}
        />
      </div>
    );
  },
};
