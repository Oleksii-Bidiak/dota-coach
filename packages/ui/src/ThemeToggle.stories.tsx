import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { ThemeToggle, type ThemeName } from "./ThemeToggle";

const LABELS = { group: "Тема", dark: "Темна", light: "Світла" };

/**
 * The light theme is PORTED, not switched on — nothing in the app writes the
 * attribute yet, so this control is where it can be looked at at all.
 */
const meta = {
  title: "Core/ThemeToggle",
  component: ThemeToggle,
  args: { value: "dark", onChange: () => {}, labels: LABELS },
} satisfies Meta<typeof ThemeToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Dark: Story = {};

export const Light: Story = { args: { value: "light" } };

/** Wired to its own state, and to the surface whose tokens it re-points. */
export const Live: Story = {
  render: function LiveStory() {
    const [theme, setTheme] = useState<ThemeName>("dark");
    return (
      <div
        data-theme={theme === "light" ? "light" : undefined}
        className="dc-grain flex flex-col gap-4 border border-hairline p-5"
      >
        <ThemeToggle value={theme} onChange={setTheme} labels={LABELS} />
        <p className="text-copy-sm text-body">
          Паритет строгий: рухаються тільки матеріал і контраст.
        </p>
      </div>
    );
  },
};
