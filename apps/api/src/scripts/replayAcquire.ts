import { existsSync, mkdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { createOpenDotaClient } from "@dotacoach/dota-client";

import { createPostgresCallBudget } from "../budget/callBudget";
import {
  assessDataBudget,
  DataBudgetExceededError,
  formatBytes,
  GIGABYTE,
  guardDataBudget,
} from "../corpus/dataBudget";
import { measureDataUsage } from "../corpus/measureDataUsage";
import { accountCohort } from "../corpus/ingest";
import {
  acquireReplays,
  type ReplayAcquisitionSummary,
} from "../corpus/replayAcquire";
import { createHttpReplayDownloader } from "../corpus/replayDownload";
import { createGoReplayParser } from "../corpus/replayParse";
import { createInventoryObserver } from "./replayInventory";
import {
  planReplayAcquisition,
  replayAcquisitionCohorts,
  type ReplayAcquisitionPlan,
} from "../corpus/replayPlan";
import { createPostgresReplayStore } from "../corpus/postgresReplayStore";
import { createDb } from "../db";
import { corpusLabels } from "../db/schema";
import { loadEnv, loadEnvFiles, vendorCaps } from "../env";
import { createPostgresEntitlementStore } from "../entitlements/postgresEntitlementStore";

/**
 * ```
 * pnpm replay:acquire -- --entitled --dry-run
 * pnpm replay:acquire -- --account <steam32> --dry-run
 * pnpm replay:acquire -- --cohort public:DIVINE --dry-run
 * pnpm replay:acquire -- --match 123,456 --dry-run
 * ```
 *
 * **`--entitled` covers only SUBSCRIBED accounts** (SPEC-0036) plus the
 * high-MMR etalon. With an empty `capture_entitlements` table it is a no-op —
 * measured 2026-08-06, when the founder's own corpus had been acquired with
 * `--account` all along. Do not read a zero-queue `--entitled` run as "the
 * corpus is covered".
 *
 * `--cohort` reaches the cohorts neither of the other two can: the public
 * rank-band samples `corpus:ingest --public` creates. Those are other
 * people's finished matches, which is the same read-only post-match activity
 * as our own (fair play green), and they are what makes a bracket comparison
 * possible instead of a hardcoded threshold.
 *
 * **`--match <id[,id…]>`** (SPEC-0089, 01.3-15) acquires a NAMED list rather
 * than a cohort — what `pnpm replay:sample-select` designs. Repeatable and
 * comma-separated ids combine; every other guard still applies (in-window,
 * already-parsed, terminal attempts), but the ORDER given on the command line
 * is PRESERVED rather than re-sorted oldest-first, so a Chen-first queue
 * (SPEC-0089 §G) stays Chen-first. `requireKnownCohort` is never consulted
 * for this path — a match id is not a cohort name.
 *
 * Operator CLI (SPEC-0037 §A) — **never an endpoint**, and that is a fair-play
 * boundary rather than a layering preference: a request-path download would be
 * 56 MB and a third-party queue wait on the serving path, and it is the seam a
 * future «parse my live game» feature would arrive through.
 *
 * Unlike `playback:capture --entitled`, this does NOT ingest first. The order
 * is the RUNBOOK's: `corpus:ingest`, then capture, then this. That is also what
 * makes `--dry-run` honest here — a command that had to spend calls to
 * discover its own plan could not print one.
 *
 * Run WEEKLY. The window is (14, 57) days and a `.dem` cannot be re-requested,
 * so a skipped week is corpus nobody can get back (ADR-0016).
 */
const { values } = parseArgs({
  // Same `--` forwarding note as corpus:ingest.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    entitled: { type: "boolean" },
    cohort: { type: "string" },
    match: { type: "string", multiple: true },
    "max-matches": { type: "string" },
    "dry-run": { type: "boolean" },
    "refresh-stale": { type: "boolean" },
    "preserve-dem": { type: "boolean" },
    "no-preserve-dem": { type: "boolean" },
  },
});

