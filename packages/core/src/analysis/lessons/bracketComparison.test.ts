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
    const lesson = bracketComparisonLesson(9, "crusader", bench(), higher());
    expect(lesson).toBeDefined();
    expect(lesson?.source).toBe("bracket-comparison");
    // Both sample sizes appear in the output (acceptance criterion).
    expect(lesson?.why).toMatch(/n=12340/);
    expect(lesson?.why).toMatch(/n=8220/);
    expect(lesson?.why).toContain("Legend+Ancient");
    expect(lesson?.why).toContain("Crusader+Archon");
    expect(lesson?.why).toContain("you finished with 9");
    expect(lesson?.action).toContain("at most 5 deaths");
  });

  it("phrases direction, never cause", () => {
    const lesson = bracketComparisonLesson(9, "crusader", bench(), higher());
    const text = `${lesson?.why} ${lesson?.action}`.toLowerCase();
    for (const causal of ["because", "тому що", "бо ", "through"]) {
      expect(text).not.toContain(causal);
    }
  });

  it("stays silent when either sample is under 100", () => {
    expect(
      bracketComparisonLesson(
        9,
        "crusader",
        bench({ sampleSize: 99 }),
        higher(),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        "crusader",
        bench(),
        higher({ sampleSize: 99 }),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        "crusader",
        bench({ sampleSize: undefined }),
        higher(),
      ),
    ).toBeUndefined();
  });

  it("stays silent for the top pair — there is nobody above to compare to", () => {
    expect(
      bracketComparisonLesson(
        9,
        "divine",
        bench({ bracket: "divine" }),
        higher(),
      ),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(
        9,
        "immortal",
        bench({ bracket: "immortal" }),
        higher(),
      ),
    ).toBeUndefined();
  });

  it("stays silent when the player already meets the higher-pair standard", () => {
    expect(
      bracketComparisonLesson(5, "crusader", bench(), higher()),
    ).toBeUndefined();
  });

  it("stays silent when the averages coincide at the printed 0.1 precision", () => {
    // Real WK case: 5.210 vs 5.150 both print "5.2" — no visible direction,
    // "5.2 vs 5.2" is banal filler (analysis-quality: banal is a defect).
    expect(
      bracketComparisonLesson(
        9,
        "crusader",
        bench({ metrics: { deaths: 5.21 } }),
        higher({ metrics: { deaths: 5.15 } }),
      ),
    ).toBeUndefined();
    // And of course when the higher pair is outright worse.
    expect(
      bracketComparisonLesson(
        9,
        "crusader",
        bench({ metrics: { deaths: 5.1 } }),
        higher({ metrics: { deaths: 5.4 } }),
      ),
    ).toBeUndefined();
  });

  it("stays silent when either benchmark lacks the deaths average", () => {
    expect(
      bracketComparisonLesson(9, "crusader", bench({ metrics: {} }), higher()),
    ).toBeUndefined();
    expect(
      bracketComparisonLesson(9, "crusader", bench(), higher({ metrics: {} })),
    ).toBeUndefined();
  });
});

describe("bracketComparisonLesson — Ukrainian locale (SPEC-0007)", () => {
  it("renders Ukrainian prose around English pair labels and exact tokens", () => {
    const lesson = bracketComparisonLesson(
      9,
      "crusader",
      bench(),
      higher(),
      "uk",
    );
    expect(lesson?.why).toContain("Legend+Ancient");
    expect(lesson?.why).toContain("Crusader+Archon");
    expect(lesson?.why).toContain("ти завершив із 9");
    // Exact printed forms survive translation — the groundedness gate
    // traces these tokens (n=..., one-decimal averages).
    expect(lesson?.why).toMatch(/n=12340/);
    expect(lesson?.why).toMatch(/n=8220/);
    expect(lesson?.why).toContain("5.1");
    expect(lesson?.why).toContain("6.2");
    expect(lesson?.action).toContain("Щонайбільше 5 смертей");
  });

  it("phrases direction, never cause, in Ukrainian too", () => {
    const lesson = bracketComparisonLesson(
      9,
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
