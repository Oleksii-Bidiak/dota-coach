import { abilityMatrixCellAt, abilityMatrixRowTotal } from "./abilityMatrix";
import type {
  AbilityMatrixCell,
  AbilityMatrixRow,
  CasterRelation,
} from "./abilityMatrix";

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
 * **The relation scope came back in 07.1-06.7 (Wave 6.11), and the reason is
 * layout rather than data.** 07.1-06.5 removed it: `self`/`ally`/`enemy` is a
 * partition of one dataset (see `abilityMatrixCellAt`'s own measurement in
 * `abilityMatrix.ts`), so one merged table lost nothing. What it cost was
 * measured afterwards — the merged grid is 22.3–34.7% full as-caster and its
 * own sort puts self-buffs on top (Drum 2 719s, Devour 1 980s, above Infernal
 * Blade's 90.3s) — and the founder ruled for three stacked panels instead.
 * `lens.relations` is how a panel asks for its own slice; it is OPTIONAL, and
 * omitting it gives exactly the merged behaviour 06.5 shipped. Both directions
 * still read the SAME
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
  /**
   * Which relation blocks this view is asking for (07.1-06.7, Wave 6.11).
   * Absent ⇒ all three, which is byte-identical to every caller before this
   * field existed.
   *
   * The three stacked panels are three scopes of one dataset: «наклав на
   * ворогів» is `as-caster` + `["enemy"]`, «наклав на себе і своїх» is
   * `as-caster` + `["self", "ally"]`, «на нього наклали» is `as-bearer` +
   * `["ally", "enemy"]` — the last one drops `self` because a hero's casts on
   * himself are already the second panel's content, and showing them again as
   * something done TO him would count one fact twice on one screen.
   *
   * **The scope filters on the relation a cell was CLASSIFIED into** by
   * `casterRelation` at build time. It never compares hero ids or team flags
   * again: a second place deciding what «ally» means is the drift this phase
   * has already paid for once.
   */
  relations?: readonly CasterRelation[];
}

const ALL_RELATIONS: readonly CasterRelation[] = ["self", "ally", "enemy"];

/**
 * A row's total across just the requested blocks — the quantity a SCOPED
 * panel orders by AND the quantity its «усього» column prints.
 *
 * Ordering by the whole-row total inside a scoped panel is the defect the
 * founder named on 2026-09-07 («щось структурно не так»): Drum of Endurance
 * carries 2 719s and Devour 1 980s, almost all of it self-applied, so both
 * sort above Infernal Blade's 90.3s in a panel that is supposed to be about
 * what he did to ENEMIES.
 *
 * **Exported because three callers need the identical number** (07.1-06.7):
 * this module's own ordering, the desktop panel's total column and the
 * phone's card. Two of them held private copies for a day, which is one
 * arithmetic too many for one fact — and the phone's copy was summing the
 * whole row while the desktop summed the panel, so the two shapes of one
 * lens disagreed about what a row was worth.
 *
 * Absence stays absence: a block with a count and no closed span contributes
 * to the count and not to the seconds, exactly as `abilityMatrixRowTotal`
 * does for the whole row.
 */
export function abilityMatrixScopedTotal(
  row: AbilityMatrixRow,
  relations: readonly CasterRelation[],
): AbilityMatrixCell {
  let count = 0;
  let totalSeconds: number | undefined;
  for (const relation of relations) {
    const block = row.totals[relation];
    count += block.count;
    if (block.totalSeconds !== undefined) {
      totalSeconds = (totalSeconds ?? 0) + block.totalSeconds;
    }
  }
  return { count, totalSeconds };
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
 * Returns every row to render, for ONE selected hero, in ONE direction, and —
 * when `lens.relations` says so — for one slice of the relation partition.
 * See the module comment for what "lens, not a narrower computation" means,
 * and why both directions share one classifier.
 *
 * **`as-caster`** keeps every row this hero applied (`row.sourceHeroId ===
 * lens.heroId`), ordered by the row's total in the current mode. Unscoped
 * that is the WHOLE-TABLE total (`abilityMatrixRowTotal`); scoped it is the
 * total of the requested blocks only, because a panel about what he did to
 * enemies must not be sorted by what he did to himself.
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
  const relations = lens.relations ?? ALL_RELATIONS;
  const wholeTable = relations.length === ALL_RELATIONS.length;

  if (lens.direction === "as-caster") {
    const matched = rows
      .filter((row) => row.sourceHeroId === lens.heroId)
      // A scoped panel drops a row that put nothing in ITS blocks. Unscoped,
      // `wholeTable` short-circuits so every caller before the scope existed
      // sees exactly the rows it saw before.
      .filter((row) => wholeTable || abilityMatrixScopedTotal(row, relations).count > 0)
      .map((row) => ({
        row,
        value: valueFor(
          wholeTable ? abilityMatrixRowTotal(row) : abilityMatrixScopedTotal(row, relations),
          lens.mode,
        ),
      }));
    matched.sort(compareByOrderingValue);
    return matched.map((entry) => entry.row);
  }

  // "as-bearer" — the selected hero is fixed as the BEARER, whoever cast it,
  // wherever the cell landed. A scope keeps only the cells that landed in the
  // blocks asked for, so «на нього наклали» can exclude his own self-casts
  // without a second definition of what a self-cast is.
  const matched: { row: AbilityMatrixRow; value: number | undefined }[] = [];
  for (const row of rows) {
    const lookup = abilityMatrixCellAt(row, lens.heroId);
    if (lookup === undefined) continue;
    if (!wholeTable && !relations.includes(lookup.relation)) continue;
    matched.push({ row, value: valueFor(lookup.cell, lens.mode) });
  }
  matched.sort(compareByOrderingValue);
  return matched.map((entry) => entry.row);
}
