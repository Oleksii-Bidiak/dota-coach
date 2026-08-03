import { describe, expect, it } from "vitest";

import {
  CAPACITY_INPUTS,
  capacityReport,
  maxEntitled,
  weeklyCallsPerAccount,
} from "./capacity";

/**
 * The sizing invariant is the one number in SPEC-0036 that a customer would
 * feel if it were wrong — and they would feel it as permanently missing data,
 * because playback cannot be backfilled (ADR-0013). So the arithmetic is
 * pinned, not trusted.
 */
describe("capture capacity", () => {
  it("costs 74 calls per account per week at the measured inputs", () => {
    // 2×18 ingest+capture for new matches, plus 0.25×150 for the weekly
    // empty-retry pass. Rounded up: half a call does not exist, and rounding
    // a customer's cost DOWN is the direction that oversells.
    expect(weeklyCallsPerAccount()).toBe(74);
  });

  it("pins 70 entitled accounts at the shipped daily cap", () => {
    expect(maxEntitled(1500)).toBe(70);
  });

  it("scales with the daily cap — the sanctioned lever, not an override", () => {
    // Founder decision D-4: there is no way past the formula, only a way to
    // move its inputs, which changes what we can actually deliver.
    // Not exactly double — the floor keeps the fractional seat, which is the
    // conservative direction (141, not 141.9).
    expect(maxEntitled(3000)).toBe(141);
    expect(maxEntitled(750)).toBe(35);
  });

  it("shrinks when the safety factor grows", () => {
    expect(maxEntitled(1500, { ...CAPACITY_INPUTS, safetyFactor: 4 })).toBe(35);
  });

  it("prices the empty-retry pass as WEEKLY — a daily one would be ×7", () => {
    // The §c.5 cadence is what makes `f·W` a weekly term. If a drain re-asked
    // every day, the real per-account cost would be 36 + 7×37.5 ≈ 299, and
    // capacity would be 17, not 70. This asserts the relationship the cadence
    // is protecting rather than restating the constant.
    const daily = Math.ceil(
      2 * CAPACITY_INPUTS.newMatchesPerWeek +
        7 *
          CAPACITY_INPUTS.neverParsesFraction *
          CAPACITY_INPUTS.inWindowMatches,
    );
    expect(daily).toBeGreaterThan(weeklyCallsPerAccount() * 3);
  });

  it("reports the inputs alongside the verdict, so a 422 can be argued with", () => {
    const report = capacityReport(70, 1500);
    expect(report).toMatchObject({ granted: 70, max: 70 });
    expect(report.formulaInputs).toMatchObject({
      dailyCallCap: 1500,
      weeklyCallsPerAccount: 74,
      weeklyCapacity: 10_500,
      safetyFactor: 2,
    });
  });
});
