import { abilityMatrixCellAt, abilityMatrixRowTotal } from "./abilityMatrix";
import type { AbilityMatrixCell, AbilityMatrixRow } from "./abilityMatrix";

/**
 * The lens over the ability × hero matrix that answers «show me only what
 * touches this hero» (07.1-06.2 Task 2, founder ruling 2026-09-05) — a PURE
 * function over an already-built `AbilityMatrixRow[]`, on
 * `abilityRowBreakdown.ts`'s exact shape: a locally restated mode union
 * (never imported from `apps/web`), absence never treated as a zero, and an
 * explicit deterministic order with its tie-break named in a comment.
 *
 * **This is a LENS, never a narrower computation.** The founder's own
 * correction of 2026-09-05 stands: «там усі 10, просто проскролено вниз.
 * тому і кажу, треба матрицю на усіх 10.» `summariseEffectMatrix` still runs
 * over the whole roster and the response still carries all ten heroes — this
 * function only decides which ALREADY-BUILT rows a caller renders, for ONE
 * selected hero, in ONE direction. Nothing here reaches into the finder or
 * narrows what is computed.
 *
 * **No relation parameter (07.1-06.5 Task 1) — one merged table, not one
 * panel per relation.** `self`/`ally`/`enemy` is a partition of one dataset
 * (see `abilityMatrixCellAt`'s own measurement in `abilityMatrix.ts`), so a
 * caller no longer asks this lens for ONE relation's rows; it asks for every
 * row that matches the direction, and reads each cell's relation back via
 * `abilityMatrixCellAt` at render time. Both directions still read the SAME
 * `casterRelation` classification already stored on the row's blocks
 * (`abilityMatrix.ts`'s own `casterRelation` function, applied once, by
 * `effectMatrix.ts`, at build time) — there is no second classifier here and
 * no second definition of «ally». The direction only changes which hero is
 * fixed (the caster or the bearer) and which total the rows are ordered by;
 * it never re-derives self/ally/enemy.
 *
 * Pure per `.claude/rules/core-portability.md` — plain data in, plain data
 * out, no `node:*`, no DOM, no network, tests included.
 */

/**
 * D-02's duration/count toggle, restated locally — `packages/core` does not
 * import `apps/web`'s own `AbilityMatrixMode`, the same discipline
 * `abilityRowBreakdown.ts` already keeps for the identical reason.
 */
export type AbilityMatrixLensMode = "duration" | "count";

/**
 * The two readings the founder's redesign offers, 2026-09-05: the selected
 * hero read as the CASTER («він діяв» — every row he applied, filtered to
 * the relation block being asked about), or read as the BEARER («на нього
 * діяли» — every row that touched him, whoever cast it). He chose the
 * toggle over a source-only reading deliberately — «на нього діяли» is the
 * "why did I die here" question.
 */
export type AbilityMatrixLensDirection = "as-caster" | "as-bearer";

export interface AbilityMatrixLens {
  heroId: number;
  direction: AbilityMatrixLensDirection;
  mode: AbilityMatrixLensMode;
}

/**
 * Reads the field `mode` selects off a cell — `abilityRowBreakdown.ts`'s own
 * `valueFor`, RESTATED here rather than exported from that module, so
 * `abilityRowBreakdown.ts`'s public surface stays exactly what it is today
 * (`AbilityRowBreakdownMode`, `AbilityRowBreakdownEntry`,
 * `abilityRowBreakdown`) rather than growing an export whose only consumer
 * would be this file. Presence-tested with `=== undefined`, never
 * truthiness — `optionalNumeric` and `abilityRowBreakdown` both use this
 * same test, and a cell with a count but no closed span must read as
 * ABSENT, not zero.
 */
function valueFor(
  cell: AbilityMatrixCell | undefined,
  mode: AbilityMatrixLensMode,
): number | undefined {
  if (cell === undefined) return undefined;
  return mode === "duration" ? cell.totalSeconds : cell.count;
}

/** Ties break by ability key ascending, then by caster hero id ascending — in BOTH directions, so the same input always yields the same order regardless of which hero or direction is selected. */
function compareRows(a: AbilityMatrixRow, b: AbilityMatrixRow): number {
  if (a.abilityKey !== b.abilityKey) {
    return a.abilityKey < b.abilityKey ? -1 : 1;
  }
  return a.sourceHeroId - b.sourceHeroId;
}

/**
 * Orders by a value that may be absent — absence always sorts LAST,
 * regardless of direction, never treated as a zero (a zero would sort an
 * absent row ahead of every row with a real, positive value once the
 * comparison went by subtraction). Falls through to {@link compareRows}'s
 * tie-break when both values are equal, including when both are absent.
 */
function compareByOrderingValue(
  a: { row: AbilityMatrixRow; value: number | undefined },
  b: { row: AbilityMatrixRow; value: number | undefined },
): number {
  if (a.value === undefined && b.value === undefined) {
    return compareRows(a.row, b.row);
  }
  if (a.value === undefined) return 1;
  if (b.value === undefined) return -1;
  if (a.value !== b.value) return b.value - a.value;
  return compareRows(a.row, b.row);
}

/**
 * Returns every row to render, for ONE selected hero, in ONE direction — the
 * whole merged table, never one relation's slice of it. See the module
 * comment for what "lens, not a narrower computation" means, and why both
 * directions share one classifier.
 *
 * **`as-caster`** keeps every row this hero applied (`row.sourceHeroId ===
 * lens.heroId`), ordered by the row's WHOLE-TABLE total in the current mode
 * (`abilityMatrixRowTotal`) — every row shown was applied BY the selected
 * hero, so the row's own total is the quantity being compared.
 *
 * **`as-bearer`** keeps every row holding a cell for this hero in ANY block
 * (`abilityMatrixCellAt`), ordered by that hero's OWN cell value, wherever
 * it lives — every row shown touched him, and that one cell is the quantity
 * he is reading for.
 */
export function selectAbilityMatrixRows(
  rows: readonly AbilityMatrixRow[],
  lens: AbilityMatrixLens,
): readonly AbilityMatrixRow[] {
  if (lens.direction === "as-caster") {
    const matched = rows
      .filter((row) => row.sourceHeroId === lens.heroId)
      .map((row) => ({
        row,
        value: valueFor(abilityMatrixRowTotal(row), lens.mode),
      }));
    matched.sort(compareByOrderingValue);
    return matched.map((entry) => entry.row);
  }

  // "as-bearer" — the selected hero is fixed as the BEARER, whoever cast it,
  // wherever the cell landed.
  const matched: { row: AbilityMatrixRow; value: number | undefined }[] = [];
  for (const row of rows) {
    const lookup = abilityMatrixCellAt(row, lens.heroId);
    if (lookup === undefined) continue;
    matched.push({ row, value: valueFor(lookup.cell, lens.mode) });
  }
  matched.sort(compareByOrderingValue);
  return matched.map((entry) => entry.row);
}
