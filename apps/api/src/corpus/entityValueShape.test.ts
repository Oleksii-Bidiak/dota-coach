/**
 * RED test for the entity-layer batch value-shape classifier (01.7-09).
 * Pins the four `<behavior>` bullets from the plan before any implementation
 * exists: constant, counter, the below-minimum undecidable (never falling
 * through to a shape), and — the fourth bullet, "the classification function
 * is pure and unit-tested against fixtures" — coverage of every shape the
 * taxonomy names (`enumerated`, `continuous`, `clock-coupled` included, even
 * though the live census artifact never itself produces the clocked shapes).
 */
import { describe, expect, it } from "vitest";

import {
  DEFAULT_SHAPE_BAR,
  classifyFamilyShape,
  shuffledEnumerationControl,
  type EnumeratedFamilySample,
} from "./entityValueShape";

describe("classifyFamilyShape", () => {
  it("classifies a single-value family as constant, reporting the value and sample count", () => {
    const shape = classifyFamilyShape({
      sampleCount: 3145,
      replayCount: 11,
      valueCounts: [{ value: "false", count: 3145 }],
    });
    expect(shape).toEqual({
      kind: "constant",
      value: "false",
      sampleCount: 3145,
    });
  });

  it("classifies a small complete value set as enumerated, reporting the set and total", () => {
    const shape = classifyFamilyShape({
      sampleCount: 3145,
      replayCount: 11,
      valueCounts: [
        { value: "2", count: 2232 },
        { value: "3", count: 11 },
        { value: "4", count: 30 },
        { value: "5", count: 820 },
        { value: "6", count: 39 },
        { value: "7", count: 7 },
        { value: "8", count: 6 },
      ],
    });
    expect(shape.kind).toBe("enumerated");
    if (shape.kind === "enumerated") {
      expect(shape.values).toHaveLength(7);
      expect(shape.total).toBe(3145);
    }
  });

  it("classifies values increasing monotonically against the clock on every adjacent pair as counter, reporting the monotone rate", () => {
    const shape = classifyFamilyShape({
      sampleCount: 500,
      replayCount: 11,
      orderedSamples: [
        { clockSeconds: 0, value: 0 },
        { clockSeconds: 60, value: 1 },
        { clockSeconds: 120, value: 1 },
        { clockSeconds: 180, value: 4 },
        { clockSeconds: 240, value: 9 },
      ],
    });
    expect(shape.kind).toBe("counter");
    if (shape.kind === "counter") {
      expect(shape.monotoneRate).toBe(1);
      expect(shape.pairs).toBe(4);
    }
  });

  it("classifies a clock-correlated (but not strictly monotone) series as clock-coupled", () => {
    const shape = classifyFamilyShape({
      sampleCount: 500,
      replayCount: 11,
      orderedSamples: [
        { clockSeconds: 0, value: 0 },
        { clockSeconds: 60, value: 10 },
        { clockSeconds: 120, value: 9 },
        { clockSeconds: 180, value: 40 },
        { clockSeconds: 240, value: 39 },
        { clockSeconds: 300, value: 70 },
      ],
    });
    expect(shape.kind).toBe("clock-coupled");
    if (shape.kind === "clock-coupled") {
      expect(Math.abs(shape.correlation)).toBeGreaterThanOrEqual(
        DEFAULT_SHAPE_BAR.clockCorrelationThreshold,
      );
    }
  });

  it("classifies a numeric range above the enumerated ceiling but complete as continuous with an exact median", () => {
    const values = Array.from({ length: 20 }, (_, i) => ({
      value: String(i),
      count: 10,
    }));
    const shape = classifyFamilyShape({
      sampleCount: 200,
      replayCount: 11,
      valueCounts: values,
      min: 0,
      max: 19,
    });
    expect(shape.kind).toBe("continuous");
    if (shape.kind === "continuous") {
      expect(shape.min).toBe(0);
      expect(shape.max).toBe(19);
      expect(shape.median).not.toBeNull();
    }
  });

  it("classifies a census-capped numeric family as continuous with an unavailable median", () => {
    const shape = classifyFamilyShape({
      sampleCount: 3145,
      replayCount: 11,
      distinctAtLeast: 37,
      min: 0,
      max: 3198.5,
    });
    expect(shape.kind).toBe("continuous");
    if (shape.kind === "continuous") {
      expect(shape.median).toBeNull();
      expect(shape.medianUnavailable).toBeDefined();
    }
  });

  it("classifies a family below the pre-registered minimum sample/replay bar as undecidable and NEVER falls through to a shape", () => {
    const shape = classifyFamilyShape({
      sampleCount: 40,
      replayCount: 11,
      valueCounts: [{ value: "0", count: 40 }],
    });
    expect(shape.kind).toBe("undecidable");
    if (shape.kind === "undecidable") {
      expect(shape.sampleCount).toBe(40);
      expect(shape.replayCount).toBe(11);
    }

    const belowReplayFloor = classifyFamilyShape({
      sampleCount: 3145,
      replayCount: 2,
      valueCounts: [{ value: "0", count: 3145 }],
    });
    expect(belowReplayFloor.kind).toBe("undecidable");
  });

  it("classifies a family with no valueCounts, no range and no ordered samples as undecidable", () => {
    const shape = classifyFamilyShape({ sampleCount: 3145, replayCount: 11 });
    expect(shape.kind).toBe("undecidable");
  });

  it("is a pure function: the same input always produces the same output", () => {
    const input = {
      sampleCount: 3145,
      replayCount: 11,
      valueCounts: [
        { value: "false", count: 3144 },
        { value: "true", count: 1 },
      ],
    };
    expect(classifyFamilyShape(input)).toEqual(classifyFamilyShape(input));
  });
});

