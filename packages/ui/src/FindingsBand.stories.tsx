import type { Meta, StoryObj } from "@storybook/react-vite";

import { FindingsBand } from "./FindingsBand";
import { InsightCard } from "./InsightCard";

const LABELS = {
  severity: "Важливість",
  why: "Чому",
  action: "Що змінити",
  noMechanism: "Механізм не встановлено",
};

/**
 * The band around a report's findings — and, when there are none, the band
 * that SAYS there are none. An empty band is a sentence, never a blank strip.
 */
const meta = {
  title: "Report/FindingsBand",
  component: FindingsBand,
  args: {
    label: "Знахідки",
    isEmpty: false,
    emptyText: "У цьому матчі детектори не спрацювали жодного разу.",
    children: (
      <div className="flex flex-col gap-3">
        <InsightCard
          title="Ульта пішла на третього за шкодою"
          evidence="41.0 с ×4 на Shadow Fiend проти 4.9 с ×1 на Drow Ranger"
          tone="attention"
          compact
          labels={LABELS}
        />
        <InsightCard
          title="Контроль накладено найбільше в матчі"
          evidence="174.9 с за 70 накладань — 1-й з 10"
          tone="positive"
          compact
          labels={LABELS}
        />
      </div>
    ),
  },
} satisfies Meta<typeof FindingsBand>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithFindings: Story = {};

export const Empty: Story = { args: { isEmpty: true, children: undefined } };

/**
 * `compact` tightens the gap BETWEEN findings, so it can only be seen when the
 * band holds more than one child — a single wrapper element has no gap to
 * tighten, and the story then renders identically to the default (measured
 * 2026-09-10: byte-identical shots). The cards are passed as siblings here for
 * that reason.
 */
export const Compact: Story = {
  args: {
    compact: true,
    children: (
      <>
        <InsightCard
          title="Ульта пішла на третього за шкодою"
          evidence="41.0 с ×4 на Shadow Fiend проти 4.9 с ×1 на Drow Ranger"
          tone="attention"
          compact
          labels={LABELS}
        />
        <InsightCard
          title="Контроль накладено найбільше в матчі"
          evidence="174.9 с за 70 накладань — 1-й з 10"
          tone="positive"
          compact
          labels={LABELS}
        />
        <InsightCard
          title="Смерть без ТП на 8:41"
          evidence="ТП у слоті, кулдаун 0, не використано"
          tone="negative"
          compact
          labels={LABELS}
        />
      </>
    ),
  },
};
