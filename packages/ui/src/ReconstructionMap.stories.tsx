import type { Meta, StoryObj } from "@storybook/react-vite";

import { ReconstructionMap } from "./ReconstructionMap";

/**
 * One frame of an episode, on a drawn map — no Valve assets: the team halves,
 * the river and the region silhouette come from theme tokens.
 *
 * Positions arrive normalized 0..1 in DOTA orientation (y grows northward);
 * the flip into SVG space lives in `toSvgPoint` and nowhere else.
 *
 * Post-match only. This is a replay being read back, never a live position.
 */
const meta = {
  title: "Dota/ReconstructionMap",
  component: ReconstructionMap,
  args: {
    label: "Файт на 25:44 — позиції на момент першої ульти",
    dots: [
      { id: "doom", label: "Doom (ти)", side: "self", x: 0.44, y: 0.38 },
      { id: "lina", label: "Lina", side: "ally", x: 0.4, y: 0.34 },
      { id: "lich", label: "Lich", side: "ally", x: 0.37, y: 0.31 },
      { id: "sf", label: "Shadow Fiend", side: "enemy", x: 0.5, y: 0.43 },
      { id: "tiny", label: "Tiny", side: "enemy", x: 0.54, y: 0.46 },
      {
        id: "drow",
        label: "Drow Ranger",
        side: "enemy",
        x: 0.66,
        y: 0.58,
        faded: true,
      },
    ],
  },
} satisfies Meta<typeof ReconstructionMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Fight: Story = {};

/** `faded` means the stream has no further sample; `dead` means dead. */
export const States: Story = {
  args: {
    label: "Після файту — двоє мертвих, за одним стріму немає",
    dots: [
      { id: "doom", label: "Doom (ти)", side: "self", x: 0.44, y: 0.38 },
      { id: "lina", label: "Lina", side: "ally", x: 0.4, y: 0.34, dead: true },
      {
        id: "sf",
        label: "Shadow Fiend",
        side: "enemy",
        x: 0.5,
        y: 0.43,
        dead: true,
      },
      {
        id: "drow",
        label: "Drow Ranger",
        side: "enemy",
        x: 0.66,
        y: 0.58,
        faded: true,
      },
    ],
  },
};

/**
 * A named region drawn behind the dots. The name is a KEY, not a caption:
 * REGION_FILL maps radiant_base / radiant_jungle / dire_base / dire_jungle /
 * top / mid / bottom, and anything else falls through to fill-transparent —
 * which draws a silhouette nobody can see.
 */
export const WithRegion: Story = {
  args: {
    regions: [
      {
        region: "dire_jungle",
        points: [
          { x: 0.44, y: 0.5 },
          { x: 0.56, y: 0.56 },
          { x: 0.6, y: 0.48 },
          { x: 0.48, y: 0.42 },
        ],
      },
    ],
  },
};
