import { parseArgs } from "node:util";

import { HIGH_MMR_COHORT } from "../corpus/highMmrIngest";
import { accountCohort } from "../corpus/ingest";
import { createPostgresIngestRunStore } from "../corpus/ingestRunStore";
import { capturePlayback } from "../corpus/playbackCapture";
import { createPostgresPlaybackStore } from "../corpus/postgresPlaybackStore";
import { createCorpusContext } from "../corpus/run";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";
import { createPostgresEntitlementStore } from "../entitlements/postgresEntitlementStore";
import {
  startCaptureDrain,
  type CaptureDrainSummary,
} from "../services/captureDrainService";

/**
 * ```
 * pnpm playback:capture -- --account <steam32> [--max-calls N] [--dry-run]
 * pnpm playback:capture -- --high-mmr        [--max-calls N] [--dry-run]
 * pnpm playback:capture -- --entitled        [--max-calls N]
 * ```
 *
 * Operator CLI (SPEC-0026) — never an endpoint. Run WEEKLY, after
 * `corpus:ingest`: candidates come from the corpus, and playback is
 * perishable (~2-month vendor window, ADR-0013) — a missed fortnight is
 * recoverable, a missed quarter is not. Sequential, budgeted, resumable;
 * empty responses are retried on the next run until the match ages out.
 *
 * `--entitled` (SPEC-0036) is the whole weekly routine in one command: it
 * ingests AND captures every entitled account in drain order, then the etalon.
 * It is the fallback the operator keeps while the deploy — and with it the
 * daily timer — stays parked. The single-cohort flags survive unchanged for
 * surgical runs.
 */
const { values } = parseArgs({
  // Same `--` forwarding note as corpus:ingest.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    "high-mmr": { type: "boolean" },
    entitled: { type: "boolean" },
    "max-calls": { type: "string" },
    "dry-run": { type: "boolean" },
  },
});

const log = (message: string): void => {
  console.log(message);
};

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const isHighMmr = values["high-mmr"] === true;
const isEntitledRun = values.entitled === true;
const modes = [values.account !== undefined, isHighMmr, isEntitledRun].filter(
  Boolean,
).length;
if (modes !== 1) {
  fail("Pick exactly one mode: --account <steam32> | --high-mmr | --entitled");
}

const steamAccountId = Number(values.account);
if (
  values.account !== undefined &&
  (!Number.isInteger(steamAccountId) || steamAccountId <= 0)
) {
  fail(
    "Usage: pnpm playback:capture -- --account <steam32> [--max-calls <n>] [--dry-run]",
  );
}

const maxCalls =
  values["max-calls"] === undefined ? undefined : Number(values["max-calls"]);
if (maxCalls !== undefined && (!Number.isInteger(maxCalls) || maxCalls <= 0)) {
  fail("--max-calls must be a positive integer");
}

const dryRun = values["dry-run"] === true;
if (isEntitledRun && dryRun) {
  // The drain ingests before it captures, so its plan cannot be printed
  // without spending calls to discover what there is to capture. Saying so
  // beats a "dry run" that quietly means something else.
  fail("--dry-run is not supported with --entitled: the drain ingests first");
}

if (isEntitledRun) {
  await runDrain();
} else {
  await runSingleCohort();
}

async function runDrain(): Promise<void> {
  loadEnvFiles();
  const env = loadEnv();
  if (env.DATABASE_URL === undefined) {
    fail("DATABASE_URL is not set — the drain's lock is a row in the database");
  }
  // The drain's own database handle: `createCorpusContext` opens (and closes)
  // one per run, and the run row has to outlive it.
  const db = createDb(env.DATABASE_URL!);
  const runs = createPostgresIngestRunStore(db);
  try {
    const { run, completed } = await startCaptureDrain(
      {
        runs,
        entitlements: createPostgresEntitlementStore(db),
        playback: createPostgresPlaybackStore(db),
        createContext: createCorpusContext,
        maxCalls: maxCalls ?? env.CAPTURE_DAILY_CALL_CAP,
        log,
      },
      { all: true },
    );
    log(`Draining entitled accounts — run ${run.id}.`);
    // The endpoint deliberately does not wait for this; a CLI must.
    await completed;
    const finished = await runs.get(run.id);
    printDrain(finished?.summary as CaptureDrainSummary | undefined);
    log(
      `status: ${finished?.status ?? "unknown"} · calls spent: ${finished?.callsSpent ?? 0}`,
    );
    if (finished?.error != null) log(`error: ${finished.error}`);
  } finally {
    await db.$client.end();
  }
}

function printDrain(summary: CaptureDrainSummary | undefined): void {
  if (summary === undefined) {
    log("No summary was recorded — check the run row.");
    return;
  }
  for (const result of summary.cohorts) {
    const ingested =
      result.ingest === undefined ? "" : ` · ingested ${result.ingest.fetched}`;
    log(
      `${result.cohort}: in window ${result.capture.candidates} · stored ${result.capture.alreadyStored} · ` +
        `captured ${result.capture.captured} · empty ${result.capture.empty} · ` +
        `skipped-empty ${result.capture.emptySkipped}${ingested}`,
    );
  }
  if (summary.stoppedEarly !== undefined) {
    log(
      `\nStopped early (${summary.stoppedEarly}). Not reached: ${
        summary.notReached.length === 0 ? "none" : summary.notReached.join(", ")
      }. Re-run to continue — nothing already stored is re-fetched.`,
    );
  }
}

async function runSingleCohort(): Promise<void> {
  const cohort = isHighMmr ? HIGH_MMR_COHORT : accountCohort(steamAccountId);
  const context = await createCorpusContext({ maxCalls, dryRun, log });

  log(
    `Capturing playback for ${cohort} — up to ${context.maxCalls} STRATZ calls this run${dryRun ? " (dry run: 0 calls)" : ""}.`,
  );

  try {
    const summary = await capturePlayback(
      {
        playbackSource: context.stratz,
        playback: createPostgresPlaybackStore(context.db),
        log,
      },
      { cohort, dryRun },
    );
    log(
      [
        "",
        `cohort:         ${summary.cohort}`,
        `in window:      ${summary.candidates}`,
        `already stored: ${summary.alreadyStored}`,
        `captured now:   ${summary.captured}`,
        `empty (retry):  ${summary.empty}`,
        `skipped:        ${summary.skipped}`,
        `calls spent:    ${context.metered.callsSpent()}`,
      ].join("\n"),
    );
    if (summary.stoppedEarly !== undefined) {
      const remaining =
        summary.candidates -
        summary.alreadyStored -
        summary.captured -
        summary.empty -
        summary.skipped;
      log(
        `\nStopped early (${summary.stoppedEarly}) — ~${remaining} matches left. Re-run the same command to continue; nothing already stored is re-fetched.`,
      );
    }
  } finally {
    await context.close();
  }
}
