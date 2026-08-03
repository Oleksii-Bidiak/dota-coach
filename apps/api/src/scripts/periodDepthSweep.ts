import { parseArgs } from "node:util";

import {
  analyzePeriod,
  MIN_HISTORY_GAMES,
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
import { enrichFacts, readHistoryFacts } from "../services/history";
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
 * **B — slices vs their own null.** A longer history offers more overlapping
 * windows to pick extremes from (~181 at 200 games versus ~41 at 60) — the
 * selection bias `.claude/rules/analysis-quality.md` names ("extreme windows
 * exist in pure noise"). Since the 2026-08-03 SPEC-0002 amendment the gate IS
 * the null model: a report exists only when the real gap strictly beats the
 * p95 of the player's own reshuffled win/loss order, so `reports` here counts
 * slices with structure their own noise cannot fake. The shuffled columns
 * print that null UNCENSORED (core `shuffledGaps`; the pre-amendment sweep
 * collected only shuffles that had already cleared the old fixed 0.15 gate —
 * a p95 of the survivors, not of the null — which this file must never do
 * again). Historical evidence that killed the 0.15 gate: shuffled histories
 * cleared it in 99–100% of runs at every size (2026-07-29).
 *
 * **C — enrichment yield.** For every gate-passing slice of B, the report is
 * computed twice: pass-1 alone (no deep data) and pass-1 + cache-only window
 * enrichment, exactly the service's two-pass shape. The BACKLOG asks whether
 * the up-to-40 deep calls of a cold period report buy anything; the code
 * argument says they cannot — `performanceMedian` drops any metric whose
 * values exist only inside the windows unless the BETWEEN set is empty
 * (`period.ts`, the factor-5 baseline guard) — and this section turns that
 * argument into a corpus-measured count of `identical` vs `differs`.
 *
 * ZERO vendor calls by construction, not by care: the client handed to the
 * services throws on every method. It throws a {@link DotaClientError} so a
 * deep-payload cache miss degrades that match's enrichment exactly as a vendor
 * outage would, instead of aborting the sweep — and the degraded count is
 * printed, because "cs@10 is missing" must never be readable as a property of
 * the analysis when it is a property of this machine's cache.
 */

/**
 * The endpoint's default sits in the middle of this; 500 is its max. 30 is
 * `MIN_HISTORY_GAMES` — added 2026-08-03 for section C because it is the ONE
 * size where the two 15-game windows can cover the whole slice (empty BETWEEN
 * set), which is the only history shape where window enrichment can legally
 * reach factor 5 at all.
 */
const SIZES = [MIN_HISTORY_GAMES, 60, 100, 200, 500];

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

/** Section C accumulator, one per size. */
interface EnrichmentYieldRow {
  size: number;
  reports: number;
  identical: number;
  differs: number;
  /** Gate-passing slices whose two windows cover the WHOLE slice. */
  betweenEmpty: number;
  /** Window matches the service's second pass would deep-fetch. */
  selected: number;
  hits: number;
  misses: number;
}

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
  /**
   * Section C: replays the service's second pass — same window ranges, same
   * `enrichFacts`, but cache-only (the offline client turns every miss into a
   * degrade) — and asks whether the enriched report differs from pass-1 at
   * all. `analyzePeriod` cannot newly throw here: the gate reads only the
   * win/loss order, which enrichment never touches.
   */
  const measureEnrichment = async (
    slice: MatchFacts[],
    draft: PeriodReport,
    row: EnrichmentYieldRow,
  ): Promise<void> => {
    row.reports += 1;
    const ranges: [number, number][] = [
      [draft.best.startDateTime, draft.best.endDateTime],
      [draft.worst.startDateTime, draft.worst.endDateTime],
    ];
    const inWindows = (fact: MatchFacts): boolean =>
      ranges.some(
        ([from, to]) => fact.startDateTime >= from && fact.startDateTime <= to,
      );
    const selected = slice.filter(inWindows).length;
    if (selected === slice.length) row.betweenEmpty += 1;
    let misses = 0;
    const enriched = await enrichFacts(
      {
        dotaClient: offline,
        cache: deps.cache,
        warn: () => {
          misses += 1;
        },
      },
      account,
      slice,
      inWindows,
    );
    row.selected += selected;
    row.misses += misses;
    row.hits += selected - misses;
    const final = analyzePeriod(account, enriched);
    if (JSON.stringify(final) === JSON.stringify(draft)) {
      row.identical += 1;
      return;
    }
    row.differs += 1;
    // Print WHAT differs, not just that something did: the BACKLOG records
    // this instrument's output as decision evidence, so "differs by one
    // dataCoverage sentence" must be reproducible by re-running the sweep,
    // never by trusting whoever last eyeballed a manual diff (review
    // finding, 2026-08-03).
    const before = draft as unknown as Record<string, unknown>;
    const after = final as unknown as Record<string, unknown>;
    const changed = [
      ...new Set([...Object.keys(before), ...Object.keys(after)]),
    ].filter(
      (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
    );
    console.log(
      `   differs (size ${row.size}): fields [${changed.join(", ")}]`,
    );
    for (const key of changed) {
      console.log(`     ${key} pass-1:   ${JSON.stringify(before[key])}`);
      console.log(`     ${key} enriched: ${JSON.stringify(after[key])}`);
    }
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
    `   ("no signal" = WINDOWS_INDISTINGUISHABLE — the real gap did not beat the null's p95;`,
  );
  console.log(
    `    med gap covers ALL slices, gated or not; null columns are UNCENSORED — every permutation counts)`,
  );
  const headerB = `${"size".padStart(4)} ${"slices".padStart(6)} ${"reports".padStart(7)} ${"no signal".padStart(9)} ${"med gap".padStart(7)}  |  ${"null med gap".padStart(12)} ${"p95 gap".padStart(7)}`;
  console.log(headerB);
  console.log("-".repeat(headerB.length));
  const enrichmentYield: EnrichmentYieldRow[] = [];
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
    const yieldRow: EnrichmentYieldRow = {
      size,
      reports: 0,
      identical: 0,
      differs: 0,
      betweenEmpty: 0,
      selected: 0,
      hits: 0,
      misses: 0,
    };
    for (let i = 0; i < sliceCount; i += 1) {
      const slice = history.slice(i * size, (i + 1) * size);
      const outcome = analyze(slice);
      if (outcome.kind === "report") {
        realReports += 1;
        await measureEnrichment(slice, outcome.report, yieldRow);
      } else if (outcome.code === "WINDOWS_INDISTINGUISHABLE") {
        noSignal += 1;
      }
      // Real gap for EVERY slice, gated or not (analyzePeriod throws the
      // gated ones away), plus the pooled null. Seeds vary by slice so the
      // diagnostic null is not one repeated permutation set (the gate itself
      // always runs GATE_SEED).
      const won = slice.map((f) => f.won);
      const window =
        slice.length >= SHORT_HISTORY_GAMES ? WINDOW_TARGET : WINDOW_MIN;
      realGaps.push(scanWindows(won, window).gap);
      nullGaps.push(...shuffledGaps(won, window, shuffles, seed + i));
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
        " | ",
        pp(median(nullGaps)).padStart(12),
        pp(percentile(nullGaps, 0.95)).padStart(7),
      ].join(" "),
    );
    enrichmentYield.push(yieldRow);
  }

  console.log(
    "\nC. Enrichment yield — gate-passing slices: pass-1 (summary only) vs pass-1 + cache-enriched windows",
  );
  console.log(
    `   ("between=0" = the two windows cover the whole slice — the only history shape where deep`,
  );
  console.log(
    `    data can reach factor 5; "win-matches" = what a cold second pass would deep-fetch)`,
  );
  const headerC = `${"size".padStart(4)} ${"reports".padStart(7)} ${"identical".padStart(9)} ${"differs".padStart(7)} ${"between=0".padStart(9)}  ${"win-matches".padStart(11)} ${"cache hit".padStart(9)} ${"miss".padStart(5)}`;
  console.log(headerC);
  console.log("-".repeat(headerC.length));
  for (const row of enrichmentYield) {
    console.log(
      [
        String(row.size).padStart(4),
        String(row.reports).padStart(7),
        String(row.identical).padStart(9),
        String(row.differs).padStart(7),
        String(row.betweenEmpty).padStart(9),
        "",
        String(row.selected).padStart(11),
        String(row.hits).padStart(9),
        String(row.misses).padStart(5),
      ].join(" "),
    );
  }

  console.log(
    "\n0 vendor calls made (the sweep's client throws on every method).",
  );
} finally {
  await db.$client.end();
}
