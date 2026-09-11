import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { HeroSelectRail } from "./HeroSelectRail";

const ENTRIES = [
  { heroId: 69, name: "Doom", isRadiant: false },
  { heroId: 25, name: "Lina", isRadiant: false },
  { heroId: 22, name: "Zeus", isRadiant: false },
  { heroId: 31, name: "Lich", isRadiant: false },
  { heroId: 67, name: "Spectre", isRadiant: false },
  { heroId: 6, name: "Drow Ranger", isRadiant: true },
  { heroId: 26, name: "Lion", isRadiant: true },
  { heroId: 11, name: "Shadow Fiend", isRadiant: true },
  { heroId: 19, name: "Tiny", isRadiant: true },
  { heroId: 86, name: "Rubick", isRadiant: true },
];

/**
 * The lens over a match: whose effects the grid is showing. Both teams are
 * always present — a rail that hides the enemy answers half the question.
 */
const meta = {
  title: "Dota/HeroSelectRail",
  component: HeroSelectRail,
  args: {
    name: "hero-lens",
    label: "Лінза по герою",
    radiantHeading: "Світло",
    direHeading: "Пітьма",
    entries: ENTRIES,
    selectedHeroId: 69,
    onSelect: () => {},
  },
} satisfies Meta<typeof HeroSelectRail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Column: Story = {};

export const Row: Story = { args: { orientation: "row" } };

export const Live: Story = {
  render: function LiveStory() {
    const [heroId, setHeroId] = useState(69);
    const hero = ENTRIES.find((one) => one.heroId === heroId);
    return (
      <div className="flex flex-col gap-4">
        <HeroSelectRail
          name="hero-lens-live"
          label="Лінза по герою"
          radiantHeading="Світло"
          direHeading="Пітьма"
          entries={ENTRIES}
          selectedHeroId={heroId}
          onSelect={setHeroId}
          orientation="row"
        />
        <p className="text-copy-sm text-body">
          Сітка показує ефекти: <span className="text-hi">{hero?.name}</span>
        </p>
      </div>
    );
  },
};