const log = (message: string): void => {
  console.log(message);
};

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

/**
 * `--match` accepts repeated flags and/or comma-separated ids, and PRESERVES
 * the order it was given — see the file header comment on why re-sorting
 * here would undo SPEC-0089 §G's Chen-first ordering.
 */
function parseMatchIds(raw: string[]): number[] {
  const ids: number[] = [];
  for (const chunk of raw) {
    for (const piece of chunk.split(",")) {
      const trimmed = piece.trim();
      if (trimmed === "") continue;
      const id = Number(trimmed);
      if (!Number.isInteger(id) || id <= 0) {
        fail(`--match contains a non-numeric id: "${trimmed}"`);
      }
      ids.push(id);
    }
  }
  if (ids.length === 0) fail("--match requires at least one match id");
  return ids;
}

const isEntitledRun = values.entitled === true;
const matchIds =
  values.match === undefined ? undefined : parseMatchIds(values.match);
const modes = [
  values.account !== undefined,
  isEntitledRun,
  values.cohort !== undefined,
  matchIds !== undefined,
].filter(Boolean).length;
if (modes !== 1) {
  fail(
    "Pick exactly one mode: --account <steam32> | --entitled | --cohort <name> | --match <id[,id...]>",
  );
}

// A MODIFIER of --match, not a fifth mode — it makes no sense standing alone,
// so this is a second guard rather than a fifth entry in the `modes` count
// above (SPEC-0091, 01.4-01 — D-02).
const refreshStale = values["refresh-stale"] === true;
if (refreshStale && matchIds === undefined) {
  fail("--refresh-stale is valid only with --match <id[,id...]>");
}

/**
 * Keep the `.dem` after a successful parse. Defaults to PRESERVE (D-05,
 * 2026-09-02, ~56 MB/match against `DOTACOACH_DATA_BUDGET_GB`, default
 * 20 GB) — `--no-preserve-dem` is the opt-out for an operator short of
 * disk. `--preserve-dem` is accepted too, for a run that wants to state the
 * default explicitly.
 */
if (values["preserve-dem"] === true && values["no-preserve-dem"] === true) {
  fail("Pass at most one of --preserve-dem / --no-preserve-dem");
}
const preserveDem = values["no-preserve-dem"] !== true;

const steamAccountId = Number(values.account);
if (
  values.account !== undefined &&
  (!Number.isInteger(steamAccountId) || steamAccountId <= 0)
) {
  fail("Usage: pnpm replay:acquire -- --account <steam32> [--dry-run]");
}

const maxMatches =
  values["max-matches"] === undefined
    ? undefined
    : Number(values["max-matches"]);
if (
  maxMatches !== undefined &&
  (!Number.isInteger(maxMatches) || maxMatches <= 0)
) {
  fail("--max-matches must be a positive integer");
}

const dryRun = values["dry-run"] === true;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — candidates come from the corpus tables");
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const db = createDb(env.DATABASE_URL!);

