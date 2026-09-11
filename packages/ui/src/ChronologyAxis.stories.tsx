import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { ChronologyAxis } from "./ChronologyAxis";

const MOMENTS = [
  {
    key: "lane",
    seconds: 0,
    clock: "0:00",
    endClock: "10:00",
    tone: "neutral" as const,
    level: "supporting" as const,
    title: "Лайн",
    detail: "48 крипів на 10:00 — рівень брекета",
  },
  {
    key: "first-doom",
    seconds: 742,
    clock: "12:22",
    tone: "positive" as const,
    level: "headline" as const,
    title: "Перша ульта в файті",
    detail: "20.3 с на Tiny, файт виграно 3-0",
    side: "ours" as const,
  },
  {
    key: "death",
    seconds: 1021,
    clock: "17:01",
    tone: "negative" as const,
    level: "headline" as const,
    title: "Смерть без ТП",
    detail: "ТП у слоті, кулдаун 0",
    side: "theirs" as const,
  },
  {
    key: "ult-sf",
    seconds: 1544,
    clock: "25:44",
    tone: "attention" as const,
    level: "supporting" as const,
    title: "Ульта на Shadow Fiend",
    detail: "41.0 с сумарно за 4 застосування",
    side: "ours" as const,
  },
];

/** The match, along one line: what happened, when, and to whom it belonged. */
const meta = {
  title: "Report/ChronologyAxis",
  component: ChronologyAxis,
  args: { label: "Хронологія матчу", moments: MOMENTS },
} satisfies Meta<typeof ChronologyAxis>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Mirrored: Story = { args: { mirrored: true } };

/** A gap the axis states rather than silently compresses. */
export const WithGap: Story = { args: { gapAfterSeconds: 300 } };

export const Selectable: Story = {
  render: function SelectableStory() {
    const [key, setKey] = useState("first-doom");
    return (
      <div className="flex flex-col gap-4">
        <ChronologyAxis
          label="Хронологія матчу"
          moments={MOMENTS}
          selectedKey={key}
          onSelect={setKey}
        />
        <p className="font-mono text-copy-2xs text-dim">обрано: {key}</p>
      </div>
    );
  },
};
