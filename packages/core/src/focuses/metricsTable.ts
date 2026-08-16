import { median } from "../analysis/stats";
import type { Role } from "../domain/player";
import type { MeasurableGoal } from "../domain/report";
import { focusMessages } from "../i18n/focuses";
import type { Locale } from "../i18n/locale";
import { metricsTableMessages } from "../i18n/metricsTable";
import type { FocusMetricId } from "./catalog";

/**
 * The metrics table (SPEC-0071 §B): the player's stored ranked matches with
 * their metric values and the state as of each match — the raw material every
 * progress verdict is computed from, finally visible to the player it judges.
 *
 * Read-only over stored data. The api builds the rows; the aggregation and
 * rendering here run client-side over whatever the filters keep visible.
 */

/** One stored ranked match as the table shows it. */
export interface MetricsTableRow {
  matchId: number;
  /** Unix seconds of the match start. */
  startDateTime: number;
  heroId: number;
  won: boolean;
  /** Role as stored for THAT match — the state at match time, never today's. */
  role?: Role;
  /** Metric values off the stored row; an absent value stays absent, never 0. */
  metrics: Partial<Record<FocusMetricId, number>>;
  /**
   * The chosen focus whose active interval covered the match START
   * (`chosen_at ≤ start < cleared_at`). A report-proposed focus is a proposal,
   * not state, and never marks a row.
   */
  focusActive?: MeasurableGoal;
}

/** Crosses the wire — defined here for the same reason FocusCatalogView is. */
export interface MetricsTableView {
  steamAccountId: number;
  /** Newest first. */
  rows: MetricsTableRow[];
}

/** Column order — the offered vocabulary, closed since SPEC-0017. */
export const METRICS_TABLE_COLUMNS: readonly FocusMetricId[] = [
  "deaths",
  "laningDeaths",
  "csAtTen",
  "killParticipation",
  "gpm",
];

/** One header cell: the median over the VISIBLE rows, with its own sample. */
export interface MetricAggregate {
  metricId: FocusMetricId;
  median: number;
  /** Visible rows that carried the metric — printed beside the median, always. */
  n: number;
}

/**
 * Aggregates over the filtered visible rows (SPEC-0071 §B). A summary of what
 * is on screen, never a window COMPARISON — that is `computeStatDeltas`' job —
 * so the ≥15 floor does not apply; the printed `n` is what keeps a thin set
 * visible. A metric no visible row carries is omitted, never zeroed.
 */
export function aggregateMetricsRows(
  rows: readonly MetricsTableRow[],
): MetricAggregate[] {
  return METRICS_TABLE_COLUMNS.flatMap((metricId) => {
    const values = rows
      .map((row) => row.metrics[metricId])
      .filter((value): value is number => value !== undefined);
    const mid = median(values);
    return mid === undefined
      ? []
      : [{ metricId, median: mid, n: values.length }];
  });
}

/**
 * Cell/aggregate formatting: kill participation is a 0..1 share shown as a
 * percent; whole numbers stay whole; a median's half keeps one decimal — the
 * same convention the progress texts use.
 */
export function formatMetricValue(
  metricId: FocusMetricId,
  value: number,
): string {
  if (metricId === "killParticipation") return `${Math.round(value * 100)}%`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * The metric's short display name — one home for it (i18n/focuses). Takes any
 * string because a stored goal's `metricId` is one; an unknown id comes back
 * verbatim rather than crashing a table cell.
 */
export function metricLabel(metricId: string, locale: Locale): string {
  return focusMessages[locale].metricLabel(metricId);
}

/** «медіана 4.5 · n=23» — the number never travels without its sample. */
export function renderMetricAggregate(
  aggregate: MetricAggregate,
  locale: Locale,
): string {
  return metricsTableMessages[locale].aggregate(
    formatMetricValue(aggregate.metricId, aggregate.median),
    aggregate.n,
  );
}

/**
 * The coverage line under the table (SPEC-0071 edge cases): names every
 * metric only partially carried by the visible rows, so an empty cell reads
 * as «data does not reach here», never as a silent zero.
 */
export function renderMetricsCoverage(
  rows: readonly MetricsTableRow[],
  locale: Locale,
): string | undefined {
  if (rows.length === 0) return undefined;
  const m = metricsTableMessages[locale];
  const partial = METRICS_TABLE_COLUMNS.flatMap((metricId) => {
    const carrying = rows.filter(
      (row) => row.metrics[metricId] !== undefined,
    ).length;
    return carrying < rows.length
      ? [m.coverage(metricLabel(metricId, locale), carrying, rows.length)]
      : [];
  });
  return partial.length > 0 ? partial.join("; ") : undefined;
}
