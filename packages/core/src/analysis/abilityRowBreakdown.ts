import { abilityMatrixCellAt, abilityMatrixRowTotal } from "./abilityMatrix";
import { matrixCellValue, type MatrixMode } from "./matrixRow";
import type { AbilityMatrixRow, CasterRelation } from "./abilityMatrix";

/**
 * The per-target breakdown one accordion row expands into (07.1-06.1 Task 4,
 * founder ruling 2026-09-05 item 3 — «стан тричі по 0.4с» and «41% 51 / 24%
 * 30 / …», `screens/photo_2026-08-20_15-49-36.jpg`).
 *
 * A NEW module, deliberately: `effectMatrix.ts` and `abilityMatrix.ts` must
 * not move at all while `polarityFence.test.ts`'s renderer half is being
 * loosened elsewhere (Task 3) — this file reads their OUTPUT (one already-
 * built `AbilityMatrixRow`) and adds no member to either of them.
 *
 * **No relation parameter (07.1-06.5 Task 1) — a merged table's row can
 * target both allies and enemies at once**, so this function no longer asks
 * for one relation's slice; it returns every target the row has a cell for,
 * ANYWHERE, each entry carrying its own relation (read back via
 * `abilityMatrixCellAt`, never re-classified).
 *
 * **`share` is EXACT, never rounded.** Rounding is Task 5's job and happens
 * at the point of display, in `apps/web/src/i18n.tsx` — a rounded value
 * entering `packages/core` would corrupt the measurement criterion C-1 is
 * checked against (`.claude/rules/analysis-quality.md`: the renderer
 * computes nothing, and nothing generated is rounded).
 *
 * Pure per `.claude/rules/core-portability.md` — plain data in, plain data
 * out, no `node:*`, no DOM, no network.
 */

/**
 * D-02's toggle. It was RESTATED here — «`packages/core` does not import
 * `apps/web`'s own `AbilityMatrixMode`», which was true and is still true —
 * until 07.1-07 Task 2 gave the union a home inside `packages/core` itself
 * (`matrixRow.ts`). Re-exported rather than dropped: this name is on the
 * module's published surface and every 07.1-06.x caller imports it from
 * here.
 */
export type { MatrixMode };

/** One target's share of the row's WHOLE-ROW total — never a percentage string, that is Task 5's job at display time. */
export interface AbilityRowBreakdownEntry {
  readonly heroId: number;
  /** The relation this target's cell was found in — read back via `abilityMatrixCellAt`, never re-derived. A merged row's targets can carry different relations from each other. */
  readonly relation: CasterRelation;
  /** The raw magnitude or count, on `mode`'s own terms and in this stream's own unit. */
  readonly value: number;
  /** This entry's EXACT, unrounded share of the row's own whole-row total — `0` when that total is `0`, never a non-number. */
  readonly share: number;
}

/**
 * One ability row's per-target breakdown across ALL THREE relation blocks —
 * the arithmetic behind the expanded accordion row. Heroes with no cell
 * anywhere in this row are omitted entirely (never returned with a zero);
 * the returned shares are EXACT and sum to 1 (floating-point rounding
 * aside) whenever the row's whole-row total is positive.
 *
 * `share` is computed against the row's WHOLE-ROW total —
 * `abilityMatrixRowTotal` in `abilityMatrix.ts`, the SAME total
 * `AbilityMatrixTable`'s own «усього» column already reads, so the number in
 * the expanded list and the number in the total column are the same number.
 * On `ProgressBar`'s own guarded-divisor discipline: a zero (or entirely
 * unmeasured, i.e. no closed span anywhere in the row) total yields a share
 * of `0` for every entry, never a division result that is not a number.
 */
export function abilityRowBreakdown(
  row: AbilityMatrixRow,
  heroIds: readonly number[],
  mode: MatrixMode,
): readonly AbilityRowBreakdownEntry[] {
  const total = matrixCellValue(abilityMatrixRowTotal(row), mode) ?? 0;
  const divisor = total > 0 ? total : 1;

  const entries: AbilityRowBreakdownEntry[] = [];
  for (const heroId of heroIds) {
    const lookup = abilityMatrixCellAt(row, heroId);
    if (lookup === undefined) continue;
    const value = matrixCellValue(lookup.cell, mode);
    if (value === undefined) continue;
    entries.push({
      heroId,
      relation: lookup.relation,
      value,
      share: total > 0 ? value / divisor : 0,
    });
  }

  // Deterministic order: value descending, tie-broken by hero id ascending.
  entries.sort((a, b) => b.value - a.value || a.heroId - b.heroId);
  return entries;
}

/**
 * One cell's share of its own row (07.1-06.6) — what `RelationValue`'s share
 * bar is drawn from.
 *
 * Deliberately a lookup into {@link abilityRowBreakdown} rather than a second
 * division: the bar under a cell and the bar in that row's expanded
 * breakdown are the same claim about the same number, and two independent
 * divisions are two places for that claim to drift. The renderer stays a
 * renderer — `.claude/rules/analysis-quality.md`: the computation lives here.
 *
 * `undefined` when the hero has no cell in this row at all, which is the same
 * answer the table's own blank cell gives; `0` when the row's total is zero
 * or entirely unmeasured, on the guarded-divisor discipline above.
 */
export function abilityMatrixCellShare(
  row: AbilityMatrixRow,
  heroIds: readonly number[],
  heroId: number,
  mode: MatrixMode,
): number | undefined {
  return abilityRowBreakdown(row, heroIds, mode).find(
    (entry) => entry.heroId === heroId,
  )?.share;
}
