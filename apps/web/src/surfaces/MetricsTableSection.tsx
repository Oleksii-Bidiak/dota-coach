import {
  aggregateMetricsRows,
  formatMatchDate,
  formatMetricValue,
  goalSatisfied,
  heroName,
  metricLabel,
  METRICS_TABLE_COLUMNS,
  renderMetricAggregate,
  renderMetricsCoverage,
  type MetricsTableRow,
  type Role,
} from "@dotacoach/core";
import { Chip, SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchMetricsTable } from "../api";
import { ErrorNote, Loading } from "../components/Notices";
import { useLocale, useUiStrings } from "../i18n";
import { matchHref } from "../routing";

/** The period filter: the analysis-quality floor and two delta windows. */
const PERIODS = [15, 30, "all"] as const;
type Period = (typeof PERIODS)[number];

const POSITIONS: readonly Role[] = ["pos1", "pos2", "pos3", "pos4", "pos5"];

/**
 * The metrics table (SPEC-0071 §B/§D): the stored games progress verdicts are
 * computed from, filterable by period and position, with the state (role,
 * active focus) as of each match. Aggregates and the coverage line are
 * computed by core over exactly the rows the filters keep visible.
 */
export function MetricsTableSection({
  steamAccountId,
}: {
  steamAccountId: number | null;
}) {
  const t = useUiStrings();
  const [period, setPeriod] = useState<Period>(15);
  const [position, setPosition] = useState<Role | "all">("all");

  const table = useQuery({
    queryKey: ["metrics", steamAccountId],
    queryFn: () => fetchMetricsTable(steamAccountId!),
    enabled: steamAccountId !== null,
    retry: false,
  });

  if (steamAccountId === null) return null;

  return (
    <section
      aria-label={t.regionMetricsTable}
      className="flex flex-col gap-3 border-t border-hairline pt-6"
    >
      <div>
        <SectionHeading>{t.metricsHeading}</SectionHeading>
        <p className="mt-1 text-sm text-muted">{t.metricsLead}</p>
      </div>

      {table.isError && <ErrorNote error={table.error} />}
      {table.isLoading && <Loading>{t.progressLoading}</Loading>}
      {table.isSuccess &&
        (table.data.rows.length === 0 ? (
          <p className="text-sm text-muted">{t.metricsEmpty}</p>
        ) : (
          <FilteredTable
            rows={table.data.rows}
            period={period}
            position={position}
            onPeriod={setPeriod}
            onPosition={setPosition}
          />
        ))}
    </section>
  );
}

