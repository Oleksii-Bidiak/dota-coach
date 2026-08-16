import { Card } from "./Card";

export interface QuizChoice {
  id: string;
  label: string;
}

export interface QuizQuestionLabels {
  /** Announced when the chosen answer was the right one. */
  correct: string;
  /** Announced when it was not. */
  incorrect: string;
  /** Heading above the explanation. */
  explanation: string;
}

export interface QuizQuestionCardProps {
  /** Distinguishes this question's radio group from every other on the page. */
  name: string;
  stem: string;
  choices: readonly QuizChoice[];
  correctChoiceId: string;
  /** The latest answer, or absent while the question is unanswered. */
  selectedChoiceId?: string;
  explanation: string;
  /** All copy comes from the caller — this package holds no dictionary. */
  labels: QuizQuestionLabels;
  onSelect: (choiceId: string) => void;
}

/**
 * One multiple-choice question with its answer revealed in place (SPEC-0016
 * §B). Presentational and topic-agnostic on purpose: a match-drawn question
 * source (the SPEC-0021 ambition; its frames never actually used this card
 * and died with SPEC-0072) must be able to render through it, so nothing
 * here may assume static curriculum content.
 *
 * Radios in a fieldset rather than buttons: picking one of a set is exactly
 * what a radio group means, it is keyboard-navigable without any code of ours,
 * and it gives tests a real accessible name to select by.
 *
 * **The explanation shows after ANY answer, including a correct one.** In a
 * four-option question guessing is the common case, and a quiz that only
 * explains failures teaches the guesser nothing.
 *
 * Choices stay selectable after an answer — that is how a retry happens. There
 * is no score to protect: progress records "answered correctly at least once",
 * so re-answering can never make things worse.
 */
export function QuizQuestionCard({
  name,
  stem,
  choices,
  correctChoiceId,
  selectedChoiceId,
  explanation,
  labels,
  onSelect,
}: QuizQuestionCardProps) {
  const answered = selectedChoiceId !== undefined;
  const isCorrect = answered && selectedChoiceId === correctChoiceId;
  const tone = !answered ? "neutral" : isCorrect ? "positive" : "attention";

  return (
    <Card tone={tone} padding="md" className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium text-hi">{stem}</legend>
        {choices.map((choice) => (
          <label
            key={choice.id}
            className="flex cursor-pointer items-start gap-2 text-copy-sm text-body"
          >
            <input
              type="radio"
              name={name}
              value={choice.id}
              checked={selectedChoiceId === choice.id}
              onChange={() => onSelect(choice.id)}
              className="mt-1 accent-accent"
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </fieldset>

      {answered && (
        // Polite live region: the verdict is the point of pressing the option,
        // and a screen reader that stays silent here loses the whole exchange.
        <div role="status" aria-live="polite" className="flex flex-col gap-1">
          <p
            className={`text-copy-sm font-semibold ${
              isCorrect ? "text-positive" : "text-attention"
            }`}
          >
            {isCorrect ? labels.correct : labels.incorrect}
          </p>
          <p className="font-mono text-label tracking-label text-dim uppercase">
            {labels.explanation}
          </p>
          <p className="text-copy-sm text-body">{explanation}</p>
        </div>
      )}
    </Card>
  );
}
