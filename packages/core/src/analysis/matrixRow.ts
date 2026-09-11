/**
 * The matrix shape BOTH streams provably need today — Phase 7.1, `07.1-07`
 * Task 2's written decision.
 *
 * «Ефекти» (07.1-01…06.7) and «Шкода» (07.1-07) render one form over two
 * streams. A modifier cell is `{count, totalSeconds?}` and a damage cell is
 * `{events, value}`: the SAME pair — a tally and a magnitude — under two
 * names. Task 2's choice was between making the names neutral for both and
 * making the renderer generic over a row type. **Neutral names won**, and
 * the cost of the rejected answer is recorded here rather than in a commit
 * message, because it is the argument the third instance («Лікування»,
 * 07.1-08) will have to re-read:
 *
 * - **Rejected — a row type parameter on the renderer.** It reads as the
 *   cheaper change (the effects tree keeps its own words) and is not. The
 *   cell's two fields were already read through `mode` in FOUR places —
 *   `AbilityMatrixTable`'s `cellValueFor`, `AbilityMatrixCards`'s inline
 *   pair, and the `valueFor` restated inside `abilityRowBreakdown.ts` and
 *   `abilityMatrixLens.ts` — and through five exported `packages/core`
 *   functions (`abilityMatrixCellAt`, `abilityMatrixRowTotal`,
 *   `abilityMatrixScopedTotal`, `abilityRowBreakdown`,
 *   `abilityMatrixCellShare`). A type parameter has to thread through every
 *   one of them AND still needs the same per-stream label plumbing the
 *   neutral names need, because a generic cell does not tell a table whether
 *   to print «с» or «шкоди». Strictly more machinery, and it buys only that
 *   the word `totalSeconds` survives in a tree where it was about to become
 *   a lie.
 * - **Accepted — one name with no unit in it.** `magnitude` is what the
 *   second number IS on both streams; which unit it carries is a DISPLAY
 *   fact and already lives in the `labels` object the caller passes, where
 *   it belonged all along. The rename is mechanical, the compiler is the
 *   referee, and the effects suite renders byte-identically after it.
 *
 * **What this file deliberately does NOT claim to share.** The rule of three
 * is not settled by the second instance (`07.1-07-PLAN.md`). Only the CELL,
 * the ROW identity and the MODE are here — the three things both streams
 * provably need today. The matrix ENVELOPE stays per-stream: `AbilityMatrix`
 * carries `typedFlag` (the polarity-availability measurement, D-05) and
 * treats a missing ability name as a HOLE, while the damage matrix's missing
 * `inflictor` is a plain attack and therefore a ROW. Folding those two into
 * one envelope would be sharing a resemblance rather than a need.
 *
 * Pure per `.claude/rules/core-portability.md` — types and one total
 * function, no `node:*`, no DOM, no network.
 */

/**
 * Who applied the thing, relative to who received it — D-04's structural
 * axis, and never a polarity (D-05).
 *
 * **The TYPE lives here; the CLASSIFIER stays in `abilityMatrix.ts`.** That
 * split is not tidiness: `casterRelation` is the one function allowed to
 * decide what «ally» means on any stream (`07.1-07-PLAN.md`'s own key link),
 * and keeping it where it is means moving the type cannot accidentally
 * introduce a second definition. The type has to be here so that this file
 * can describe `cells` without importing the module that imports it.
 */
export type CasterRelation = "self" | "ally" | "enemy";

/**
 * Which of a cell's two already-present fields a reader is looking at
 * (D-02's toggle), with no unit in either name.
 *
 * **One home for a fact that had four.** This union was separately declared
 * as `AbilityMatrixMode` (`AbilityMatrixTable.tsx`), `MatchLensMode`
 * (`MatchLensContext.tsx`), `AbilityRowBreakdownMode`
 * (`abilityRowBreakdown.ts`) and `AbilityMatrixLensMode`
 * (`abilityMatrixLens.ts`), each carrying a comment explaining why it could
 * not import one of the others. They were all correct about the import and
 * all four had to change together the moment `"duration"` stopped being true
 * — which is what a fact with four homes does.
 *
 * `"magnitude"` rather than `"duration"`: seconds on the modifier stream,
 * damage on the damage stream, and on neither is the NUMBER the mode's
 * business. `"count"` was already neutral and is unchanged.
 */
export type MatrixMode = "magnitude" | "count";

/**
 * One (key, source hero, target hero) cell: a tally and a magnitude.
 *
 * `count` is how many entries landed here and is never optional.
 * `magnitude` is the summed size of those entries in the stream's own unit —
 * closed-span seconds on modifiers, damage dealt on damage — and is
 * OPTIONAL, because on the modifier stream a span that never closed has a
 * count and no duration.
 *
 * **Absence is never a zero** (`1.5 D-15`'s convention, carried forward from
 * `AbilityMatrixCell`, which this type replaces). A cell with a count and no
 * magnitude must render `—`, not `0`. A stream on which the magnitude is
 * always present — damage is one — simply never produces the absent case;
 * it does not get to reinterpret it.
 */
export interface MatrixCell {
  count: number;
  magnitude?: number;
}

/**
 * One row's identity and its cells across the roster, shared by every stream
 * that renders this form.
 *
 * The row's identity is the PAIR — WHAT was used and WHO used it (criterion
 * C-2, the founder's own 2026-09-05 finding that the shipped screen named
 * the thing and its class and never the hand behind it). `abilityKey` is the
 * datafeed key exactly as it came off the wire on both streams: a modifier's
 * `modifierAbility`, or a damage entry's `inflictor` — and on damage, the
 * constant `PLAIN_ATTACK` where the wire sent no inflictor at all, which is
 * a NAMED row rather than a hole.
 *
 * `cells` is keyed `Record<CasterRelation, Record<string, MatrixCell>>` and
 * the inner key is `String(targetHeroId)` — deliberately a string, never a
 * numeric object key: JSON has no numeric object keys, so a numeric
 * in-memory key would mean the in-memory shape and the wire shape differ,
 * and a test written against one would pass while the browser read the
 * other.
 *
 * `totals` carries the SAME cell shape summed across every hero in that
 * relation block — the number the «усього» column reads directly, never
 * recomputed client-side (`.claude/rules/analysis-quality.md`: the renderer
 * computes nothing).
 */
export interface MatrixRow {
  /** The datafeed key as the wire spelled it — never a display name. */
  abilityKey: string;
  /** The hero whose hand this row is — always a roster member. */
  sourceHeroId: number;
  cells: Record<CasterRelation, Record<string, MatrixCell>>;
  totals: Record<CasterRelation, MatrixCell>;
}

/**
 * Reads the field `mode` selects off a cell.
 *
 * **One home for what was four restatements** — `AbilityMatrixTable`'s
 * `cellValueFor`, `AbilityMatrixCards`'s inline pair, and the private
 * `valueFor` in both `abilityRowBreakdown.ts` and `abilityMatrixLens.ts`,
 * each with a comment explaining why it could not import one of the others.
 * They agreed, which is luck rather than a property: the rule they all
 * encode — presence-tested with `=== undefined`, never truthiness, because a
 * cell with a count and no magnitude reads as ABSENT and not as zero — is
 * one decision and now has one place to be wrong in.
 */
export function matrixCellValue(
  cell: MatrixCell | undefined,
  mode: MatrixMode,
): number | undefined {
  if (cell === undefined) return undefined;
  return mode === "magnitude" ? cell.magnitude : cell.count;
}
