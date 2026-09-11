import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { QuizQuestionCard } from "./QuizQuestionCard";

const LABELS = {
  correct: "Правильно",
  incorrect: "Неправильно",
  explanation: "Чому",
};

const CHOICES = [
  { id: "sf", label: "Shadow Fiend — він найближче і його легше зловити" },
  { id: "drow", label: "Drow Ranger — вона перша в них за шкодою по героях" },
  { id: "tiny", label: "Tiny — у нього найбільше здоров'я" },
];

/**
 * A question between matches, never during one. Written and answered
 * post-match, which is the only place this product teaches at all.
 */
const meta = {
  title: "Dota/QuizQuestionCard",
  component: QuizQuestionCard,
  args: {
    name: "ult-target",
    stem: "Doom має ульту й один кулдаун до кінця файту. На кого вона має піти?",
    choices: CHOICES,
    correctChoiceId: "drow",
    explanation:
      "Drow Ranger — 63 224 шкоди по героях, найбільше в їхній команді. Shadow Fiend третій з 41 547. Ульта, витрачена на третього, лишає першого стріляти всі 41 секунду.",
    labels: LABELS,
    onSelect: () => {},
  },
} satisfies Meta<typeof QuizQuestionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unanswered: Story = {};

export const Correct: Story = { args: { selectedChoiceId: "drow" } };

export const Incorrect: Story = { args: { selectedChoiceId: "sf" } };

export const Live: Story = {
  render: function LiveStory() {
    const [choice, setChoice] = useState<string | undefined>(undefined);
    return (
      <div className="w-[40rem]">
        <QuizQuestionCard
          name="ult-target-live"
          stem="Doom має ульту й один кулдаун до кінця файту. На кого вона має піти?"
          choices={CHOICES}
          correctChoiceId="drow"
          selectedChoiceId={choice}
          explanation="Drow Ranger — 63 224 шкоди по героях, найбільше в їхній команді."
          labels={LABELS}
          onSelect={setChoice}
        />
      </div>
    );
  },
};
