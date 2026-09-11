import type { Meta, StoryObj } from "@storybook/react-vite";

import { VerdictBand } from "./VerdictBand";

const CELLS = [
  {
    label: "Контроль накладено",
    value: "174.9 с",
    secondary: "1-й з 10",
    tone: "positive" as const,
  },
  {
    label: "Контроль отримано",
    value: "139.3 с",
    secondary: "1-й з 10",
    tone: "negative" as const,
  },
  {
    label: "Ульта",
    value: "77.6 с",
    secondary: "×12 · 5 цілей",
    tone: "attention" as const,
  },
  { label: "Тривалість", value: "46:21" },
];

/**
 * The top of a match report: the conclusion FIRST, in the serif this language
 * reserves for conclusions, and the numbers under it — never the other way
 * round. «dota plus — це післяматчева статистика, а у нас сервіс ai-коучинг».
 */
const meta = {
  title: "Report/VerdictBand",
  component: VerdictBand,
  args: {
    label: "Висновок по матчу",
    matchHeaderText: "Doom · позиція 3 · Пітьма · перемога · 46:21",
    headlineText:
      "Ти контролював найбільше в матчі — і витратив ульту не на того, хто бив.",
    narrative:
      "174.9 с типізованого контролю ставлять тебе першим із десяти. Але 41.0 с ульти пішли на Shadow Fiend, третього в їхній команді за шкодою по героях, тоді як Drow Ranger — перша, 63 224 — отримала 4.9 с за всю гру.",
    cells: CELLS,
    layout: "wide",
  },
} satisfies Meta<typeof VerdictBand>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Wide: Story = {};

export const Phone: Story = { args: { layout: "phone" } };

/** No headline — the band still opens with words, just fewer of them. */
export const WithoutHeadline: Story = { args: { headlineText: undefined } };
