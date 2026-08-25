import { describe, expect, it } from "vitest";

import {
  describeFieldShape,
  FIELD_SHAPE_ENUM_CEILING,
  type FieldValueProfile,
} from "./fieldShape";

/**
 * SPEC-0090 §C, every branch, including the three refusal outcomes that stop
 * a guess from ever being written as a decoded meaning.
 */
describe("describeFieldShape", () => {
  it("decomposes a union-of-powers-of-two set into a bitmaskCandidate, one row per bit", () => {
    // Mirrors the `behavior` precedent (SPEC-0066): a witnessed combination
    // alongside standalone single-bit readings, spread across a wide enough
    // span to clear the density guard (below) the way a genuine sparse flag
    // field does — unlike `m_iCurrentLevel`'s dense 1..27 run, which the
    // guard exists to reject.
    const profile: FieldValueProfile = {
      valueCounts: [
        { value: "4", count: 10 }, // bit 2 alone
        { value: "256", count: 5 }, // bit 8 alone
        { value: "260", count: 20 }, // bit 2 | bit 8 — the witnessed combination
      ],
    };
    const verdict = describeFieldShape(profile);
    expect(verdict.kind).toBe("bitmaskCandidate");
    if (verdict.kind !== "bitmaskCandidate") throw new Error("unreachable");
    expect(verdict.bits).toEqual([
      { bit: 2, count: 30 }, // 10 (from 4) + 20 (from 260)
      { bit: 8, count: 25 }, // 5 (from 256) + 20 (from 260)
    ]);
  });

  it("does NOT call a dense, near-contiguous integer range a bitmask — the m_iCurrentLevel false positive found on the first live run", () => {
    // A level counter: every value from 1 to N is a genuine reading, not a
    // flag combination — the density guard exists precisely for this shape.
    const profile: FieldValueProfile = {
      valueCounts: Array.from({ length: 25 }, (_, i) => ({
        value: String(i + 1),
        count: 1,
      })),
    };
    const verdict = describeFieldShape(profile);
    // Falls through to enumCandidate — 25 values, within the ceiling.
    expect(verdict.kind).toBe("enumCandidate");
  });

  it("does NOT call a single power-of-two value a bitmask — one value is an observation, not a structure", () => {
    const profile: FieldValueProfile = {
      valueCounts: [{ value: "4", count: 100 }],
    };
    const verdict = describeFieldShape(profile);
    // Falls through to enumCandidate (cardinality 1, well within the ceiling)
    // rather than being read as bitmask structure nobody has witnessed.
    expect(verdict.kind).toBe("enumCandidate");
  });

  it("does NOT call two never-combined powers of two a bitmask — no combination was ever witnessed", () => {
    const profile: FieldValueProfile = {
      valueCounts: [
        { value: "1", count: 5 },
        { value: "2", count: 5 },
      ],
    };
    const verdict = describeFieldShape(profile);
    expect(verdict.kind).toBe("enumCandidate");
  });

  it("writes out the WHOLE observed set for an untruncated cardinality at or below the ceiling", () => {
    // Non-numeric labels — an ordinary enum has no risk of an accidental
    // bitmask reading, the way sequential integers would (many of which are
    // themselves multi-bit combinations, e.g. 3 = 1|2).
    const values = Array.from({ length: FIELD_SHAPE_ENUM_CEILING }, (_, i) => ({
      value: `state_${i}`,
      count: i + 1,
    }));
    const verdict = describeFieldShape({ valueCounts: values });
    expect(verdict.kind).toBe("enumCandidate");
    if (verdict.kind !== "enumCandidate") throw new Error("unreachable");
    // Set in the output equals set in the input — no truncation, no sorting loss.
    expect(verdict.values).toEqual(values);
  });

  it("records opaque with the cardinality as evidence above the ceiling — the damageCategory-shaped case", () => {
    const values = Array.from(
      { length: FIELD_SHAPE_ENUM_CEILING + 1 },
      (_, i) => ({ value: `state_${i}`, count: 1 }),
    );
    const verdict = describeFieldShape({ valueCounts: values });
    expect(verdict.kind).toBe("opaque");
    if (verdict.kind !== "opaque") throw new Error("unreachable");
    expect(verdict.reason).toBe("cardinalityAboveCeiling");
    expect(verdict.evidence).toContain(String(FIELD_SHAPE_ENUM_CEILING + 1));
  });

  it("records opaque with truncatedValueSet when the census overflowed its own cap — EVEN IF the visible values would satisfy bitmask or enum", () => {
    // The visible partial set below would trivially satisfy the bitmask
    // predicate (a witnessed combination) if read on its own — the refusal
    // branch must fire FIRST regardless.
    const profile: FieldValueProfile = {
      valueCounts: [
        { value: "4", count: 1 },
        { value: "8", count: 1 },
        { value: "12", count: 1 },
      ],
      distinctAtLeast: 40,
    };
    const verdict = describeFieldShape(profile);
    expect(verdict.kind).toBe("opaque");
    if (verdict.kind !== "opaque") throw new Error("unreachable");
    expect(verdict.reason).toBe("truncatedValueSet");
    expect(verdict.evidence).toContain("40");
  });

  it("names a reference candidate from the handle-convention flag, naming the shape and never what it points at", () => {
    const verdict = describeFieldShape({
      looksLikeHandleByConvention: true,
      valueCounts: [{ value: "12884901890", count: 3 }],
    });
    expect(verdict.kind).toBe("referenceCandidate");
    if (verdict.kind !== "referenceCandidate") throw new Error("unreachable");
    expect(verdict.reason).toMatch(/CHandle/);
    expect(verdict.reason).not.toMatch(/item|ability|hero/i);
  });

  it("prefers referenceCandidate over a small enum reading even when cardinality alone would fit under the ceiling", () => {
    const verdict = describeFieldShape({
      looksLikeHandleByConvention: true,
      valueCounts: [
        { value: "1", count: 1 },
        { value: "2", count: 1 },
      ],
    });
    expect(verdict.kind).toBe("referenceCandidate");
  });

  it("returns unresolvedOnThisSignature — never throws — when no profile exists at all", () => {
    expect(() => describeFieldShape({})).not.toThrow();
    expect(describeFieldShape({}).kind).toBe("unresolvedOnThisSignature");
  });

  it("returns scalar with the observed range carried through unchanged for ordinary numerics with no value set", () => {
    const verdict = describeFieldShape({ min: 0, max: 30 });
    expect(verdict).toEqual({ kind: "scalar", min: 0, max: 30 });
  });

  it("returns scalar (with range fields undefined) when only rangeUnavailable is present", () => {
    const verdict = describeFieldShape({
      rangeUnavailable: "values are not all numeric",
    });
    expect(verdict.kind).toBe("scalar");
  });

  it("is deterministic: the same profile produces the same verdict on repeated calls", () => {
    const profile: FieldValueProfile = {
      valueCounts: [
        { value: "4", count: 10 },
        { value: "8", count: 5 },
        { value: "12", count: 20 },
      ],
    };
    const first = describeFieldShape(profile);
    const second = describeFieldShape(profile);
    expect(second).toEqual(first);
  });

  it("truncatedValueSet takes priority over the handle-convention flag — a capped set is never named anything else", () => {
    const verdict = describeFieldShape({
      looksLikeHandleByConvention: true,
      distinctAtLeast: 50,
    });
    expect(verdict.kind).toBe("opaque");
    if (verdict.kind !== "opaque") throw new Error("unreachable");
    expect(verdict.reason).toBe("truncatedValueSet");
  });
});
