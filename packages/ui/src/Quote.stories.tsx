import type { Meta, StoryObj } from "@storybook/react-vite";

import { Quote } from "./Quote";

/** Words that are not ours, in the serif the language reserves for them. */
const meta = {
  title: "Core/Quote",
  component: Quote,
  args: {
    children:
      "Витягати із ігор максимум знань — що зроблено правильно, що неправильно, що можна було б зробити і які були б наслідки.",
    cite: "фаундер, 2026-08-21",
  },
} satisfies Meta<typeof Quote>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithCitation: Story = {};

export const Bare: Story = {
  args: { cite: undefined, children: "Урок або мовчання." },
};
