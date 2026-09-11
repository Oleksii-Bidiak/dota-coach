import { Fragment, useId, useState, type ReactNode } from "react";

export interface DataColumn<Row> {
  key: string;
  /**
   * The column's heading. A `ReactNode` since 07.1-06.6 so a column can be
   * headed by a hero's portrait instead of a name — measured 2026-09-06:
   * «SHADOW FIEND» at `text-label-sm` needs 74px and still wraps to two
   * ragged lines, while a 24px portrait needs 44 and every Dota player reads
   * it faster. **A non-text heading MUST carry `labelText`**, or the column
   * has no accessible name and the table stops being a table for anyone
   * using a screen reader.
   */
  label: ReactNode;
  /** Required when `label` is not plain text — the column's accessible name, announced in place of the node. */
  labelText?: string;
  /** Figures line up under each other; prose does not. */
  mono?: boolean;
  align?: "left" | "right";
  /** The cell's content. Given the row, so a column can compose. */
  render: (row: Row) => ReactNode;
  /**
   * This column carries the reader's SELECTED subject — never a verdict
   * about the numbers in it (07.1-06.3 Task 1, `AbilityMatrixTable.tsx`'s
   * selected hero column). Absent/false ⇒ byte-identical to every existing
   * caller. The caller states the MEANING; this component decides the
   * markup — a surface tint reaching both the header and every body cell of
   * the column, an extra ink-plus-border header treatment, and
   * `aria-current="true"` on the header so a screen reader hears it too,
   * never only a colour.
   */
  selected?: boolean;
}

/**
 * Per-row in-place disclosure (07.1-06.1 Task 4) — optional, and absent by
 * default so every existing consumer renders byte-identically. When present,
 * each row's FIRST cell gains a leading button ahead of its own content
 * (never a new column, which would need a header label of its own,
 * `screens/photo_2026-08-20_15-49-36.jpg`'s own chevron-left-of-the-icon
 * shape); a second table row holding one cell spanning every column carries
 * `renderExpansion`'s output, rendered only while that row is open.
 */
