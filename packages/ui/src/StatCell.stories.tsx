import type { Meta, StoryObj } from "@storybook/react-vite";

import { StatCell } from "./StatCell";

/** One number, with its name above it and its context below. */
const meta = {
  title: "Core/StatCell",
  component: StatCell,
  args: {
    label: "Контроль накладено",
    value: "174.9 с",
    secondary: "1-й з 10 · ×70",
  },
} satisfies Meta<typeof StatCell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <StatCell
        label="Контроль накладено"
        value="174.9 с"
        secondary="1-й з 10"
        tone="positive"
      />
      <StatCell
        label="Контроль отримано"
        value="139.3 с"
        secondary="1-й з 10"
        tone="negative"
      />
      <StatCell
        label="Ульта"
        value="77.6 с"
        secondary="×12 · 5 цілей"
        tone="attention"
      />
      <StatCell
        label="Тривалість"
        value="46:21"
        secondary="8978267656"
        tone="neutral"
      />
    </div>
  ),
};
