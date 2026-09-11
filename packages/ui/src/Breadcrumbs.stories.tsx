import type { Meta, StoryObj } from "@storybook/react-vite";

import { Breadcrumbs } from "./Breadcrumbs";

/** The last crumb is where you already are, so it carries no href. */
const meta = {
  title: "Navigation/Breadcrumbs",
  component: Breadcrumbs,
  args: {
    label: "Шлях",
    items: [
      { label: "Вхід і матчі", href: "#/matches" },
      { label: "8978267656", href: "#/match/8978267656" },
      { label: "Ефекти" },
    ],
  },
} satisfies Meta<typeof Breadcrumbs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TwoLevels: Story = {
  args: {
    items: [
      { label: "Прогрес і фокус", href: "#/progress" },
      { label: "Фарм" },
    ],
  },
};
