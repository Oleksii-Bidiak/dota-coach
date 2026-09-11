import type { Meta, StoryObj } from "@storybook/react-vite";

import { Link } from "./Link";

/** `inline` sits inside a sentence; `quiet` is a link that is not the point. */
const meta = {
  title: "Core/Link",
  component: Link,
  args: { children: "звіт по матчу", href: "#/match/8978267656/effects" },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inline: Story = {
  render: () => (
    <p className="max-w-[46ch] text-copy-sm text-body">
      Той самий епізод розібрано у{" "}
      <Link href="#/match/8978267656/effects">звіті по матчу</Link>, з
      таймкодами й розкладом по цілях.
    </p>
  ),
};

export const Quiet: Story = {
  args: { variant: "quiet", children: "Усі матчі" },
};

/** External links say so — the reader knows before the click, not after. */
export const External: Story = {
  args: {
    external: true,
    href: "https://www.opendota.com/matches/8978267656",
    children: "OpenDota",
  },
};
