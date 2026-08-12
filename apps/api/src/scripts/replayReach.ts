import { parseArgs } from "node:util";

import { and, eq, gte, like, sql, type SQL } from "drizzle-orm";

import { derivedIsComplete } from "../corpus/postgresReplayStore";
import {
  formatReachTable,
  summarizeReach,
  type ReachBucket,
  type ReachRow,
} from "../corpus/replayReach";
import { REPLAY_WINDOW_DAYS } from "../corpus/replayPlan";
import { createDb } from "../db";
import {
  corpusLabels,
  matchReplayDerived,
  matches,
  replayAcquisitionAttempts,
  replayReachObservations,
} from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm replay:reach` — acquisition outcomes as a RATE, by band, region and
 * cluster (SPEC-0052 §C, the measurement ADR-0019 gate 1 blocks on).
 *
 * **0 vendor calls, and re-runnable at any time.** Everything it reports is
 * already in the database, so it produces a BEFORE table today and an AFTER
 * table the moment a wave ends — which is what lets gate 1's "stable" clause
 * be answered by a second wave rather than argued.
 *
 * It reads the corpus rather than a run, deliberately. A wave is eight runs
 * (four bands, twice each, because the salt queue is 2–5 minutes) and a match
 * legitimately appears in two of them — `no-salt` on the first pass, `parsed`
 * on the second. Summing run summaries would count that match twice; both fact
 * tables here are keyed by match, so deduplication is structural.
 */
const log = (message: string): void => {
  console.log(message);
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    cohort: { type: "string" },
    "since-days": { type: "string" },
  },
});

const windowDays =
  values["since-days"] === undefined
    ? REPLAY_WINDOW_DAYS
    : Number(values["since-days"]);
if (!Number.isInteger(windowDays) || windowDays <= 0) {
  fail("--since-days must be a positive integer");
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — reach is read from the corpus tables");
}

const db = createDb(env.DATABASE_URL!);
const since = Math.floor(Date.now() / 1000) - windowDays * 24 * 60 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

try {
  const prefix = values.cohort;
  const rows = await db
    .select({
      matchId: corpusLabels.matchId,
      cohort: corpusLabels.cohort,
      startEpochSeconds: sql<string>`(${matches.raw}->>'startDateTime')`,
      region: sql<string | null>`(${matches.raw}->>'regionId')`,
      // Left-joined, so all three are null for a match nobody has touched.
      derivedId: matchReplayDerived.matchId,
      // The PLANNER's own predicate, imported rather than restated. A row
      // holding only positions is not parsed, and counting it as parsed would
      // claim a reach the planner disagrees with — it would still queue that
      // match for download.
      completeParse: derivedIsComplete() as SQL<boolean | null>,
      status: replayAcquisitionAttempts.status,
      lastAttemptAt: replayAcquisitionAttempts.lastAttemptAt,
      cluster: replayReachObservations.cluster,
    })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .leftJoin(
      matchReplayDerived,
      eq(matchReplayDerived.matchId, corpusLabels.matchId),
    )
    .leftJoin(
      replayAcquisitionAttempts,
      eq(replayAcquisitionAttempts.matchId, corpusLabels.matchId),
    )
    .leftJoin(
      replayReachObservations,
      eq(replayReachObservations.matchId, corpusLabels.matchId),
    )
    .where(
      and(
        gte(sql`(${matches.raw}->>'startDateTime')::bigint`, since),
        prefix === undefined
          ? undefined
          : like(corpusLabels.cohort, `${prefix}%`),
      ),
    );

  // A prefix nobody uses must not print a calm empty table: "0 matches" and
  // "typo" look identical, which is the exact failure `requireKnownCohort`
  // exists to prevent in the acquisition CLI.
  if (rows.length === 0 && prefix !== undefined) {
    const known = (
      await db
        .selectDistinct({ cohort: corpusLabels.cohort })
        .from(corpusLabels)
    )
      .map((row) => row.cohort)
      .sort();
    fail(
      `No corpus matches for cohort prefix "${prefix}" inside ${windowDays} days.\n` +
        `The corpus has: ${known.join(", ")}`,
    );
  }

  log(
    `window ${windowDays} days · cohort ${prefix ?? "ALL"} · ` +
      `${rows.length} labelled rows read`,
  );
  log(formatReachTable(summarizeReach(rows.map(toReachRow))));
  log(
    "\nNote: `parsed` means the replay was downloaded and parsed — it is a REACH\n" +
      "statement, not a stream one. A row banked by an older parser still counts\n" +
      "here and still lacks today's streams; widening those is what a wave's fresh\n" +
      "matches do, and `pnpm corpus:stats` is where that is visible.",
  );
} finally {
  await db.$client.end();
}

function toReachRow(row: {
  matchId: number;
  cohort: string;
  startEpochSeconds: string | null;
  region: string | null;
  derivedId: number | null;
  completeParse: boolean | null;
  status: string | null;
  lastAttemptAt: Date | null;
  cluster: number | null;
}): ReachRow {
  const bucket = bucketOf(row);
  const startMs = Number(row.startEpochSeconds) * 1000;
  return {
    matchId: row.matchId,
    cohort: row.cohort,
    bucket,
    region: row.region === null ? undefined : Number(row.region),
    cluster: row.cluster ?? undefined,
    expiredAtAgeDays:
      // `startEpochSeconds !== null` is checked explicitly, not left to
      // `Number.isFinite`: `Number(null)` is 0, which IS finite, so a missing
      // start time would silently date the match to the Unix epoch and land
      // every one of them in the "older than the retention floor" half — the
      // reassuring answer. The query's WHERE already excludes nulls today;
      // this guard is what keeps that from being load-bearing.
      bucket === "expired" &&
      row.lastAttemptAt !== null &&
      row.startEpochSeconds !== null &&
      Number.isFinite(startMs)
        ? (row.lastAttemptAt.getTime() - startMs) / DAY_MS
        : undefined,
  };
}

/**
 * Exactly one bucket per match, so the columns add up to the denominator.
 *
 * A complete derived row WINS over any attempt row. The two can co-exist —
 * the RUNBOOK §1d re-parse recipe drops a key to re-queue a match, and a
 * failed attempt can be recorded before a later run succeeds — and "we have
 * the parse" is the stronger fact in every such pair.
 */
function bucketOf(row: {
  derivedId: number | null;
  completeParse: boolean | null;
  status: string | null;
}): ReachBucket {
  if (row.completeParse === true) return "parsed";
  if (row.derivedId !== null) return "stale-parse";
  switch (row.status) {
    case "unreachable":
      return "unreachable";
    case "expired":
      return "expired";
    case "failed":
      return "failed";
    case "no-salt":
      return "no-salt";
    default:
      return "never-tried";
  }
}
