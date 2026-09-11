import type { Meta, StoryObj } from "@storybook/react-vite";

import { Badge } from "./Badge";
import { NavItem } from "./NavItem";

/** One entry in a surface row. `active` is the surface you are on. */
const meta = {
  title: "Navigation/NavItem",
  component: NavItem,
  args: { label: "Вхід і матчі", href: "#/matches" },
} satisfies Meta<typeof NavItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Active: Story = { args: { active: true } };

export const SurfaceRow: Story = {
  render: () => (
    <nav aria-label="Поверхні" className="flex flex-wrap items-center gap-1">
      <NavItem label="Вхід і матчі" href="#/matches" active />
      <NavItem label="Прогрес і фокус" href="#/progress" />
      <NavItem
        label="Підписка"
        href="#/billing"
        badge={<Badge tone="attention">1</Badge>}
      />
    </nav>
  ),
};
