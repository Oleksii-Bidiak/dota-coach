import type { Meta, StoryObj } from "@storybook/react-vite";

import { Badge } from "./Badge";

/** A count or a short mark, in the tone of what it counts. */
const meta = {
  title: "Core/Badge",
  component: Badge,
  args: { children: "3" },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Badge tone="neutral">12</Badge>
      <Badge tone="positive">+4</Badge>
      <Badge tone="attention">2</Badge>
      <Badge tone="negative">7</Badge>
    </div>
  ),
};
