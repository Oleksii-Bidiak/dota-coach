import type { Meta, StoryObj } from "@storybook/react-vite";

import { StickyBand } from "./StickyBand";
import { Tabs } from "./Tabs";

/**
 * Keeps the match controls in view while the tables scroll (07.1-06.7). It
 * measures nothing — `position: sticky` is not a viewport read, which is what
 * lets it live in this package at all.
 */
const meta = {
  title: "Core/StickyBand",
  component: StickyBand,
  args: {
    children: <span className="text-copy-sm text-body">Смуга керування</span>,
  },
} satisfies Meta<typeof StickyBand>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { className: "px-4 py-3" } };

/** Scroll the frame: the band stays, the rows go past under it. */
export const OverScrollingContent: Story = {
  render: () => (
    <div className="h-[22rem] overflow-y-auto border border-hairline">
      <StickyBand className="px-4 py-3">
        <Tabs
          label="Вигляд матчу"
          items={[
            { value: "effects", label: "Ефекти" },
            { value: "damage", label: "Шкода" },
            { value: "healing", label: "Лікування" },
          ]}
          value="effects"
          onChange={() => {}}
        />
      </StickyBand>
      <div className="flex flex-col gap-2 p-4">
        {Array.from({ length: 18 }, (_, index) => (
          <p key={index} className="font-mono text-copy-2xs text-dim">
            Infernal Blade · {(90.3 - index).toFixed(1)} с
          </p>
        ))}
      </div>
    </div>
  ),
};