/**
 * Rejects a cohort the corpus has never labelled, and NAMES the ones it has.
 *
 * A typo would otherwise plan zero matches and print a perfectly calm report
 * — the one failure mode this CLI cannot afford, because "0 queued" is also
 * what a fully-acquired cohort prints, and the operator has no way to tell
 * the two apart.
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
try {
  const usage = assessDataBudget(
    env.DOTACOACH_DATA_BUDGET_GB * GIGABYTE,
    await measureDataUsage(db, { repoRoot }),
  );

  // `--match` bypasses cohort listing entirely (SPEC-0089, 01.3-15) —
  // `requireKnownCohort` is never consulted on this branch, because a match
  // id is not a cohort name and the designed sample never labelled one.
  const cohorts =
    matchIds !== undefined
      ? []
      : isEntitledRun
        ? replayAcquisitionCohorts(
            await createPostgresEntitlementStore(db).list(),
            Date.now(),
          )
        : values.cohort === undefined
          ? [accountCohort(steamAccountId)]
          : [await requireKnownCohort(values.cohort)];
  const request =
    matchIds !== undefined
      ? { cohorts, matchIds, refreshStale, preserveDem }
      : { cohorts, preserveDem };
  const replays = createPostgresReplayStore(db);

  if (dryRun) {
    print(await planReplayAcquisition({ replays }, request));
    printBudget(usage);
  } else {
    // The order is the contract: the disk gate comes BEFORE anything that
    // could download. A dry run never reaches it — it reports instead.
    guardDataBudget(usage);
    printSummary(await run(replays, request));
  }
} catch (error) {
  if (error instanceof DataBudgetExceededError) fail(error.message);
  throw error;
} finally {
  // Bounded (2026-09-02, discovered debugging `--refresh-stale`): a plain
  // `db.$client.end()` waits INDEFINITELY for every in-flight query to
  // settle. When a query failed because the connection itself died mid
  // write, postgres.js can be left with nothing left to wait for that will
  // ever resolve — this `finally` then hangs forever, Node eventually
  // reports "unsettled top-level await" pointing at THIS line and exits 13,
  // and whatever real error was thrown above never gets a chance to print
  // (it is still queued behind this same `finally`). A 5 s timeout forces
  // the connection closed either way, so the real error above always
  // surfaces and the process always exits.
  await db.$client.end({ timeout: 5 });
}

/** Wires the real ports. Kept out of the `try` above so the file reads as
 * "decide, then do" rather than as one long block. */
async function run(
  replays: ReturnType<typeof createPostgresReplayStore>,
  request: {
    cohorts: string[];
    matchIds?: number[];
    refreshStale?: boolean;
    preserveDem?: boolean;
  },
): Promise<ReplayAcquisitionSummary> {
  // The launch mode (built binary vs `go run`) is decided by measurement in
  // goParserLauncher.ts — this script has no opinion about it. What has to
  // exist is the module, and `go` on PATH.
  const parserModule = join(repoRoot, "services/replay-parser");
  if (!existsSync(join(parserModule, "go.mod"))) {
    fail(`replay-parser module not found at ${parserModule}`);
  }
  const replayDir = join(repoRoot, "data/replays");
  mkdirSync(replayDir, { recursive: true });

  return acquireReplays(
    {
      replays,
      salts: createOpenDotaClient(),
      // The log matters on a run that lasts hours: a silent retry looks
      // exactly like a slow transfer, and telling those apart is what the
      // per-match line exists for.
      downloader: createHttpReplayDownloader(fetch, { log }),
      // Task 4 (01.3-10, D-10). One argument: the inventory observer, so a
      // weekly acquisition contributes to the accumulated inventory
      // without a second command — it spends no additional vendor call
      // because the walk was already happening.
      parser: createGoReplayParser(
        parserModule,
        (dem) => `${dem}.jsonl`,
        log,
        undefined,
        createInventoryObserver({ log }),
      ),
      files: {
        pathFor: (matchId) => join(replayDir, `${matchId}.dem.bz2`),
        remove: (path) => rm(path, { force: true }),
        // Only a renamed (complete) download is ever at this name — the
        // downloader writes `.part` and renames — so existence means usable.
        exists: (path) => Promise.resolve(existsSync(path)),
      },
      budget: createPostgresCallBudget(db, vendorCaps(env)),
      log,
    },
    { ...request, maxMatches },
  );
}

