import { describe, expect, it } from "vitest";

import type { AbilityMatrixRow } from "./abilityMatrix";
import {
  abilityMatrixCellShare,
  abilityRowBreakdown,
} from "./abilityRowBreakdown";

/** Three heroes with distinct, non-round values, all in the `ally` block — hero 31 highest, hero 8 lowest, hero 14 in between. Row total equals the ally block's own total since the other two blocks are empty. */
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

describe("abilityRowBreakdown (07.1-06.5 Task 1 — no relation parameter, relation per entry)", () => {
  it("orders entries by value descending, tie-broken by hero id ascending, and computes each entry's exact share against the WHOLE-ROW total", () => {
    const entries = abilityRowBreakdown(
      rowWithAllyValues(),
      [8, 31, 14],
      "count",
    );

    expect(entries.map((e) => e.heroId)).toEqual([31, 14, 8]);
    expect(entries[0]).toEqual({
      heroId: 31,
      relation: "ally",
      value: 7,
      share: 7 / 14,
    });
    expect(entries[1]).toEqual({
      heroId: 14,
      relation: "ally",
      value: 5,
      share: 5 / 14,
    });
    expect(entries[2]).toEqual({
      heroId: 8,
      relation: "ally",
      value: 2,
      share: 2 / 14,
    });
  });

  it("reads duration mode off totalSeconds instead of count, against the row's own whole-row duration total", () => {
    const entries = abilityRowBreakdown(
      rowWithAllyValues(),
      [8, 31, 14],
      "duration",
    );

    expect(entries.map((e) => e.heroId)).toEqual([31, 14, 8]);
    expect(entries[0]).toEqual({
      heroId: 31,
      relation: "ally",
      value: 12,
      share: 12 / 23,
    });
    expect(entries[1]).toEqual({
      heroId: 14,
      relation: "ally",
      value: 8,
      share: 8 / 23,
    });
    expect(entries[2]).toEqual({
      heroId: 8,
      relation: "ally",
      value: 3,
      share: 3 / 23,
    });
  });

  it("a merged row's breakdown returns entries with at least two DIFFERENT relations — the case that could not exist before this task", () => {
    const row: AbilityMatrixRow = {
      abilityKey: "drow_ranger_trueshot",
      sourceHeroId: 69,
      cells: {
        self: {},
        ally: { "8": { count: 2, totalSeconds: 3 } },
        enemy: { "31": { count: 7, totalSeconds: 12 } },
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 2, totalSeconds: 3 },
        enemy: { count: 7, totalSeconds: 12 },
      },
    };

    const entries = abilityRowBreakdown(row, [8, 31], "count");

    expect(entries.map((e) => e.heroId)).toEqual([31, 8]);
    expect(new Set(entries.map((e) => e.relation))).toEqual(
      new Set(["ally", "enemy"]),
    );
    expect(entries.find((e) => e.heroId === 8)?.relation).toBe("ally");
    expect(entries.find((e) => e.heroId === 31)?.relation).toBe("enemy");
    // Whole-row total across both blocks is 2 + 7 = 9.
    expect(entries.find((e) => e.heroId === 31)?.share).toBe(7 / 9);
    expect(entries.find((e) => e.heroId === 8)?.share).toBe(2 / 9);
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

    const entries = abilityRowBreakdown(row, [31, 8], "count");
    expect(entries.map((e) => e.heroId)).toEqual([8, 31]);
  });

  it("omits a hero with no cell anywhere in the row entirely — never returns it with a zero", () => {
    const entries = abilityRowBreakdown(
      rowWithAllyValues(),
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

    const durationEntries = abilityRowBreakdown(row, [8, 31], "duration");
    expect(durationEntries.map((e) => e.heroId)).toEqual([31]);

    const countEntries = abilityRowBreakdown(row, [8, 31], "count");
    expect(countEntries.map((e) => e.heroId)).toEqual([8, 31]);
  });

  it("returns a share of zero for every entry when the row's whole-row total is zero — never a non-number", () => {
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

    const entries = abilityRowBreakdown(row, [8], "count");
    expect(entries).toEqual([
      { heroId: 8, relation: "ally", value: 0, share: 0 },
    ]);
    for (const entry of entries) {
      expect(Number.isNaN(entry.share)).toBe(false);
      expect(Number.isFinite(entry.share)).toBe(true);
    }
  });

  it("returns an empty array for a row with no cells at all", () => {
    const row: AbilityMatrixRow = {
      abilityKey: "drow_ranger_trueshot",
      sourceHeroId: 69,
      cells: { self: {}, ally: {}, enemy: {} },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 0, totalSeconds: undefined },
        enemy: { count: 0, totalSeconds: undefined },
      },
    };

    expect(abilityRowBreakdown(row, [8, 31, 14], "count")).toEqual([]);
  });
});

describe("abilityMatrixCellShare (07.1-06.6)", () => {
  it("agrees with the breakdown entry for the same hero, rather than dividing a second time", () => {
    // The bar under a cell and the bar in that row's expanded list are one
    // claim about one number. This is the assertion that keeps them one.
    const row = rowWithAllyValues();
    const heroIds = [8, 31, 14];
    for (const mode of ["count", "duration"] as const) {
      for (const entry of abilityRowBreakdown(row, heroIds, mode)) {
        expect(abilityMatrixCellShare(row, heroIds, entry.heroId, mode)).toBe(
          entry.share,
        );
      }
    }
  });

  it("answers undefined for a hero with no cell — the same answer the blank cell gives", () => {
    expect(
      abilityMatrixCellShare(rowWithAllyValues(), [8, 31, 14, 69], 69, "count"),
    ).toBeUndefined();
  });

  it("answers undefined, never NaN, for a cell with no closed span in duration mode", () => {
    // A row whose cells carry counts but no closed spans has no duration to
    // divide. The bar must be ABSENT there, exactly as the cell is blank —
    // never a zero-width bar, which would claim the hero took part.
    const row: AbilityMatrixRow = {
      abilityKey: "doom_bringer_devour",
      sourceHeroId: 69,
      cells: {
        self: { "69": { count: 2, totalSeconds: undefined } },
        ally: {},
        enemy: {},
      },
      totals: {
        self: { count: 2, totalSeconds: undefined },
        ally: { count: 0, totalSeconds: undefined },
        enemy: { count: 0, totalSeconds: undefined },
      },
    };
    expect(abilityMatrixCellShare(row, [69], 69, "duration")).toBeUndefined();
    expect(abilityMatrixCellShare(row, [69], 69, "count")).toBe(1);
  });
});
