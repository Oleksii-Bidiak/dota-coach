/**
 * Reach — acquisition outcomes as a RATE (SPEC-0052 §C, ADR-0019 gate 1).
 *
 * Gate 1 blocks every other gate in ADR-0019, and its wording is specific:
 * "acquisition outcomes by cluster and region over a full weekly wave, as a
 * rate, with `unreachable` kept apart from `expired`". This module is the
 * aggregation half of that sentence. It is PURE — no I/O, no vendor port, no
 * database — for the same structural reason `replayPlan.ts` is a separate file
 * from `replayAcquire.ts`: a module whose input is an array cannot spend a
 * vendor call, and a report about coverage must not be able to change coverage.
 *
 * **The buckets are a PARTITION, and that is the property that makes the table
 * honest.** Every match in the population lands in exactly one, and the totals
 * are asserted to sum. A reach table whose columns do not add up to its
 * denominator is not a weaker measurement — it is an unreadable one, and this
 * table gets pasted into a spec and quoted in an ADR's gate line.
 *
 * **Why these seven names are not §C's five.** §C lists
 * `parsed / unreachable / expired / lost / failed`, written before the code was
 * read. Against the tables that actually hold the answer:
 *
 * - `parsed` is not a status. It is the PRESENCE of a complete
 *   `match_replay_derived` row — a successful parse DELETES the attempt row
 *   (`clearAttempt`), so success is recorded by absence. That is also why a
 *   `cluster` column on the attempts table could never have produced this
 *   table: it would know the cluster of every failure and of no success.
 * - `lost` and `expired` are the same state under two names. `lost` is the
 *   planner's `permanentlyLost` — a match recorded `expired` by an EARLIER run
 *   — which only differs from `expired` if you are looking at one run rather
 *   than at the corpus. Read off the database there is one 502 state per match,
 *   so shipping both would be two columns of one number. What actually carries
 *   the information `lost` was reaching for is the AGE split below.
 * - `no-salt` is missing from §C and is normally the LARGEST bucket after pass
 *   one of a band, because a match is requested on one run and collected on the
 *   next. Folding it into `failed` would report a working queue as a broken one.
 * - `stale-parse` and `never-tried` are missing from §C and are what make the
 *   remainder add up instead of vanishing.
 *
 * `unreachable` and `expired` are never summed anywhere in this file. That
 * split (2026-08-11) is why gate 1 is measurable at all: one says the file is
 * gone, the other says this network cannot reach a file that is still there,
 * and they have opposite fixes.
 */

/**
 * Every state a match can be in, exactly one each. A closed union, so a bucket
 * cannot be added by a caller passing a string.
 */
export const REACH_BUCKETS = [
  "parsed",
  "stale-parse",
  "unreachable",
  "expired",
  "failed",
  "no-salt",
  "never-tried",
] as const;

export type ReachBucket = (typeof REACH_BUCKETS)[number];

/**
 * SPEC-0033 measured HTTP 200 at 1 day and at 14 days, and 502 at 57. So a
 * replay is NOT expired by retention before day 14 — anything recorded
 * `expired` younger than this is something else.
 *
 * What else it can be is known and dangerous: a wrong salt on a Google cluster
 * also answers 502 (measured 2026-08-11), and a 502 is recorded terminal and
 * never retried. Each false positive permanently retires a replay that is still
 * there AND inflates the expired rate this table exists to report. The split is
 * printed so the two cannot be read as one number.
 */
export const RETENTION_FLOOR_DAYS = 14;

/** One match's standing. Built by the reporter from the tables that own it. */
export interface ReachRow {
  matchId: number;
  /** The corpus cohort label, e.g. `public:DIVINE`. Printed as the band. */
  cohort: string;
  bucket: ReachBucket;
  /**
   * STRATZ `regionId` from the cached match payload. Absent on a payload that
   * predates the field — its own bucket, never folded into a real region.
   */
  region?: number;
  /**
   * Valve replay-CDN host number, learned only on a run that spent a salt call
   * for this match. Absent for every match acquired before the observation
   * table existed, and on the reused-from-disk path. A partial sample by
   * construction, and the table says so rather than implying a corpus rate.
   */
  cluster?: number;
  /**
   * Days between the match ending and the attempt that recorded it `expired`.
   * Only meaningful on the `expired` bucket.
   */
  expiredAtAgeDays?: number;
}

export interface ReachCell {
  /** Band name, region number, or cluster number — already stringified. */
  key: string;
  total: number;
  counts: Record<ReachBucket, number>;
}

