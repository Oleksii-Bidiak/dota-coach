import { describe, expect, it } from "vitest";

import {
  bucketOfStream,
  CANDIDATE_STREAMS,
  formatTradeOutcomeTable,
  summarizeTradeOutcomeCoverage,
  type CandidateStream,
  type StreamBucket,
  type TradeOutcomeCoverageRow,
} from "./tradeOutcomeCoverage";

/**
 * `full` carries a signal on every candidate stream — the row a match would
 * produce if every store had already banked it. Individual tests override the
 * one or two signals they are exercising, following `replayReach.test.ts`'s
 * `row()` fixture-builder pattern.
 */
function makeRow(
  matchId: number,
  overrides: Partial<TradeOutcomeCoverageRow["signals"]> = {},
  cohort = "account:1088267496",
): TradeOutcomeCoverageRow {
  return {
    matchId,
    cohort,
    signals: {
      deaths: { present: true, keyKnown: true },
      episodes: { present: true, keyKnown: true },
      killEvents: { present: true, keyKnown: true },
      networthSeries: { present: true, keyKnown: true },
      laneReport: { present: true, keyKnown: true },
      goldLostSteps: { present: true, keyKnown: true },
      ...overrides,
    },
  };
}

describe("bucketOfStream", () => {
  it("is total — every stream on a fixture row resolves to a real bucket, never undefined", () => {
    const row = makeRow(1);
    for (const stream of CANDIDATE_STREAMS) {
      const bucket: StreamBucket = bucketOfStream(row, stream);
      expect(["present", "absent", "pre-stream"]).toContain(bucket);
    }
  });

  it("reads present when the signal says present", () => {
    const row = makeRow(1, { deaths: { present: true, keyKnown: true } });
    expect(bucketOfStream(row, "deaths")).toBe("present");
  });

  it("reads absent when the key was checked and found empty", () => {
    const row = makeRow(1, { killEvents: { present: false, keyKnown: true } });
    expect(bucketOfStream(row, "killEvents")).toBe("absent");
  });

  /**
   * D-12b: a row whose parser predates the stream, but which also genuinely
   * carries no event, is classified `pre-stream` — pre-stream wins over
   * absent, because the honest statement is "we cannot tell".
   */
  it("reads pre-stream, not absent, when the row predates the stream (D-12b)", () => {
    const row = makeRow(1, {
      goldLostSteps: { present: false, keyKnown: false },
    });
    expect(bucketOfStream(row, "goldLostSteps")).toBe("pre-stream");
  });
});

describe("summarizeTradeOutcomeCoverage", () => {
  /**
   * The adjacency contract: a match that sits on a boundary between buckets is
   * counted once, never twice, never dropped.
   */
  it("returns three counts per stream that sum to the denominator", () => {
    const rows = [
      makeRow(1),
      makeRow(2, { deaths: { present: false, keyKnown: true } }),
      makeRow(3, { deaths: { present: false, keyKnown: false } }),
    ];
    const report = summarizeTradeOutcomeCoverage(rows);
    expect(report.denominator).toBe(3);
    for (const stream of CANDIDATE_STREAMS) {
      const counts = report.streams[stream];
      expect(counts.present + counts.absent + counts.preStream).toBe(3);
    }
    expect(report.streams.deaths).toEqual({
      present: 1,
      absent: 1,
      preStream: 1,
    });
  });

  it("returns a report whose every bucket is 0 and whose denominator is 0, with emptyIntersection true, on empty input", () => {
    const report = summarizeTradeOutcomeCoverage([]);
    expect(report.denominator).toBe(0);
    expect(report.emptyIntersection).toBe(true);
    for (const stream of CANDIDATE_STREAMS) {
      expect(report.streams[stream]).toEqual({
        present: 0,
        absent: 0,
        preStream: 0,
      });
    }
  });

  it("sums counts to 1 on single-row input", () => {
    const report = summarizeTradeOutcomeCoverage([makeRow(1)]);
    expect(report.denominator).toBe(1);
    for (const stream of CANDIDATE_STREAMS) {
      const counts = report.streams[stream];
      expect(counts.present + counts.absent + counts.preStream).toBe(1);
    }
  });

  /**
   * D-13's actual join: deaths AND episodes AND at least one economic
   * ingredient (killEvents, networthSeries or goldLostSteps) on the SAME
   * match. `laneReport` is not part of this core join — it is a separate
   * population this plan also measures, not one of D-13's join ingredients.
   */
  it("counts the core join intersection — deaths AND episodes AND an economic ingredient", () => {
    const rows = [
      makeRow(1), // everything present -> counts
      makeRow(2, { deaths: { present: false, keyKnown: true } }), // no death anchor
      makeRow(3, {
        killEvents: { present: false, keyKnown: true },
        networthSeries: { present: false, keyKnown: true },
        goldLostSteps: { present: false, keyKnown: true },
      }), // no economic ingredient at all
      makeRow(4, {
        killEvents: { present: false, keyKnown: true },
        networthSeries: { present: true, keyKnown: true },
        goldLostSteps: { present: false, keyKnown: true },
      }), // ONE economic ingredient present -> still counts
    ];
    const report = summarizeTradeOutcomeCoverage(rows);
    expect(report.coreIntersectionSize).toBe(2);
    expect(report.emptyIntersection).toBe(false);
  });

  it("sets emptyIntersection true when no match carries the full core join", () => {
    const rows = [
      makeRow(1, { episodes: { present: false, keyKnown: true } }),
      makeRow(2, { episodes: { present: false, keyKnown: false } }),
    ];
    const report = summarizeTradeOutcomeCoverage(rows);
    expect(report.coreIntersectionSize).toBe(0);
    expect(report.emptyIntersection).toBe(true);
  });
});

