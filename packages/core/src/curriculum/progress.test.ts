import { describe, expect, it } from "vitest";

import { isTopicComplete, topicProgress } from "./progress";
import type { CurriculumTopic } from "./types";

const bilingual = (text: string) => ({ uk: text, en: text });

const question = (id: string) => ({
  id,
  stem: bilingual(`stem ${id}`),
  options: [
    { id: "a", text: bilingual("a") },
    { id: "b", text: bilingual("b") },
  ],
  correctOptionId: "a",
  explanation: bilingual(`because ${id}`),
  provenance: {
    tier: "emergent" as const,
    verifiedBy: {
      protocol: "fixture",
      onPatch: "0",
      by: "fixture",
      recheckAfterPatches: 99,
    },
    topics: ["fixture"] as const,
    sourceNote: "fixture",
  },
});

const topic: CurriculumTopic = {
  id: "fixture",
  title: bilingual("fixture"),
  cards: [],
  questions: [question("one"), question("two"), question("three")],
};

describe("topicProgress", () => {
  it("counts nothing answered on an empty set", () => {
    expect(topicProgress(topic, new Set())).toEqual({ answered: 0, total: 3 });
  });

  it("counts DISTINCT questions, so a repeat cannot inflate it", () => {
    // A Set makes the repeat impossible to express, which is the point: the
    // storage shape rules out double-counting rather than the arithmetic
    // having to defend against it.
    expect(topicProgress(topic, new Set(["one", "one"]))).toEqual({
      answered: 1,
      total: 3,
    });
  });

  it("ignores ids that belong to no question in this topic", () => {
    expect(
      topicProgress(topic, new Set(["one", "from-another-topic"])),
    ).toEqual({ answered: 1, total: 3 });
  });
});

describe("isTopicComplete", () => {
  it("is false while one question is unanswered", () => {
    expect(isTopicComplete(topic, new Set(["one", "two"]))).toBe(false);
  });

  it("is true once every question id is present", () => {
    expect(isTopicComplete(topic, new Set(["one", "two", "three"]))).toBe(true);
  });

  // A topic with no questions would be complete before it was opened. The
  // content test forbids shipping one, so this pins the arithmetic rather
  // than a reachable state.
  it("is vacuously true for a topic with no questions", () => {
    expect(isTopicComplete({ ...topic, questions: [] }, new Set())).toBe(true);
  });
});
