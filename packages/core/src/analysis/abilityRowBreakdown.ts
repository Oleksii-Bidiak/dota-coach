import type {
  AbilityMatrixCell,
  AbilityMatrixRow,
  CasterRelation,
} from "./abilityMatrix";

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
 * **`share` is EXACT, never rounded.** Rounding is Task 5's job and happens
 * at the point of display, in `apps/web/src/i18n.tsx` — a rounded value
 * entering `packages/core` would corrupt the measurement criterion C-1 is
 * checked against (`.claude/rules/analysis-quality.md`: the renderer
 * computes nothing, and nothing generated is rounded).
 *
 * Pure per `.claude/rules/core-portability.md` — plain data in, plain data
 * out, no `node:*`, no DOM, no network.
 */

/** D-02's toggle, restated locally — `packages/core` does not import `apps/web`'s own `AbilityMatrixMode`. */
export type AbilityRowBreakdownMode = "duration" | "count";

/** One target's share of an ability row's block total — never a percentage string, that is Task 5's job at display time. */
export interface AbilityRowBreakdownEntry {
  readonly heroId: number;
  /** The raw duration (seconds) or count, on `mode`'s own terms. */
  readonly value: number;
  /** This entry's EXACT, unrounded share of the block's own total — `0` when the block's total is `0`, never a non-number. */
  readonly share: number;
}

/** Reads the field `mode` selects off a cell — `AbilityMatrixTable.tsx`'s own `cellValueFor`, restated here since this module must not import from `apps/web`. Absence is never a zero: a cell with no closed span in duration mode reads as no value, exactly like the table's own dash. */
function valueFor(
  cell: AbilityMatrixCell | undefined,
  mode: AbilityRowBreakdownMode,
): number | undefined {
  if (cell === undefined) return undefined;
  return mode === "duration" ? cell.totalSeconds : cell.count;
}

/**
 * One ability row's per-target breakdown for ONE relation block — the
 * arithmetic behind Task 3's `RelationPanel`/Task 4's `RelationBreakdown`
 * wiring. Heroes with no cell in this block are omitted entirely (never
 * returned with a zero); the returned shares are EXACT and sum to the
 * block's own total's fraction of itself (i.e. to 1, floating-point
 * rounding aside) whenever the total is positive.
 *
 * `share` is computed against `row.totals[relation]` — the SAME total
 * `AbilityMatrixTable`'s own "усього" column already reads, on
 * `ProgressBar`'s own guarded-divisor discipline: a zero (or entirely
 * unmeasured, i.e. no closed span anywhere in this block) total yields a
 * share of `0` for every entry, never a division result that is not a
 * number.
 */
export function abilityRowBreakdown(
  row: AbilityMatrixRow,
  relation: CasterRelation,
  heroIds: readonly number[],
  mode: AbilityRowBreakdownMode,
): readonly AbilityRowBreakdownEntry[] {
  const block = row.cells[relation];
  const total = valueFor(row.totals[relation], mode) ?? 0;
  const divisor = total > 0 ? total : 1;

  const entries: AbilityRowBreakdownEntry[] = [];
  for (const heroId of heroIds) {
    const value = valueFor(block[String(heroId)], mode);
    if (value === undefined) continue;
    entries.push({
      heroId,
      value,
      share: total > 0 ? value / divisor : 0,
    });
  }

  // Deterministic order: value descending, tie-broken by hero id ascending.
  entries.sort((a, b) => b.value - a.value || a.heroId - b.heroId);
  return entries;
}
