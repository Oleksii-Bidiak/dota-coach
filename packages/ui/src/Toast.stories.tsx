import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "./Button";
import { Toast } from "./Toast";

/**
 * `onClose` and `closeLabel` travel together — the type refuses a dismiss
 * button with no name for it.
 */
const meta = {
  title: "Feedback/Toast",
  component: Toast,
  args: { message: "Реплей поставлено в чергу", label: "Черга" },
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex max-w-[34rem] flex-col gap-3">
      <Toast
        tone="positive"
        label="Готово"
        message="Матч 8978267656 розпарсено"
      />
      <Toast
        tone="attention"
        label="Бюджет"
        message="Лишилось 12 викликів на сьогодні"
      />
      <Toast tone="negative" label="Помилка" message="STRATZ відповів 503" />
      <Toast tone="neutral" message="Нічого не змінилось" />
    </div>
  ),
};

export const Dismissable: Story = {
  render: function DismissableStory() {
    const [shown, setShown] = useState(true);
    return shown ? (
      <Toast
        tone="positive"
        label="Готово"
        message="Звіт збережено"
        onClose={() => setShown(false)}
        closeLabel="Закрити повідомлення"
      />
    ) : (
      <Button onClick={() => setShown(true)}>Показати знову</Button>
    );
  },
};
