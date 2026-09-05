import { describe, expect, it } from "vitest";

import type { AbilityMatrixRow } from "./abilityMatrix";
import {
  selectAbilityMatrixRows,
  type AbilityMatrixLens,
} from "./abilityMatrixLens";

/** A minimal, hand-built row — the lens is tested against ALREADY-BUILT rows, never through the finder. */
function row(
  over: Partial<AbilityMatrixRow> & {
    abilityKey: string;
    sourceHeroId: number;
  },
): AbilityMatrixRow {
  return {
    cells: { self: {}, ally: {}, enemy: {} },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 0, totalSeconds: undefined },
      enemy: { count: 0, totalSeconds: undefined },
    },
    ...over,
  };
}

function lens(
  over: Partial<AbilityMatrixLens> & {
    heroId: number;
    direction: AbilityMatrixLens["direction"];
  },
): AbilityMatrixLens {
  return { mode: "duration", ...over };
}

describe("selectAbilityMatrixRows (07.1-06.2 Task 2)", () => {
  it("as-caster: keeps only rows whose caster is the selected hero AND which have at least one cell in the relation block asked about", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "ability_a",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 2, totalSeconds: 10 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 2, totalSeconds: 10 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        // Same caster, but this row has NO ally cells — must be excluded
        // from an "ally" query even though the caster matches.
        abilityKey: "ability_b",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: {},
          enemy: { "9": { count: 1, totalSeconds: 3 } },
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 0, totalSeconds: undefined },
          enemy: { count: 1, totalSeconds: 3 },
        },
      }),
      row({
        abilityKey: "ability_c",
        sourceHeroId: 12,
        cells: {
          self: {},
          ally: { "8": { count: 5, totalSeconds: 2 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 5, totalSeconds: 2 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster" }),
    );

    expect(result.map((r) => r.abilityKey)).toEqual(["ability_a"]);
  });

  it("as-bearer: keeps only rows that have a cell for the selected hero in that relation block, whoever the caster is", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "ability_a",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 2, totalSeconds: 10 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 2, totalSeconds: 10 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "ability_c",
        sourceHeroId: 12,
        cells: {
          self: {},
          ally: { "8": { count: 5, totalSeconds: 2 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 5, totalSeconds: 2 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        // Different bearer — must be excluded from an "8" bearer query.
        abilityKey: "ability_d",
        sourceHeroId: 13,
        cells: {
          self: {},
          ally: { "9": { count: 1, totalSeconds: 4 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 4 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 8, direction: "as-bearer" }),
    );

    // Descending by hero 8's own cell value (duration): ability_a (10) then
    // ability_c (2) — real order, not sorted-for-comparison.
    expect(result.map((r) => r.abilityKey)).toEqual(["ability_a", "ability_c"]);
  });

  it("orders as-caster rows by the relation block's own TOTAL, descending", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "low",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 2 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 2 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "high",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "9": { count: 1, totalSeconds: 20 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 20 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster" }),
    );

    expect(result.map((r) => r.abilityKey)).toEqual(["high", "low"]);
  });

  it("orders as-bearer rows by the SELECTED HERO's own cell value in that block, descending", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "small_for_8",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 2 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 2 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "big_for_8",
        sourceHeroId: 12,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 20 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 20 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 8, direction: "as-bearer" }),
    );

    expect(result.map((r) => r.abilityKey)).toEqual([
      "big_for_8",
      "small_for_8",
    ]);
  });

  it("both directions read the field the mode selects — count mode reorders relative to duration mode", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "few_long",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 10 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 10 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "many_short",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "9": { count: 5, totalSeconds: 1 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 5, totalSeconds: 1 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const byDuration = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster", mode: "duration" }),
    );
    const byCount = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster", mode: "count" }),
    );

    expect(byDuration.map((r) => r.abilityKey)).toEqual([
      "few_long",
      "many_short",
    ]);
    expect(byCount.map((r) => r.abilityKey)).toEqual([
      "many_short",
      "few_long",
    ]);
  });

  it("a row whose ordering value is absent sorts after every row that has one — absence is never a zero", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "no_closed_span",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 3, totalSeconds: undefined } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 3, totalSeconds: undefined },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "has_duration",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "9": { count: 1, totalSeconds: 1 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 1 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster", mode: "duration" }),
    );

    // A duration of 1 second is small — the absent row must still sort
    // AFTER it, proving absence is never treated as (or ranked like) 0.
    expect(result.map((r) => r.abilityKey)).toEqual([
      "has_duration",
      "no_closed_span",
    ]);
  });

  it("ties break by ability key ascending, then by caster hero id ascending", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "z_ability",
        sourceHeroId: 30,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "a_ability",
        sourceHeroId: 99,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 8, direction: "as-bearer", mode: "duration" }),
    );

    expect(result.map((r) => r.abilityKey)).toEqual(["a_ability", "z_ability"]);
  });

  it("ties by ability key break by sourceHeroId ascending — same ability, two casters, equal ordering value", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "shared",
        sourceHeroId: 30,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        abilityKey: "shared",
        sourceHeroId: 10,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 8, direction: "as-bearer", mode: "duration" }),
    );

    expect(result.map((r) => r.sourceHeroId)).toEqual([10, 30]);
  });

  it("returns an empty list rather than throwing when the selected hero has nothing in that block", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        abilityKey: "ability_a",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    expect(() =>
      selectAbilityMatrixRows(
        rows,
        "enemy",
        lens({ heroId: 11, direction: "as-caster" }),
      ),
    ).not.toThrow();
    expect(
      selectAbilityMatrixRows(
        rows,
        "enemy",
        lens({ heroId: 11, direction: "as-caster" }),
      ),
    ).toEqual([]);
    expect(
      selectAbilityMatrixRows(
        [],
        "ally",
        lens({ heroId: 999, direction: "as-bearer" }),
      ),
    ).toEqual([]);
  });

  it("the two directions return DIFFERENT row sets for the same fixture — the toggle changes the answer, not the label", () => {
    const rows: AbilityMatrixRow[] = [
      row({
        // caster 11 applies to ally 8.
        abilityKey: "ability_a",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "8": { count: 1, totalSeconds: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
      row({
        // caster 12 applies to ally 11.
        abilityKey: "ability_d",
        sourceHeroId: 12,
        cells: {
          self: {},
          ally: { "11": { count: 1, totalSeconds: 4 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 4 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      }),
    ];

    const asCaster = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster" }),
    );
    const asBearer = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-bearer" }),
    );

    expect(asCaster.map((r) => r.abilityKey)).toEqual(["ability_a"]);
    expect(asBearer.map((r) => r.abilityKey)).toEqual(["ability_d"]);
    expect(asCaster).not.toEqual(asBearer);
  });

  it("both directions agree with the relation already stored on the row — one (ability, caster, bearer) triple in the same relation block, read from either side", () => {
    const sharedRow = row({
      abilityKey: "ability_a",
      sourceHeroId: 11,
      cells: {
        self: {},
        ally: { "8": { count: 1, totalSeconds: 5 } },
        enemy: {},
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 1, totalSeconds: 5 },
        enemy: { count: 0, totalSeconds: undefined },
      },
    });
    const rows: AbilityMatrixRow[] = [sharedRow];

    const fromCasterSide = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 11, direction: "as-caster" }),
    );
    const fromBearerSide = selectAbilityMatrixRows(
      rows,
      "ally",
      lens({ heroId: 8, direction: "as-bearer" }),
    );

    // The SAME triple (ability_a, caster 11, bearer 8) is visible in the
    // "ally" relation from both sides — no second classifier disagrees.
    expect(fromCasterSide).toEqual([sharedRow]);
    expect(fromBearerSide).toEqual([sharedRow]);
  });
});