function printSummary(summary: ReplayAcquisitionSummary): void {
  log(
    [
      "",
      `parsed:        ${summary.parsed}`,
      `downloaded:    ${summary.downloaded}`,
      `reused:        ${summary.reused} (already on disk, 0 calls, 0 transfer)`,
      `deleted:       ${summary.deleted}`,
      `preserved:     ${summary.preserved} (kept on disk for re-parse, 0 calls next time)`,
      `kept on disk:  ${summary.retained} (parse failed — next run skips the download)`,
      `parse requested (no salt yet): ${summary.requested}`,
      `parse failed:  ${summary.failed}`,
      `unreachable:   ${summary.unreachable} (CDN refused us — file intact, our reach is not)`,
      `EXPIRED:       ${summary.expired}`,
    ].join("\n"),
  );
  if (summary.deleted + summary.preserved !== summary.parsed) {
    // Equal by construction since 2026-08-06, widened 2026-09-02 (D-05): a
    // `.dem` is removed OR preserved only after its row is stored, and every
    // parsed match takes exactly one of those two paths. A mismatch means
    // files are piling up in data/replays for a reason nothing here accounts
    // for.
    log(
      `\n⚠ parsed ${summary.parsed} but deleted+preserved ${summary.deleted + summary.preserved} — check data/replays for leftovers`,
    );
  }
  if (summary.retained > 0) {
    log(
      `\n${summary.retained} replay(s) kept on disk after a failed parse — re-run to retry them ` +
        `without spending the download again. A number that climbs across runs is a real parser ` +
        `failure, not a flaky launch, and the disk gate will eventually refuse the run.`,
    );
  }
  if (summary.expired > 0) {
    log(
      `\n${summary.expired} replay(s) were already gone (HTTP 502) — permanently lost, never retried. ` +
        `A number that climbs means the weekly cadence is slipping.`,
    );
  }
  if (summary.stoppedEarly !== undefined) {
    log(
      `\nStopped early (${summary.stoppedEarly}). Everything parsed stays parsed — re-run to continue.`,
    );
  }
}

/**
 * A dry run REPORTS the budget where a real run would refuse. Deliberate: the
 * whole job of a dry run is to say what would happen, and "you are over
 * budget, here is what ate the disk" is the single most useful thing it can
 * say. Refusing to print it would hide the diagnosis at the moment it is most
 * needed.
 */
function printBudget(usage: ReturnType<typeof assessDataBudget>): void {
  log(
    `\ndisk: ${formatBytes(usage.usedBytes)} of ${formatBytes(usage.capBytes)} used` +
      (usage.exceeded ? " — OVER BUDGET, a real run would refuse" : ""),
  );
  for (const consumer of usage.consumers) {
    log(`  ${consumer.name.padEnd(20)} ${formatBytes(consumer.bytes)}`);
  }
  if (usage.exceeded && usage.worst !== undefined) {
    log(`  ⚠ ${usage.worst.name}: ${usage.worst.remedy}`);
  }
}

function print(plan: ReplayAcquisitionPlan): void {
  log(
    `Replay acquisition plan — retention window ${plan.windowDays} days. ` +
      `Dry run: 0 vendor calls, nothing downloaded.\n`,
  );
  for (const cohort of plan.cohorts) {
    log(
      `${cohort.cohort}\n` +
        `  in window:   ${cohort.candidates}\n` +
        `  parsed:      ${cohort.alreadyParsed}\n` +
        `  lost (502):  ${cohort.permanentlyLost}\n` +
        (cohort.unreachable === 0
          ? ""
          : `  unreachable: ${cohort.unreachable} (CDN refuses this network — the file is still there)\n`) +
        `  queued:      ${cohort.queue.length}${cohort.retrying === 0 ? "" : ` (${cohort.retrying} a retry)`}` +
        (cohort.queue.length === 0
          ? ""
          : `\n  oldest first: ${head(cohort.queue)}`),
    );
  }
  log(`\ntotal queued: ${plan.queued}`);
  const lost = plan.cohorts.reduce(
    (sum, cohort) => sum + cohort.permanentlyLost,
    0,
  );
  if (lost > 0) {
    // Named on its own line, never folded into a skip count: these are matches
    // whose replays no longer exist anywhere, and a run that lost data must
    // not read like a run that had nothing to do.
    log(
      `${lost} match(es) already expired — permanently lost, never retried. ` +
        `A number that climbs means the weekly cadence is slipping.`,
    );
  }
}

/** First few ids, so an operator can eyeball that the order really is oldest-first. */
function head(queue: number[]): string {
  const shown = queue.slice(0, 3).join(", ");
  return queue.length <= 3 ? shown : `${shown} … +${queue.length - 3}`;
}
