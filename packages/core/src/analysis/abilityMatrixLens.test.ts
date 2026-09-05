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

describe("selectAbilityMatrixRows (07.1-06.5 Task 1 — no relation parameter, one merged table)", () => {
  it("as-caster: keeps every row the selected hero cast, regardless of which relation block its cells sit in", () => {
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
        // Same caster, an ENEMY-only row — before the merge this lived in a
        // different panel; now it is kept because the caster still matches.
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
        // Different caster — excluded regardless of relation.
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
      lens({ heroId: 11, direction: "as-caster" }),
    );

    expect(result.map((r) => r.abilityKey)).toEqual(["ability_a", "ability_b"]);
  });

  it("as-bearer: keeps every row holding a cell for the selected hero in ANY block, whoever the caster is", () => {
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
        // Same bearer, an ENEMY-block cell — before the merge this lived in
        // a different panel; now it is kept because hero 8 still has a cell.
        abilityKey: "ability_e",
        sourceHeroId: 20,
        cells: {
          self: {},
          ally: {},
          enemy: { "8": { count: 1, totalSeconds: 4 } },
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 0, totalSeconds: undefined },
          enemy: { count: 1, totalSeconds: 4 },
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
      lens({ heroId: 8, direction: "as-bearer" }),
    );

    // Descending by hero 8's own cell value (duration): ability_a (10) then
    // ability_e (4) — real order, not sorted-for-comparison.
    expect(result.map((r) => r.abilityKey)).toEqual(["ability_a", "ability_e"]);
  });

  it("orders as-caster rows by the row's WHOLE-TABLE total, descending — a row with cells in two blocks sums both", () => {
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
        // Splits across ally AND enemy — the whole-row total (5 + 9 = 14) is
        // the number the old per-relation total could not express.
        abilityKey: "high",
        sourceHeroId: 11,
        cells: {
          self: {},
          ally: { "9": { count: 1, totalSeconds: 5 } },
          enemy: { "31": { count: 1, totalSeconds: 9 } },
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 1, totalSeconds: 5 },
          enemy: { count: 1, totalSeconds: 9 },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
      lens({ heroId: 11, direction: "as-caster" }),
    );

    expect(result.map((r) => r.abilityKey)).toEqual(["high", "low"]);
  });

  it("orders as-bearer rows by the SELECTED HERO's own cell value wherever it lives, descending", () => {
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
        // Hero 8's cell for this row lives in the ENEMY block.
        abilityKey: "big_for_8",
        sourceHeroId: 12,
        cells: {
          self: {},
          ally: {},
          enemy: { "8": { count: 1, totalSeconds: 20 } },
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 0, totalSeconds: undefined },
          enemy: { count: 1, totalSeconds: 20 },
        },
      }),
    ];

    const result = selectAbilityMatrixRows(
      rows,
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
      lens({ heroId: 11, direction: "as-caster", mode: "duration" }),
    );
    const byCount = selectAbilityMatrixRows(
      rows,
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
      lens({ heroId: 8, direction: "as-bearer", mode: "duration" }),
    );

    expect(result.map((r) => r.sourceHeroId)).toEqual([10, 30]);
  });

  it("returns an empty list rather than throwing when the selected hero has nothing at all", () => {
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
        lens({ heroId: 999, direction: "as-caster" }),
      ),
    ).not.toThrow();
    expect(
      selectAbilityMatrixRows(
        rows,
        lens({ heroId: 999, direction: "as-caster" }),
      ),
    ).toEqual([]);
    expect(
      selectAbilityMatrixRows(
        [],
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
      lens({ heroId: 11, direction: "as-caster" }),
    );
    const asBearer = selectAbilityMatrixRows(
      rows,
      lens({ heroId: 11, direction: "as-bearer" }),
    );

    expect(asCaster.map((r) => r.abilityKey)).toEqual(["ability_a"]);
    expect(asBearer.map((r) => r.abilityKey)).toEqual(["ability_d"]);
    expect(asCaster).not.toEqual(asBearer);
  });

  it("a row split across two relation blocks is returned ONCE from each direction that can see it — the merged case that could not happen with a relation parameter", () => {
    // Caster 11 applies one ability to an ally (8) AND, in the same row, to
    // an enemy (31) — the row that used to live in two panels at once.
    const splitRow = row({
      abilityKey: "ability_split",
      sourceHeroId: 11,
      cells: {
        self: {},
        ally: { "8": { count: 1, totalSeconds: 5 } },
        enemy: { "31": { count: 1, totalSeconds: 9 } },
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 1, totalSeconds: 5 },
        enemy: { count: 1, totalSeconds: 9 },
      },
    });
    const rows: AbilityMatrixRow[] = [splitRow];

    const asCaster = selectAbilityMatrixRows(
      rows,
      lens({ heroId: 11, direction: "as-caster" }),
    );
    const asBearerAlly = selectAbilityMatrixRows(
      rows,
      lens({ heroId: 8, direction: "as-bearer" }),
    );
    const asBearerEnemy = selectAbilityMatrixRows(
      rows,
      lens({ heroId: 31, direction: "as-bearer" }),
    );

    // The row appears once for the caster, once for each bearer who has a
    // cell in it — never duplicated within a single call's result.
    expect(asCaster).toEqual([splitRow]);
    expect(asBearerAlly).toEqual([splitRow]);
    expect(asBearerEnemy).toEqual([splitRow]);
  });
});
