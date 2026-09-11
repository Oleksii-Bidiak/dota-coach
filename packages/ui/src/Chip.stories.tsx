import type { Meta, StoryObj } from "@storybook/react-vite";

import { Chip } from "./Chip";

/** A mono label that states a verdict in one word. Tone is required. */
const meta = {
  title: "Core/Chip",
  component: Chip,
  args: { children: "Перемога", tone: "positive" },
} satisfies Meta<typeof Chip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Positive: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Chip tone="positive">Перемога</Chip>
      <Chip tone="negative">Поразка</Chip>
      <Chip tone="attention">Ранг не визначено</Chip>
      <Chip tone="neutral">Позиція 3</Chip>
    </div>
  ),
};
