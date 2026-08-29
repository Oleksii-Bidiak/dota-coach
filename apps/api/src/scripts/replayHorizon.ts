import { parseArgs } from "node:util";

import { and, asc, eq, sql } from "drizzle-orm";

import { accountCohort } from "../corpus/ingest";
import { PARSER_VERSION } from "../corpus/replayParse";
import { REPLAY_WINDOW_DAYS } from "../corpus/replayPlan";
import { createDb } from "../db";
import {
  corpusLabels,
  matchReplayDerived,
  matches,
  replayAcquisitionAttempts,
} from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm replay:horizon -- --account <steam32> [--limit N]
 * pnpm replay:horizon -- --cohort <name> [--limit N]
 * ```
 *
 * SC5 (01.4-06) — counts what is LEFT of a cohort's in-window replay corpus,
 * names when each remaining match dies, and prices the run that would save
 * them. **Read-only, 0 vendor calls, structurally**: this file opens no
 * vendor client, no downloader and no call budget, and holds no writer — it
 * reads `corpus_labels`, `matches`, `match_replay_derived` and
 * `replay_acquisition_attempts` and nothing else.
 *
 * It does NOT acquire, and it prints no recommendation to run
 * `pnpm replay:acquire`. The founder ruled that clearing the remaining
 * in-window corpus is an operational run, not a phase — this report's whole
 * job is to make that run's cost and urgency legible, never to trigger it.
 *
 * Run WEEKLY, immediately before `pnpm replay:acquire` (`docs/RUNBOOK.md`
 * § 1c) — it is what turns "run replay:acquire" into "run it because N
 * matches die inside 7 days" instead of a routine nobody checks.
 *
 * A match is nominally "in window" the moment `startDateTime` is at or after
 * `now - REPLAY_WINDOW_DAYS`, but a row can still be gone earlier than that —
 * that is exactly what the `expired` state below records: the window is a
 * conservative upper bound (ADR-0013), not a promise.
 */

/**
 * Sequential per-match transfer time, measured on THIS phase's own
 * `--refresh-stale` runs — never the RUNBOOK's own ~10 min/match planning
 * estimate, which both runs beat by roughly 8-20x. Reported as a RANGE with
 * both samples named, on purpose: collapsing two real measurements into one
 * new single constant would repeat the exact defect this report exists to
 * correct — a flattering number bought by hiding which run produced it.
 *
 * - low:  01.4-04-SUMMARY.md batch 2 — 30 matches / 858.685 s  ≈ 28.6 s/match
 * - high: 01.4-04-SUMMARY.md batch 1 — 11 matches / 706.275 s  ≈ 64.2 s/match
 *
 * 01.4-03-SUMMARY.md (the door's first real run) landed neither of its two
 * ids — an unrelated entity-census HALT blocked the write before either row
 * could be finished — so it contributes no throughput sample of its own. Its
 * only relevant finding is qualitative (no ~10-minute transfer was observed;
 * actual replay-CDN throughput was already much faster than the planning-time
 * estimate), which both exact samples below go on to confirm precisely.
 */
const MEASURED_SECONDS_PER_MATCH = { low: 28.6, high: 64.2 } as const;

/**
 * Per-row storage delta for a match landing on `PARSER_VERSION`, measured
 * directly via `pg_column_size` — never projected. 01.4-04-SUMMARY.md's
 * batch 2 (30 rows, the larger and more representative sample) averaged
 * ~7.97 MB/row (range 4.93-16.53 MB); batch 1 (11 rows) averaged ~7.2 MB/row
 * (range 4.8-11.6 MB). The figure below is the combined average across all
 * 41 rows landed by this phase — the fuller measured population, rather than
 * either individual batch's own narrower sample.
 */
const MEASURED_MB_PER_ROW = 7.6;

/**
 * `≤2 OpenDota calls/match` (salt request + cluster) — RUNBOOK § 1c and
 * `replayAcquire.ts`'s own file header. Restated here only as a price
 * multiplier, never as a new measurement of its own.
 */
const OPENDOTA_CALLS_PER_MATCH = 2;

const DAY_SECONDS = 24 * 60 * 60;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    cohort: { type: "string" },
    limit: { type: "string" },
  },
});

const modes = [
  values.account !== undefined,
  values.cohort !== undefined,
].filter(Boolean).length;
if (modes !== 1) {
  fail(
    "Pick exactly one mode: pnpm replay:horizon -- --account <steam32> | --cohort <name>",
  );
}

const steamAccountId = Number(values.account);
if (
  values.account !== undefined &&
  (!Number.isInteger(steamAccountId) || steamAccountId <= 0)
) {
  fail("Usage: pnpm replay:horizon -- --account <steam32> [--limit N]");
}

const limit =
  values.limit === undefined ? undefined : Number.parseInt(values.limit, 10);
if (limit !== undefined && (!Number.isInteger(limit) || limit <= 0)) {
  fail("--limit must be a positive integer");
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — the corpus and derived tables live there");
}

const db = createDb(env.DATABASE_URL!);

/**
 * Rejects a cohort the corpus has never labelled, and NAMES the ones it has —
 * the same protection `replayAcquire.ts`'s own `requireKnownCohort` gives,
 * because "0 in window" from a typo'd cohort looks identical to "0 in window"
 * from a fully-drained one, and this report exists precisely so that
 * distinction is never lost.
 */
async function requireKnownCohort(cohort: string): Promise<string> {
  const known = (
    await db.selectDistinct({ cohort: corpusLabels.cohort }).from(corpusLabels)
  )
    .map((row) => row.cohort)
    .sort();
  if (!known.includes(cohort)) {
    fail(
      `Unknown cohort "${cohort}". The corpus has: ${known.join(", ")}\n` +
        `(A cohort is created by \`pnpm corpus:ingest\`, never by this command.)`,
    );
  }
  return cohort;
}

