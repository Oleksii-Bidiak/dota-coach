import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "../domain/match";
import type { MatchFacts } from "../domain/period";
import { PERIOD_FACTORS } from "../domain/period";
import {
  analyzePeriod,
  matchFactsEnrichment,
  MIN_HISTORY_GAMES,
  PeriodAnalysisError,
  WINDOW_MIN,
  WINDOW_TARGET,
} from "./period";

const HOUR = 3600;
const T0 = 1_750_000_000; // fixed anchor so tests are deterministic

function makeFacts(
  index: number,
  overrides: Partial<MatchFacts> = {},
): MatchFacts {
  return {
    matchId: 9_000_000_000 + index,
    heroId: 1,
    won: true,
    startDateTime: T0 + index * 6 * HOUR, // afternoon-ish spacing by default
    durationSeconds: 2400,
    role: "pos2",
    kills: 8,
    deaths: 5,
    assists: 10,
    goldPerMinute: 500,
    lobbyAverageRank: 54,
    inParty: false,
    ...overrides,
  };
}

/**
 * 60 games: a strong opening stretch (17/20, narrow hero pool, stable role,
 * low deaths, solo, daytime), a mixed middle, and a slump (5/20, wide hero
 * pool, mixed roles, high deaths, night games, instant requeues, party).
 */
function contrastedHistory(): MatchFacts[] {
  const facts: MatchFacts[] = [];
  for (let i = 0; i < 20; i += 1) {
    facts.push(
      makeFacts(i, {
        won: i % 7 !== 3, // 17/20
        heroId: [1, 2, 3][i % 3]!,
        deaths: 3,
        goldPerMinute: 560,
      }),
    );
  }
  for (let i = 20; i < 40; i += 1) {
    facts.push(makeFacts(i, { won: i % 2 === 0, heroId: (i % 5) + 1 }));
  }
  for (let i = 40; i < 60; i += 1) {
    const prevStart = T0 + (i - 1) * 6 * HOUR;
    facts.push(
      makeFacts(i, {
        won: i % 4 === 0, // 5/20
        heroId: (i % 8) + 1,
        role: i % 2 === 0 ? "pos1" : "pos4",
        deaths: 9,
        goldPerMinute: 430,
        inParty: true,
        // night start + instant requeue after the previous game
        startDateTime: prevStart + 1 * HOUR,
      }),
    );
  }
  // Re-space sequentially so ordering is strictly ascending.
  return facts.map((f, i) => ({
    ...f,
    startDateTime:
      i < 40 ? T0 + i * 6 * HOUR : T0 + 40 * 6 * HOUR + (i - 40) * (2400 + 300), // slump: back-to-back
  }));
}

describe("analyzePeriod — window selection", () => {
  it("finds the strong stretch as best and the slump as worst", () => {
    const report = analyzePeriod(42, contrastedHistory());
    expect(report.best.games).toBe(WINDOW_TARGET);
    expect(report.worst.games).toBe(WINDOW_TARGET);
    expect(report.best.winrate).toBeGreaterThan(report.worst.winrate);
    expect(report.best.startDateTime).toBeLessThan(report.worst.startDateTime);
    expect(report.historyGames).toBe(60);
    expect(report.best.bracket).toBe("legend");
  });

  it("uses the smaller window and flags coverage on a short history", () => {
    const facts = contrastedHistory().slice(0, 45);
    const report = analyzePeriod(42, facts);
    expect(report.best.games).toBe(WINDOW_MIN);
    expect(report.dataCoverage).toMatch(/short history \(45 games\)/);
  });

  it("rejects a too-short history with NO_HISTORY", () => {
    const facts = contrastedHistory().slice(0, MIN_HISTORY_GAMES - 1);
    try {
      analyzePeriod(42, facts);
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(PeriodAnalysisError);
      expect((error as PeriodAnalysisError).code).toBe("NO_HISTORY");
    }
  });

  it("refuses to fabricate findings on a uniform history", () => {
    // Strict W/L alternation: every window has the same winrate.
    const facts = Array.from({ length: 60 }, (_, i) =>
      makeFacts(i, { won: i % 2 === 0 }),
    );
    try {
      analyzePeriod(42, facts);
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(PeriodAnalysisError);
      expect((error as PeriodAnalysisError).code).toBe(
        "WINDOWS_INDISTINGUISHABLE",
      );
    }
  });
});

