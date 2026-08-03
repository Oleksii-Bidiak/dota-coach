import { describe, expect, it } from "vitest";

import { CURRICULUM_TOPICS, findCurriculumTopic } from "./index";
import type { Locale } from "../i18n/locale";
import type { LocalizedText } from "./types";

const LOCALES: Locale[] = ["en", "uk"];

/**
 * SPEC-0016 §D bans patch-volatile numbers from curriculum content. This guard
 * is STRICTER than the spec's wording ("a digit followed by a unit"): it
 * rejects a digit anywhere in user-facing text.
 *
 * Deliberate. A unit list has to guess every spelling in two languages, and
 * `\b` does not work around Cyrillic in JS regexes — `с` is not a word
 * character, so `с\b` silently never matches and the guard would pass while
 * doing nothing. A blanket ban has no such failure mode, and the seed content
 * already satisfies it. When a future topic genuinely needs a digit ("tier 1
 * tower"), this line is where that conversation happens instead of a number
 * slipping in unnoticed.
 */
const ANY_DIGIT = /\d/;

const localizedValues = (text: LocalizedText) =>
  LOCALES.map((locale) => [locale, text[locale]] as const);

describe("curriculum content", () => {
  it("ships at least one topic", () => {
    expect(CURRICULUM_TOPICS.length).toBeGreaterThan(0);
  });

  it("has unique topic ids", () => {
    const ids = CURRICULUM_TOPICS.map((topic) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: is findable by its own id",
    (id, topic) => {
      expect(findCurriculumTopic(id)).toBe(topic);
    },
  );

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: carries at least one card and one question",
    (_id, topic) => {
      // A topic with no questions would report itself complete before the
      // learner opened it (see progress.test.ts).
      expect(topic.cards.length).toBeGreaterThan(0);
      expect(topic.questions.length).toBeGreaterThan(0);
    },
  );

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: card and question ids are unique within the topic",
    (_id, topic) => {
      const cardIds = topic.cards.map((card) => card.id);
      const questionIds = topic.questions.map((question) => question.id);
      expect(new Set(cardIds).size).toBe(cardIds.length);
      expect(new Set(questionIds).size).toBe(questionIds.length);
    },
  );

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: every string is non-empty in both languages",
    (_id, topic) => {
      const texts: LocalizedText[] = [
        topic.title,
        ...topic.cards.flatMap((card) => [card.title, card.body]),
        ...topic.questions.flatMap((question) => [
          question.stem,
          question.explanation,
          ...question.options.map((option) => option.text),
        ]),
      ];
      for (const text of texts) {
        for (const [locale, value] of localizedValues(text)) {
          expect(`${locale}: ${value.trim()}`).not.toBe(`${locale}: `);
        }
      }
    },
  );

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: everything carries provenance",
    (_id, topic) => {
      for (const piece of [...topic.cards, ...topic.questions]) {
        expect(piece.provenance.sourceNote.trim().length).toBeGreaterThan(0);
        // The non-empty tuples are statically enforced for literals; the
        // runtime sweep guards against the type ever loosening — same
        // posture as the matchup-card dependsOn sweep.
        if (piece.provenance.tier === "emergent") {
          expect(piece.provenance.topics.length).toBeGreaterThan(0);
          expect(
            piece.provenance.verifiedBy.protocol.trim().length,
          ).toBeGreaterThan(0);
        } else {
          expect(piece.provenance.dependsOn.length).toBeGreaterThan(0);
        }
      }
    },
  );

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: every question has 2-4 options with unique ids and a real answer",
    (_id, topic) => {
      for (const question of topic.questions) {
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.options.length).toBeLessThanOrEqual(4);
        const optionIds = question.options.map((option) => option.id);
        expect(new Set(optionIds).size).toBe(optionIds.length);
        expect(optionIds).toContain(question.correctOptionId);
      }
    },
  );

  it.each(CURRICULUM_TOPICS.map((topic) => [topic.id, topic] as const))(
    "%s: no patch-volatile numbers in user-facing text (SPEC-0016 §D)",
    (_id, topic) => {
      const texts: LocalizedText[] = [
        topic.title,
        ...topic.cards.flatMap((card) => [card.title, card.body]),
        ...topic.questions.flatMap((question) => [
          question.stem,
          question.explanation,
          ...question.options.map((option) => option.text),
        ]),
      ];
      for (const text of texts) {
        for (const [locale, value] of localizedValues(text)) {
          expect(`${locale}: ${ANY_DIGIT.test(value)}`).toBe(
            `${locale}: false`,
          );
        }
      }
    },
  );
});