export interface ReachReport {
  /** Distinct matches. The region and cluster tables sum to this. */
  total: number;
  /**
   * Distinct (match, cohort) pairs — what the BAND table sums to.
   *
   * `corpus_labels` is keyed by (match_id, cohort), so one match can be in two
   * cohorts at once: the founder plays a game that a public band also drew.
   * Such a match is genuinely in both bands and belongs in both rows, so the
   * band table legitimately sums HIGHER than the match count. Collapsing it to
   * one band instead would have to pick which — and picking by row order makes
   * the table depend on how Postgres felt about the join that day.
   */
  labelled: number;
  byBand: ReachCell[];
  byRegion: ReachCell[];
  byCluster: ReachCell[];
  /** How many rows carry a region / a cluster at all — the honesty line. */
  regionKnown: number;
  clusterKnown: number;
  /** The 502 landmine split. `suspect` is younger than the retention floor. */
  expiredByAge: { suspect: number; retention: number; unknownAge: number };
}

/** The bucket name for a row whose region or cluster could not be known. */
export const UNKNOWN_KEY = "unknown";

const emptyCounts = (): Record<ReachBucket, number> =>
  Object.fromEntries(REACH_BUCKETS.map((bucket) => [bucket, 0])) as Record<
    ReachBucket,
    number
  >;

/**
 * Rows → rates, keyed three ways.
 *
 * **Deduplicated by `matchId`, last row winning.** A wave is eight runs (four
 * bands, twice each, because the salt queue is 2–5 minutes) and one match
 * routinely appears in two of them. Reading the state from the database makes
 * that structural rather than careful — both fact tables are keyed by match —
 * but a match carrying two cohort labels would still arrive twice, so the
 * guard is here and is cheap.
 */
export function summarizeReach(rows: ReachRow[]): ReachReport {
  // Two different populations, and conflating them is how the band table would
  // start disagreeing with the region one. Region, cluster and every rate about
  // a MATCH are per match; band membership is per LABEL.
  const perMatch = new Map<number, ReachRow>();
  const perLabel = new Map<string, ReachRow>();
  for (const row of rows) {
    perMatch.set(row.matchId, row);
    perLabel.set(`${row.matchId}:${row.cohort}`, row);
  }
  const unique = [...perMatch.values()];
  const labelled = [...perLabel.values()];

  const group = (
    source: ReachRow[],
    keyOf: (row: ReachRow) => string,
  ): ReachCell[] => {
    const cells = new Map<string, ReachCell>();
    for (const row of source) {
      const key = keyOf(row);
      const cell = cells.get(key) ?? { key, total: 0, counts: emptyCounts() };
      cell.total += 1;
      cell.counts[row.bucket] += 1;
      cells.set(key, cell);
    }
    return [...cells.values()].sort(compareCells);
  };

  const expired = unique.filter((row) => row.bucket === "expired");
  return {
    total: unique.length,
    labelled: labelled.length,
    byBand: group(labelled, (row) => row.cohort),
    byRegion: group(unique, (row) => numericKey(row.region)),
    byCluster: group(unique, (row) => numericKey(row.cluster)),
    regionKnown: unique.filter((row) => row.region !== undefined).length,
    clusterKnown: unique.filter((row) => row.cluster !== undefined).length,
    expiredByAge: {
      suspect: expired.filter(
        (row) =>
          row.expiredAtAgeDays !== undefined &&
          row.expiredAtAgeDays < RETENTION_FLOOR_DAYS,
      ).length,
      retention: expired.filter(
        (row) =>
          row.expiredAtAgeDays !== undefined &&
          row.expiredAtAgeDays >= RETENTION_FLOOR_DAYS,
      ).length,
      unknownAge: expired.filter((row) => row.expiredAtAgeDays === undefined)
        .length,
    },
  };
}

const numericKey = (value: number | undefined): string =>
  value === undefined ? UNKNOWN_KEY : String(value);

/**
 * Biggest denominator first, `unknown` always last, ties broken by key.
 *
 * Determinism is not cosmetic: the table is pasted into a spec and quoted in an
 * ADR, so re-running the reporter must reproduce it byte for byte or the
 * artefact cannot be checked by re-running it — the property `duel:benchmarks`
 * needed for the same reason.
 */
