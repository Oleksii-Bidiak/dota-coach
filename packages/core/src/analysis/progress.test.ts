import { describe, expect, it } from "vitest";

import type { MatchFacts } from "../domain/period";
import { DELTA_WINDOW, FOCUS_MIN_GAMES } from "../domain/progress";
import type { GameFocus } from "../domain/report";
import {
  computeFocusProgress,
  computeStatDeltas,
  describeFocusProgress,
  describeStatDelta,
  findCausalConnective,
} from "./progress";

const FOCUS_MATCH_ID = 9_000_000_000;
const T0 = 1_750_000_000;

/** Games are numbered from 1 = the first game AFTER the focus report. */
function makeFacts(index: number, overrides: Partial<MatchFacts> = {}) {
  return {
    matchId: FOCUS_MATCH_ID + index,
    heroId: 1,
    won: true,
    startDateTime: T0 + index * 3600,
    durationSeconds: 2400,
    role: "pos2",
    kills: 8,
    deaths: 5,
    assists: 10,
    goldPerMinute: 500,
    ...overrides,
  } satisfies MatchFacts;
}

const deathsFocus: GameFocus = {
  text: "Finish with at most 5 deaths next game.",
  metricId: "deaths",
  comparator: "<=",
  target: 5,
  insightId: "macro.deaths",
};

const history = (deaths: number[]): MatchFacts[] =>
  deaths.map((value, i) => makeFacts(i + 1, { deaths: value }));

describe("computeFocusProgress", () => {
  it("holds when at least 60% of the games met the focus", () => {
    // 4 of 6 games at or under 5 deaths → 67% ≥ the 60% bar.
    const progress = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([3, 5, 8, 4, 9, 5]),
    );
    expect(progress.verdict).toBe("holding");
    expect(progress.gamesConsidered).toBe(6);
    expect(progress.gamesHit).toBe(4);
    expect(progress.medianValue).toBe(5); // median of 3,4,5,5,8,9
  });

  it("does not hold when the games fall below the bar", () => {
    // 2 of 6 → 33%.
    const progress = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([9, 8, 3, 7, 10, 4]),
    );
    expect(progress.verdict).toBe("not-holding");
    expect(progress.gamesHit).toBe(2);
    expect(progress.medianValue).toBe(7.5);
  });

  it("stays silent below the minimum sample — no early verdict", () => {
    const progress = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([3, 4, 2, 5]),
    );
    expect(progress.gamesConsidered).toBe(4);
    expect(progress.gamesConsidered).toBeLessThan(FOCUS_MIN_GAMES);
    // All four met it — an eager implementation would call this "holding".
    expect(progress.verdict).toBe("insufficient-data");
  });

  it("ignores games played BEFORE the focus report", () => {
    const earlier = [
      makeFacts(-5, { deaths: 12 }),
      makeFacts(0, { deaths: 12 }), // the focus report's own match
    ];
    const progress = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      [...earlier, ...history([1, 2, 3, 4, 5, 6])],
    );
    expect(progress.gamesConsidered).toBe(6);
    expect(progress.gamesHit).toBe(5);
  });

  it("leaves games without the metric out and says so, instead of counting them as misses", () => {
    const focus: GameFocus = {
      text: "Die at most once before the 10:00 mark.",
      metricId: "laningDeaths",
      comparator: "<=",
      target: 1,
      insightId: "laning.deaths",
    };
    const facts = [
      ...[0, 1, 1, 2, 0].map((value, i) =>
        makeFacts(i + 1, { laningDeaths: value }),
      ),
      makeFacts(6), // never enriched — no laningDeaths
    ];
    const progress = computeFocusProgress(
      focus,
      { afterMatchId: FOCUS_MATCH_ID },
      facts,
    );
    expect(progress.gamesConsidered).toBe(5);
    expect(progress.gamesHit).toBe(4);
    expect(progress.verdict).toBe("holding");
    expect(progress.dataCoverage).toContain("1 of 6");
  });

  it("returns insufficient-data for a metric it cannot derive — never a fabricated value", () => {
    const focus: GameFocus = {
      text: "Place at least 3 observer wards per 10 minutes.",
      metricId: "wardsPer10",
      comparator: ">=",
      target: 3,
      insightId: "macro.vision",
    };
    const progress = computeFocusProgress(
      focus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([5, 5, 5, 5, 5, 5]),
    );
    expect(progress.verdict).toBe("insufficient-data");
    expect(progress.gamesConsidered).toBe(0);
    expect(progress.medianValue).toBeUndefined();
    expect(progress.dataCoverage).toContain("not derivable");
  });

  it("is deterministic across runs", () => {
    const facts = history([3, 5, 8, 4, 9, 5]);
    const first = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      facts,
    );
    const second = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      [...facts].reverse(),
    );
    expect(second).toEqual(first);
  });
});