function FilteredTable({
  rows,
  period,
  position,
  onPeriod,
  onPosition,
}: {
  rows: MetricsTableRow[];
  period: Period;
  position: Role | "all";
  onPeriod: (period: Period) => void;
  onPosition: (position: Role | "all") => void;
}) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const now = Date.now();

  // Rows arrive newest first, so «last N» is a prefix of the position-filtered
  // set. The aggregates and the coverage line describe exactly what is shown.
  const byPosition =
    position === "all" ? rows : rows.filter((row) => row.role === position);
  const visible = period === "all" ? byPosition : byPosition.slice(0, period);
  const aggregates = new Map(
    aggregateMetricsRows(visible).map((aggregate) => [
      aggregate.metricId,
      aggregate,
    ]),
  );
  const coverage = renderMetricsCoverage(visible, locale);

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <FilterGroup
          label={t.metricsPeriodLabel}
          options={PERIODS.map((value) => ({
            value,
            label:
              value === "all" ? t.metricsPeriodAll : t.metricsPeriodLast(value),
          }))}
          current={period}
          onSelect={onPeriod}
        />
        <FilterGroup
          label={t.metricsPositionLabel}
          options={[
            { value: "all" as const, label: t.metricsPositionAll },
            ...POSITIONS.map((value) => ({ value, label: value })),
          ]}
          current={position}
          onSelect={onPosition}
        />
      </div>

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-hairline text-left font-mono text-label uppercase tracking-chip text-dim">
              <th scope="col" className="py-2 pr-3">
                {t.metricsColDate}
              </th>
              <th scope="col" className="py-2 pr-3">
                {t.metricsColHero}
              </th>
              <th scope="col" className="py-2 pr-3">
                {t.metricsColRole}
              </th>
              <th scope="col" className="py-2 pr-3">
                {t.metricsColResult}
              </th>
              {METRICS_TABLE_COLUMNS.map((metricId) => (
                <th scope="col" key={metricId} className="py-2 pr-3">
                  {metricLabel(metricId, locale)}
                </th>
              ))}
              <th scope="col" className="py-2">
                {t.metricsColFocus}
              </th>
            </tr>
            <tr className="border-b border-hairline text-left text-dim">
              <th scope="row" colSpan={4} className="py-2 pr-3 font-normal">
                {t.metricsAggregateRowLabel}
              </th>
              {METRICS_TABLE_COLUMNS.map((metricId) => {
                const aggregate = aggregates.get(metricId);
                return (
                  <td key={metricId} className="py-2 pr-3">
                    {aggregate === undefined
                      ? ""
                      : renderMetricAggregate(aggregate, locale)}
                  </td>
                );
              })}
              <td className="py-2" />
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.matchId} className="border-b border-hairline">
                <td className="py-2 pr-3 whitespace-nowrap">
                  {formatMatchDate(row.startDateTime, locale, now)}
                </td>
                <td className="py-2 pr-3">
                  <a
                    href={matchHref(row.matchId, "report")}
                    className="text-hi underline decoration-hairline underline-offset-2"
                  >
                    {heroName(row.heroId)}
                  </a>
                </td>
                <td className="py-2 pr-3">{row.role ?? ""}</td>
                <td className="py-2 pr-3">
                  {row.won ? t.metricsResultWin : t.metricsResultLoss}
                </td>
                {METRICS_TABLE_COLUMNS.map((metricId) => {
                  const value = row.metrics[metricId];
                  return (
                    <td key={metricId} className="py-2 pr-3 tabular-nums">
                      {value === undefined
                        ? ""
                        : formatMetricValue(metricId, value)}
                    </td>
                  );
                })}
                <td className="py-2">
                  {row.focusActive !== undefined && (
                    <FocusCell row={row} focus={row.focusActive} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {coverage !== undefined && <p className="text-sm text-dim">{coverage}</p>}
    </>
  );
}

/**
 * The full goal sentence is the accessible title; the cell stays scannable
 * with the metric's short name. Since SPEC-0075 the cell also prints the
 * TARGET and, where this row carries the metric, the row's own verdict —
 * judged by the progress engine's one comparator (`goalSatisfied`), never a
 * second hand-written one.
 */
function FocusCell({
  row,
  focus,
}: {
  row: MetricsTableRow;
  focus: NonNullable<MetricsTableRow["focusActive"]>;
}) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const value = row.metrics[focus.metricId as keyof MetricsTableRow["metrics"]];
  return (
    <span title={focus.text} className="flex items-center gap-1.5">
      <Chip tone="neutral">{metricLabel(focus.metricId, locale)}</Chip>
      <span className="font-mono text-copy-3xs text-dim">
        {`${focus.comparator}${focus.target}`}
      </span>
      {value !== undefined && (
        <Chip tone={goalSatisfied(value, focus) ? "positive" : "negative"}>
          {goalSatisfied(value, focus) ? t.metricsGoalMet : t.metricsGoalMissed}
        </Chip>
      )}
    </span>
  );
}

function FilterGroup<Value extends string | number>({
  label,
  options,
  current,
  onSelect,
}: {
  label: string;
  options: { value: Value; label: string }[];
  current: Value;
  onSelect: (value: Value) => void;
}) {
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="float-left mr-2 text-dim">{label}</legend>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === current}
          onClick={() => onSelect(option.value)}
          className={`border px-2 py-0.5 font-mono text-label uppercase tracking-chip ${
            option.value === current
              ? "border-neutral-line bg-neutral-fill text-hi"
              : "border-hairline text-dim"
          }`}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
