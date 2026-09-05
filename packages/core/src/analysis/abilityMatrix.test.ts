import { describe, expect, it } from "vitest";

import {
  abilityMatrixCellAt,
  abilityMatrixRowTotal,
  casterRelation,
  type AbilityMatrixRow,
} from "./abilityMatrix";

describe("casterRelation (Phase 7.1, D-04 — 100% structural)", () => {
  it("classifies self when source and bearer are the same hero", () => {
    expect(casterRelation(8, 8, 2, 2)).toBe("self");
  });

  it("classifies ally when source and bearer differ but share a team", () => {
    expect(casterRelation(5, 8, 2, 2)).toBe("ally");
  });

  it("classifies enemy when source and bearer sit on different teams", () => {
    expect(casterRelation(14, 8, 3, 2)).toBe("enemy");
  });

  it("checks hero identity before team, so a same-hero same-team read never reaches the team branch", () => {
    // Same hero id AND same team — must still read as self, not ally.
    expect(casterRelation(31, 31, 3, 3)).toBe("self");
  });
});

/** A minimal, hand-built row — 07.1-06.5 Task 1's two readers are tested against ALREADY-BUILT rows, never through the finder. */
function row(over: Partial<AbilityMatrixRow>): AbilityMatrixRow {
  return {
    abilityKey: "drow_ranger_trueshot",
    sourceHeroId: 69,
    cells: { self: {}, ally: {}, enemy: {} },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 0, totalSeconds: undefined },
      enemy: { count: 0, totalSeconds: undefined },
    },
    ...over,
  };
}

describe("abilityMatrixCellAt (07.1-06.5 Task 1)", () => {
  it("returns relation ally for a hero present only in the ally block, enemy for one present only in the enemy block, and nothing for a hero in neither", () => {
    const r = row({
      cells: {
        self: {},
        ally: { "8": { count: 2, totalSeconds: 10 } },
        enemy: { "31": { count: 1, totalSeconds: 3 } },
      },
    });

    expect(abilityMatrixCellAt(r, 8)).toEqual({
      cell: { count: 2, totalSeconds: 10 },
      relation: "ally",
    });
    expect(abilityMatrixCellAt(r, 31)).toEqual({
      cell: { count: 1, totalSeconds: 3 },
      relation: "enemy",
    });
    expect(abilityMatrixCellAt(r, 99)).toBeUndefined();
  });

  it("returns the first block in its documented scan order (self, ally, enemy), every time, for a hand-built row that violates the one-block invariant on purpose", () => {
    const pathological = row({
      cells: {
        self: {},
        ally: { "8": { count: 1, totalSeconds: 1 } },
        enemy: { "8": { count: 9, totalSeconds: 99 } },
      },
    });

    expect(abilityMatrixCellAt(pathological, 8)).toEqual({
      cell: { count: 1, totalSeconds: 1 },
      relation: "ally",
    });
    // Determinism: the same input yields the same answer on a second call.
    expect(abilityMatrixCellAt(pathological, 8)).toEqual({
      cell: { count: 1, totalSeconds: 1 },
      relation: "ally",
    });
  });
});

describe("abilityMatrixRowTotal (07.1-06.5 Task 1)", () => {
  it("returns an absent seconds total when all three blocks lack one, and sums count regardless", () => {
    const r = row({
      totals: {
        self: { count: 1, totalSeconds: undefined },
        ally: { count: 2, totalSeconds: undefined },
        enemy: { count: 3, totalSeconds: undefined },
      },
    });

    expect(abilityMatrixRowTotal(r)).toEqual({
      count: 6,
      totalSeconds: undefined,
    });
  });

  it("sums the seconds that ARE present when at least one block has one, and sums count regardless", () => {
    const r = row({
      totals: {
        self: { count: 1, totalSeconds: 5 },
        ally: { count: 2, totalSeconds: undefined },
        enemy: { count: 3, totalSeconds: 7 },
      },
    });

    expect(abilityMatrixRowTotal(r)).toEqual({ count: 6, totalSeconds: 12 });
  });
});