function compareCells(a: ReachCell, b: ReachCell): number {
  if (a.key === UNKNOWN_KEY) return 1;
  if (b.key === UNKNOWN_KEY) return -1;
  if (a.total !== b.total) return b.total - a.total;
  const left = Number(a.key);
  const right = Number(b.key);
  if (Number.isNaN(left) || Number.isNaN(right)) {
    return a.key.localeCompare(b.key);
  }
  return left - right;
}

/**
 * `n (xx.x%)`, `0` for an honest zero, `—` when there is no denominator.
 *
 * A zero prints bare because `0 (0.0%)` reads as a measured rate; an empty
 * denominator prints `—` because a percentage of nothing is not 0%, it is
 * unanswerable — the same distinction `reportCandidates.ts` draws.
 */
export function rate(count: number, total: number): string {
  if (total === 0) return "—";
  if (count === 0) return "0";
  return `${count} (${((count / total) * 100).toFixed(1)}%)`;
}

/**
 * The §C table, rendered once and shared by both callers, so the run summary
 * and `pnpm replay:reach` cannot describe one wave differently — the reason
 * `planReplayAcquisition` backs both `--dry-run` and the run itself.
 */
export function formatReachTable(report: ReachReport): string {
  const header = ["key", "n", ...REACH_BUCKETS];
  const section = (
    title: string,
    cells: ReachCell[],
    denominator: number,
  ): string[] => {
    const body = cells.map((cell) => [
      cell.key,
      String(cell.total),
      ...REACH_BUCKETS.map((bucket) => rate(cell.counts[bucket], cell.total)),
    ]);
    const totals = REACH_BUCKETS.map((bucket) =>
      cells.reduce((sum, cell) => sum + cell.counts[bucket], 0),
    );
    const all = [
      "ALL",
      String(cells.reduce((sum, cell) => sum + cell.total, 0)),
      ...totals.map((count) => rate(count, denominator)),
    ];
    return ["", title, ...renderRows([header, ...body, all])];
  };

  const { suspect, retention, unknownAge } = report.expiredByAge;
  return [
    `Replay reach — ${report.total} matches, one row per match, 0 vendor calls.`,
    `region on record for ${rate(report.regionKnown, report.total)} · ` +
      `cluster for ${rate(report.clusterKnown, report.total)} ` +
      `(a SAMPLE: cluster is learned only on a run that spent a salt call)`,
    ...(report.labelled > report.total
      ? [
          `${report.labelled - report.total} match(es) carry two cohort labels, so the band ` +
            `table sums to ${report.labelled}, not ${report.total} — each is in both bands.`,
        ]
      : []),
    ...section("by band", report.byBand, report.labelled),
    ...section("by region", report.byRegion, report.total),
    ...section("by cluster", report.byCluster, report.total),
    "",
    `expired by age at attempt: <${RETENTION_FLOOR_DAYS}d ${suspect} · ` +
      `>=${RETENTION_FLOOR_DAYS}d ${retention} · unknown ${unknownAge}`,
    ...(suspect > 0
      ? [
          `  ⚠ ${suspect} match(es) answered 502 younger than ${RETENTION_FLOOR_DAYS} days, and`,
          `    SPEC-0033 measured HTTP 200 at 14 days — so that is NOT retention. A wrong`,
          `    salt on a Google cluster also answers 502, and a 502 is recorded terminal`,
          `    and never retried. Check these by hand: each one may be a live replay this`,
          `    pipeline retired by mistake.`,
        ]
      : []),
    ...partitionWarnings(report),
  ].join("\n");
}

/**
 * The self-check that makes the table trustworthy after it leaves this program.
 *
 * Silent when the buckets partition, which they must: a match has a complete
 * derived row, or a recorded attempt, or neither, and never two of those at
 * once by the reporter's own precedence rule.
 */
function partitionWarnings(report: ReachReport): string[] {
  const rows: string[] = [];
  // Each table against ITS OWN population: bands are counted per label, so a
  // dual-labelled match makes them sum higher on purpose, and checking them
  // against the match count would fire a warning at correct output.
  for (const [title, cells, population] of [
    ["by band", report.byBand, report.labelled],
    ["by region", report.byRegion, report.total],
    ["by cluster", report.byCluster, report.total],
  ] as const) {
    const summed = cells.reduce((sum, cell) => sum + cell.total, 0);
    if (summed !== population) {
      rows.push(
        `  ⚠ ${title}: cells sum to ${summed}, population is ${population} — ` +
          `a match is counted twice or not at all; the rates below are not rates.`,
      );
    }
  }
  return rows;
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
