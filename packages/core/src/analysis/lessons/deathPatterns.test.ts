import { describe, expect, it } from "vitest";

import { DEATH_PATTERN_MIN_GAMES } from "../../domain/progress";
import { findCausalConnective } from "../progress";
import type { AttributedDeath } from "./deathAttribution";
import { analyzeDeathPatterns, type MatchDeaths } from "./deathPatterns";

const death = (
  timeSeconds: number,
  overrides: Partial<AttributedDeath> = {},
): AttributedDeath => ({
  timeSeconds,
  killerHeroId: 106,
  ...overrides,
});

/** N games, each with the same death shape — the window's baseline. */
const games = (count: number, deaths: AttributedDeath[]): MatchDeaths[] =>
  Array.from({ length: count }, (_, i) => ({
    matchId: 9_000_000_000 + i,
    deaths,
  }));

describe("analyzeDeathPatterns — SPEC-0005 §4", () => {
  it("stays silent below the minimum window", () => {
    const result = analyzeDeathPatterns(
      games(DEATH_PATTERN_MIN_GAMES - 1, [death(300, { fromRotation: true })]),
    );
    expect(result).toBeUndefined();
  });

  it("stays silent when no game identified a killer", () => {
    const result = analyzeDeathPatterns(
      games(12, [{ timeSeconds: 300 }, { timeSeconds: 1400 }]),
    );
    expect(result).toBeUndefined();
  });

  it("counts rotations against pre-15:00 deaths, not every death", () => {
    // Per game: one early rotation death, one early non-rotation, one late.
    const result = analyzeDeathPatterns(
      games(10, [death(300, { fromRotation: true }), death(700), death(2000)]),
    );
    expect(result?.rotationShare?.count).toBe(10);
    // 20 early deaths (300s and 700s are both <= 900s); the 2000s ones are out.
    expect(result?.rotationShare?.total).toBe(20);
    expect(result?.rotationShare?.games).toBe(10);
  });

  it("reports the modal killer role with its own denominator", () => {
    const result = analyzeDeathPatterns(
      games(10, [
        death(300, { killerRole: "pos2" }),
        death(800, { killerRole: "pos2" }),
        death(1500, { killerRole: "pos4" }),
        death(1800, {}), // killer known, role unresolved — outside the denominator
      ]),
    );
    expect(result?.modalKillerRole?.role).toBe("pos2");
    expect(result?.modalKillerRole?.count).toBe(20);
    expect(result?.modalKillerRole?.total).toBe(30);
  });

  it("measures first-death attribution per game, not per death", () => {
    const rotationFirst = games(6, [
      death(200, { fromRotation: true }),
      death(900),
    ]);
    const plainFirst = games(6, [death(200), death(900)]).map((g, i) => ({
      ...g,
      matchId: g.matchId + 500 + i,
    }));
    const result = analyzeDeathPatterns([...rotationFirst, ...plainFirst]);
    expect(result?.firstDeathRotationShare?.count).toBe(6);
    expect(result?.firstDeathRotationShare?.total).toBe(12);
  });

  it("drops a game whose true first death has no identified killer", () => {
    // The real first death is a tower/neutral at 90s; promoting the 300s
    // rotation to "first" would state something the replay disproves.
    const unattributedFirst = games(10, [
      { timeSeconds: 90 },
      death(300, { fromRotation: true }),
    ]);
    const result = analyzeDeathPatterns(unattributedFirst);
    expect(result?.firstDeathRotationShare).toBeUndefined();
    // The other shares still use those deaths — only the first-death claim
    // is unavailable.
    expect(result?.rotationShare?.count).toBe(10);
  });

  it("counts first deaths against their own denominator, not games-with-data", () => {
    const clean = games(6, [death(200, { fromRotation: true })]);
    const towerFirst = Array.from({ length: 6 }, (_, i) => ({
      matchId: 7_000_000_000 + i,
      deaths: [{ timeSeconds: 80 }, death(400)],
    }));
    const result = analyzeDeathPatterns([...clean, ...towerFirst]);
    expect(result?.gamesWithKillerData).toBe(12);
    expect(result?.firstDeathRotationShare?.total).toBe(6);
    expect(result?.firstDeathRotationShare?.games).toBe(6);
  });

  it("takes the earliest death as the first one, whatever the array order", () => {
    const result = analyzeDeathPatterns(
      games(10, [
        death(900, { fromRotation: false }),
        death(120, { fromRotation: true }),
      ]),
    );
    expect(result?.firstDeathRotationShare?.count).toBe(10);
  });

  it("reports honest coverage when only some games carry killer data", () => {
    const withData = games(6, [death(300, { fromRotation: true })]);
    const withoutData = Array.from({ length: 6 }, (_, i) => ({
      matchId: 8_000_000_000 + i,
      deaths: [{ timeSeconds: 400 }],
    }));
    const result = analyzeDeathPatterns([...withData, ...withoutData]);
    expect(result?.gamesConsidered).toBe(12);
    expect(result?.gamesWithKillerData).toBe(6);
  });
});

describe("SPEC-0005 §4 phrasing — correlate, never cause", () => {
  const patterns = () =>
    analyzeDeathPatterns(
      games(10, [
        death(300, { fromRotation: true, killerRole: "pos2" }),
        death(1500, { killerRole: "pos3" }),
      ]),
      "uk",
    );

  const lines = (locale: "en" | "uk"): string[] => {
    const result = analyzeDeathPatterns(
      games(10, [
        death(300, { fromRotation: true, killerRole: "pos2" }),
        death(1500, { killerRole: "pos3" }),
      ]),
      locale,
    );
    return [
      result?.rotationShare?.text,
      result?.modalKillerRole?.text,
      result?.firstDeathRotationShare?.text,
    ].filter((t): t is string => t !== undefined);
  };

  it("never claims a cause in either language", () => {
    for (const locale of ["en", "uk"] as const) {
      for (const line of lines(locale)) {
        expect(findCausalConnective(line)).toBeUndefined();
      }
    }
  });

  it("always shows the sample size next to the claim", () => {
    for (const locale of ["en", "uk"] as const) {
      for (const line of lines(locale)) {
        expect(line).toMatch(/\d+\s+(of|з)\s+\d+/);
      }
    }
  });

  it("renders the Ukrainian catalog", () => {
    expect(patterns()?.rotationShare?.text).toContain("з іншої лінії");
    expect(patterns()?.modalKillerRole?.text).toContain("позиція pos2");
  });
});
