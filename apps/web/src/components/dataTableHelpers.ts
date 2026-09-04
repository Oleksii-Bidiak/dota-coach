import type { DataColumn } from "@dotacoach/ui";

/**
 * A numeric `DataTable` column whose value may be genuinely ABSENT — an
 * unread field, never a real zero standing in for one.
 *
 * **D-15/D-16's convention, extracted on its third real duplication.**
 * `ScoreboardSection.tsx` and `CountersSection.tsx` (07-03) each carried their
 * own copy of this exact factory, parameterised on `MatchRecordRow`; 07-08's
 * `EffectsSection.tsx` needs the identical shape over `EffectsEntry`'s
 * optional `declaredSeconds`/`actualSeconds`/`purgedSeconds` — the third real
 * use, which is what clears `.claude/rules/code-quality.md`'s rule of three
 * and moves the helper out of both call sites into one shared place.
 *
 * The test is on PRESENCE (`=== undefined`), never on truthiness: an `if
 * (!v)` here would make a real `0` indistinguishable from an unread field,
 * which is the single defect this helper exists to prevent.
 *
 * `format` defaults to `.toLocaleString()` (whole numbers, ScoreboardSection's
 * own use) — a caller with a different unit (seconds, a duration) passes its
 * own formatter rather than this module guessing one.
 */
export function optionalNumeric<Row>(
  key: string,
  label: string,
  read: (row: Row) => number | undefined,
  format: (value: number) => string = (value) => value.toLocaleString(),
): DataColumn<Row> {
  return {
    key,
    label,
    mono: true,
    align: "right",
    render: (row) => {
      const value = read(row);
      return value === undefined ? "—" : format(value);
    },
  };
}