describe("formatTradeOutcomeTable", () => {
  it("renders deterministically whatever order the rows arrive in", () => {
    const rows = [
      makeRow(1),
      makeRow(2, { deaths: { present: false, keyKnown: true } }),
      makeRow(3, { goldLostSteps: { present: false, keyKnown: false } }),
    ];
    const ascending = [...rows].sort((a, b) => a.matchId - b.matchId);
    const shuffled = [rows[2]!, rows[0]!, rows[1]!];
    expect(
      formatTradeOutcomeTable(summarizeTradeOutcomeCoverage(shuffled)),
    ).toBe(formatTradeOutcomeTable(summarizeTradeOutcomeCoverage(ascending)));
  });

  it("prints one line per entry of CANDIDATE_STREAMS, even on the empty report", () => {
    const table = formatTradeOutcomeTable(summarizeTradeOutcomeCoverage([]));
    expect(table.length).toBeGreaterThan(0);
    for (const stream of CANDIDATE_STREAMS) {
      expect(table).toContain(stream);
    }
  });

  /**
   * D-13: when the whole intersection is empty, the probe prints an explicit
   * coverage-kill line naming which stream produced the empty set, rather
   * than a quietly empty table.
   */
  it("prints an explicit coverage-kill line naming the empty stream when the intersection is empty", () => {
    const rows = [makeRow(1, { deaths: { present: false, keyKnown: true } })];
    const table = formatTradeOutcomeTable(summarizeTradeOutcomeCoverage(rows));
    expect(table).toContain("COVERAGE KILL");
    expect(table).toContain("deaths");
  });

  it("does not print a coverage-kill line when the intersection is non-empty", () => {
    const table = formatTradeOutcomeTable(
      summarizeTradeOutcomeCoverage([makeRow(1)]),
    );
    expect(table).not.toContain("COVERAGE KILL");
  });

  // SPEC-0085 (01.3-07): D-22's coverage pair, for the two
  // match_replay_derived-backed streams, through the one renderer.

  it("prints D-22's coverage pair through formatCoveragePair for deaths and goldLostSteps", () => {
    const rows = [
      makeRow(1),
      makeRow(2, { deaths: { present: false, keyKnown: true } }),
      makeRow(3, { goldLostSteps: { present: false, keyKnown: false } }),
    ];
    const table = formatTradeOutcomeTable(summarizeTradeOutcomeCoverage(rows));
    expect(table).toContain("D-22 coverage pair");
    // deaths: 2 present, 1 absent, 0 pre-stream -> banked 2, bankedAny 3, population 3
    expect(table).toContain(
      "deaths: 2 of 3 rows banked deaths / 3 of 3 in total",
    );
    // goldLostSteps: 2 present, 0 absent, 1 pre-stream -> banked 2, bankedAny 2, population 3
    expect(table).toContain(
      "goldLostSteps: 2 of 3 rows banked goldLostSteps / 2 of 3 in total",
    );
  });

  it("prints the pair for a stream with zero present rows too — silence is not an answer", () => {
    const rows = [
      makeRow(1, { deaths: { present: false, keyKnown: true } }),
      makeRow(2, { deaths: { present: false, keyKnown: true } }),
    ];
    const table = formatTradeOutcomeTable(summarizeTradeOutcomeCoverage(rows));
    expect(table).toContain(
      "deaths: 0 of 2 rows banked deaths / 2 of 2 in total",
    );
  });

  it("prints the pair even on the empty report (population zero)", () => {
    const table = formatTradeOutcomeTable(summarizeTradeOutcomeCoverage([]));
    expect(table).toContain(
      "deaths: 0 of 0 rows banked deaths / 0 of 0 in total",
    );
    expect(table).toContain(
      "goldLostSteps: 0 of 0 rows banked goldLostSteps / 0 of 0 in total",
    );
  });

  it("never prints a percentage over a derived-stream population", () => {
    const table = formatTradeOutcomeTable(
      summarizeTradeOutcomeCoverage([makeRow(1)]),
    );
    const pairSection = table.slice(table.indexOf("D-22 coverage pair"));
    expect(pairSection).not.toMatch(/\d+(\.\d+)?%/);
  });
});

// Exercises the exported CandidateStream literal union stays in sync with
// CANDIDATE_STREAMS — a stream added to one and not the other is a silent
// coverage gap the table would never print a row for.
describe("CANDIDATE_STREAMS", () => {
  it("names exactly the six join ingredients this plan measures", () => {
    const expected: readonly CandidateStream[] = [
      "deaths",
      "episodes",
      "killEvents",
      "networthSeries",
      "laneReport",
      "goldLostSteps",
    ];
    expect(CANDIDATE_STREAMS).toEqual(expected);
  });
});
