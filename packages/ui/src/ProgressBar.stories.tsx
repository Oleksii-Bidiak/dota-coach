import type { Meta, StoryObj } from "@storybook/react-vite";

import { ProgressBar } from "./ProgressBar";

/**
 * A share, always named. `label` is the accessible name; `valueLabel` is what
 * a reader sees, so a percentage never has to be inferred from a width.
 */
const meta = {
  title: "Core/ProgressBar",
  component: ProgressBar,
  args: { value: 53, label: "Частка ульти на Shadow Fiend", valueLabel: "53%" },
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex w-[28rem] flex-col gap-4">
      <ProgressBar
        value={80}
        label="Покриття сітки"
        valueLabel="80%"
        tone="accent"
      />
      <ProgressBar
        value={62}
        label="Фарм проти брекета"
        valueLabel="62%"
        tone="positive"
      />
      <ProgressBar
        value={36}
        label="Заповненість блоку своїх"
        valueLabel="36%"
        tone="attention"
      />
      <ProgressBar
        value={14}
        label="Смерті без ТП"
        valueLabel="14%"
        tone="negative"
      />
      <ProgressBar
        value={45}
        label="Нейтрально"
        valueLabel="45%"
        tone="neutral"
      />
    </div>
  ),
};

/** A max other than 100 — seconds inside a window, not a percentage. */
export const ScaledMax: Story = {
  args: {
    value: 77.6,
    max: 311,
    label: "Ульта від усього контролю",
    valueLabel: "77.6 з 311 с",
  },
};
