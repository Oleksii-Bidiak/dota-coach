import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Textarea } from "./Textarea";

/** Many lines. The counter is opt-in, and honest about the limit it counts to. */
const meta = {
  title: "Forms/Textarea",
  component: Textarea,
  args: {
    label: "Що ти хотів зробити в цьому файті?",
    value: "",
    onChange: () => {},
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { placeholder: "Опиши план, а не результат" },
};

export const Filled: Story = {
  args: {
    value:
      "Хотів зайти з ульти на Drow, але вона стояла за спинами і я витратив кулдаун на SF.",
    rows: 4,
  },
};

export const WithCounter: Story = {
  render: function CounterStory() {
    const [value, setValue] = useState("Ульта пішла не в ту ціль.");
    return (
      <div className="w-[30rem]">
        <Textarea
          label="Нотатка до епізоду"
          value={value}
          onChange={setValue}
          rows={4}
          maxLength={280}
          counter
          hint="Ця нотатка лягає в звіт поруч із таймкодом"
        />
      </div>
    );
  },
};

export const Tones: Story = {
  render: () => (
    <div className="flex w-[30rem] flex-col gap-4">
      <Textarea
        label="Прийнято"
        value="Записано"
        onChange={() => {}}
        tone="positive"
        rows={2}
      />
      <Textarea
        label="Задовго"
        value="…"
        onChange={() => {}}
        tone="attention"
        rows={2}
        hint="Більше за 280"
      />
      <Textarea
        label="Порожньо"
        value=""
        onChange={() => {}}
        tone="negative"
        rows={2}
        hint="Нотатка не може бути порожньою"
      />
    </div>
  ),
};
