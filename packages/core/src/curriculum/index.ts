import type { ProvenancedContent } from "../mechanics/suspicion";
import { TOWER_TOPIC } from "./topics/towers";
import type { CurriculumTopic } from "./types";

export * from "./types";
export * from "./progress";
export { TOWER_TOPIC };

/**
 * Every shipped topic, in teaching order (SPEC-0016). One for now — the other
 * nine from `docs/SKILL-CATALOG.md` §6 are a CONTENT track, shipped in
 * founder-reviewed batches the way SPEC-0005 §2 ships hero cards. Adding one
 * is a new object plus a green content test.
 */
export const CURRICULUM_TOPICS: readonly CurriculumTopic[] = [TOWER_TOPIC];

/** The topic a `#/learn/<topicId>` route names, or nothing if the id is unknown. */
export function findCurriculumTopic(id: string): CurriculumTopic | undefined {
  return CURRICULUM_TOPICS.find((topic) => topic.id === id);
}

/**
 * The id a card or question is known by in suspicion reports. Derived from the
 * ids that identify the piece, never from array position — same rule as
 * `matchupCardId`, so a reordering does not rename anything in a report
 * somebody is holding.
 */
export function curriculumContentId(
  topic: CurriculumTopic,
  piece: { id: string },
): string {
  return `curriculum:${topic.id}:${piece.id}`;
}

/**
 * Curriculum content shaped for `findSuspicions` (SPEC-0020 §A) — every card
 * and every question, since `provenance` is required on both types. Lives
 * beside the content for the same reason `provenancedMatchupCards` lives
 * beside the cards: a second copy of this mapping inside a script would be
 * free to drift from the rule the product follows.
 */
export function provenancedCurriculum(
  topics: readonly CurriculumTopic[] = CURRICULUM_TOPICS,
): ProvenancedContent[] {
  return topics.flatMap((topic) => [
    ...topic.cards.map((card) => ({
      id: curriculumContentId(topic, card),
      provenance: card.provenance,
    })),
    ...topic.questions.map((question) => ({
      id: curriculumContentId(topic, question),
      provenance: question.provenance,
    })),
  ]);
}
