import { parseArgs } from "node:util";

import {
  analyzePeriod,
  MIN_WINRATE_GAP,
  PeriodAnalysisError,
  percentile,
  scanWindows,
  SHORT_HISTORY_GAMES,
  shuffledGaps,
  WINDOW_MIN,
  WINDOW_TARGET,
  type MatchFacts,
  type PeriodAnalysisErrorCode,
  type PeriodReport,
} from "@dotacoach/core";
import { DotaClientError, type DotaClient } from "@dotacoach/dota-client";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";
import { readHistoryFacts } from "../services/history";
import { generatePeriodReport } from "../services/periodService";

/**
 * `pnpm period:sweep` — what does the period report's history depth buy?
 *
 * `POST /api/period-reports` defaults to `historySize: 200`, while
 * `analyzePeriod` needs only 30 games and reaches its full 20-game window at
 * 60. Nobody had measured the other 140. Two questions, two tables:
 *
 * **A — nested.** Run the REAL `generatePeriodReport` over the most recent
 * 60 / 100 / 200 / 500 games — the same two-pass window-enrichment path the
 * endpoint runs, so the printed answer is the one a user would get. If the top
 * finding and the focus do not move, the depth is not buying an answer.
 *
 * **B — slices vs shuffled.** A longer history offers more overlapping windows
 * to pick extremes from (~181 at 200 games versus ~41 at 60) while
 * {@link MIN_WINRATE_GAP} stays a fixed 0.15, so the gate gets easier to clear
 * by luck alone as N grows — the selection bias `.claude/rules/analysis-quality.md`
 * names ("extreme windows exist in pure noise"). The control: permute the
 * player's win/loss ORDER and nothing else, which is precisely the input the
 * window search reads, and re-run. If shuffled histories clear the gate as
 * often and by as much as the real ones, the gate is theatre at that N.
 *
 * The shuffled columns report the UNCENSORED null (core `shuffledGaps`):
 * every permutation contributes its gap, including the ones the fixed gate
 * would reject. (Before 2026-08-03 the printed p95 only collected shuffles
 * that had already cleared 0.15 — a p95 of the survivors, not of the null.)
 * The `new gate` column answers the SPEC-0002 follow-up directly: how many
 * real slices beat the p95 of their own uncensored null.
 *
 * ZERO vendor calls by construction, not by care: the client handed to the
 * services throws on every method. It throws a {@link DotaClientError} so a
 * deep-payload cache miss degrades that match's enrichment exactly as a vendor
 * outage would, instead of aborting the sweep — and the degraded count is
 * printed, because "cs@10 is missing" must never be readable as a property of
 * the analysis when it is a property of this machine's cache.
 */

/** The endpoint's default sits in the middle of this; 500 is its max. */
const SIZES = [60, 100, 200, 500];

const FOUNDER_STEAM32 = 1088267496;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    shuffles: { type: "string" },
    seed: { type: "string" },
  },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);
const shuffles = Number(args.values.shuffles ?? 200);
const seed = Number(args.values.seed ?? 1);
for (const [name, value] of [
  ["--account", account],
  ["--shuffles", shuffles],
  ["--seed", seed],
] as const) {
  if (!Number.isInteger(value) || value <= 0) {
    console.error(`${name} must be a positive integer`);
    process.exit(1);
  }
}

type Outcome =
  | { kind: "report"; report: PeriodReport }
  | { kind: "error"; code: PeriodAnalysisErrorCode };

function analyze(facts: MatchFacts[]): Outcome {
  try {
    return { kind: "report", report: analyzePeriod(account, facts) };
  } catch (error) {
    if (error instanceof PeriodAnalysisError) {
      return { kind: "error", code: error.code };
    }
    throw error;
  }
}

const gapOf = (report: PeriodReport): number =>
  report.best.winrate - report.worst.winrate;

const median = (values: number[]): number | undefined =>
  percentile(values, 0.5);

const pp = (gap: number | undefined): string =>
  gap === undefined ? "—" : `${(gap * 100).toFixed(1)}`;

const refuse = (): never => {
  throw new DotaClientError(
    "NOT_FOUND",
    "period:sweep is cache-only — no vendor calls",
  );
};
const offline: DotaClient = {
  fetchRecentRankedMatches: refuse,
  fetchMatchRaw: refuse,
  fetchPlayerMatchHistoryRaw: refuse,
  fetchHeroBenchmarkRaw: refuse,
};

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the sweep reads cached summaries");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

