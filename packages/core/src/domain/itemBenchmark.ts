/**
 * The TP-discipline benchmark's value types (SPEC-0043 §C).
 *
 * Hand-written and separate from the GENERATED `itemBenchmarkTable.ts` for the
 * same reason `duelBenchmark.ts` is: the shape is a design decision reviewed
 * by people, while the numbers are an aggregate no hand may edit.
 *
 * The cell stores a ZERO SHARE, not quartiles — the probe measured why: TP
 * counts are zero-heavy integers (19.5–44.1% of a cell buys none), so a
 * quartile table would carry bars that are all 0 and a "bottom decile"
 * trigger would simply fire on the zero mass.
 */

/** One role×pair cell of the TP-zero benchmark, over long games only. */
export interface TpZeroCell {
  /** Long-game (≥ `TP_MIN_GAME_SECONDS`) slots behind this cell — printed
   * next to every comparison, per ADR-0017. */
  sampleSize: number;
  /** Share of those slots that bought no TP at all — the standing the copy
   * quotes («так грає лише один із N»). */
  zeroShare: number;
  /** The pool's median per-30-minute TP rate, for copy context. */
  ratePer30P50: number;
}

/** The coarse role split the whole feature is gated on (`coarseRoleOf`). */
export interface ItemBenchmark {
  tpZero: {
    core?: TpZeroCell;
    support?: TpZeroCell;
  };
}
