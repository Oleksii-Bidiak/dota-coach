import { describe, expect, it } from "vitest";

import type { HeroBenchmark } from "../benchmark";
import { makeBenchmarkMinutes } from "../fixtures";
import { bracketComparisonLesson } from "./bracketComparison";

const bench = (overrides: Partial<HeroBenchmark> = {}): HeroBenchmark => ({
  heroId: 42,
  bracket: "crusader",
  minutes: makeBenchmarkMinutes({ deathsAt35: 6.2, matchCount: 8220 }),
  poolSize: 8220,
  metrics: { deaths: 6.2 },
  sampleSize: 8220,
  ...overrides,
});

const higher = (overrides: Partial<HeroBenchmark> = {}): HeroBenchmark =>
  bench({
    bracket: "legend",
    minutes: makeBenchmarkMinutes({ deathsAt35: 5.1, matchCount: 12340 }),
    poolSize: 12340,
    metrics: { deaths: 5.1 },
    sampleSize: 12340,
    ...overrides,
  });

describe("bracketComparisonLesson (SPEC-0005 §3)", () => {
  it("forms a full lesson: direction with both sample sizes, target from the higher pair", () => {
    const lesson = bracketComparisonLesson(
      9,
      35,
      "crusader",
      bench(),
      higher(),
    );
    expect(lesson).toBeDefined();
    expect(lesson?.source).toBe("bracket-comparison");
    // Both sample sizes appear in the output (acceptance criterion).
    expect(lesson?.why).toMatch(/n=12340/);
    expect(lesson?.why).toMatch(/n=8220/);
    expect(lesson?.why).toContain("Legend+Ancient");
    expect(lesson?.why).toContain("Crusader+Archon");
    expect(lesson?.why).toContain("you had 9");
    expect(lesson?.why).toContain("By 35:00");
    expect(lesson?.action).toContain("at most 5 deaths by 35:00");
  });

  it("phrases direction, never cause", () => {
    const lesson = bracketComparisonLesson(
      9,
      35,
      "crusader",
      bench(),
      higher(),
    );
    const text = `${lesson?.why} ${lesson?.action}`.toLowerCase();
    for (const causal of ["because", "тому що", "бо ", "through"]) {
      expect(text).not.toContain(causal);
    }
  });

  it("stays silent when either sample is under 100", () => {
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({
          minutes: makeBenchmarkMinutes({ deathsAt35: 6.2, matchCount: 99 }),
        }),
        higher(),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench(),
        higher({
          minutes: makeBenchmarkMinutes({ deathsAt35: 5.1, matchCount: 99 }),
        }),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({ minutes: [] }),
        higher(),
      ),
    ).toBeUndefined();
  });

  it("stays silent for the top pair — there is nobody above to compare to", () => {
    expect(
      bracketComparisonLesson(
        9,
        35,
        "divine",
        bench({ bracket: "divine" }),
        higher(),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        35,
        "immortal",
        bench({ bracket: "immortal" }),
        higher(),
      ),
    ).toBeUndefined();
  });

  it("stays silent when the player already meets the higher-pair standard", () => {
    expect(
      bracketComparisonLesson(5, 35, "crusader", bench(), higher()),
    ).toBeUndefined();
  });

  it("stays silent when the averages coincide at the printed 0.1 precision", () => {
    // Real WK case: 5.210 vs 5.150 both print "5.2" — no visible direction,
    // "5.2 vs 5.2" is banal filler (analysis-quality: banal is a defect).
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({
          minutes: makeBenchmarkMinutes({ deathsAt35: 5.21, matchCount: 8220 }),
        }),
        higher({
          minutes: makeBenchmarkMinutes({
            deathsAt35: 5.15,
            matchCount: 12340,
          }),
        }),
      ),
    ).toBeUndefined();
    // And of course when the higher pair is outright worse.
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({
          minutes: makeBenchmarkMinutes({ deathsAt35: 5.1, matchCount: 8220 }),
        }),
        higher({
          minutes: makeBenchmarkMinutes({ deathsAt35: 5.4, matchCount: 12340 }),
        }),
      ),
    ).toBeUndefined();
  });

  it("stays silent unless both pools are the same kind of population (SPEC-0009)", () => {
    // A role-filtered own pool against an all-roles higher pool would put two
    // different populations in one sentence.
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({ role: "pos1" }),
        higher(),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench(),
        higher({ role: "pos1" }),
      ),
    ).toBeUndefined();
    // Same role on both sides is a fair comparison.
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({ role: "pos1" }),
        higher({ role: "pos1" }),
      ),
    ).toBeDefined();
  });

  it("reads every number at the minute it was asked for", () => {
    // The fixture series is linear, so minute 20 holds 4/7 of the 35:00 values:
    // own 3.54, higher 2.91 — still a real direction, but different numbers.
    const lesson = bracketComparisonLesson(
      6,
      20,
      "crusader",
      bench(),
      higher(),
    );
    expect(lesson?.why).toContain("20:00");
    expect(lesson?.why).toContain("3.5");
    expect(lesson?.why).toContain("2.9");
    expect(lesson?.action).toContain("by 20:00");
  });

  it("stays silent when either benchmark lacks the deaths average", () => {
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench({ minutes: [] }),
        higher(),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        35,
        "crusader",
        bench(),
        higher({ minutes: [] }),
      ),
    ).toBeUndefined();
  });
});

describe("bracketComparisonLesson — Ukrainian locale (SPEC-0007)", () => {
  it("renders Ukrainian prose around English pair labels and exact tokens", () => {
    const lesson = bracketComparisonLesson(
      9,
      35,
      "crusader",
      bench(),
      higher(),
      "uk",
    );
    expect(lesson?.why).toContain("Legend+Ancient");
    expect(lesson?.why).toContain("Crusader+Archon");
    expect(lesson?.why).toContain("у тебе 9");
    expect(lesson?.why).toContain("До 35:00");
    // Exact printed forms survive translation — the groundedness gate
    // traces these tokens (n=..., one-decimal averages).
    expect(lesson?.why).toMatch(/n=12340/);
    expect(lesson?.why).toMatch(/n=8220/);
    expect(lesson?.why).toContain("5.1");
    expect(lesson?.why).toContain("6.2");
    expect(lesson?.action).toContain("Щонайбільше 5 смертей до 35:00");
  });

  it("phrases direction, never cause, in Ukrainian too", () => {
    const lesson = bracketComparisonLesson(
      9,
      35,
      "crusader",
      bench(),
      higher(),
      "uk",
    );
    const text = `${lesson?.why} ${lesson?.action}`.toLowerCase();
    for (const causal of ["because", "тому що", "бо ", "завдяки", "через"]) {
      expect(text).not.toContain(causal);
    }
  });
});
