import {
  CURRICULUM_TOPICS,
  findCurriculumTopic,
  isTopicComplete,
  topicProgress,
  type CurriculumTopic,
} from "@dotacoach/core";
import { Card, Chip, QuizQuestionCard, SectionHeading } from "@dotacoach/ui";
import { useState } from "react";

import { useCurriculumProgress } from "../curriculumProgress";
import { useLocale, useUiStrings } from "../i18n";

/**
 * The curriculum index (SPEC-0016). One topic ships today; the other nine from
 * `docs/SKILL-CATALOG.md` §6 are a content track, so this list is written to
 * grow rather than to be replaced.
 */
function TopicList() {
  const t = useUiStrings();
  const { locale } = useLocale();
  const { correctIds } = useCurriculumProgress();

  return (
    <ul className="flex flex-col gap-3">
      {CURRICULUM_TOPICS.map((topic) => {
        const { answered, total } = topicProgress(topic, correctIds);
        return (
          <li key={topic.id}>
            <Card padding="md">
              <a
                href={`#/learn/${topic.id}`}
                className="font-medium text-sky-300 hover:text-sky-200"
              >
                {topic.title[locale]}
              </a>
              <p className="mt-1 text-sm text-slate-400">
                {isTopicComplete(topic, correctIds)
                  ? t.learnTopicComplete
                  : t.learnTopicProgress(answered, total)}
              </p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function TopicDetail({ topic }: { topic: CurriculumTopic }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const { correctIds, markCorrect } = useCurriculumProgress();
  // The latest answer per question. Deliberately NOT persisted: what survives
  // a reload is "you got this right once", not which radio was last pressed.
  const [answers, setAnswers] = useState<Readonly<Record<string, string>>>({});

  const { answered, total } = topicProgress(topic, correctIds);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <SectionHeading>{topic.title[locale]}</SectionHeading>
        <Chip
          tone={isTopicComplete(topic, correctIds) ? "positive" : "neutral"}
        >
          {isTopicComplete(topic, correctIds)
            ? t.learnTopicComplete
            : t.learnTopicProgress(answered, total)}
        </Chip>
      </div>

      <section aria-label={t.learnCardsHeading} className="flex flex-col gap-3">
        <SectionHeading>{t.learnCardsHeading}</SectionHeading>
        {topic.cards.map((card) => (
          <Card key={card.id} padding="md">
            <h3 className="font-medium text-slate-100">{card.title[locale]}</h3>
            <p className="mt-1 text-sm text-slate-300">{card.body[locale]}</p>
          </Card>
        ))}
      </section>

      <section aria-label={t.learnQuizHeading} className="flex flex-col gap-3">
        <SectionHeading>{t.learnQuizHeading}</SectionHeading>
        {topic.questions.map((question) => (
          <QuizQuestionCard
            key={question.id}
            name={question.id}
            stem={question.stem[locale]}
            choices={question.options.map((option) => ({
              id: option.id,
              label: option.text[locale],
            }))}
            correctChoiceId={question.correctOptionId}
            selectedChoiceId={answers[question.id]}
            explanation={question.explanation[locale]}
            labels={{
              correct: t.learnAnswerCorrect,
              incorrect: t.learnAnswerIncorrect,
              explanation: t.learnExplanation,
            }}
            onSelect={(choiceId) => {
              setAnswers((previous) => ({
                ...previous,
                [question.id]: choiceId,
              }));
              if (choiceId === question.correctOptionId) {
                markCorrect(question.id);
              }
            }}
          />
        ))}
      </section>
    </div>
  );
}

/**
 * The `#/learn` screen. An unknown topic id shows the index rather than an
 * error — the same posture the router takes for an unknown fragment, and the
 * index is a better answer to a stale link than a dead end.
 */
export function CurriculumView({ topicId }: { topicId?: string }) {
  const t = useUiStrings();
  const topic =
    topicId === undefined ? undefined : findCurriculumTopic(topicId);

  return (
    <section
      aria-label={t.regionCurriculum}
      className="flex flex-col gap-6 pt-2"
    >
      {topic === undefined ? (
        <>
          <p className="text-slate-400">{t.learnIntro}</p>
          <TopicList />
        </>
      ) : (
        <TopicDetail topic={topic} />
      )}
    </section>
  );
}
