import { describe, expect, it } from "vitest";

import type { AbilityMatrixRow } from "./abilityMatrix";
import { abilityRowBreakdown } from "./abilityRowBreakdown";

/** Three heroes with distinct, non-round values on the `ally` block — hero 31 highest, hero 8 lowest, hero 14 in between. */
function rowWithAllyValues(): AbilityMatrixRow {
  return {
    abilityKey: "drow_ranger_trueshot",
    // The caster is irrelevant to this function's own arithmetic — a fixed,
    // arbitrary roster member (Doom, 69) proves the field is read by nobody
    // here, the same way it is required on every row after 07.1-06.2 Task 1.
    sourceHeroId: 69,
    cells: {
      self: {},
      ally: {
        "8": { count: 2, totalSeconds: 3 },
        "31": { count: 7, totalSeconds: 12 },
        "14": { count: 5, totalSeconds: 8 },
      },
      enemy: {},
    },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 14, totalSeconds: 23 },
      enemy: { count: 0, totalSeconds: undefined },
    },
  };
}

describe("abilityRowBreakdown (07.1-06.1 Task 4)", () => {
  it("orders entries by value descending, tie-broken by hero id ascending, and computes each entry's exact share", () => {
    const entries = abilityRowBreakdown(
      rowWithAllyValues(),
      "ally",
      [8, 31, 14],
      "count",
    );

    expect(entries.map((e) => e.heroId)).toEqual([31, 14, 8]);
    expect(entries[0]).toEqual({ heroId: 31, value: 7, share: 7 / 14 });
    expect(entries[1]).toEqual({ heroId: 14, value: 5, share: 5 / 14 });
    expect(entries[2]).toEqual({ heroId: 8, value: 2, share: 2 / 14 });
  });

  it("reads duration mode off totalSeconds instead of count, against the block's own duration total", () => {
    const entries = abilityRowBreakdown(
      rowWithAllyValues(),
      "ally",
      [8, 31, 14],
      "duration",
    );

    expect(entries.map((e) => e.heroId)).toEqual([31, 14, 8]);
    expect(entries[0]).toEqual({ heroId: 31, value: 12, share: 12 / 23 });
    expect(entries[1]).toEqual({ heroId: 14, value: 8, share: 8 / 23 });
    expect(entries[2]).toEqual({ heroId: 8, value: 3, share: 3 / 23 });
  });

  it("ties break by hero id ascending", () => {
    const row: AbilityMatrixRow = {
      abilityKey: "drow_ranger_trueshot",
      sourceHeroId: 69,
      cells: {
        self: {},
        ally: {
          "31": { count: 4, totalSeconds: undefined },
          "8": { count: 4, totalSeconds: undefined },
        },
        enemy: {},
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 8, totalSeconds: undefined },
        enemy: { count: 0, totalSeconds: undefined },
      },
    };

    const entries = abilityRowBreakdown(row, "ally", [31, 8], "count");
    expect(entries.map((e) => e.heroId)).toEqual([8, 31]);
  });

  it("omits a hero with no cell in this block entirely — never returns it with a zero", () => {
    const entries = abilityRowBreakdown(
      rowWithAllyValues(),
      "ally",
      [8, 31, 14, 5],
      "count",
    );

    expect(entries.map((e) => e.heroId)).toEqual([31, 14, 8]);
    expect(entries.some((e) => e.heroId === 5)).toBe(false);
  });

  it("omits a present cell whose selected mode's field is undefined — a count with no closed span carries no duration entry", () => {
    const row: AbilityMatrixRow = {
      abilityKey: "drow_ranger_trueshot",
      sourceHeroId: 69,
      cells: {
        self: {},
        ally: {
          "8": { count: 3, totalSeconds: undefined },
          "31": { count: 2, totalSeconds: 5 },
        },
        enemy: {},
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 5, totalSeconds: 5 },
        enemy: { count: 0, totalSeconds: undefined },
      },
    };

    const durationEntries = abilityRowBreakdown(
      row,
      "ally",
      [8, 31],
      "duration",
    );
    expect(durationEntries.map((e) => e.heroId)).toEqual([31]);

    const countEntries = abilityRowBreakdown(row, "ally", [8, 31], "count");
    expect(countEntries.map((e) => e.heroId)).toEqual([8, 31]);
  });

  it("returns a share of zero for every entry when the block's total is zero — never a non-number", () => {
    const row: AbilityMatrixRow = {
      abilityKey: "drow_ranger_trueshot",
      sourceHeroId: 69,
      cells: {
        self: {},
        ally: {
          "8": { count: 0, totalSeconds: undefined },
        },
        enemy: {},
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 0, totalSeconds: undefined },
        enemy: { count: 0, totalSeconds: undefined },
      },
    };

    const entries = abilityRowBreakdown(row, "ally", [8], "count");
    expect(entries).toEqual([{ heroId: 8, value: 0, share: 0 }]);
    for (const entry of entries) {
      expect(Number.isNaN(entry.share)).toBe(false);
      expect(Number.isFinite(entry.share)).toBe(true);
    }
  });

  it("returns an empty array for a relation block with no cells at all", () => {
    expect(
      abilityRowBreakdown(rowWithAllyValues(), "self", [8, 31, 14], "count"),
    ).toEqual([]);
  });
});
