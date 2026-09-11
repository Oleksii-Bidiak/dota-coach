import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { IconButton } from "./IconButton";

const Chevron = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 4l4 4-4 4" />
  </svg>
);

const Grid = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="5" height="5" />
    <rect x="9" y="2" width="5" height="5" />
    <rect x="2" y="9" width="5" height="5" />
    <rect x="9" y="9" width="5" height="5" />
  </svg>
);

/**
 * An icon alone is not a control until it is named: `label` is required and
 * becomes the accessible name, never a title attribute standing in for one.
 */
const meta = {
  title: "Core/IconButton",
  component: IconButton,
  args: { icon: <Chevron />, label: "Розгорнути рядок" },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <IconButton icon={<Chevron />} label="Розгорнути" size="sm" />
      <IconButton icon={<Chevron />} label="Розгорнути" size="md" />
      <IconButton icon={<Chevron />} label="Розгорнути" size="lg" />
    </div>
  ),
};

export const Active: Story = {
  render: function ActiveStory() {
    const [grid, setGrid] = useState(true);
    return (
      <div className="flex items-center gap-3">
        <IconButton
          icon={<Grid />}
          label="Сітка"
          active={grid}
          onClick={() => setGrid(true)}
        />
        <IconButton
          icon={<Chevron />}
          label="Список"
          active={!grid}
          onClick={() => setGrid(false)}
        />
        <IconButton icon={<Grid />} label="Недоступно" disabled />
      </div>
    );
  },
};
