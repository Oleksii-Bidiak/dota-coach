/**
 * Integration-level test for `pnpm probe:entity-shapes` — pins the SAME four
 * `<behavior>` bullets as `apps/api/src/corpus/entityValueShape.test.ts`
 * (the classifier's own unit tests), but through `mergeFamilyProfile` — the
 * seam this script's `entityValueShapeProbe.ts` feeds directly from the
 * census artifact, between a raw census property signature
 * (`byBuild[].valueSet`/`distinctAtLeast`/`min`/`max`) and the classifier's
 * input shape. A classifier that is correct in isolation but fed a wrongly
 * merged profile would still print a wrong verdict; this file is what pins
 * the MERGE, not just the classifier.
 *
 * **Deliberately imports from `../corpus/entityValueShape`, never from
 * `./entityValueShapeProbe` itself.** The script is a top-level EXECUTING
 * CLI (reads the real inventory off disk, may `process.exit()`) — importing
 * it as a module would run its side effects as an import side-effect and
 * could kill the test runner. `mergeFamilyProfile` lives in the pure corpus
 * module for exactly this reason (also why `01.7-10`/`01.7-11` can reuse it
 * without reusing this script's CLI wiring).
 */
import { describe, expect, it } from "vitest";

import {
  classifyFamilyShape,
  mergeFamilyProfile,
} from "../corpus/entityValueShape";

function byBuild(overrides: Record<string, unknown>) {
  return {
    build: 6869,
    replays: 11,
    presentOn: 3145,
    ofSamples: 3145,
    sample: "test",
    signatureMode: "adaptive",
    firstSeen: "2026-08-24",
    lastSeen: "2026-08-24",
    ...overrides,
  };
}

describe("mergeFamilyProfile + classifyFamilyShape (census-shaped input)", () => {
  it("merges a single-member constant property and classifies it constant", () => {
    const profile = mergeFamilyProfile([
      {
        observed: {
          byBuild: [byBuild({ valueSet: ["false=3145"] })],
        },
      },
    ]);
    const shape = classifyFamilyShape(profile);
    expect(shape).toEqual({
      kind: "constant",
      value: "false",
      sampleCount: 3145,
    });
  });

  it("merges a small complete value set and classifies it enumerated", () => {
    const profile = mergeFamilyProfile([
      {
        observed: {
          byBuild: [
            byBuild({
              valueSet: [
                "2=2232",
                "3=11",
                "4=30",
                "5=820",
                "6=39",
                "7=7",
                "8=6",
              ],
            }),
          ],
        },
      },
    ]);
    const shape = classifyFamilyShape(profile);
    expect(shape.kind).toBe("enumerated");
    if (shape.kind === "enumerated") expect(shape.total).toBe(3145);
  });

  it("merges a below-minimum property and classifies it undecidable, never falling through to a shape", () => {
    const profile = mergeFamilyProfile([
      {
        observed: {
          byBuild: [
            byBuild({
              presentOn: 40,
              ofSamples: 40,
              replays: 11,
              valueSet: ["0=40"],
            }),
          ],
        },
      },
    ]);
    const shape = classifyFamilyShape(profile);
    expect(shape.kind).toBe("undecidable");
  });

  it("merges a census-capped property (distinctAtLeast, no valueSet) and classifies it continuous with an unavailable median", () => {
    const profile = mergeFamilyProfile([
      {
        observed: {
          byBuild: [byBuild({ distinctAtLeast: 37, min: 0, max: 3198.5 })],
        },
      },
    ]);
    const shape = classifyFamilyShape(profile);
    expect(shape.kind).toBe("continuous");
    if (shape.kind === "continuous") {
      expect(shape.median).toBeNull();
      expect(shape.medianUnavailable).toBeDefined();
    }
  });

  it("is pure across the merge + classify pipeline: the same input always produces the same output", () => {
    const members = [
      {
        observed: {
          byBuild: [byBuild({ valueSet: ["false=3144", "true=1"] })],
        },
      },
    ];
    const first = classifyFamilyShape(mergeFamilyProfile(members));
    const second = classifyFamilyShape(mergeFamilyProfile(members));
    expect(first).toEqual(second);
  });

  it("sums presentOn and takes the max replays across MULTIPLE members (the non-no-op collapse case, exercised for 01.7-10/01.7-11's reuse)", () => {
    const profile = mergeFamilyProfile([
      {
        observed: {
          byBuild: [
            byBuild({
              presentOn: 100,
              ofSamples: 100,
              replays: 5,
              valueSet: ["1=100"],
            }),
          ],
        },
      },
      {
        observed: {
          byBuild: [
            byBuild({
              presentOn: 150,
              ofSamples: 150,
              replays: 8,
              valueSet: ["1=150"],
            }),
          ],
        },
      },
    ]);
    expect(profile.sampleCount).toBe(250);
    expect(profile.replayCount).toBe(8);
    const shape = classifyFamilyShape(profile);
    expect(shape).toEqual({ kind: "constant", value: "1", sampleCount: 250 });
  });

  it("floors distinctAtLeast at the number of distinct values a non-truncated member already enumerated in the SAME merge (WR-01, 01.7-REVIEW.md, corrected 2026-09-01)", () => {
    // Member A: a small, non-truncated valueSet contributing 20 distinct
    // values via the valueSet branch. Member B: a truncated row (a build
    // with few samples before the census cap was hit) reporting its own
    // small distinctAtLeast of 10. Before the fix, the merged result
    // reported `distinctAtLeast: 10` even though this SAME function just
    // counted 20 distinct values from member A in the very same pass — an
    // internally inconsistent, understated lower bound.
    const twentyDistinctValues = Array.from({ length: 20 }, (_, i) => `${i}=1`);
    const profile = mergeFamilyProfile([
      {
        observed: {
          byBuild: [byBuild({ valueSet: twentyDistinctValues })],
        },
      },
      {
        observed: {
          byBuild: [byBuild({ distinctAtLeast: 10 })],
        },
      },
    ]);
    expect(profile.distinctAtLeast).toBe(20);
  });
});