try {
  let degradedEnrichments = 0;
  const deps = {
    dotaClient: offline,
    cache: createPostgresVendorCache(db),
    warn: () => {
      degradedEnrichments += 1;
    },
  };
  // Newest first, the order the cache and the endpoint both use.
  const history = await readHistoryFacts(
    deps,
    account,
    Math.max(...SIZES) * 10,
  );
  console.log(
    `period depth sweep — account ${account}, ${history.length} cached summaries, seed ${seed}\n`,
  );
  if (history.length < Math.min(...SIZES)) {
    console.error(
      `only ${history.length} cached summaries — ingest more before sweeping`,
    );
    process.exit(1);
  }

  console.log(
    "A. Nested — generatePeriodReport over the most recent N, exactly as the endpoint runs it",
  );
  const headerA = `${"size".padStart(4)}  ${"outcome".padEnd(26)} ${"gap pp".padStart(6)}  ${"top finding".padEnd(18)} ${"performance metrics".padEnd(34)} focus`;
  console.log(headerA);
  console.log("-".repeat(headerA.length));
  for (const size of SIZES) {
    if (history.length < size) {
      console.log(
        `${String(size).padStart(4)}  ${"(history is shorter)".padEnd(26)}`,
      );
      continue;
    }
    let report: PeriodReport;
    try {
      report = await generatePeriodReport(deps, {
        steamAccountId: account,
        historySize: size,
      });
    } catch (error) {
      if (!(error instanceof PeriodAnalysisError)) throw error;
      console.log(`${String(size).padStart(4)}  ${error.code.padEnd(26)}`);
      continue;
    }
    const performance = report.findings.find(
      (f) => f.factor === "performance-median",
    );
    console.log(
      `${String(size).padStart(4)}  ${"report".padEnd(26)} ${pp(gapOf(report)).padStart(6)}  ` +
        `${report.findings[0]!.factor.padEnd(18)} ${(performance?.best.label ?? "—").padEnd(34)} ` +
        report.developmentFocus.slice(0, 58),
    );
    console.log(
      `${" ".repeat(6)}coverage: ${report.dataCoverage ?? "—"}` +
        (performance === undefined
          ? ""
          : `\n${" ".repeat(6)}insight:  ${performance.insight}`),
    );
  }
  console.log(
    `\n${degradedEnrichments} window matches had no cached deep payload (their cs@10/KP are missing for that reason, not by rule).`,
  );

  console.log(
    `\nB. Slices — every non-overlapping stretch of N, real win order vs ${shuffles} shuffles of it`,
  );
  console.log(
    `   (the shipped gate needs a best-vs-worst gap of ${(MIN_WINRATE_GAP * 100).toFixed(0)} pp; "no signal" = WINDOWS_INDISTINGUISHABLE;`,
  );
  console.log(
    `    shuffled columns are the UNCENSORED null; "new gate" = real slices whose gap beats their own null's p95)`,
  );
  const headerB = `${"size".padStart(4)} ${"slices".padStart(6)} ${"reports".padStart(7)} ${"no signal".padStart(9)} ${"med gap".padStart(7)} ${"new gate".padStart(8)}  |  ${"shuffled ≥ gate".padStart(15)} ${"med gap".padStart(7)} ${"p95 gap".padStart(7)}`;
  console.log(headerB);
  console.log("-".repeat(headerB.length));
  for (const size of SIZES) {
    const sliceCount = Math.floor(history.length / size);
    if (sliceCount === 0) {
      console.log(`${String(size).padStart(4)} ${"0".padStart(6)}`);
      continue;
    }
    const realGaps: number[] = [];
    const nullGaps: number[] = [];
    let realReports = 0;
    let noSignal = 0;
    let shuffledCleared = 0;
    let newGatePasses = 0;
    for (let i = 0; i < sliceCount; i += 1) {
      const slice = history.slice(i * size, (i + 1) * size);
      const outcome = analyze(slice);
      if (outcome.kind === "report") {
        realReports += 1;
        realGaps.push(gapOf(outcome.report));
      } else if (outcome.code === "WINDOWS_INDISTINGUISHABLE") {
        noSignal += 1;
      }
      // The same scan + null the gate itself runs, per slice. Seeds vary by
      // slice so the null is not one repeated permutation set.
      const won = slice.map((f) => f.won);
      const window =
        slice.length >= SHORT_HISTORY_GAMES ? WINDOW_TARGET : WINDOW_MIN;
      const realGap = scanWindows(won, window).gap;
      const sliceNull = shuffledGaps(won, window, shuffles, seed + i);
      const p95 = percentile(sliceNull, 0.95)!;
      if (realGap > p95) newGatePasses += 1;
      shuffledCleared += sliceNull.filter((g) => g >= MIN_WINRATE_GAP).length;
      nullGaps.push(...sliceNull);
    }
    const share = (n: number, of: number): string =>
      of === 0 ? "—" : `${((n / of) * 100).toFixed(0)}%`;
    console.log(
      [
        String(size).padStart(4),
        String(sliceCount).padStart(6),
        `${realReports} (${share(realReports, sliceCount)})`.padStart(7),
        String(noSignal).padStart(9),
        pp(median(realGaps)).padStart(7),
        `${newGatePasses}/${sliceCount}`.padStart(8),
        " | ",
        `${shuffledCleared} (${share(shuffledCleared, nullGaps.length)})`.padStart(
          15,
        ),
        pp(median(nullGaps)).padStart(7),
        pp(percentile(nullGaps, 0.95)).padStart(7),
      ].join(" "),
    );
  }

  console.log(
    "\n0 vendor calls made (the sweep's client throws on every method).",
  );
} finally {
  await db.$client.end();
}
