/**
 * Trade-outcome intersection coverage (Phase 1 "A Sixth Teaching Source",
 * D-12/D-12a/D-12b/D-13).
 *
 * Answers ONE question before any bar is written: which banked signals
 * actually co-exist on the SAME match? `trade-outcome` is a JOIN across
 * several stores at once — a death anchor, an episode row, and at least one
 * per-player economic ingredient — and D-13 fixed the ordering on purpose:
 * the intersection runs BEFORE the bar, because a spec cannot state a bar for
 * a population that may not exist.
 *
 * PURE — no `drizzle`, no `db`, no `node:` I/O. Rows in, a report and a
 * formatted string out. The I/O half lives in
 * `apps/api/src/scripts/tradeOutcomeProbe.ts`, following the same split
 * `apps/api/src/corpus/replayReach.ts` / `apps/api/src/scripts/replayReach.ts`
 * already use.
 *
 * **D-12b — three buckets, not two.** `hasDerived` was never extended when
 * the newer streams landed, so a row parsed before a stream was banked
 * carries none of it. A coverage figure that does not separate "this match
 * has no such event" (`absent`) from "this match predates the stream"
 * (`pre-stream`) is measuring parse history, not the game. `pre-stream` WINS
 * over `absent` whenever the two would otherwise be ambiguous, because the
 * honest statement about a row we never had the opportunity to check is "we
 * cannot tell", not "we checked and there was nothing".
 *
 * **Since SPEC-0085 (01.3-07), `keyKnown` for the two `match_replay_derived`-
 * backed streams (`deaths`, `goldLostSteps`) is a MANIFEST READ rather than
 * an inference.** `tradeOutcomeProbe.ts`'s two derived `keyKnown` predicates
 * now consult `stream_manifest` first and fall back to the payload-key test
 * only for rows banked before that column existed. `pre-stream` therefore
 * stops being the best guess this module could make from a jsonb key test
 * and becomes a recorded fact about what the writing parser version
 * attempted.
 */

import { formatCoveragePair } from "./streamManifest";

/**
 * The six join ingredients this plan measures, in print order. A declared
 * constant array fixes both the set and the row order of the printed table —
 * never insertion order, which is what makes `formatTradeOutcomeTable`
 * deterministic regardless of the order rows arrive in.
 */
export const CANDIDATE_STREAMS = [
  "deaths",
  "episodes",
  "killEvents",
  "networthSeries",
  "laneReport",
  "goldLostSteps",
] as const;

export type CandidateStream = (typeof CANDIDATE_STREAMS)[number];

/**
 * Exactly one bucket per (match, stream) pair — the same "exactly one bucket
 * per match" discipline `replayReach.ts`'s `bucketOf` uses, extended per
 * D-12b to three states instead of two.
 */
export type StreamBucket = "present" | "absent" | "pre-stream";

/**
 * The two SQL-computed facts the probe reduces a stream's raw jsonb evidence
 * to before this pure module ever sees it: did we find the event
 * (`present`), and did we have the opportunity to look at all (`keyKnown`,
 * false only when the row predates this stream being banked/queried).
 */
export interface StreamSignal {
  present: boolean;
  keyKnown: boolean;
}

/** One match's standing across every candidate stream. */
export interface TradeOutcomeCoverageRow {
  matchId: number;
  cohort: string;
  signals: Record<CandidateStream, StreamSignal>;
}

/**
 * Total: every `(row, stream)` pair resolves to a real bucket, never
 * `undefined`. `present` wins when true; otherwise `keyKnown` decides between
 * `absent` (checked, found nothing) and `pre-stream` (never had the chance).
 */
export function bucketOfStream(
  row: TradeOutcomeCoverageRow,
  stream: CandidateStream,
): StreamBucket {
  const signal = row.signals[stream];
  if (signal.present) return "present";
  if (signal.keyKnown) return "absent";
  return "pre-stream";
}

export interface StreamCounts {
  present: number;
  absent: number;
  preStream: number;
}

export interface TradeOutcomeCoverageReport {
  /** Distinct matches read. The three counts on every stream sum to this. */
  denominator: number;
  streams: Record<CandidateStream, StreamCounts>;
  /**
   * D-13's actual join: how many matches carry a death anchor AND an
   * episode row AND at least one economic ingredient (`killEvents`,
   * `networthSeries` or `goldLostSteps`) all at once. `laneReport` is a
   * separate population this plan also measures, not one of D-13's join
   * ingredients — Task 4 reads THIS number, not any single stream's count.
   */
  coreIntersectionSize: number;
  /** `coreIntersectionSize === 0` — the coverage-kill condition (D-13). */
  emptyIntersection: boolean;
}

/** The economic half of D-13's join — "at least one", never "all three". */
const CORE_ECONOMIC_STREAMS: readonly CandidateStream[] = [
  "killEvents",
  "networthSeries",
  "goldLostSteps",
];

/**
 * D-13's actual join, exported for reuse by `tradeOutcomeProbe.ts --bar`
 * (Plan 03): the pre-registered bar's mechanism population reuses THIS
 * exact select, so it is measured on the same intersection Plan 01
 * published rather than on a differently-derived one.
 */
export function coreJoinPresent(row: TradeOutcomeCoverageRow): boolean {
  return (
    bucketOfStream(row, "deaths") === "present" &&
    bucketOfStream(row, "episodes") === "present" &&
    CORE_ECONOMIC_STREAMS.some(
      (stream) => bucketOfStream(row, stream) === "present",
    )
  );
}

const emptyCounts = (): StreamCounts => ({
  present: 0,
  absent: 0,
  preStream: 0,
});

/**
 * Rows -> the report. Aggregate sums are commutative, so this is
 * order-independent by construction — no dedup, no "last wins" rule to make
 * `formatTradeOutcomeTable` re-derive determinism from.
 */
