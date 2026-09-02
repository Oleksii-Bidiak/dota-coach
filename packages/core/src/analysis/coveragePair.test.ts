import { describe, expect, it } from "vitest";

import { computeCoveragePair } from "./coveragePair";

describe("computeCoveragePair — the structured pair (01.5-06, D-21)", () => {
  it("returns the four raw counts as data, never a formatted string", () => {
    const pair = computeCoveragePair({
      stream: "damage",
      banked: 16,
      bankedAny: 1178,
      population: 1178,
    });
    expect(pair).toEqual({
      stream: "damage",
      banked: 16,
      bankedAny: 1178,
      population: 1178,
    });
  });

  it("a population of 0 renders zeroes on both halves, never divides or throws", () => {
    // The existing behaviour `formatCoveragePair` has always had — this
    // module only gives it a name and a home. If this ever computed
    // `banked / population`, this case would divide by zero instead of
    // returning a clean 0.
    const pair = computeCoveragePair({
      stream: "goldLostSteps",
      banked: 0,
      bankedAny: 0,
      population: 0,
    });
    expect(pair).toEqual({
      stream: "goldLostSteps",
      banked: 0,
      bankedAny: 0,
      population: 0,
    });
  });

  it("a stream present on zero rows still returns its pair, never nothing", () => {
    const pair = computeCoveragePair({
      stream: "itemStateDescriptors",
      banked: 0,
      bankedAny: 1178,
      population: 1178,
    });
    expect(pair).toEqual({
      stream: "itemStateDescriptors",
      banked: 0,
      bankedAny: 1178,
      population: 1178,
    });
  });

  it("never divides — a non-zero numerator against a zero population still returns the raw numbers", () => {
    // A shape that should never occur in practice (a positive count against
    // a zero population), but costs nothing to prove doesn't throw or
    // silently produce NaN/Infinity by computing a ratio nobody asked for.
    expect(() =>
      computeCoveragePair({
        stream: "damage",
        banked: 3,
        bankedAny: 3,
        population: 0,
      }),
    ).not.toThrow();
    const pair = computeCoveragePair({
      stream: "damage",
      banked: 3,
      bankedAny: 3,
      population: 0,
    });
    expect(Number.isFinite(pair.banked)).toBe(true);
    expect(Number.isFinite(pair.population)).toBe(true);
  });
});
