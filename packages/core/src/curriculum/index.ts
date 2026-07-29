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