export function summarizeTradeOutcomeCoverage(
  rows: readonly TradeOutcomeCoverageRow[],
): TradeOutcomeCoverageReport {
  const streams = Object.fromEntries(
    CANDIDATE_STREAMS.map((stream) => [stream, emptyCounts()]),
  ) as Record<CandidateStream, StreamCounts>;

  for (const row of rows) {
    for (const stream of CANDIDATE_STREAMS) {
      const bucket = bucketOfStream(row, stream);
      if (bucket === "present") streams[stream].present += 1;
      else if (bucket === "absent") streams[stream].absent += 1;
      else streams[stream].preStream += 1;
    }
  }

  const coreIntersectionSize = rows.filter(coreJoinPresent).length;
  return {
    denominator: rows.length,
    streams,
    coreIntersectionSize,
    emptyIntersection: coreIntersectionSize === 0,
  };
}

/**
 * `n (xx.x%)`, `0` for an honest zero, `—` when there is no denominator — the
 * same distinction `replayReach.ts`'s `rate` draws, reused here rather than
 * imported: this module stays a standalone pure unit, and the rule is small
 * enough that duplicating it once is cheaper than a shared dependency
 * (rule of three, `.claude/rules/code-quality.md`).
 */
function rate(count: number, total: number): string {
  if (total === 0) return "—";
  if (count === 0) return "0";
  return `${count} (${((count / total) * 100).toFixed(1)}%)`;
}

/**
 * Names which ingredient(s) produced an empty join, rather than presenting a
 * quietly empty table (D-13, must_haves truth #3).
 */
function coverageKillLine(report: TradeOutcomeCoverageReport): string {
  const zeroed: string[] = [];
  if (report.streams.deaths.present === 0) zeroed.push("deaths");
  if (report.streams.episodes.present === 0) zeroed.push("episodes");
  if (
    CORE_ECONOMIC_STREAMS.every(
      (stream) => report.streams[stream].present === 0,
    )
  ) {
    zeroed.push(`economic ingredient (${CORE_ECONOMIC_STREAMS.join("/")})`);
  }
  if (zeroed.length > 0) {
    return (
      `COVERAGE KILL (D-13): the join intersection is empty — ${zeroed.join(", ")} ` +
      `present on 0/${report.denominator} matches.`
    );
  }
  return (
    `COVERAGE KILL (D-13): the join intersection is empty — every ingredient is ` +
    `individually present somewhere, but no single match carries deaths + episodes ` +
    `+ an economic ingredient at once (n=${report.denominator}).`
  );
}

function renderRows(rows: string[][]): string[] {
  const widths = rows[0]!.map((_, column) =>
    Math.max(...rows.map((row) => (row[column] ?? "").length)),
  );
  return rows.map((row) =>
    row
      .map((value, column) =>
        column === 0
          ? value.padEnd(widths[column]!)
          : value.padStart(widths[column]!),
      )
      .join("  ")
      .trimEnd(),
  );
}

/**
 * The two candidate streams that are actually columns on
 * `match_replay_derived` (SPEC-0085, 01.3-07) — the ones D-22's coverage
 * pair applies to. The other four (`episodes`, `killEvents`,
 * `networthSeries`, `laneReport`) are the vendor cache or a derived-fact
 * table and keep their existing bucket-only line.
 */
const DERIVED_BACKED_STREAMS: readonly CandidateStream[] = [
  "deaths",
  "goldLostSteps",
];

/**
 * The report, rendered once so a CLI run and a re-run of the same rows in
 * shuffled order cannot describe the intersection differently. Never returns
 * an empty string — even the empty report prints one line per entry of
 * `CANDIDATE_STREAMS` plus the coverage-kill line.
 */
export function formatTradeOutcomeTable(
  report: TradeOutcomeCoverageReport,
): string {
  // Raw counts, not percentages: the empty report (denominator 0) must still
  // print a literal `0` on every stream row, and a percentage of an empty
  // denominator is unanswerable rather than zero (`replayReach.ts`'s own
  // `rate` distinction) — sidestepped entirely by never dividing here.
  const header = ["stream", "present", "absent", "pre-stream", "n"];
  const body = CANDIDATE_STREAMS.map((stream) => {
    const counts = report.streams[stream];
    return [
      stream,
      String(counts.present),
      String(counts.absent),
      String(counts.preStream),
      String(report.denominator),
    ];
  });

  // D-22's pair, for the two match_replay_derived-backed streams, through
  // the ONE renderer — never a local template. `bankedAny` is `present +
  // absent`: the rows this measurement could actually answer for, whether
  // it found the stream or not, as distinct from `pre-stream` rows it never
  // had the opportunity to check. Printed even when `present` is zero — a
  // stream banked on nothing still gets its pair, not silence.
  const coveragePairs = DERIVED_BACKED_STREAMS.map((stream) => {
    const counts = report.streams[stream];
    return `  ${stream}: ${formatCoveragePair({
      stream,
      banked: counts.present,
      bankedAny: counts.present + counts.absent,
      population: report.denominator,
    })}`;
  });

  return [
    `Trade-outcome intersection coverage — ${report.denominator} matches, one row per match, 0 vendor calls.`,
    "",
    ...renderRows([header, ...body]),
    "",
    `core join (deaths ∩ episodes ∩ [killEvents ∪ networthSeries ∪ goldLostSteps]): ` +
      `${report.coreIntersectionSize} of ${report.denominator} ` +
      `(${rate(report.coreIntersectionSize, report.denominator)})`,
    "",
    "D-22 coverage pair (match_replay_derived-backed streams):",
    ...coveragePairs,
    ...(report.emptyIntersection ? ["", coverageKillLine(report)] : []),
  ].join("\n");
}
