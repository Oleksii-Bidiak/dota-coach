import type { Meta, StoryObj } from "@storybook/react-vite";

import { InsightCard } from "./InsightCard";

const LABELS = {
  severity: "Важливість",
  why: "Чому",
  action: "Що змінити",
  noMechanism: "Механізм не встановлено — це спостереження, не порада",
};

/**
 * «Урок або мовчання» made visible: a card WITH a `lesson` is a prescription
 * and must carry both halves — why it happened and what exactly to change.
 * A card without one says so in the reader's own words instead of pretending.
 */
const meta = {
  title: "Report/InsightCard",
  component: InsightCard,
  args: {
    title: "Ульта пішла на третього за шкодою",
    evidence:
      "41.0 с ×4 на Shadow Fiend (41 547 шкоди) проти 4.9 с ×1 на Drow Ranger (63 224)",
    tone: "attention",
    phase: "Мідгейм",
    metricLine: "12 застосувань · 77.6 с",
    labels: LABELS,
  },
} satisfies Meta<typeof InsightCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An OBSERVATION: the numbers are real, the mechanism is not established. */
export const Observation: Story = {};

/** A COACHING card: mechanism and change, both present. */
export const Coaching: Story = {
  args: {
    tone: "negative",
    lesson: {
      why: "Ульта знімається з кулдауну на 12 с раніше, ніж Drow встигає підійти на дистанцію — вона стріляє з 625 і тримається за спинами.",
      action:
        "Тримати ульту до моменту, коли Drow вже стріляє: перший постріл по твоїй команді — це і є тригер.",
    },
  },
};

export const Tones: Story = {
  render: () => (
    <div className="flex max-w-[46rem] flex-col gap-3">
      <InsightCard
        title="Контроль накладено найбільше в матчі"
        evidence="174.9 с за 70 накладань — 1-й з 10"
        tone="positive"
        labels={LABELS}
      />
      <InsightCard
        title="Devour дає 1 980 с самобафів"
        evidence="5 586 с на себе проти 311 с на ворогів"
        tone="neutral"
        labels={LABELS}
      />
      <InsightCard
        title="Смерть без ТП на 8:41"
        evidence="ТП у слоті, кулдаун 0, не використано"
        tone="negative"
        labels={LABELS}
      />
    </div>
  ),
};

/** `compact` is the list form — the same card inside a band of many. */
export const Compact: Story = { args: { compact: true } };