/**
 * Two full delta windows, newest last: deaths improve 7 → 5, cs@10 present
 * throughout. Sized from the constant so raising the window is a one-line
 * change; the 6/7/8 and 4/5/6 cycles hold their medians at any window size.
 */
function twoFullWindows(): MatchFacts[] {
  const cycle = (around: number) =>
    Array.from({ length: DELTA_WINDOW }, (_, i) => around + ((i % 3) - 1));
  return [...cycle(7), ...cycle(5)].map((deaths, i) =>
    makeFacts(i + 1, { deaths, lastHitsAtTen: 40 + i }),
  );
}

describe("computeStatDeltas", () => {
  it("compares windows of at least 15 games (analysis-quality rule)", () => {
    // The rule mandates ≥15 games for a cross-match COMPARISON, and stat
    // deltas are one. Lowering this is a rule change, not a tuning knob:
    // DEATH_PATTERN_MIN_GAMES sits at 10 only because it compares nothing and
    // carries a written carve-out for exactly that reason.
    expect(DELTA_WINDOW).toBeGreaterThanOrEqual(15);
  });

  it("compares the last N games with the N before them, with sample sizes", () => {
    const deltas = computeStatDeltas(twoFullWindows());
    const deaths = deltas.find((d) => d.metricId === "deaths");
    expect(deaths).toEqual({
      metricId: "deaths",
      recentMedian: 5,
      priorMedian: 7,
      delta: -2,
      sampleRecent: DELTA_WINDOW,
      samplePrior: DELTA_WINDOW,
    });
    const cs = deltas.find((d) => d.metricId === "csAtTen");
    expect(cs?.sampleRecent).toBe(DELTA_WINDOW);
    // cs@10 climbs by 1 per game, so the two window medians sit N apart.
    expect(cs?.delta).toBe(DELTA_WINDOW);
    // killParticipation is never enriched in this fixture → omitted, not zero.
    expect(deltas.some((d) => d.metricId === "killParticipation")).toBe(false);
  });

  it("omits every metric when the prior window is short — never pads", () => {
    const short = twoFullWindows().slice(-(DELTA_WINDOW + 2));
    expect(short).toHaveLength(DELTA_WINDOW + 2);
    expect(computeStatDeltas(short)).toEqual([]);
  });

  it("omits a metric present on fewer than half the games in a window", () => {
    // One more than half of the recent window loses cs@10, which is exactly
    // what the "present on at least half" bar must reject.
    const stripped = Math.floor(DELTA_WINDOW / 2) + 1;
    const facts = twoFullWindows().map((f, i) =>
      i >= DELTA_WINDOW && i < DELTA_WINDOW + stripped
        ? { ...f, lastHitsAtTen: undefined }
        : f,
    );
    const deltas = computeStatDeltas(facts);
    expect(deltas.some((d) => d.metricId === "csAtTen")).toBe(false);
    expect(deltas.some((d) => d.metricId === "deaths")).toBe(true);
  });
});

describe("progress phrasing (statistical hygiene)", () => {
  const texts = (): string[] => {
    const holding = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([3, 5, 8, 4, 9, 5]),
    );
    const thin = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([3, 4]),
    );
    const deltas = computeStatDeltas(twoFullWindows());
    return [
      describeFocusProgress(holding),
      describeFocusProgress(thin),
      // Explicit lambda: point-free map would pass the index as the locale.
      ...deltas.map((delta) => describeStatDelta(delta)),
    ];
  };

  it("always shows the sample size next to the comparison", () => {
    for (const text of texts()) {
      expect(text).toMatch(/\d+\s+(of|and)\s+\d+|\d+ games/);
    }
  });

  it("never claims a cause", () => {
    for (const text of texts()) {
      expect(findCausalConnective(text)).toBeUndefined();
    }
  });

  it("flags causal connectives in both languages", () => {
    expect(findCausalConnective("Deaths dropped because of the focus")).toBe(
      "because",
    );
    expect(findCausalConnective("Менше смертей завдяки фокусу")).toBe(
      "завдяки",
    );
    // Verb forms from the judge-experiment misses (2026-07-18): the LLM
    // wrote "led to IMP -30"-style claims the old list never matched.
    expect(findCausalConnective("Low farm led to IMP -30")).toBe("led to");
    expect(findCausalConnective("Смерті призвели до поразки")).toBe("призвели");
    // ...but not inside an ordinary word that merely contains one.
    expect(findCausalConnective("Боротьба за руну")).toBeUndefined();
  });
});

