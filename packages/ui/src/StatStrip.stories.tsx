import type { Meta, StoryObj } from "@storybook/react-vite";

import { StatStrip } from "./StatStrip";

const CELLS = [
  {
    label: "Контроль накладено",
    value: "174.9 с",
    secondary: "1-й з 10 · ×70",
    tone: "positive" as const,
  },
  {
    label: "Контроль отримано",
    value: "139.3 с",
    secondary: "1-й з 10 · ×96",
    tone: "negative" as const,
  },
  {
    label: "Ульта",
    value: "77.6 с",
    secondary: "×12 · 5 цілей",
    tone: "attention" as const,
  },
  { label: "Тривалість", value: "46:21", secondary: "8978267656" },
];

/**
 * A row of figures whose layout is a NAMED parameter, never a viewport this
 * package read for itself — `packages/ui` has no platform APIs, so the app
 * measures once and hands the answer down.
 */
const meta = {
  title: "Data/StatStrip",
  component: StatStrip,
  args: { cells: CELLS, layout: "wide" },
} satisfies Meta<typeof StatStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Wide: Story = {};

export const Phone: Story = {
  args: { layout: "phone" },
  parameters: { viewport: { defaultViewport: "mobile1" } },
};
