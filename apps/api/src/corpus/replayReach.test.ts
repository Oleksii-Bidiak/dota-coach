import { describe, expect, it } from "vitest";

import {
  formatReachTable,
  rate,
  REACH_BUCKETS,
  summarizeReach,
  UNKNOWN_KEY,
  type ReachBucket,
  type ReachRow,
} from "./replayReach";

/**
 * The three clusters are the measured ones (2026-08-11, written up in
 * `replayStore.ts`): 271 answers from Google-Edge-Cache and served every replay
 * we hold, while 413 and 417 answer from Lego Server / Tengine and refuse this
 * network — all of them STRATZ region 2. Using the real numbers keeps the
 * fixture readable against the RUNBOOK section an operator has open beside it.
 */
const row = (
  matchId: number,
  bucket: ReachBucket,
  extra: Partial<ReachRow> = {},
): ReachRow => ({
  matchId,
  cohort: "public:DIVINE",
  bucket,
  region: 3,
  cluster: 271,
  ...extra,
});

describe("summarizeReach", () => {
  /** AC 1, literally: three clusters, mixed statuses, rates per cluster. */
  it("rates every bucket per cluster, over three clusters", () => {
    const report = summarizeReach([
      row(1, "parsed"),
      row(2, "parsed"),
      row(3, "failed"),
      row(4, "unreachable", { cluster: 413, region: 2 }),
      row(5, "unreachable", { cluster: 413, region: 2 }),
      row(6, "unreachable", { cluster: 417, region: 2 }),
    ]);

    expect(report.total).toBe(6);
    // Biggest denominator first, so the row that carries the most evidence is
    // the one an operator reads first.
    expect(report.byCluster.map((cell) => [cell.key, cell.total])).toEqual([
      ["271", 3],
      ["413", 2],
      ["417", 1],
    ]);
    const serving = report.byCluster[0]!;
    expect(serving.counts.parsed).toBe(2);
    expect(serving.counts.failed).toBe(1);
    expect(serving.counts.unreachable).toBe(0);
    expect(report.byCluster[1]!.counts.unreachable).toBe(2);
  });

  /**
   * The whole reason the status split exists (2026-08-11) and the reason gate 1
   * names it: `expired` says a file died, `unreachable` says this network cannot
   * reach a file that is still there. Opposite fixes, so a table that summed
   * them would be worse than no table.
   */
  it("never merges unreachable with expired", () => {
    const report = summarizeReach([
      row(1, "unreachable", { cluster: 413 }),
      row(2, "expired", { cluster: 413, expiredAtAgeDays: 40 }),
    ]);

    const cell = report.byCluster[0]!;
    expect(cell.counts.unreachable).toBe(1);
    expect(cell.counts.expired).toBe(1);
  });

  /**
   * The property that makes the table readable after it is pasted into a spec.
   * Every match lands in exactly one bucket, so the columns add up to the
   * denominator — and the renderer shouts when they do not.
   */
  it("partitions the population — every cell sums to the total", () => {
    const rows = REACH_BUCKETS.map((bucket, index) => row(index + 1, bucket));
    const report = summarizeReach(rows);

    for (const cells of [report.byBand, report.byRegion, report.byCluster]) {
      expect(cells.reduce((sum, cell) => sum + cell.total, 0)).toBe(
        report.total,
      );
    }
    expect(formatReachTable(report)).not.toContain("⚠");
  });

  /**
   * A wave is eight runs and a match legitimately appears in two of them —
   * `no-salt` on the first pass, `parsed` on the second, because the salt queue
   * is 2–5 minutes. Counting it twice would print a denominator larger than the
   * corpus, which is the arithmetic error that made a database-joined reporter
   * the design instead of hand-summing eight outputs.
   */
  it("counts a match once, the later row winning", () => {
    const report = summarizeReach([
      row(1, "no-salt", { cluster: undefined }),
      row(2, "parsed"),
      row(1, "parsed"),
    ]);

    expect(report.total).toBe(2);
    expect(report.byBand[0]!.counts.parsed).toBe(2);
    expect(report.byBand[0]!.counts["no-salt"]).toBe(0);
  });

  /**
   * Cluster is unknowable for every match acquired before the observation table
   * existed, and region for any payload predating the field. Dropping those
   * rows would overstate reach — the one direction this measurement must not
   * err in — so they get a bucket and the header prints how many there are.
   */
  it("keeps unkeyable rows in an explicit bucket, ordered last", () => {
    const report = summarizeReach([
      row(1, "no-salt", { cluster: undefined, region: undefined }),
      row(2, "parsed", { cluster: 417 }),
      row(3, "parsed"),
    ]);

    expect(report.byCluster.map((cell) => cell.key)).toEqual([
      "271",
      "417",
      UNKNOWN_KEY,
    ]);
    expect(report.clusterKnown).toBe(2);
    expect(report.regionKnown).toBe(2);
    expect(report.byCluster.reduce((sum, cell) => sum + cell.total, 0)).toBe(3);
  });

  /**
   * SPEC-0033 measured HTTP 200 at 14 days, so a 502 younger than that is not
   * retention. It is most likely the known landmine — a wrong salt on a Google
   * cluster also answers 502 — and a 502 is recorded terminal and never
   * retried, so each one may be a live replay this pipeline retired by mistake.
   */
  it("splits expired by age so the 502 landmine cannot hide in the rate", () => {
    const report = summarizeReach([
      row(1, "expired", { expiredAtAgeDays: 2 }),
      row(2, "expired", { expiredAtAgeDays: 40 }),
      row(3, "expired", { expiredAtAgeDays: undefined }),
      row(4, "parsed"),
    ]);

    expect(report.expiredByAge).toEqual({
      suspect: 1,
      retention: 1,
      unknownAge: 1,
    });
    expect(formatReachTable(report)).toContain("⚠ 1 match(es) answered 502");
  });

  /**
   * `corpus_labels` is keyed by (match_id, cohort), so the founder playing a
   * game a public band also drew puts one match in two cohorts. It is genuinely
   * in both bands, so the band table sums higher than the match count — and the
   * partition warning must know that, or it fires on correct output.
   *
   * The alternative, collapsing the match to one band, would have to pick which
   * one by row order, making the table depend on how Postgres felt about the
   * join. Found by review 2026-08-12; no such match exists in the corpus today,
   * which is luck rather than a property.
   */
  it("counts a dual-labelled match in BOTH bands but once per match", () => {
    const report = summarizeReach([
      { matchId: 1, cohort: "account:1088267496", bucket: "parsed", region: 5 },
      { matchId: 1, cohort: "public:DIVINE", bucket: "parsed", region: 5 },
      { matchId: 2, cohort: "public:DIVINE", bucket: "failed", region: 2 },
    ]);

    expect(report.total).toBe(2);
    expect(report.labelled).toBe(3);
    expect(report.byBand.map((cell) => [cell.key, cell.total])).toEqual([
      ["public:DIVINE", 2],
      ["account:1088267496", 1],
    ]);
    // The region table stays per match — the match is in one region, whatever
    // its label count.
    expect(report.byRegion.reduce((sum, cell) => sum + cell.total, 0)).toBe(2);

    const table = formatReachTable(report);
    expect(table).not.toContain("⚠ by band");
    expect(table).toContain("1 match(es) carry two cohort labels");
  });

  it("keys bands and regions apart from clusters", () => {
    const report = summarizeReach([
      row(1, "parsed", { cohort: "public:HERALD_GUARDIAN", region: 5 }),
      row(2, "unreachable", { cohort: "public:CRUSADER_ARCHON", region: 2 }),
    ]);

    expect(report.byRegion.map((cell) => [cell.key, cell.total])).toEqual([
      ["2", 1],
      ["5", 1],
    ]);
    expect(report.byBand.map((cell) => cell.key)).toEqual([
      "public:CRUSADER_ARCHON",
      "public:HERALD_GUARDIAN",
    ]);
  });

  it("is empty, not broken, on no rows", () => {
    const report = summarizeReach([]);
    expect(report.total).toBe(0);
    expect(report.byBand).toEqual([]);
    expect(formatReachTable(report)).toContain("0 matches");
  });
});