describe("SPEC-0007 — Ukrainian progress phrasing", () => {
  it("renders the verdict line in Ukrainian with counts and median", () => {
    const progress = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      history([3, 5, 8, 4, 9, 5]),
      "uk",
    );
    const line = describeFocusProgress(progress, "uk");
    expect(line).toContain("Твій минулий фокус:");
    expect(line).toContain("тримаєш");
    expect(line).toContain("4 з 6 ігор");
    expect(line).toContain("медіана 5 — смерті");
  });

  it("uses 3-form plurals for the games-needed count", () => {
    // 5 games short → "ігор"; 4 short → "гри"; 1 short → "гра".
    const short = (played: number[]): string =>
      describeFocusProgress(
        computeFocusProgress(
          deathsFocus,
          { afterMatchId: FOCUS_MATCH_ID },
          history(played),
          "uk",
        ),
        "uk",
      );
    expect(short([])).toContain("Ще 5 ігор");
    expect(short([3])).toContain("Ще 4 гри");
    expect(short([3, 4, 5, 3])).toContain("Ще 1 гра");
  });

  it("renders coverage notes in Ukrainian and counts only games with data", () => {
    const progress = computeFocusProgress(
      deathsFocus,
      { afterMatchId: FOCUS_MATCH_ID },
      [...history([3, 4, 5, 3, 4, 5]), makeFacts(7, { deaths: undefined })],
      "uk",
    );
    expect(progress.dataCoverage).toBe(
      "1 з 7 ігор після фокуса не мають даних «смерті» і не рахуються",
    );
    const missing = computeFocusProgress(
      { ...deathsFocus, metricId: "wardsPer10" },
      { afterMatchId: FOCUS_MATCH_ID },
      history([3]),
      "uk",
    );
    expect(missing.dataCoverage).toContain("поки не виводиться");
  });

  it("renders stat deltas in Ukrainian without causal connectives", () => {
    const deltas = computeStatDeltas(twoFullWindows());
    expect(deltas.length).toBeGreaterThan(0);
    for (const delta of deltas) {
      const line = describeStatDelta(delta, "uk");
      expect(line).toContain("медіана");
      expect(line).toMatch(/\d+ і \d+/);
      expect(findCausalConnective(line)).toBeUndefined();
    }
  });
});

describe("computeFocusProgress — a goal the player chose (SPEC-0017 §F)", () => {
  /** Three games, one hour apart, all meeting a ≤5-deaths goal. */
  const games = [
    makeFacts(1, { deaths: 3 }),
    makeFacts(2, { deaths: 4 }),
    makeFacts(3, { deaths: 2 }),
  ];
  const at = (index: number) => games[index]!.startDateTime;

  it("judges only games played after the goal was set", () => {
    // Chosen just after the second game: the first two are someone else's
    // promise, and grading them would be a verdict on a commitment the player
    // had not made yet.
    const progress = computeFocusProgress(
      deathsFocus,
      { afterStartTime: at(1) },
      games,
    );
    expect(progress.gamesConsidered).toBe(1);
  });

  it("excludes a game that started at the very moment of choosing", () => {
    // Strict, not inclusive: a game already under way when the goal was set
    // was not played under it.
    const progress = computeFocusProgress(
      deathsFocus,
      { afterStartTime: at(0) },
      games,
    );
    expect(progress.gamesConsidered).toBe(2);
  });

  it("counts every game when the goal predates all of them", () => {
    const progress = computeFocusProgress(
      deathsFocus,
      { afterStartTime: at(0) - 1 },
      games,
    );
    expect(progress.gamesConsidered).toBe(3);
  });
});