export interface DataTableExpansion<Row> {
  /** The expansion content for one row — rendered inside a full-width row directly beneath it, only while open. */
  renderExpansion: (row: Row) => ReactNode;
  /** The disclosure button's accessible name for one row. */
  expandLabel: (row: Row) => string;
  /**
   * Per-row predicate (07.1-06.2 Task 4, defect two — a disclosure that
   * opened onto an empty strip). Absent ⇒ every row is expandable, today's
   * behaviour byte for byte. Present and `false` for a row ⇒ that row's
   * first cell renders no button at all and cannot be opened — the button
   * and the content it would show must come from the SAME source, or the
   * two can disagree, which is the defect restated rather than fixed.
   */
  canExpand?: (row: Row) => boolean;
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
  /** Absent ⇒ byte-identical to the pre-07.1-06.1 component. Present ⇒ every row gets an in-place disclosure. */
  expansion?: DataTableExpansion<Row>;
  /**
   * 07.1-06.2 Task 4, defect one — the panel heading printed twice (the
   * caller's own `RelationPanel` heading, then this table's own caption
   * repeating the same words). Absent ⇒ the caption paints exactly as
   * before. `true` ⇒ the caption stays present for assistive technology
   * (the table keeps an accessible name) but stops being PAINTED, on this
   * package's own visually-hidden idiom — `Radio`/`Checkbox`/`Input`/
   * `Switch` already hide their real inputs the same way.
   */
  hideCaption?: boolean;
  /**
   * How the table draws its structure (07.1-06.6, founder 2026-09-06:
   * «хочеться якось гарніше»).
   *
   * `"grid"` — the shipped look, a hairline around every cell. Default, so
   * every existing caller is byte-identical.
   *
   * `"rows"` — a hairline under the header and under each row, and nothing
   * else. The reason is not taste: a matrix cell is right-aligned mono, so
   * the vertical rules were drawing what the alignment already said, and in
   * a twelve-column grid where half the cells are empty they were the
   * loudest thing on the screen.
   */
  rule?: "grid" | "rows";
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
 * unreachable by keyboard, and the honest version is a control INSIDE a cell
 * (07.1-06.1 Task 4's `expansion` prop is exactly that — a real `<button>`
 * with `aria-expanded`/`aria-controls`, never a click handler on the `<tr>`
 * itself), which `render` already allowed for anything short of a row-level
 * disclosure.
 *
 * **Open state is a `Set` of row keys held HERE** — the one kind of state
 * `packages/ui/CLAUDE.md` allows, because it is state the control needs to
 * render. Every row starts closed; nothing above ever fetches or recomputes
 * because of it.
 *
 * **The expansion target's id is prefixed with a per-instance id (07.1-06.2
 * Task 4, defect discovered while reading — no per-table prefix means every
 * `aria-controls` on a page with more than one `DataTable` resolves to the
 * FIRST table's content).** `useId()` (React 19) gives each mounted
 * `DataTable` its own namespace, so two tables whose rows happen to share a
 * `rowKey` still produce two distinct targets.
 *
 * **The expansion cell's content sticks to the left edge of the horizontal
 * scroll area (07.1-06.2 Task 4, defect three).** `sticky left-0`, nothing
 * more — a layout instruction with no viewport unit and no responsive
 * prefix, so it is permitted in this package. The WIDTH bound is
 * deliberately NOT set here: `packages/ui/CLAUDE.md`'s rule is that a
 * viewport-dependent decision is a named parameter never resolved inside
 * this package, and a width that reads comfortably is exactly that kind of
 * decision — it lives with the caller, in `apps/web`.
 *
 * **A column can carry `selected` (07.1-06.3 Task 1)** — the caller states
 * which column holds the reader's own chosen subject; this component paints
 * the mark (a `--color-selected-fill` tint on every cell of that column plus
 * an ink-and-border header treatment) and announces it with
 * `aria-current="true"` on the header cell, never a colour alone. Absent on
 * every column ⇒ byte-identical to every existing caller.
 */
export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
  empty,
  expansion,
  hideCaption,
  rule = "grid",
}: DataTableProps<Row>) {
  const [openRowKeys, setOpenRowKeys] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const instanceId = useId();
  const isGrid = rule === "grid";
  /** The hairline every cell of a `"rows"` table draws beneath itself. */
  const cellRule = isGrid ? "" : "border-b border-hairline";

  function toggleRow(key: string): void {
    setOpenRowKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  return (
    <table
      className={
        isGrid
          ? "w-full border border-hairline border-separate border-spacing-px bg-hairline text-left"
          : "w-full border-collapse text-left"
      }
    >
      <caption
        className={
          hideCaption === true
            ? "sr-only"
            : "pb-2 text-left font-mono text-label-sm tracking-label-sm text-dim uppercase"
        }
      >
        {label}
      </caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              aria-current={column.selected ? "true" : undefined}
              // A portrait heading is announced by `labelText`; a text
              // heading is announced by its own words and must NOT get an
              // aria-label that could drift away from what is painted.
              aria-label={
                typeof column.label === "string" ? undefined : column.labelText
              }
              className={`px-3.5 py-2.5 font-mono text-label-sm font-normal tracking-label-sm uppercase ${
                column.selected
                  ? "bg-selected-fill text-selected border-b-2 border-selected"
                  : `bg-panel text-dim ${cellRule}`
              } ${column.align === "right" ? "text-right" : "text-left"}`}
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
              className={`bg-panel px-3.5 py-4 text-copy-sm text-dim ${cellRule}`}
            >
              {empty}
            </td>
          </tr>
        ) : (
          rows.map((row) => {
            const key = rowKey(row);
            // A row the predicate rejects gets no button and can never
            // open, regardless of what `openRowKeys` happens to hold.
            const canOpen =
              expansion !== undefined && (expansion.canExpand?.(row) ?? true);
            const isOpen = canOpen && openRowKeys.has(key);
            const panelId = `${instanceId}-${key}-expansion`;
            return (
              <Fragment key={key}>
                <tr>
                  {columns.map((column, columnIndex) => (
                    <td
                      key={column.key}
                      className={`px-3.5 py-2.5 text-body ${cellRule} ${
                        column.selected ? "bg-selected-fill" : "bg-panel"
                      } ${
                        column.mono
                          ? "font-mono text-copy-2xs tabular-nums"
                          : "text-copy-sm"
                      } ${column.align === "right" ? "text-right" : "text-left"}`}
                    >
                      {/* The disclosure and the cell's own content share ONE
                          LINE (07.1-06.7, founder 2026-09-10). The chevron
                          used to be an `inline-block` followed by whatever
                          the column rendered — and a column that renders a
                          flex box (an icon beside a name, which is what an
                          ability row is) is a BLOCK, so it dropped to the
                          next line and every row was two lines tall with a
                          chevron floating above it. A flex row here cannot
                          be broken that way by any content a caller passes.

                          A row that cannot open keeps the chevron's WIDTH:
                          without it the ability names in one column start at
                          two different x positions depending on whether that
                          row happens to have a breakdown. */}
                      {expansion !== undefined && columnIndex === 0 ? (
                        <span className="flex items-center gap-1.5">
                          {canOpen ? (
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-controls={panelId}
                              aria-label={expansion.expandLabel(row)}
                              onClick={() => toggleRow(key)}
                              className="w-3 flex-none font-mono leading-none text-dim"
                            >
                              <span aria-hidden="true">
                                {isOpen ? "▾" : "▸"}
                              </span>
                            </button>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="w-3 flex-none"
                            />
                          )}
                          {column.render(row)}
                        </span>
                      ) : (
                        column.render(row)
                      )}
                    </td>
                  ))}
                </tr>
                {isOpen && (
                  <tr id={panelId}>
                    <td
                      colSpan={columns.length}
                      className={`bg-raised px-3.5 py-3 ${cellRule}`}
                    >
                      <div className="sticky left-0">
                        {expansion!.renderExpansion(row)}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })
        )}
      </tbody>
    </table>
  );
}