type HorizonState = "current" | "stale" | "none" | "expired" | "unreachable";

interface HorizonRow {
  matchId: number;
  startDateTime: number;
  state: HorizonState;
}

/**
 * One row's derived state. `expired` and `unreachable` are read from
 * `replayAcquisitionAttempts.status` and override everything else — a
 * terminal attempt outcome is the true answer regardless of what a stale
 * derived row happens to say. Everything else falls back to comparing the
 * derived row (if any) against `PARSER_VERSION` and the three streams this
 * phase's door exists to land.
 */
function deriveState(row: {
  parserVersion: string | null;
  hasHeal: boolean;
  hasAbility: boolean;
  hasPlayerStats: boolean;
  attemptStatus: string | null;
}): HorizonState {
  if (row.attemptStatus === "expired") return "expired";
  if (row.attemptStatus === "unreachable") return "unreachable";
  if (
    row.parserVersion === PARSER_VERSION &&
    row.hasHeal &&
    row.hasAbility &&
    row.hasPlayerStats
  ) {
    return "current";
  }
  if (row.parserVersion !== null) return "stale";
  return "none";
}

/** `3d 04h` when at least a day remains, `10h 10m` under that — matches the
 * two shapes this plan's own ground-truth table already prints. */
function formatRemaining(remainingSeconds: number): string {
  const clamped = Math.max(0, remainingSeconds);
  const days = Math.floor(clamped / DAY_SECONDS);
  const hours = Math.floor((clamped % DAY_SECONDS) / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  if (days >= 1) return `${days}d ${String(hours).padStart(2, "0")}h`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

function pad(value: string | number, width: number): string {
  return String(value).padStart(width);
}

try {
  const cohort =
    values.account !== undefined
      ? accountCohort(steamAccountId)
      : await requireKnownCohort(values.cohort!);

  const nowSeconds = Math.floor(Date.now() / 1000);
  const since = nowSeconds - REPLAY_WINDOW_DAYS * DAY_SECONDS;

  // ONE bounded projected select: every column below is either an id, a
  // small scalar, or an `IS NOT NULL` boolean computed in SQL — never the
  // `matches.raw` or `match_replay_derived` stream payloads themselves.
  const rows = await db
    .select({
      matchId: corpusLabels.matchId,
      startDateTime: sql<string>`(${matches.raw}->>'startDateTime')::bigint`,
      parserVersion: matchReplayDerived.parserVersion,
      hasHeal: sql<boolean>`(${matchReplayDerived.heal} is not null)`,
      hasAbility: sql<boolean>`(${matchReplayDerived.abilityCast} is not null)`,
      hasPlayerStats: sql<boolean>`(${matchReplayDerived.playerStats} is not null)`,
      attemptStatus: replayAcquisitionAttempts.status,
    })
    .from(corpusLabels)
    .innerJoin(matches, eq(corpusLabels.matchId, matches.matchId))
    .leftJoin(
      matchReplayDerived,
      eq(corpusLabels.matchId, matchReplayDerived.matchId),
    )
    .leftJoin(
      replayAcquisitionAttempts,
      eq(corpusLabels.matchId, replayAcquisitionAttempts.matchId),
    )
    .where(
      and(
        eq(corpusLabels.cohort, cohort),
        sql`(${matches.raw}->>'startDateTime')::bigint >= ${since}`,
      ),
    )
    // Oldest first — the match nearest the retention edge is the one a
    // stopped run loses forever (ADR-0013), same drain order as
    // `listCandidates`.
    .orderBy(
      asc(sql`(${matches.raw}->>'startDateTime')::bigint`),
      asc(corpusLabels.matchId),
    );

  const cohortSizeRows = await db
    .select({ wholeCohortSize: sql<number>`count(*)::int` })
    .from(corpusLabels)
    .where(eq(corpusLabels.cohort, cohort));
  // `count(*)` always returns exactly one row, even over an empty set (0).
  const wholeCohortSize = cohortSizeRows[0]?.wholeCohortSize ?? 0;

  const horizonRows: HorizonRow[] = rows.map((row) => ({
    matchId: row.matchId,
    startDateTime: Number(row.startDateTime),
    state: deriveState(row),
  }));

  const inWindowTotal = horizonRows.length;
  const counts: Record<HorizonState, number> = {
    current: 0,
    stale: 0,
    none: 0,
    expired: 0,
    unreachable: 0,
  };
  for (const row of horizonRows) counts[row.state] += 1;

  console.log(
    `${cohort} — replay horizon (window ${REPLAY_WINDOW_DAYS} days, PARSER_VERSION ${PARSER_VERSION})\n`,
  );

  console.log("oldest first:");
  console.log(
    `  ${"match id".padEnd(12)}${"start (UTC)".padEnd(18)}${"remaining".padEnd(12)}state`,
  );
  const shown = limit === undefined ? horizonRows : horizonRows.slice(0, limit);
  for (const row of shown) {
    const startIso = new Date(row.startDateTime * 1000)
      .toISOString()
      .replace("T", " ")
      .slice(0, 16);
    const deadline = row.startDateTime + REPLAY_WINDOW_DAYS * DAY_SECONDS;
    const remaining = formatRemaining(deadline - nowSeconds);
    console.log(
      `  ${pad(row.matchId, 10)}  ${startIso.padEnd(18)}${remaining.padEnd(12)}${row.state}`,
    );
  }
  if (limit !== undefined && horizonRows.length > shown.length) {
    console.log(`  … and ${horizonRows.length - shown.length} more`);
  }

  console.log("\nsummary:");
  console.log(
    `  current:      ${counts.current} of ${inWindowTotal} in window`,
  );
  console.log(`  stale:        ${counts.stale} of ${inWindowTotal} in window`);
  console.log(`  none:         ${counts.none} of ${inWindowTotal} in window`);
  if (counts.expired > 0) {
    console.log(
      `  expired:      ${counts.expired} of ${inWindowTotal} in window ` +
        `(permanently lost, never retried)`,
    );
  }
  if (counts.unreachable > 0) {
    console.log(
      `  unreachable:  ${counts.unreachable} of ${inWindowTotal} in window ` +
        `(this network refuses the CDN — the file may still exist)`,
    );
  }
  console.log(
    `  in window:    ${inWindowTotal} of ${wholeCohortSize} in the whole cohort`,
  );

  // Buckets and "next to die" exclude `current` (already safe, permanently)
  // and `expired` (already gone, not about to go) — both `stale`/`none`
  // rows and `unreachable` ones still carry a live countdown, since an
  // unreachable outcome is a statement about THIS network, not the file
  // (`replayStore.ts`).
  const outstandingRows = horizonRows.filter(
    (row) => row.state !== "current" && row.state !== "expired",
  );

  const buckets = { within24h: 0, within3d: 0, within7d: 0, later: 0 };
  for (const row of outstandingRows) {
    const remainingSeconds =
      row.startDateTime + REPLAY_WINDOW_DAYS * DAY_SECONDS - nowSeconds;
    if (remainingSeconds <= DAY_SECONDS) buckets.within24h += 1;
    else if (remainingSeconds <= 3 * DAY_SECONDS) buckets.within3d += 1;
    else if (remainingSeconds <= 7 * DAY_SECONDS) buckets.within7d += 1;
    else buckets.later += 1;
  }
  console.log("\nhorizon buckets (outstanding rows only, oldest first):");
  console.log(`  within 24h:  ${buckets.within24h}`);
  console.log(`  within 3d:   ${buckets.within3d}`);
  console.log(`  within 7d:   ${buckets.within7d}`);
  console.log(`  later:       ${buckets.later}`);

  console.log("\nnext to die:");
  const nextToDie = outstandingRows[0];
  if (nextToDie === undefined) {
    console.log(
      "  none — every match in window is either current or already expired",
    );
  } else {
    const deadline = nextToDie.startDateTime + REPLAY_WINDOW_DAYS * DAY_SECONDS;
    console.log(
      `  match ${nextToDie.matchId}, ${formatRemaining(deadline - nowSeconds)} remaining`,
    );
  }

  const outstanding = outstandingRows.length;
  const priceLowHours = (outstanding * MEASURED_SECONDS_PER_MATCH.low) / 3600;
  const priceHighHours = (outstanding * MEASURED_SECONDS_PER_MATCH.high) / 3600;
  const priceGB = (outstanding * MEASURED_MB_PER_ROW) / 1024;
  const openDotaCalls = outstanding * OPENDOTA_CALLS_PER_MATCH;
  console.log(
    `\nprice to clear the ${outstanding} outstanding (stale + none + unreachable) of ${inWindowTotal} in window:`,
  );
  console.log(
    `  ~${priceLowHours.toFixed(1)}-${priceHighHours.toFixed(1)} hours sequential transfer ` +
      `(measured ${MEASURED_SECONDS_PER_MATCH.low}-${MEASURED_SECONDS_PER_MATCH.high} s/match, this phase's own runs)`,
  );
  console.log(
    `  ~${priceGB.toFixed(2)} GB additional storage (~${MEASURED_MB_PER_ROW} MB/row, this phase's own runs)`,
  );
  console.log(
    `  ~${openDotaCalls} OpenDota calls (<=${OPENDOTA_CALLS_PER_MATCH}/match) against a daily cap of ${env.OPENDOTA_DAILY_CALL_BUDGET}`,
  );

  console.log(
    `\nThese are not queue positions — a match that leaves this ${REPLAY_WINDOW_DAYS}-day ` +
      `window cannot be re-requested (ADR-0013).`,
  );
} finally {
  await db.$client.end();
}
