import type { ReactNode } from "react";

export interface DataColumn<Row> {
  key: string;
  label: string;
  /** Figures line up under each other; prose does not. */
  mono?: boolean;
  align?: "left" | "right";
  /** The cell's content. Given the row, so a column can compose. */
  render: (row: Row) => ReactNode;
}

export interface DataTableProps<Row> {
  /** The table's accessible name — its caption. Required. */
  label: string;
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  /** Stable per row; the caller knows what identifies one. */
  rowKey: (row: Row) => string;
  /** Said when there is nothing — never an empty grid. */
  empty: string;
}

/**
 * Rows of figures under named columns.
 *
 * **First adopted 2026-09-02** (01.5-06, D-25) — the «Шкода» match view
 * renders per-hero damage figures through this component, inside an
 * `overflow-x-auto` wrapper with a `min-w-` floor.
 *
 * **A real `<table>`, which is where this port departs from the design system
 * most.** The drawn version is a CSS grid of `div`s, which looks identical and
 * tells a screen reader nothing: no row/column relationship, no header
 * association, no way to hear «Шкода, 12 400» instead of «12 400». A table of
 * numbers whose headers are invisible to a reader is not a table, it is a
 * picture of one. The grid's other property — a 1px hairline instead of a gap —
 * survives with `border-separate` and `border-spacing`.
 *
 * There is no `onRowClick`: a clickable row that is not a control is
 * unreachable by keyboard, and the honest version is a control INSIDE a cell,
 * which `render` already allows.
 */
export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
  empty,
}: DataTableProps<Row>) {
  return (
    <table className="w-full border border-hairline border-separate border-spacing-px bg-hairline text-left">
      <caption className="pb-2 text-left font-mono text-label-sm tracking-label-sm text-dim uppercase">
        {label}
      </caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={`bg-panel px-3.5 py-2.5 font-mono text-label-sm font-normal tracking-label-sm text-dim uppercase ${
                column.align === "right" ? "text-right" : "text-left"
              }`}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td
              colSpan={columns.length}
              className="bg-panel px-3.5 py-4 text-copy-sm text-dim"
            >
              {empty}
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`bg-panel px-3.5 py-2.5 text-body ${
                    column.mono
                      ? "font-mono text-copy-2xs tabular-nums"
                      : "text-copy-sm"
                  } ${column.align === "right" ? "text-right" : "text-left"}`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
