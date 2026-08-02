import { describe, expect, it } from "vitest";

import type { Lesson } from "../../domain/report";

import { validateReportLessonGate } from "../lessonGate";
import type { AttributedDeath } from "./deathAttribution";
import { deathAttributionLesson as renderedDeathAttributionLesson } from "./deathAttribution";
import { findMatchupCard, type MatchupCard } from "./matchupCards";

/** SPEC-0031: the lesson source now returns Rendered strings; these
 * tests assert the TEXT, so flatten at the boundary once. */
const deathAttributionLesson = (
  ...args: Parameters<typeof renderedDeathAttributionLesson>
): Lesson | undefined => {
  const lesson = renderedDeathAttributionLesson(...args);
  return lesson === undefined
    ? undefined
    : {
        why: lesson.why.text,
        action: lesson.action.text,
        source: lesson.source,
      };
};

/** Test cards — deliberately independent of the shipped content. */
const EMBER = 106;
const SPIRIT_BREAKER = 71;

const rotationCard: MatchupCard = {
  enemyHeroId: EMBER,
  contextTag: "deaths-from-rotation",
  why: {
    en: "Ember Spirit arrives through Fire Remnants placed earlier, so no minimap warning precedes the gank.",
    uk: "Ember Spirit приходить через залишені раніше Fire Remnant — попередження на мінікарті не буде.",
  },
  action: {
    en: "Ward the mid river flank before 2:00 and treat a missing Ember as if it is already on your lane.",
    uk: "Обсервер на річковому фланзі міда до 2:00, а зниклий Ember вважай уже присутнім на твоїй лінії.",
  },
  sourceNote: "Fire Remnant travel mechanic, stable across 7.3x.",
  // A real ref is not needed for attachment-rule tests — the field is
  // required by type, so the fixtures carry a minimal one.
  dependsOn: [{ kind: "ability", id: 5606, field: "desc" }],
};

const laneCard: MatchupCard = {
  enemyHeroId: SPIRIT_BREAKER,
  contextTag: "deaths-in-lane",
  why: {
    en: "Charge of Darkness locks onto you from anywhere on the map and grants vision through the whole travel.",
    uk: "Charge of Darkness націлюється звідусіль на карті й дає візію протягом усього руху.",
  },
  action: {
    en: "Hold a Town Portal Scroll from 3:00 and break line of sight the moment the charge sound plays.",
    uk: "Тримай TP з 3:00 і розривай лінію зору, щойно чуєш звук чарджу.",
  },
  sourceNote: "Charge of Darkness targeting mechanic, stable across 7.3x.",
  dependsOn: [{ kind: "ability", id: 5353, field: "desc" }],
};

const roleScopedCard: MatchupCard = {
  ...laneCard,
  appliesToRoles: ["pos1"],
  action: {
    en: "As the carry, buy a Town Portal Scroll before 3:00 rather than trading it for a farming item.",
    uk: "На керрі купи TP до 3:00 замість того, щоб міняти його на фарм-предмет.",
  },
  sourceNote:
    "Carry-specific: the tempo loss of a lane death is largest on pos1.",
};

const CARDS = [rotationCard, laneCard, roleScopedCard];

describe("findMatchupCard — attachment rule (SPEC-0005 §2)", () => {
  it("attaches when hero, context and role all match", () => {
    const card = findMatchupCard(
      EMBER,
      ["deaths-from-rotation"],
      { enemyHeroIds: [EMBER, 1, 2], role: "pos3" },
      CARDS,
    );
    expect(card).toBe(rotationCard);
  });

  it("never attaches when the hero is absent from the enemy draft", () => {
    const card = findMatchupCard(
      EMBER,
      ["deaths-from-rotation"],
      { enemyHeroIds: [1, 2, 3], role: "pos3" },
      CARDS,
    );
    expect(card).toBeUndefined();
  });

  it("never attaches when the context tag does not match", () => {
    const card = findMatchupCard(
      EMBER,
      ["deaths-in-lane"],
      { enemyHeroIds: [EMBER], role: "pos3" },
      CARDS,
    );
    expect(card).toBeUndefined();
  });

  it("never attaches when the role filter fails", () => {
    const card = findMatchupCard(
      SPIRIT_BREAKER,
      ["deaths-in-lane"],
      { enemyHeroIds: [SPIRIT_BREAKER], role: "pos5" },
      [roleScopedCard],
    );
    expect(card).toBeUndefined();
  });

  it("rejects role-scoped cards when the player's role is unresolved", () => {
    const card = findMatchupCard(
      SPIRIT_BREAKER,
      ["deaths-in-lane"],
      { enemyHeroIds: [SPIRIT_BREAKER] },
      [roleScopedCard],
    );
    expect(card).toBeUndefined();
  });

  it("prefers the role-scoped card over the any-role one (most specific wins)", () => {
    const card = findMatchupCard(
      SPIRIT_BREAKER,
      ["deaths-in-lane"],
      { enemyHeroIds: [SPIRIT_BREAKER], role: "pos1" },
      CARDS,
    );
    expect(card).toBe(roleScopedCard);
  });

  it("prefers the rotation context over the broader lane context", () => {
    const bothContexts: MatchupCard[] = [
      { ...laneCard, enemyHeroId: EMBER },
      rotationCard,
    ];
    const card = findMatchupCard(
      EMBER,
      ["deaths-from-rotation", "deaths-in-lane"],
      { enemyHeroIds: [EMBER], role: "pos3" },
      bothContexts,
    );
    expect(card).toBe(rotationCard);
  });
});

