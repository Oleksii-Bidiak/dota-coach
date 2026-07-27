import { describe, expect, it } from "vitest";

import { HERO_NAMES } from "../../../domain/heroNames";
import type { Locale } from "../../../i18n/locale";
import { BANNED_GENERIC_PHRASES } from "../../../llm/groundedness";
import { findAdvicePhrase, validateReportLessonGate } from "../../lessonGate";
import { OBSERVATION_ADVICE_BLACKLIST } from "../../lessonGate";
import { MATCHUP_CARDS } from "./index";

const LOCALES: Locale[] = ["en", "uk"];
/** Matches the SPEC-0003 rule-2 check in the lesson gate. */
const HAS_NUMBER = /\d/;

/**
 * Content tests (SPEC-0005 §2 acceptance criterion): a seed card that breaks
 * the lesson gate must fail the suite, not reach a user. These run over the
 * SHIPPED cards — adding a card means passing every check here.
 */
describe("matchup card content", () => {
  it("ships at least one card", () => {
    expect(MATCHUP_CARDS.length).toBeGreaterThan(0);
  });

  it.each(MATCHUP_CARDS.map((card) => [card.enemyHeroId, card] as const))(
    "hero %i: names a real hero and carries provenance",
    (heroId, card) => {
      expect(HERO_NAMES[heroId]).toBeDefined();
      expect(card.sourceNote.trim().length).toBeGreaterThan(0);
    },
  );

  it.each(MATCHUP_CARDS.map((card) => [card.enemyHeroId, card] as const))(
    "hero %i: every action carries a number (SPEC-0003 rule 2)",
    (_heroId, card) => {
      for (const locale of LOCALES) {
        expect(HAS_NUMBER.test(card.action[locale])).toBe(true);
      }
    },
  );

  it.each(MATCHUP_CARDS.map((card) => [card.enemyHeroId, card] as const))(
    "hero %i: no banal filler in either language",
    (_heroId, card) => {
      for (const locale of LOCALES) {
        const text = `${card.why[locale]} ${card.action[locale]}`.toLowerCase();
        const banal = BANNED_GENERIC_PHRASES.find((phrase) =>
          text.includes(phrase),
        );
        expect(banal).toBeUndefined();
      }
    },
  );

  it.each(MATCHUP_CARDS.map((card) => [card.enemyHeroId, card] as const))(
    "hero %i: text is non-empty and bounded in both languages",
    (_heroId, card) => {
      for (const locale of LOCALES) {
        expect(card.why[locale].trim().length).toBeGreaterThan(0);
        expect(card.action[locale].trim().length).toBeGreaterThan(0);
        expect(card.why[locale].length).toBeLessThanOrEqual(260);
        expect(card.action[locale].length).toBeLessThanOrEqual(280);
      }
    },
  );

  it("has no duplicate hero + context + role combinations", () => {
    const keys = MATCHUP_CARDS.map(
      (card) =>
        `${card.enemyHeroId}|${card.contextTag}|${[...(card.appliesToRoles ?? [])].sort().join(",")}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps observation-blacklist phrasing out of card evidence text", () => {
    // Rule 3 scans an insight's title+evidence. A card's `why` is appended to
    // the lesson's why (never to evidence), so the blacklist does not apply
    // there — but an imperative sneaking into `why` still reads wrong, and
    // this pins the intent that `why` explains while `action` prescribes.
    for (const card of MATCHUP_CARDS) {
      for (const locale of LOCALES) {
        expect(
          findAdvicePhrase(card.why[locale], OBSERVATION_ADVICE_BLACKLIST),
        ).toBeUndefined();
      }
    }
  });

  it.each(MATCHUP_CARDS.map((card) => [card.enemyHeroId, card] as const))(
    "hero %i: survives the full report lesson gate",
    (_heroId, card) => {
      for (const locale of LOCALES) {
        const result = validateReportLessonGate({
          matchId: 1,
          role: "pos1",
          bracket: "legend",
          narrative: "n/a",
          narrativeSource: "template",
          insights: [
            {
              id: "laning.deaths",
              phase: "laning",
              severity: "major",
              kind: "coaching",
              title: "Early deaths cost lane tempo",
              evidence: "2 deaths before 10:00 (at 6:20, 9:05).",
              lesson: {
                why: `2 of 2 deaths before 10:00 came from the same hero. ${card.why[locale]}`,
                action: card.action[locale],
                source: "matchup-knowledge",
              },
              timestamps: [380, 545],
            },
          ],
        });
        expect(result.violations).toEqual([]);
      }
    },
  );
});
