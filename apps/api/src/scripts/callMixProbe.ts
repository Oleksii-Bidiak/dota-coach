import { parseArgs } from "node:util";

import { eq, gte, sql } from "drizzle-orm";

import { createDb } from "../db";
import {
  captureEntitlements,
  ingestRuns,
  matchPlayback,
  matches,
  playbackCaptureAttempts,
  playerMatchSummaries,
  vendorCallCounters,
} from "../db/schema";
import {
  CAPACITY_INPUTS,
  maxEntitled,
  weeklyCallsPerAccount,
} from "../entitlements/capacity";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Call-mix and real-capacity probe (SPEC-0038 Stage B0). **0 vendor calls** —
 * every number comes from Postgres or from constants already in the repo.
 *
 * Two questions, and the first one is not about Valve at all:
 *
 * 1. **Does the capacity formula understate what an entitled account costs?**
 *    `ingestFullHistory` (`services/history.ts:58`) pages an account's ENTIRE
 *    ranked history on every drain run — the loop stops only on a short page,
 *    never on "this page is already cached" — while `weeklyCallsPerAccount`
 *    (`entitlements/capacity.ts:48`) has no paging term. If that is real,
 *    `MAX_ENTITLED` is wrong TODAY, and it is the number the operator console
 *    shows and a subscription is sold against.
 *
 * 2. **Would Steam Web API discovery buy seats?** Only if discovery is a large
 *    enough share of the spend — and only if it beats the FREE alternative of
 *    short-circuiting the re-paging. SPEC-0038's B-H0b exists because a probe
 *    that recommends an integration without pricing the free fix is selling
 *    the expensive half.
 *
 * Three independent estimates of the same quantity are printed side by side and
 * NEVER averaged: modelled (from the DB), historical (`ingest_runs`), and
 * counter-derived (`vendor_call_counters`). The counters are polluted by probe
 * and worktree-local runs — ADR-0012 records that — so they bound rather than
 * measure.
 */

/** Page size in `services/history.ts` — the divisor of the paging term. */
const HISTORY_PAGE_SIZE = 100;

/**
 * How many times a drain runs per week at each cadence. Weekly is what
 * SPEC-0037 ⚠ Q1 chose; daily is what `CAPTURE_SCHEDULER=daily` would do once
 * a deploy exists. Both are printed because the defect's size depends on it.
 */
const CADENCES = [
  { label: "weekly (SPEC-0037 Q1)", runsPerWeek: 1 },
  { label: "daily  (CAPTURE_SCHEDULER)", runsPerWeek: 7 },
] as const;

/**
 * Every vendor call site, classified. Code-derived and stated here rather than
 * inferred at runtime, because the classification is a reading of the code and
 * belongs next to the numbers it explains.
 *
 * `discovery-dual` is the category that decides SPEC-0038's B-H0:
 * `fetchPlayerMatchHistoryRaw` returns ids AND the tier-1 summary payload that
 * `mapStratzMatchFacts` turns into period/progress input. A Steam id list does
 * not replace it — it would only replace it if the summaries were separately
 * reproducible, and from `GetMatchHistory` they are not.
 */
const CALL_SITES = [
  {
    kind: "discovery-dual",
    vendor: "stratz",
    where: "services/history.ts:38,64 — fetchPlayerMatchHistoryRaw",
    note: "ids + tier-1 summary payload; THIS is the re-paging loop",
  },
  {
    kind: "discovery-only",
    vendor: "opendota",
    where: "corpus/publicIngest.ts — fetchPublicMatches",
    note: "the only bracket-spread feed (ADR-0012); dev corpus, not subscribers",
  },
  {
    kind: "discovery-only",
    vendor: "stratz",
    where: "corpus/highMmrIngest.ts — fetchLeaderboardPlayerIds",
    note: "etalon cohort only",
  },
  {
    kind: "detail",
    vendor: "stratz",
    where: "corpus/ingest.ts, services/reportService.ts — fetchMatchRaw",
    note: "1 call per NEW match — the 'M' half of 2·M",
  },
  {
    kind: "detail",
    vendor: "stratz",
    where: "corpus/playbackCapture.ts — fetchMatchPlaybackRaw",
    note: "1 call per new match + the weekly empty-retry pass — 2·M and f·W",
  },
  {
    kind: "benchmark",
    vendor: "stratz",
    where: "services/reportService.ts — fetchHeroBenchmarkRaw",
    note: "cached with fetched_at; not per-account-per-week",
  },
] as const;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { cap: { type: "string" } },
});
/** The daily capture cap the formula is evaluated at (env default 1500). */
const dailyCallCap = Number(args.values.cap ?? 1500);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
};

