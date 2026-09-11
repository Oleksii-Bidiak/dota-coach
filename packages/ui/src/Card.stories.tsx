import type { Meta, StoryObj } from "@storybook/react-vite";

import { Card } from "./Card";

/** The panel surface. Tone tints border and fill for the report's severities. */
const meta = {
  title: "Core/Card",
  component: Card,
  args: {
    children: "Ти помер 3 рази до 10:00, і двічі — у власному лісі.",
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex max-w-[36rem] flex-col gap-3">
      <Card tone="neutral">Фарм на рівні брекета: 48 крипів на 10:00.</Card>
      <Card tone="positive">
        Doom — 1-й з 10 за типізованим контролем: 174.9 с за 70 накладань.
      </Card>
      <Card tone="attention">
        Ульта пішла на третього за шкодою, а не на першого.
      </Card>
      <Card tone="negative">Смерть на 8:41 — без ТП і без відкоту Devour.</Card>
    </div>
  ),
};

/** `padding="md"` is for a card that holds a block, not a line. */
export const Padding: Story = {
  render: () => (
    <div className="flex max-w-[36rem] flex-col gap-3">
      <Card padding="sm">padding=&quot;sm&quot; — щільний рядок</Card>
      <Card padding="md">
        padding=&quot;md&quot; — блок із власним диханням
      </Card>
    </div>
  ),
};
