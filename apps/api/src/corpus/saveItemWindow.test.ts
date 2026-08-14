import type { DerivedDamageEvent } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import {
  agreementOf,
  behaviorBitSet,
  behaviorBitsPresent,
  burstEndingAt,
  decileOf,
  liftOf,
  percentileOf,
  pooledDecileEdges,
  survivedBursts,
} from "./saveItemWindow";

/**
 * SPEC-0066 §A/§B. The burst walker decides which deaths are eligible at all,
 * and the whole analysis is printed at three gap widths — so an off-by-one on
 * the gap comparison would move every number in the report in the same
 * direction and look like a finding.
 */

const hit = (timeSeconds: number, value = 100): DerivedDamageEvent => ({
  timeSeconds,
  clockSeconds: Math.floor(timeSeconds),
  attackerUnit: "npc_dota_hero_lion",
  targetUnit: "npc_dota_hero_axe",
  attackerTeam: 3,
  targetTeam: 2,
  value,
  health: 500,
  damageType: 1,
  damageCategory: 1,
  networth: 5000,
  lastHits: 40,
  damageSource: "npc_dota_hero_lion",
  targetSource: "npc_dota_hero_axe",
});

describe("behavior bits (SPEC-0066 §A)", () => {
  it("sees bit 38, which int32 bitwise operators cannot", () => {
    // item_blink on 7.41e. `274878432272 & (1 << 38)` is 0 in plain JS.
    expect(behaviorBitSet(274878432272, 38)).toBe(true);
    expect(behaviorBitSet(274878432272, 37)).toBe(false);
  });

  it("enumerates every position any value sets", () => {
    // 35184372088834 = 2⁴⁵ + 2 — the value SPEC-0053 §A.2 found on
    // `item_orb_of_venom` and `item_mage_slayer`.
    expect(behaviorBitsPresent([0, 2, 35184372088834])).toEqual([1, 45]);
  });

  it("counts a 2×2 table on the main diagonal and reports the inverse", () => {
    const table = agreementOf([
      { predicted: true, activated: true },
      { predicted: true, activated: true },
      { predicted: false, activated: false },
      { predicted: true, activated: false },
    ]);
    expect(table.truePositive).toBe(2);
    expect(table.falsePositive).toBe(1);
    expect(table.trueNegative).toBe(1);
    expect(table.agreement).toBeCloseTo(0.75);
    expect(table.invertedAgreement).toBeCloseTo(0.25);
  });
});

describe("burstEndingAt (SPEC-0066 §B.2)", () => {
  it("chains entries whose gaps are ≤ the bar and stops at the first wider one", () => {
    const burst = burstEndingAt(
      [hit(10), hit(14), hit(16), hit(18)],
      19,
      2,
      10,
    );
    expect(burst?.startSeconds).toBe(14);
    expect(burst?.entryCount).toBe(3);
    expect(burst?.lengthSeconds).toBe(5);
    expect(burst?.totalValue).toBe(300);
  });

  it("includes a gap exactly ON the bar — the comparison is ≤, not <", () => {
    const burst = burstEndingAt([hit(10), hit(12), hit(14)], 15, 2, 10);
    expect(burst?.startSeconds).toBe(10);
    expect(burst?.entryCount).toBe(3);
  });

  it("never reaches further back than the cap", () => {
    const burst = burstEndingAt(
      [hit(1), hit(2), hit(3), hit(4), hit(5), hit(6)],
      6.5,
      2,
      3,
    );
    expect(burst?.startSeconds).toBe(4);
    expect(burst?.lengthSeconds).toBeCloseTo(2.5);
  });

  it("ignores entries after the anchor", () => {
    const burst = burstEndingAt([hit(10), hit(20)], 12, 2, 10);
    expect(burst?.startSeconds).toBe(10);
    expect(burst?.entryCount).toBe(1);
  });

  it("is undefined when nothing lands inside the capped window", () => {
    // «No incoming damage on record» is not a burst of length zero.
    expect(burstEndingAt([hit(10)], 30, 2, 10)).toBeUndefined();
    expect(burstEndingAt([], 30, 2, 10)).toBeUndefined();
  });

  it("gives a single entry a real length — the anchor is the death, not the hit", () => {
    const burst = burstEndingAt([hit(28)], 30, 2, 10);
    expect(burst?.entryCount).toBe(1);
    expect(burst?.lengthSeconds).toBe(2);
  });
});

describe("survivedBursts (SPEC-0066 §B.3 control)", () => {
  const stream = [hit(10), hit(11), hit(12), hit(40), hit(41), hit(70)];

  it("returns maximal clusters anchored on their own last entry", () => {
    const bursts = survivedBursts(stream, [], 2, 10);
    expect(bursts.map((burst) => burst.startSeconds)).toEqual([10, 40, 70]);
    expect(bursts[0]?.lengthSeconds).toBe(2);
    expect(bursts[2]?.lengthSeconds).toBe(0);
  });

  it("drops the cluster the hero died in", () => {
    const bursts = survivedBursts(stream, [12], 2, 10);
    expect(bursts.map((burst) => burst.startSeconds)).toEqual([40, 70]);
  });

  it("drops a cluster whose killing blow lands within the gap after it", () => {
    // The death is 1.5 s after the last logged entry — inside the 2 s gap, so
    // that cluster IS the killing burst and may not control for itself.
    const bursts = survivedBursts(stream, [42.5], 2, 10);
    expect(bursts.map((burst) => burst.startSeconds)).toEqual([10, 70]);
  });

  it("keeps a cluster whose death is far enough away to be a different fight", () => {
    const bursts = survivedBursts(stream, [55], 2, 10);
    expect(bursts).toHaveLength(3);
  });
});

describe("stratification", () => {
  it("takes percentiles on a 0–100 scale", () => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentileOf(values, 50)).toBe(5);
    expect(percentileOf(values, 90)).toBe(9);
    expect(percentileOf([], 90)).toBe(0);
  });

  it("puts a value sitting exactly on a cut in the LOWER decile", () => {
    const edges = pooledDecileEdges([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(decileOf(1, edges)).toBe(0);
    expect(decileOf(1.5, edges)).toBe(1);
    expect(decileOf(1000, edges)).toBe(9);
  });

  it("weights strata by their pooled population and counts the ones it drops", () => {
    const result = liftOf([
      {
        treatmentHits: 8,
        treatmentTotal: 10,
        controlHits: 3,
        controlTotal: 10,
      },
      {
        treatmentHits: 1,
        treatmentTotal: 10,
        controlHits: 0,
        controlTotal: 10,
      },
      { treatmentHits: 5, treatmentTotal: 5, controlHits: 0, controlTotal: 0 },
    ]);
    expect(result.stratifiedLift).toBeCloseTo(30);
    expect(result.usableStrata).toBe(2);
    expect(result.skippedStrata).toBe(1);
    // The unstratified figure reads the whole pool INCLUDING the stratum with
    // no control arm (14/25 against 3/20), which is exactly why the spec prints
    // both — it is 11 pp away from the weighted one on four made-up rows.
    expect(result.unstratifiedLift).toBeCloseTo(41);
  });
});