/** Pages `ingestFullHistory` walks for a history of this size. It always walks
 * them all: the loop exits only when a page comes back short. */
const pagesFor = (historySize: number): number =>
  Math.max(1, Math.ceil(historySize / HISTORY_PAGE_SIZE));

interface Cadence {
  label: string;
  runsPerWeek: number;
}

/** C with the paging term the shipped formula omits. */
const weeklyCallsWithPaging = (pages: number, cadence: Cadence): number =>
  weeklyCallsPerAccount() + pages * cadence.runsPerWeek;

const seatsAt = (weeklyCalls: number): number =>
  Math.floor((7 * dailyCallCap) / (weeklyCalls * CAPACITY_INPUTS.safetyFactor));

try {
  console.log("==== Stage B0: call mix and real capacity (SPEC-0038) ====\n");

  // ---- The classification, code-derived --------------------------------
  console.log("-- every vendor call site, by kind --");
  console.log("kind             vendor    where");
  for (const site of CALL_SITES) {
    console.log(
      `${site.kind.padEnd(17)}${site.vendor.padEnd(10)}${site.where}\n${" ".repeat(27)}${site.note}`,
    );
  }
  console.log("");

  // ---- Population ------------------------------------------------------
  const entitlements = await db
    .select({ steamAccountId: captureEntitlements.steamAccountId })
    .from(captureEntitlements);

  const historyRows = await db
    .select({
      steamAccountId: playerMatchSummaries.steamAccountId,
      historySize: sql<number>`count(*)::int`,
    })
    .from(playerMatchSummaries)
    .groupBy(playerMatchSummaries.steamAccountId);

  const historyBySteam = new Map(
    historyRows.map((row) => [row.steamAccountId, row.historySize]),
  );
  const entitledHistories = entitlements.map(
    (row) => historyBySteam.get(row.steamAccountId) ?? 0,
  );
  // Fall back to every account we hold history for when no entitlement rows
  // exist yet — the defect is about the shape of the loop, not about who is
  // currently subscribed, and a probe that prints nothing on an empty table
  // would hide it.
  const histories =
    entitledHistories.filter((n) => n > 0).length > 0
      ? entitledHistories.filter((n) => n > 0)
      : historyRows.map((row) => row.historySize);

  const medianHistory = median(histories);
  const maxHistory = histories.length === 0 ? 0 : Math.max(...histories);

  console.log("-- population --");
  console.log(
    `entitlement rows:            ${entitlements.length}${entitlements.length === 0 ? "  (none yet — falling back to every account with history)" : ""}`,
  );
  console.log(`accounts with cached history: ${histories.length}`);
  console.log(
    `ranked history per account:   median ${medianHistory}, max ${maxHistory}`,
  );
  console.log(
    `pages ingestFullHistory walks: median ${pagesFor(medianHistory)}, max ${pagesFor(maxHistory)}  (page size ${HISTORY_PAGE_SIZE})`,
  );
  console.log("");

  // ---- Estimate 1: modelled -------------------------------------------
  const shippedWeekly = weeklyCallsPerAccount();
  const shippedSeats = maxEntitled(dailyCallCap);

  console.log("-- estimate 1 of 3: MODELLED (from the DB) --");
  console.log(
    `shipped formula:  C = 2·M + f·W = ${shippedWeekly} calls/account/week  ⇒  MAX_ENTITLED = ${shippedSeats}`,
  );
  console.log(
    "  (entitlements/capacity.ts:48 — no paging term anywhere in it)\n",
  );
  console.log(
    "The row below is the PRE-FIX cost, kept as the regression watch: since the",
  );
  console.log(
    "SPEC-0038 fix `ingestFullHistory` stops at the first fully-cached page, so",
  );
  console.log(
    "the steady state is 1 page per run and today's reality is the (b) column",
  );
  console.log(
    "further down. If these numbers ever come back, the stop was reverted.\n",
  );
  console.log(
    "cadence                     pages/wk   C real   overrun   seats   lost seats",
  );
  const modelled = CADENCES.map((cadence) => {
    const pages = pagesFor(medianHistory) * cadence.runsPerWeek;
    const real = weeklyCallsWithPaging(pagesFor(medianHistory), cadence);
    const seats = seatsAt(real);
    console.log(
      [
        cadence.label.padEnd(28),
        String(pages).padStart(8),
        String(real).padStart(9),
        `+${(((real - shippedWeekly) / shippedWeekly) * 100).toFixed(0)}%`.padStart(
          9,
        ),
        String(seats).padStart(8),
        String(shippedSeats - seats).padStart(12),
      ].join(""),
    );
    return { cadence, real, seats };
  });
  console.log("");

  // ---- Estimate 2: historical -----------------------------------------
  const runs = await db
    .select({
      cohort: ingestRuns.cohort,
      kind: ingestRuns.kind,
      discovered: ingestRuns.discovered,
      alreadyCached: ingestRuns.alreadyCached,
      fetched: ingestRuns.fetched,
      callsSpent: ingestRuns.callsSpent,
    })
    .from(ingestRuns)
    .where(eq(ingestRuns.status, "done"));

  console.log("-- estimate 2 of 3: HISTORICAL (ingest_runs, status=done) --");
  if (runs.length === 0) {
    console.log("no completed runs recorded.\n");
  } else {
    const accountRuns = runs.filter((run) => run.cohort.startsWith("account:"));
    const totalCalls = accountRuns.reduce((n, run) => n + run.callsSpent, 0);
    const totalFetched = accountRuns.reduce((n, run) => n + run.fetched, 0);
    const totalCached = accountRuns.reduce(
      (n, run) => n + run.alreadyCached,
      0,
    );
    const totalDiscovered = accountRuns.reduce(
      (n, run) => n + run.discovered,
      0,
    );
    // The load-bearing ratio: calls that bought nothing, because the match was
    // already in Postgres. Re-discovery is exactly this number.
    const wasted = totalCalls - totalFetched;
    console.log(`account-cohort runs:      ${accountRuns.length}`);
    console.log(
      `discovered ${totalDiscovered}, already cached ${totalCached} (${pct(totalCached, totalDiscovered)}), fetched ${totalFetched}`,
    );
    console.log(
      `calls spent ${totalCalls}; calls that fetched nothing new: ${wasted} (${pct(wasted, totalCalls)})`,
    );
    console.log(
      "  (a high already-cached share with calls still spent IS the re-paging signature)\n",
    );
  }

  // ---- Estimate 3: counters -------------------------------------------
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  const counters = await db
    .select({
      vendor: vendorCallCounters.vendor,
      calls: sql<number>`sum(${vendorCallCounters.calls})::int`,
    })
    .from(vendorCallCounters)
    .where(gte(vendorCallCounters.day, since))
    .groupBy(vendorCallCounters.vendor);

  console.log("-- estimate 3 of 3: COUNTERS (last 7 days) --");
  for (const row of counters) {
    console.log(`${row.vendor.padEnd(12)}${String(row.calls).padStart(8)}`);
  }
  console.log(
    "  BOUNDS, does not measure: polluted by probe runs, dev runs and worktree-local DBs (ADR-0012).\n",
  );

  // ---- Coverage inputs the formula assumes -----------------------------
  const covered = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(matchPlayback);
  const attempts = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(playbackCaptureAttempts);
  const cachedMatches = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(matches);
  console.log("-- the formula's own inputs, against reality --");
  console.log(
    `f (never-parses) assumed ${CAPACITY_INPUTS.neverParsesFraction}; empty-retry rows on record: ${attempts[0]?.n ?? 0}`,
  );
  console.log(
    `W (in-window) assumed ${CAPACITY_INPUTS.inWindowMatches}; playback rows: ${covered[0]?.n ?? 0}; cached matches: ${cachedMatches[0]?.n ?? 0}`,
  );
  console.log("");

  // ---- The three counterfactuals (B-H0b) -------------------------------
  console.log("-- counterfactuals: what actually buys seats? --");
  console.log(
    "Route B must beat the FREE alternative, not beat zero (SPEC-0038 B-H0b).\n",
  );
  console.log(
    "cadence                     pre-fix  (a) Steam  (b) SHIPPED NOW     (c) both",
  );
  for (const { cadence, real } of modelled) {
    // (b) short-circuit: the loop stops once a page is fully cached, so a run
    // walks ~1 page instead of all of them. The summaries it would have
    // re-fetched are ALREADY in player_match_summaries — that is what makes
    // this free rather than a trade.
    const stopRepaging = weeklyCallsWithPaging(1, cadence);
    // (a) Steam discovery: ids get cheaper, but the tier-1 summary payload is
    // discovery-DUAL and Steam does not carry it. It can only avoid the pages
    // whose matches are all already cached — which is precisely what (b)
    // avoids, for free and without a new vendor.
    const steamDiscovery = stopRepaging;
    const both = stopRepaging;
    console.log(
      [
        cadence.label.padEnd(28),
        String(seatsAt(real)).padStart(7),
        String(seatsAt(steamDiscovery)).padStart(11),
        String(seatsAt(stopRepaging)).padStart(20),
        String(seatsAt(both)).padStart(9),
      ].join(""),
    );
  }
  console.log("");
  console.log(
    "(a) EQUALS (b) BY MODEL, NOT BY MEASUREMENT — the assumption, stated so it",
  );
  console.log(
    "can be argued with: Steam would supply ids cheaply, but the tier-1 summary",
  );
  console.log(
    "payload is discovery-DUAL and Steam does not carry it, so STRATZ is still",
  );
  console.log(
    "called for every NEW match. Short-circuiting the loop reaches the same",
  );
  console.log(
    "place, because the summaries the re-paging re-fetches are ALREADY in",
  );
  console.log(
    "player_match_summaries. Steam could save at most the one remaining page",
  );
  console.log(
    "per run — against a new vendor, a new key and a new cap. That margin is",
  );
  console.log("the whole of Route B's case for subscriber capacity.");
  console.log("");
  console.log(
    "PAIR RULE (analysis-quality.md): discovery is reported twice, because",
  );
  console.log(
    "`fetchPlayerMatchHistoryRaw` is discovery-DUAL — it returns ids AND the",
  );
  console.log("tier-1 summary payload that feeds period/progress:");
  console.log(
    `  discovery-only share of a subscriber's weekly cost:            ${pct(0, 1)} (STRATZ discovery for subscribers is dual, never pure)`,
  );
  for (const { cadence, real } of modelled) {
    const pages = pagesFor(medianHistory) * cadence.runsPerWeek;
    console.log(
      `  discovery-INCLUDING-dual, ${cadence.label.padEnd(24)} ${pct(pages, real)} of ${real} calls`,
    );
  }
  console.log("");
  console.log("0 vendor calls made (no client is constructed).");
} finally {
  await db.$client.end();
}
