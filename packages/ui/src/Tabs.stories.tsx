import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Badge } from "./Badge";
import { Tabs } from "./Tabs";

const VIEWS = [
  { value: "effects", label: "Ефекти" },
  { value: "damage", label: "Шкода" },
  { value: "healing", label: "Лікування" },
];

/**
 * Views on ONE match — never a sibling of the app's surfaces (SPEC-0060).
 * A new data layer earns a view; it does not earn a nav entry.
 */
const meta = {
  title: "Navigation/Tabs",
  component: Tabs,
  args: {
    label: "Вигляд матчу",
    items: VIEWS,
    value: "effects",
    onChange: () => {},
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithBadge: Story = {
  args: {
    items: [
      {
        value: "effects",
        label: "Ефекти",
        badge: <Badge tone="neutral">89</Badge>,
      },
      {
        value: "damage",
        label: "Шкода",
        badge: <Badge tone="neutral">30</Badge>,
      },
      { value: "healing", label: "Лікування" },
    ],
  },
};

export const Live: Story = {
  render: function LiveStory() {
    const [view, setView] = useState("effects");
    return (
      <div className="flex w-[34rem] flex-col gap-4">
        <Tabs
          label="Вигляд матчу"
          items={VIEWS}
          value={view}
          onChange={setView}
        />
        <p className="text-copy-sm text-body">
          {view === "effects" &&
            "89 рядків × 10 героїв, 386 клітинок несуть значення."}
          {view === "damage" && "30 760 подій, 5 678 з них герой → герой."}
          {view === "healing" && "Третій екземпляр тієї самої форми."}
        </p>
      </div>
    );
  },
};
