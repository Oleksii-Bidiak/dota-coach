import { describe, expect, it } from "vitest";

import {
  GATE_SHUFFLES,
  mulberry32,
  percentile,
  scanWindows,
  shuffledGaps,
} from "./periodNull";

describe("scanWindows", () => {
  it("finds the winning and losing stretches with their win counts", () => {
    // 5 wins, 5 mixed (loss-first so no window ties the opening), 5 losses.
    const won = [
      ...Array.from({ length: 5 }, () => true),
      false,
      true,
      false,
      true,
      false,
      ...Array.from({ length: 5 }, () => false),
    ];
    const scan = scanWindows(won, 5);
    expect(scan.bestStart).toBe(0);
    expect(scan.bestWins).toBe(5);
    expect(scan.worstStart).toBe(10);
    expect(scan.worstWins).toBe(0);
    expect(scan.gap).toBe(1);
  });

  it("resolves ties to the most recent stretch — recent habits matter more", () => {
    // Uniform history: every window ties, so both picks land on the LAST one.
    const won = Array.from({ length: 12 }, (_, i) => i % 2 === 0);
    const scan = scanWindows(won, 4);
    expect(scan.bestStart).toBe(8);
    expect(scan.worstStart).toBe(8);
    expect(scan.gap).toBe(0);
  });

  it("reports a negative sentinel gap when no window fits", () => {
    const scan = scanWindows([true, false], 5);
    expect(scan.bestWins).toBe(-1);
    expect(scan.gap).toBeLessThan(0);
  });
});

describe("percentile (nearest rank)", () => {
  const oneToTen = Array.from({ length: 10 }, (_, i) => i + 1);

  it("is undefined on an empty sample", () => {
    expect(percentile([], 0.95)).toBeUndefined();
  });

  it("pins nearest-rank semantics", () => {
    expect(percentile(oneToTen, 0.95)).toBe(10); // ceil(9.5) = rank 10
    expect(percentile(oneToTen, 0.5)).toBe(5); // ceil(5) = rank 5
    expect(percentile(oneToTen, 0.05)).toBe(1);
    expect(percentile([7], 0.95)).toBe(7);
  });

  it("does not mutate its input", () => {
    const values = [3, 1, 2];
    percentile(values, 0.5);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe("mulberry32", () => {
  it("is deterministic per seed and produces values in [0, 1)", () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const first = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(first);
    for (const v of first) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(mulberry32(8)()).not.toBe(first[0]);
  });
});

describe("shuffledGaps — the uncensored null", () => {
  const alternating = Array.from({ length: 60 }, (_, i) => i % 2 === 0);

  it("is deterministic for a fixed seed", () => {
    expect(shuffledGaps(alternating, 20, 50, 1)).toEqual(
      shuffledGaps(alternating, 20, 50, 1),
    );
    expect(shuffledGaps(alternating, 20, 50, 2)).not.toEqual(
      shuffledGaps(alternating, 20, 50, 1),
    );
  });

  it("keeps every shuffle — nothing is censored by any gate", () => {
    // The real gap of a strict alternation is 0, yet the null still gets a
    // full sample: this is the property the sweep's original p95 violated
    // (it only collected shuffles that had already cleared the old fixed
    // gate, silently baking that gate into the "null").
    expect(scanWindows(alternating, 20).gap).toBe(0);
    const gaps = shuffledGaps(alternating, 20);
    expect(gaps).toHaveLength(GATE_SHUFFLES);
    expect(gaps.some((g) => g > 0)).toBe(true);
  });

  it("permutes rather than resamples — an all-wins history has no gap", () => {
    const gaps = shuffledGaps(
      Array.from({ length: 40 }, () => true),
      20,
      25,
    );
    expect(gaps).toEqual(Array.from({ length: 25 }, () => 0));
  });
});
