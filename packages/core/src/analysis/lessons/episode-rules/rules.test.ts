import { describe, expect, it } from "vitest";

import { HERO_NAMES } from "../../../domain/heroNames";
import type { Locale } from "../../../i18n/locale";
import { BANNED_GENERIC_PHRASES } from "../../../llm/groundedness";
import {
  findAdvicePhrase,
  OBSERVATION_ADVICE_BLACKLIST,
  validateReportLessonGate,
} from "../../lessonGate";
import { EPISODE_GLOSSARY, EPISODE_RULES, HERO_SPIKES } from "./index";

const LOCALES: Locale[] = ["en", "uk"];
const HAS_NUMBER = /\d/;

/**
 * Content tests (SPEC-0069 acceptance) — the matchup-card suite's discipline
 * applied to episode rules, plus the two things rules add: the status ladder
 * (validation numbers must back a status) and glossary coverage.
 */
describe("episode rule content", () => {
  it("ships the v1 batch", () => {
    expect(EPISODE_RULES.length).toBeGreaterThan(0);
  });

  it.each(EPISODE_RULES.map((rule) => [rule.id, rule] as const))(
    "%s: every hero id names a real hero",
    (_id, rule) => {
      for (const heroId of rule.heroIds) {
        expect(HERO_NAMES[heroId]).toBeDefined();
      }
      expect(rule.sourceNote.trim().length).toBeGreaterThan(0);
    },
  );

  it.each(EPISODE_RULES.map((rule) => [rule.id, rule] as const))(
    "%s: action carries a number in both locales (SPEC-0003 rule 2)",
    (_id, rule) => {
      for (const locale of LOCALES) {
        expect(HAS_NUMBER.test(rule.action[locale])).toBe(true);
      }
    },
  );

  it.each(EPISODE_RULES.map((rule) => [rule.id, rule] as const))(
    "%s: no banal filler, why explains rather than prescribes",
    (_id, rule) => {
      for (const locale of LOCALES) {
        const text = `${rule.why[locale]} ${rule.action[locale]}`.toLowerCase();
        expect(
          BANNED_GENERIC_PHRASES.find((phrase) => text.includes(phrase)),
        ).toBeUndefined();
        expect(
          findAdvicePhrase(rule.why[locale], OBSERVATION_ADVICE_BLACKLIST),
        ).toBeUndefined();
      }
    },
  );

  it.each(EPISODE_RULES.map((rule) => [rule.id, rule] as const))(
    "%s: survives the full report lesson gate as an episode-rule lesson",
    (_id, rule) => {
      for (const locale of LOCALES) {
        const result = validateReportLessonGate({
          matchId: 1,
          role: "pos1",
          bracket: "legend",
          narrative: "n/a",
          narrativeSource: "template",
          insights: [
            {
              id: "macro.deaths",
              phase: "mid",
              severity: "major",
              kind: "coaching",
              title: "Deaths fed enemy tempo",
              evidence:
                "3 deaths between 12:00 and 20:00 (12:30, 15:41, 19:02).",
              lesson: {
                why: `3 of 3 mid-game deaths match one pattern. ${rule.why[locale]}`,
                action: rule.action[locale],
                source: "episode-rule",
              },
              timestamps: [750, 941, 1142],
            },
          ],
        });
        expect(result.violations).toEqual([]);
      }
    },
  );

  it("has no duplicate rule ids", () => {
    const ids = EPISODE_RULES.map((rule) => rule.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("a status above draft must carry the record that earned it — either path", () => {
    // The hybrid decision (founder, 2026-08-15): mechanics-basis rules ship
    // via founder review; behavioral-basis rules need the etalon numbers.
    for (const rule of EPISODE_RULES) {
      if (rule.status === "draft") continue;
      if (rule.verifiedBy === "etalon-corpus") {
        expect(rule.validation).toBeDefined();
        expect(rule.validation?.scrambledSeparates).toBe(false);
        expect(rule.validation?.etalonShare).toBeLessThan(
          rule.validation?.targetShare ?? 0,
        );
      } else {
        // Mechanics basis: the claim rests on named observables…
        expect(rule.dependsOn).toBeDefined();
      }
      if (rule.status === "shipped") {
        // …and NOTHING ships without the founder's wording review.
        expect(rule.founderReviewed).toBeDefined();
      }
    }
  });

  it("a mechanics-basis rule never claims a bracket comparison in user text", () => {
    for (const rule of EPISODE_RULES) {
      if (rule.verifiedBy === "etalon-corpus") continue;
      for (const locale of LOCALES) {
        const text = `${rule.why[locale]} ${rule.action[locale]}`.toLowerCase();
        for (const banned of [
          "брекет",
          "bracket",
          "divine",
          "immortal",
          "вищ",
          "higher rank",
        ]) {
          expect(
            text.includes(banned),
            `${rule.id} claims a bracket in ${locale}`,
          ).toBe(false);
        }
      }
    }
  });

  it("no clock-time condition exists in any rule (the retired global-minute constant)", () => {
    for (const rule of EPISODE_RULES) {
      const keys = Object.keys(rule.conditions);
      expect(keys.some((key) => /clock|minute|time/i.test(key))).toBe(false);
    }
  });
});

describe("hero spikes", () => {
  it.each(HERO_SPIKES.map((spike) => [spike.heroId, spike] as const))(
    "hero %i: names a real hero, item keys and a patch",
    (heroId, spike) => {
      expect(HERO_NAMES[heroId]).toBeDefined();
      expect(spike.items.length).toBeGreaterThan(0);
      for (const item of spike.items) {
        expect(item.startsWith("item_")).toBe(true);
      }
      expect(spike.patch.trim().length).toBeGreaterThan(0);
    },
  );
});

describe("glossary coverage", () => {
  /**
   * The structural half of «every term a rule leans on is explained»: jargon
   * that appears in any rule's user-facing text MUST have a glossary entry.
   * The watchlist is the enforcement surface — extend it when a new term
   * enters the vocabulary, and the test fails the moment a rule uses a
   * watched term without an entry.
   */
  const WATCHED_TERMS = [
    "спайк",
    "бурст",
    "стак",
    "ініцію",
    "ланцюг контролю",
    "таймінг",
    "сплітпуш",
    "кулдаун",
    "сустейн",
    "розмін",
    "диспел",
    "канал",
  ] as const;

  it("every watched term used by a rule has a glossary entry", () => {
    const glossaryTerms = EPISODE_GLOSSARY.map((entry) => entry.term);
    for (const rule of EPISODE_RULES) {
      const text = `${rule.why.uk} ${rule.action.uk}`.toLowerCase();
      for (const watched of WATCHED_TERMS) {
        if (!text.includes(watched)) continue;
        const covered = glossaryTerms.some(
          (term) => term.slice(0, 5) === watched.slice(0, 5),
        );
        expect(
          covered,
          `term «${watched}» in ${rule.id} lacks a glossary entry`,
        ).toBe(true);
      }
    }
  });

  it("definitions exist in both locales and stay tooltip-sized", () => {
    for (const entry of EPISODE_GLOSSARY) {
      for (const locale of LOCALES) {
        expect(entry.definition[locale].trim().length).toBeGreaterThan(0);
        expect(entry.definition[locale].length).toBeLessThanOrEqual(220);
      }
    }
  });

  it("has no duplicate terms", () => {
    const terms = EPISODE_GLOSSARY.map((entry) => entry.term);
    expect(new Set(terms).size).toBe(terms.length);
  });
});