describe("deathAttributionLesson with a matchup card (SPEC-0005 §1+§2)", () => {
  const rotationDeaths: AttributedDeath[] = [
    { timeSeconds: 380, killerHeroId: EMBER, fromRotation: true },
    { timeSeconds: 545, killerHeroId: EMBER, fromRotation: true },
  ];
  /** Same hero twice in lane, but nothing marks the deaths as rotations. */
  const laneDeaths: AttributedDeath[] = [
    { timeSeconds: 380, killerHeroId: SPIRIT_BREAKER },
    { timeSeconds: 545, killerHeroId: SPIRIT_BREAKER },
  ];

  // These two pin the no-card behaviour, so they pass an EMPTY card set —
  // reading the shipped catalog would make them depend on content edits.
  it("keeps the §1 explicit rule when no card matches", () => {
    const lesson = deathAttributionLesson(
      rotationDeaths,
      "en",
      { enemyHeroIds: [EMBER], role: "pos3" },
      [],
    );
    expect(lesson?.source).toBe("death-attribution");
  });

  it("stays silent on a repeated killer with no rotation and no card", () => {
    const lesson = deathAttributionLesson(
      laneDeaths,
      "en",
      { enemyHeroIds: [SPIRIT_BREAKER], role: "pos3" },
      [],
    );
    expect(lesson).toBeUndefined();
  });

  it("teaches a repeated-killer pattern only through a card's mechanism", () => {
    const lesson = deathAttributionLesson(
      laneDeaths,
      "en",
      { enemyHeroIds: [SPIRIT_BREAKER], role: "pos3" },
      [laneCard],
    );
    expect(lesson?.source).toBe("matchup-knowledge");
    expect(lesson?.why).toContain("2 of 2 deaths before 10:00");
    expect(lesson?.why).toContain("Charge of Darkness");
    expect(lesson?.action).toBe(laneCard.action.en);
  });

  it("lets a card replace the generic rotation action", () => {
    const lesson = deathAttributionLesson(
      rotationDeaths,
      "en",
      { enemyHeroIds: [EMBER], role: "pos3" },
      [rotationCard],
    );
    expect(lesson?.source).toBe("matchup-knowledge");
    expect(lesson?.why).toContain("rotating out of another lane");
    expect(lesson?.action).toBe(rotationCard.action.en);
  });

  it("still reaches the rotation card when only one of the two deaths rotated", () => {
    // Mixed repeat: the hero demonstrably rotates, so the rotation card is
    // the more specific mechanism — but the facts stay neutral, since the
    // rotation claim only covers part of the pattern.
    const mixed: AttributedDeath[] = [
      { timeSeconds: 380, killerHeroId: EMBER, fromRotation: true },
      { timeSeconds: 545, killerHeroId: EMBER },
    ];
    const lesson = deathAttributionLesson(
      mixed,
      "en",
      { enemyHeroIds: [EMBER], role: "pos3" },
      [rotationCard],
    );
    expect(lesson?.source).toBe("matchup-knowledge");
    expect(lesson?.action).toBe(rotationCard.action.en);
    expect(lesson?.why).toContain("came from the same hero");
    expect(lesson?.why).not.toContain("rotating out of another lane");
  });

  it("renders the Ukrainian side of the card", () => {
    const lesson = deathAttributionLesson(
      laneDeaths,
      "uk",
      { enemyHeroIds: [SPIRIT_BREAKER], role: "pos3" },
      [laneCard],
    );
    expect(lesson?.why).toContain("від одного героя");
    expect(lesson?.action).toBe(laneCard.action.uk);
  });

  it("produces a card lesson that passes the SPEC-0003 gate", () => {
    const lesson = deathAttributionLesson(
      laneDeaths,
      "uk",
      { enemyHeroIds: [SPIRIT_BREAKER], role: "pos3" },
      [laneCard],
    );
    const result = validateReportLessonGate({
      matchId: 1,
      role: "pos3",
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
          lesson,
          timestamps: [380, 545],
        },
      ],
    });
    expect(result.violations).toEqual([]);
  });
});
