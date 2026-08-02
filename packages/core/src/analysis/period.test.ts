import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "../domain/match";
import type { MatchFacts, PeriodReport } from "../domain/period";
import { PERIOD_FACTORS } from "../domain/period";
import {
  analyzePeriod,
  matchFactsEnrichment,
  MIN_HISTORY_GAMES,
  PeriodAnalysisError,
  SESSION_GAP_SECONDS,
  sessionOpeners,
  WINDOW_MIN,
  WINDOW_TARGET,
} from "./period";
import { GATE_SHUFFLES } from "./periodNull";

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
    // Dedicated 45-game fixture: a 45-game history runs its OWN null at
    // window 15, and contrastedHistory().slice(0, 45) ties its p95 exactly
    // (46.7 pp vs 46.7 pp, measured 2026-08-03) — a tie fails the strict
    // gate. This contrast (86.7 pp vs p95 ≤ 53.3 across seeds 1–5) passes.
    const facts = Array.from({ length: 45 }, (_, i) =>
      makeFacts(i, {
        won: i < 15 ? i !== 7 : i < 30 ? i % 2 === 0 : i === 37,
      }),
    );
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

  it("fails a gap that exactly TIES the null's p95 — strict >, ties lose", () => {
    // contrastedHistory().slice(0, 45) runs window 15 over 45 games and its
    // real gap (7/15 = 46.7 pp) exactly EQUALS its null's p95 (measured
    // 2026-08-03, identical across seeds 1–5 and 200→1000 shuffles). The
    // spec says ties fail (conservative); a gate relaxed to >= turns this
    // exact input into a report and fails here.
    const facts = contrastedHistory().slice(0, 45);
    try {
      analyzePeriod(42, facts);
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(PeriodAnalysisError);
      expect((error as PeriodAnalysisError).code).toBe(
        "WINDOWS_INDISTINGUISHABLE",
      );
      // Both quoted numbers are the same — the tie is visible to the player.
      expect((error as PeriodAnalysisError).message).toMatch(/\(47 pp\)/);
      expect((error as PeriodAnalysisError).message).toMatch(/p95: 47 pp/);
    }
  });

  it("refuses a gap the player's own shuffled history produces (mutation killer)", () => {
    // 12/20 → 10/20 → 8/20: a 20 pp real gap — comfortably past the old
    // fixed 15 pp floor, and well inside this history's own null (p95 45 pp
    // at seeds 1–5, measured 2026-08-03). A revert to the fixed-gap gate
    // turns this into a report and fails here.
    const facts = Array.from({ length: 60 }, (_, i) =>
      makeFacts(i, {
        won:
          i < 20
            ? i % 2 === 0 || i === 1 || i === 3
            : i < 40
              ? i % 2 === 0
              : i % 2 === 0 && i % 5 !== 0,
      }),
    );
    try {
      analyzePeriod(42, facts);
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(PeriodAnalysisError);
      expect((error as PeriodAnalysisError).code).toBe(
        "WINDOWS_INDISTINGUISHABLE",
      );
      // The refusal quotes both numbers so the player can verify it.
      expect((error as PeriodAnalysisError).message).toMatch(/\(20 pp\)/);
      expect((error as PeriodAnalysisError).message).toMatch(/p95: 45 pp/);
    }
  });

  it("admits a report only past its own noise and says so in the report", () => {
    const report = analyzePeriod(42, contrastedHistory());
    expect(report.noiseGate.shuffles).toBe(GATE_SHUFFLES);
    expect(report.noiseGate.realGap).toBeCloseTo(0.6, 10);
    expect(report.noiseGate.shuffledP95).toBeCloseTo(0.45, 10);
    expect(report.noiseGate.realGap).toBeGreaterThan(
      report.noiseGate.shuffledP95,
    );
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
      "warm-up",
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

/**
 * 60 games in 15 clean sessions of 4 (300 s between games inside a session,
 * ~7 h between sessions), with the SAME win contrast the main fixture uses
 * (17/20 → 10/20 → 5/20 — measured past its own null: 60 pp vs p95 45).
 * Slump wins sit on the third game of each session, so every slump opener
 * is a loss — the split the factor exists to see.
 */
function sessionedHistory(): MatchFacts[] {
  return Array.from({ length: 60 }, (_, i) => {
    const session = Math.floor(i / 4);
    const inSession = i % 4;
    return makeFacts(i, {
      won: i < 20 ? i % 7 !== 3 : i < 40 ? i % 2 === 0 : i % 4 === 2,
      startDateTime: T0 + session * 10 * HOUR + inSession * 2700,
    });
  });
}

describe("analyzePeriod — warm-up factor (SPEC-0002 factor 7)", () => {
  const report = analyzePeriod(42, sessionedHistory());
  const warmup = report.findings.find((f) => f.factor === "warm-up");

  it("splits session openers against the rest in both windows", () => {
    expect(warmup).toBeDefined();
    // Best window: games 1–20 (start 0 and 1 tie at 17 wins; ties go to the
    // most recent), so its openers are 4, 8, 12, 16, 20 — all won. The
    // history's first game never counts as an opener, but here it sits
    // outside the window anyway. Worst window (40–59): openers 40, 44, 48,
    // 52, 56 all lost.
    expect(warmup!.best.label).toMatch(/5\/5/);
    expect(warmup!.worst.label).toMatch(/0\/5/);
    // sample = the window's opener count, the scarce denominator.
    expect(warmup!.best.sample).toBe(5);
    expect(warmup!.worst.sample).toBe(5);
  });

  it("quotes the history-wide split with both sample sizes", () => {
    // 14 openers (9 won = 64%), 45 later games (22 won = 49%).
    expect(warmup!.insight).toMatch(/64%/);
    expect(warmup!.insight).toMatch(/14 games/);
    expect(warmup!.insight).toMatch(/49%/);
    expect(warmup!.insight).toMatch(/45 games/);
    expect(warmup!.insight).toMatch(/correlation/);
  });

  it("is deterministic with the factor firing", () => {
    expect(JSON.stringify(analyzePeriod(42, sessionedHistory()))).toBe(
      JSON.stringify(report),
    );
  });

  it("drops into dataCoverage when a window has too few openers", () => {
    // The main fixture: games 0–39 are 6 h apart (every game its own
    // session), the slump is back-to-back — so the best window has no
    // "later games" and the worst has one opener. Both bars fail.
    const dropped = analyzePeriod(42, contrastedHistory());
    expect(dropped.findings.map((f) => f.factor)).not.toContain("warm-up");
    expect(dropped.dataCoverage).toMatch(/too few session openers/);
  });

  it("drops on a single-session history (no openers at all)", () => {
    const facts = contrastedHistory().map((f, i) => ({
      ...f,
      startDateTime: T0 + i * 2700, // 300 s gaps: one long sitting
    }));
    const report = analyzePeriod(42, facts);
    expect(report.findings.map((f) => f.factor)).not.toContain("warm-up");
    expect(report.dataCoverage).toMatch(/too few session openers/);
  });

  it("never counts the history's first game as an opener (pin)", () => {
    // 10 sessions of 6 → exactly 9 knowable openers, one under the ≥10
    // history bar. This pins the warmup-level exclusion (the `firstId`
    // filter inside the factor); the sessionOpeners-level exclusion and the
    // exact gap boundary are pinned by the direct unit test below.
    const facts = contrastedHistory().map((f, i) => {
      const session = Math.floor(i / 6);
      const inSession = i % 6;
      return {
        ...f,
        startDateTime: T0 + session * 10 * HOUR + inSession * 2700,
      };
    });
    const report = analyzePeriod(42, facts);
    expect(report.findings.map((f) => f.factor)).not.toContain("warm-up");
    expect(report.dataCoverage).toMatch(/too few session openers/);
  });

  it("never frames the split as live/in-match guidance (fair play)", () => {
    // The main fair-play sweep runs on contrastedHistory, where this factor
    // drops — so its strings need their own pass, on the report they fire in.
    const text = JSON.stringify(report);
    expect(text).not.toMatch(/\blive\b|overlay|during (this|the) match/i);
  });
});

describe("sessionOpeners", () => {
  it("excludes the first game and honors the exact gap boundary", () => {
    // g1 starts exactly SESSION_GAP_SECONDS after g0 ends → opener (>=);
    // g2 starts one second under the threshold after g1 ends → not one.
    // g0 is never an opener no matter its spacing — its previous game is
    // outside the fetched history, so its status is unknowable.
    const duration = 2400;
    const facts = [
      makeFacts(0, { startDateTime: T0, durationSeconds: duration }),
      makeFacts(1, {
        startDateTime: T0 + duration + SESSION_GAP_SECONDS,
        durationSeconds: duration,
      }),
      makeFacts(2, {
        startDateTime:
          T0 + 2 * duration + SESSION_GAP_SECONDS + (SESSION_GAP_SECONDS - 1),
        durationSeconds: duration,
      }),
    ];
    const openers = sessionOpeners(facts, SESSION_GAP_SECONDS);
    expect(openers.has(facts[0]!.matchId)).toBe(false);
    expect(openers.has(facts[1]!.matchId)).toBe(true);
    expect(openers.has(facts[2]!.matchId)).toBe(false);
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

/**
 * Reproduces what the API actually does (SPEC-0002): the deep payload is
 * fetched for the two chosen windows only, so a deep-only metric exists
 * exactly there. `middle` fills the rest of the history, i.e. the case where
 * the metric really does span the history.
 */
function withCsAtTen(
  facts: MatchFacts[],
  values: { best: number; worst: number; middle?: number },
): MatchFacts[] {
  const draft = analyzePeriod(42, facts);
  const inside = (
    f: MatchFacts,
    w: { startDateTime: number; endDateTime: number },
  ) => f.startDateTime >= w.startDateTime && f.startDateTime <= w.endDateTime;
  return facts.map((f) => {
    const lastHitsAtTen = inside(f, draft.best)
      ? values.best
      : inside(f, draft.worst)
        ? values.worst
        : values.middle;
    return lastHitsAtTen === undefined ? f : { ...f, lastHitsAtTen };
  });
}

describe("analyzePeriod — the performance baseline is history, not the windows", () => {
  const performance = (report: PeriodReport) =>
    report.findings.find((f) => f.factor === "performance-median")!;

  it("compares a metric against the history when the history carries it", () => {
    // 90 / 10 in the windows against 40 in between makes cs@10 the strongest
    // mover, so the insight is about the metric under test — and its median is
    // the one over all 60 games (40), never the 50 the two windows alone give.
    const facts = withCsAtTen(contrastedHistory(), {
      best: 90,
      worst: 10,
      middle: 40,
    });
    const finding = performance(analyzePeriod(42, facts));
    expect(finding.best.label).toContain("cs@10 90");
    expect(finding.worst.label).toContain("cs@10 10");
    expect(finding.insight).toContain("cs@10 moved the most");
    expect(finding.insight).toContain("over 60 games is 40");
  });

  it("drops a metric only the two windows carry, and names it in coverage", () => {
    const facts = withCsAtTen(contrastedHistory(), { best: 55, worst: 30 });
    const report = analyzePeriod(42, facts);
    const finding = performance(report);
    // cs@10 is on every game of both windows — but those windows are the
    // extremes by construction, so their median is not "your history median".
    expect(finding.best.label).not.toContain("cs@10");
    expect(finding.worst.label).not.toContain("cs@10");
    expect(report.dataCoverage).toContain("cs@10");
    // The metrics the summary rows carry still make the comparison.
    expect(finding.best.label).toContain("GPM");
  });

  it("keeps the metric when the two windows ARE the whole history", () => {
    // 30 games, two disjoint 15-game windows: nothing is left unmeasured, so
    // the window medians are the history medians.
    const facts = Array.from({ length: 30 }, (_, i) =>
      makeFacts(i, { won: i < 15 ? i % 5 !== 4 : i % 5 === 1 }),
    );
    const report = analyzePeriod(
      42,
      withCsAtTen(facts, { best: 55, worst: 30 }),
    );
    expect(report.best.games + report.worst.games).toBe(facts.length);
    expect(performance(report).best.label).toContain("cs@10 55");
  });

  it("names the games the median was computed over (sample size)", () => {
    const report = analyzePeriod(42, contrastedHistory());
    expect(performance(report).insight).toContain("over 60 games");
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
      players: match.players.map((p) => (p.isRadiant ? { ...p, kills: 0 } : p)),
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
