import type { CurriculumTopic } from "./types";

/**
 * How far through a topic the learner is (SPEC-0016 §B).
 *
 * Counts DISTINCT questions, not answers: `correctIds` is a set of question
 * ids answered correctly at least once, so answering the same question twice
 * cannot inflate the number. Deliberately not a score — this is knowledge
 * acquisition, not assessment, and a percentage invites re-taking to farm it.
 */
export function topicProgress(
  topic: CurriculumTopic,
  correctIds: ReadonlySet<string>,
): { answered: number; total: number } {
  const answered = topic.questions.filter((question) =>
    correctIds.has(question.id),
  ).length;
  return { answered, total: topic.questions.length };
}

/** Every question answered correctly at least once (SPEC-0016 §B). */
export function isTopicComplete(
  topic: CurriculumTopic,
  correctIds: ReadonlySet<string>,
): boolean {
  const { answered, total } = topicProgress(topic, correctIds);
  return answered === total;
}
