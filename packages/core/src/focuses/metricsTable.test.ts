import { describe, expect, it } from "vitest";

import {
  aggregateMetricsRows,
  formatMetricValue,
  renderMetricAggregate,
  renderMetricsCoverage,
  type MetricsTableRow,
} from "./metricsTable";

const row = (
  matchId: number,
  metrics: MetricsTableRow["metrics"],
): MetricsTableRow => ({
  matchId,
  startDateTime: 1_751_000_000 + matchId,
  heroId: 1,
  won: false,
  role: "pos1",
  metrics,
});

describe("aggregateMetricsRows (SPEC-0071 §B)", () => {
  it("computes a median per metric with the metric's OWN sample", () => {
    const rows = [
      row(1, { deaths: 3, gpm: 400 }),
      row(2, { deaths: 5 }),
      row(3, { deaths: 9, gpm: 600 }),
    ];
    const aggregates = aggregateMetricsRows(rows);
    expect(aggregates).toEqual([
      { metricId: "deaths", median: 5, n: 3 },
      { metricId: "gpm", median: 500, n: 2 },
    ]);
  });

  it("omits a metric no visible row carries — never a zero", () => {
    const rows = [row(1, { deaths: 3 })];
    expect(aggregateMetricsRows(rows).map((a) => a.metricId)).not.toContain(
      "csAtTen",
    );
  });

  it("keeps a half-median honest instead of rounding it away", () => {
    const rows = [row(1, { deaths: 4 }), row(2, { deaths: 5 })];
    expect(aggregateMetricsRows(rows)[0]?.median).toBe(4.5);
  });

  it("returns nothing over an empty visible set", () => {
    expect(aggregateMetricsRows([])).toEqual([]);
  });
});

describe("formatMetricValue", () => {
  it("shows kill participation as a percent of the 0..1 share", () => {
    expect(formatMetricValue("killParticipation", 0.537)).toBe("54%");
  });

  it("keeps whole numbers whole and gives a half one decimal", () => {
    expect(formatMetricValue("deaths", 5)).toBe("5");
    expect(formatMetricValue("deaths", 4.5)).toBe("4.5");
  });
});

describe("renderMetricAggregate", () => {
  it("never lets the median travel without its sample size", () => {
    const line = renderMetricAggregate(
      { metricId: "deaths", median: 4.5, n: 23 },
      "uk",
    );
    expect(line).toContain("4.5");
    expect(line).toContain("n=23");
  });
});

describe("renderMetricsCoverage", () => {
  it("names every metric the visible rows only partially carry", () => {
    const rows = [
      row(1, { deaths: 3, laningDeaths: 1 }),
      row(2, { deaths: 5 }),
    ];
    const line = renderMetricsCoverage(rows, "uk");
    expect(line).toContain("1 з 2");
    // Metrics NO row carries are also named — an all-empty column deserves the
    // same explanation as a half-empty one.
    expect(line).toContain("cs@10");
  });

  it("stays silent when every visible row carries every metric", () => {
    const full = {
      deaths: 3,
      laningDeaths: 1,
      csAtTen: 40,
      killParticipation: 0.5,
      gpm: 420,
    };
    expect(renderMetricsCoverage([row(1, full)], "uk")).toBeUndefined();
    expect(renderMetricsCoverage([], "uk")).toBeUndefined();
  });
});
