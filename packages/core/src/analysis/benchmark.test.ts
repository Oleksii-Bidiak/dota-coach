import { describe, expect, it } from "vitest";

import { compareToBenchmark } from "./benchmark";

describe("compareToBenchmark", () => {
  it("computes the rounded relative gap", () => {
    expect(compareToBenchmark(412, 520)).toEqual({
      value: 412,
      benchmark: 520,
      deltaPct: -21,
    });
    expect(compareToBenchmark(572, 520)?.deltaPct).toBe(10);
  });

  it("refuses to compare without a real benchmark", () => {
    expect(compareToBenchmark(412, undefined)).toBeUndefined();
    expect(compareToBenchmark(412, 0)).toBeUndefined();
    expect(compareToBenchmark(412, -5)).toBeUndefined();
    expect(compareToBenchmark(412, Number.NaN)).toBeUndefined();
  });
});
