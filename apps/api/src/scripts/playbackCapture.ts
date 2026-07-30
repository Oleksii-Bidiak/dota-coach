import { parseArgs } from "node:util";

import { HIGH_MMR_COHORT } from "../corpus/highMmrIngest";
import { accountCohort } from "../corpus/ingest";
import { capturePlayback } from "../corpus/playbackCapture";
import { createPostgresPlaybackStore } from "../corpus/postgresPlaybackStore";
import { createCorpusContext } from "../corpus/run";

/**
 * ```
 * pnpm playback:capture -- --account <steam32> [--max-calls N] [--dry-run]
 * pnpm playback:capture -- --high-mmr        [--max-calls N] [--dry-run]
 * ```
 *
 * Operator CLI (SPEC-0026) — never an endpoint. Run WEEKLY, after
 * `corpus:ingest`: candidates come from the corpus, and playback is
 * perishable (~2-month vendor window, ADR-0013) — a missed fortnight is
 * recoverable, a missed quarter is not. Sequential, budgeted, resumable;
 * empty responses are retried on the next run until the match ages out.
 */
const { values } = parseArgs({
  // Same `--` forwarding note as corpus:ingest.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    "high-mmr": { type: "boolean" },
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
if ((values.account !== undefined) === isHighMmr) {
  fail("Pick exactly one cohort: --account <steam32> | --high-mmr");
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
