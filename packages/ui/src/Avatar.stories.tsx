import type { Meta, StoryObj } from "@storybook/react-vite";

import { Avatar } from "./Avatar";

/**
 * The face beside a name. `art` is the only radius this design language
 * permits (2px) — hero and item portraits, so they do not read as stickers.
 */
const meta = {
  title: "Core/Avatar",
  component: Avatar,
  args: { name: "Oleksii Bidiak" },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No `src` — the initials are the fallback, never a broken image. */
export const Initials: Story = {};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-end gap-3">
      <Avatar name="Doom" size="xs" />
      <Avatar name="Shadow Fiend" size="sm" />
      <Avatar name="Drow Ranger" size="md" />
      <Avatar name="Lion" size="lg" />
      <Avatar name="Rubick" size="xl" />
      <Avatar name="Tiny" size="hero" />
    </div>
  ),
};

/** Hero art: the one case that takes a radius. */
export const HeroArt: Story = {
  args: {
    name: "Doom",
    size: "lg",
    art: true,
    src: "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/doom_bringer.png",
  },
};
