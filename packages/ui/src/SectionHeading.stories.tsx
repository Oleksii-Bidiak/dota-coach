import type { Meta, StoryObj } from "@storybook/react-vite";

import { SectionHeading } from "./SectionHeading";

/** Two levels, and no third: a screen that needs one is two screens. */
const meta = {
  title: "Core/SectionHeading",
  component: SectionHeading,
  args: { children: "Ефекти" },
} satisfies Meta<typeof SectionHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Section: Story = {};

export const Both: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <SectionHeading>Ефекти</SectionHeading>
      <SectionHeading level="sub">Наклав на ворогів</SectionHeading>
    </div>
  ),
};