describe("rate", () => {
  /**
   * Three different things that all look like a number: a real share, an honest
   * zero, and an unanswerable question. `0 (0.0%)` reads as a measured rate and
   * a percentage of an empty denominator is not 0% — it is `—`.
   */
  it("tells a zero apart from an absent denominator", () => {
    expect(rate(3, 4)).toBe("3 (75.0%)");
    expect(rate(0, 4)).toBe("0");
    expect(rate(0, 0)).toBe("—");
  });
});

describe("formatReachTable", () => {
  /**
   * The table is pasted into SPEC-0052 and quoted in ADR-0019's gate-1 line, so
   * re-running the reporter must reproduce it byte for byte — the property
   * `duel:benchmarks` needed for the same reason.
   */
  it("renders deterministically whatever order the rows arrive in", () => {
    const rows = [
      row(1, "parsed"),
      row(2, "unreachable", { cluster: 413, region: 2 }),
      row(3, "no-salt", { cluster: undefined }),
    ];
    expect(formatReachTable(summarizeReach(rows))).toBe(
      formatReachTable(summarizeReach([...rows].reverse())),
    );
  });

  it("warns when the buckets do not add up to the population", () => {
    const report = summarizeReach([row(1, "parsed")]);
    // Forcing the defect the warning exists to catch: a cell that no longer
    // accounts for every match. Nothing in the reporter should produce this —
    // which is exactly why it must be visible if anything ever does.
    report.byRegion[0]!.total = 5;
    expect(formatReachTable(report)).toContain("the rates below are not rates");
  });
});
