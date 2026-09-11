import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Pagination } from "./Pagination";

const LABELS = {
  nav: "Сторінки матчів",
  previous: "Попередня",
  next: "Наступна",
  page: (page: number) => "Сторінка " + page,
};

/** The window around the current page is computed, never a wall of numbers. */
const meta = {
  title: "Navigation/Pagination",
  component: Pagination,
  args: { page: 1, total: 9, onChange: () => {}, labels: LABELS },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FirstPage: Story = {};

export const Middle: Story = { args: { page: 5, total: 9 } };

export const LastPage: Story = { args: { page: 9, total: 9 } };

export const SinglePage: Story = { args: { page: 1, total: 1 } };

export const Live: Story = {
  render: function LiveStory() {
    const [page, setPage] = useState(4);
    return (
      <div className="flex flex-col items-start gap-3">
        <Pagination page={page} total={12} onChange={setPage} labels={LABELS} />
        <p className="font-mono text-copy-2xs text-dim">сторінка {page} з 12</p>
      </div>
    );
  },
};