describe("shuffledEnumerationControl", () => {
  it("is deterministic across runs given the same seed", () => {
    const families: EnumeratedFamilySample[] = Array.from(
      { length: 10 },
      (_, i) => ({
        family: `family-${i}`,
        sampleCount: 300,
        valueCounts: [
          { value: `v${i}a`, count: 150 },
          { value: `v${i}b`, count: 150 },
        ],
      }),
    );
    const first = shuffledEnumerationControl(families);
    const second = shuffledEnumerationControl(families);
    expect(first).toEqual(second);
  });

  it("PASSES (low shuffled-enumerated rate) when families draw from genuinely disjoint value universes", () => {
    // 20 families, each with a wide, MUTUALLY EXCLUSIVE value range (family i
    // owns values in [i*100, i*100+99]) — a shuffled draw pulling from other
    // families' ranges should scatter across many distinct values.
    const families: EnumeratedFamilySample[] = Array.from(
      { length: 20 },
      (_, i) => ({
        family: `family-${i}`,
        sampleCount: 300,
        valueCounts: Array.from({ length: 8 }, (_, j) => ({
          value: String(i * 100 + j),
          count: 300 / 8,
        })),
      }),
    );
    const result = shuffledEnumerationControl(families);
    expect(result.tested).toBe(20);
    expect(result.pass).toBe(true);
  });

  it("FAILS (high shuffled-enumerated rate) when every family shares the SAME tiny value universe", () => {
    // Every family draws from the SAME 2-value pool ("false"/"true") — a
    // shuffled draw from any other family will ALSO look enumerated, because
    // the whole corpus (not just this family) is small-cardinality.
    const families: EnumeratedFamilySample[] = Array.from(
      { length: 10 },
      (_, i) => ({
        family: `family-${i}`,
        sampleCount: 300,
        valueCounts: [
          { value: "false", count: 299 },
          { value: "true", count: 1 },
        ],
      }),
    );
    const result = shuffledEnumerationControl(families);
    expect(result.pass).toBe(false);
  });

  it("is a no-op (0 tested, trivially passing) with fewer than 2 families", () => {
    const result = shuffledEnumerationControl([
      {
        family: "only-one",
        sampleCount: 10,
        valueCounts: [{ value: "0", count: 10 }],
      },
    ]);
    expect(result.tested).toBe(0);
    expect(result.pass).toBe(true);
  });
});