describe("analyzePeriod — findings", () => {
  const report = analyzePeriod(42, contrastedHistory());

  it("returns 2–6 findings, strongest first, with one development focus", () => {
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
    expect(report.findings.length).toBeLessThanOrEqual(6);
    expect(report.developmentFocus).not.toHaveLength(0);
  });

  it("only uses factors from the pre-registered list (anti-fishing pin)", () => {
    // Changing this list is a spec change in the same commit (SPEC-0002).
    expect(PERIOD_FACTORS).toEqual([
      "hero-pool",
      "role-stability",
      "session-cadence",
      "party-share",
      "performance-median",
      "game-duration",
    ]);
    for (const finding of report.findings) {
      expect(PERIOD_FACTORS).toContain(finding.factor);
    }
  });

  it("carries both windows' values with sample sizes on every finding", () => {
    for (const finding of report.findings) {
      expect(finding.best.label.length).toBeGreaterThan(0);
      expect(finding.worst.label.length).toBeGreaterThan(0);
      expect(finding.best.sample).toBeGreaterThan(0);
      expect(finding.worst.sample).toBeGreaterThan(0);
    }
  });

  it("phrases findings as correlations, never causes", () => {
    for (const finding of report.findings) {
      expect(finding.insight).toMatch(/correlation|doesn't explain/i);
      expect(finding.insight).not.toMatch(/\bbecause\b|\bcaused\b/i);
    }
  });

  it("surfaces the slump's queue habits in session cadence", () => {
    const cadence = report.findings.find((f) => f.factor === "session-cadence");
    expect(cadence).toBeDefined();
    expect(cadence!.worst.label).toMatch(/requeue <10min after a loss: 100%/);
  });

  it("never frames advice as live/in-match guidance (fair play)", () => {
    const text = JSON.stringify(report);
    expect(text).not.toMatch(/\blive\b|overlay|during (this|the) match/i);
  });

  it("is deterministic for identical input", () => {
    const again = analyzePeriod(42, contrastedHistory());
    expect(JSON.stringify(again)).toBe(JSON.stringify(report));
  });
});

describe("analyzePeriod — degraded data", () => {
  it("drops the party factor into dataCoverage when the flag is absent", () => {
    const facts = contrastedHistory().map((f) => {
      const rest = { ...f };
      delete rest.inParty;
      return rest;
    });
    const report = analyzePeriod(42, facts);
    expect(report.findings.map((f) => f.factor)).not.toContain("party-share");
    expect(report.dataCoverage).toMatch(/party\/solo flag unavailable/);
  });

  it("drops role stability when roles are mostly unresolved", () => {
    const facts = contrastedHistory().map((f) => {
      const rest = { ...f };
      delete rest.role;
      return rest;
    });
    const report = analyzePeriod(42, facts);
    expect(report.findings.map((f) => f.factor)).not.toContain(
      "role-stability",
    );
    expect(report.dataCoverage).toMatch(/roles unresolved/);
  });

  it("still produces a report from bare-minimum facts, honestly labelled", () => {
    const facts = contrastedHistory().map((f) => ({
      matchId: f.matchId,
      heroId: f.heroId,
      won: f.won,
      startDateTime: f.startDateTime,
      durationSeconds: f.durationSeconds,
      kills: f.kills,
      deaths: f.deaths,
      assists: f.assists,
    }));
    const report = analyzePeriod(42, facts);
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
    expect(report.best.bracket).toBeUndefined();
    expect(report.dataCoverage).toMatch(/party\/solo flag unavailable/);
  });
});

describe("matchFactsEnrichment", () => {
  function performance(
    overrides: Partial<PlayerPerformance>,
  ): PlayerPerformance {
    return {
      steamAccountId: 1,
      heroId: 10,
      isRadiant: true,
      won: true,
      kills: 5,
      deaths: 3,
      assists: 7,
      goldPerMinute: 500,
      experiencePerMinute: 500,
      lastHits: 100,
      denies: 5,
      ...overrides,
    };
  }
  const match: Match = {
    matchId: 1,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: T0,
    players: [
      performance({ steamAccountId: 42, lastHitsAtTen: 38 }),
      performance({ steamAccountId: 2, kills: 10 }),
      performance({ steamAccountId: 3, isRadiant: false, kills: 4 }),
    ],
  };

  it("computes cs@10 and kill participation from the deep payload", () => {
    // Radiant team kills = 5 + 10; KP = (5 + 7) / 15.
    expect(matchFactsEnrichment(match, 42)).toEqual({
      lastHitsAtTen: 38,
      killParticipation: 0.8,
    });
  });

  it("returns nothing for a player who is not in the match", () => {
    expect(matchFactsEnrichment(match, 999)).toEqual({});
  });

  it("omits KP when the team somehow has zero kills", () => {
    const bloodless: Match = {
      ...match,
      players: match.players.map((p) =>
        p.isRadiant ? { ...p, kills: 0 } : p,
      ),
    };
    const enrichment = matchFactsEnrichment(bloodless, 42);
    expect(enrichment.killParticipation).toBeUndefined();
    expect(enrichment.lastHitsAtTen).toBe(38);
  });
});

describe("SPEC-0007 — Ukrainian period analysis", () => {
  it("renders findings, focus and coverage in Ukrainian without causal claims", () => {
    const report = analyzePeriod(1, contrastedHistory(), { locale: "uk" });
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
    const texts = report.findings.flatMap((f) => [
      f.title,
      f.best.label,
      f.worst.label,
      f.insight,
    ]);
    // Ukrainian prose is present...
    expect(texts.join(" ")).toMatch(/[а-яіїєґ]/i);
    // ...and no text claims a cause (the same hygiene the en suite pins).
    for (const text of [...texts, report.developmentFocus]) {
      expect(text.toLowerCase()).not.toMatch(
        /(?<!\p{L})(because|бо|тому що|через те|завдяки)(?!\p{L})/u,
      );
    }
  });

  it("throws the NO_HISTORY error message in Ukrainian", () => {
    expect(() =>
      analyzePeriod(1, [makeFacts(1)], { locale: "uk" }),
    ).toThrowError(/ранкед-матчів/);
  });
});
