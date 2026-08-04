import { parseArgs } from "node:util";

import { ingestHighMmrCohort } from "../corpus/highMmrIngest";
import { ingestAccountCohort } from "../corpus/ingest";
import { ingestPublicCohort } from "../corpus/publicIngest";
import { createCorpusContext } from "../corpus/run";

/**
 * ```
 * pnpm corpus:ingest -- --account <steam32> [--max-calls N] [--dry-run]
 * pnpm corpus:ingest -- --public --count <N> [--max-calls N] [--dry-run]
 * pnpm corpus:ingest -- --high-mmr --count <N> [--max-calls N] [--dry-run]
 * ```
 *
 * Operator CLI (SPEC-0004) — never an endpoint. Sequential, budgeted,
 * resumable: matches are immutable, so re-running continues where the last run
 * stopped and already-collected games cost nothing.
 *
 * `--public` spreads across bracket pairs (a one-bracket corpus would bias
 * every threshold tuned on it); `--high-mmr` reads the strongest band the
 * public feed exposes. Ids come from OpenDota, payloads from STRATZ.
 */
const { values } = parseArgs({
  // `pnpm corpus:ingest -- --account 1` forwards the `--` separator down to the
  // script; node's parseArgs would treat it as a terminator and see no flags at
  // all. It carries no meaning for us, so drop it — both call forms then work.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    public: { type: "boolean" },
    "high-mmr": { type: "boolean" },
    count: { type: "string" },
    "max-calls": { type: "string" },
    "dry-run": { type: "boolean" },
    full: { type: "boolean" },
  },
});

const log = (message: string): void => {
  console.log(message);
};

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const isPublic = values.public === true;
const isHighMmr = values["high-mmr"] === true;
const modes = [values.account !== undefined, isPublic, isHighMmr].filter(
  Boolean,
).length;
if (modes !== 1) {
  fail(
    "Pick exactly one cohort: --account <steam32> | --public --count <n> | --high-mmr --count <n>",
  );
}

const count = values.count === undefined ? undefined : Number(values.count);
if (isPublic || isHighMmr) {
  if (count === undefined || !Number.isInteger(count) || count <= 0) {
    fail("--count <n> is required for --public and --high-mmr");
  }
}

const steamAccountId = Number(values.account);
if (
  values.account !== undefined &&
  (!Number.isInteger(steamAccountId) || steamAccountId <= 0)
) {
  fail(
    "Usage: pnpm corpus:ingest -- --account <steam32> [--max-calls <n>] [--dry-run]",
  );
}

const maxCalls =
  values["max-calls"] === undefined ? undefined : Number(values["max-calls"]);
if (maxCalls !== undefined && (!Number.isInteger(maxCalls) || maxCalls <= 0)) {
  fail("--max-calls must be a positive integer");
}

const dryRun = values["dry-run"] === true;
const context = await createCorpusContext({ maxCalls, dryRun, log });

const target = isPublic
  ? `public matches across bracket pairs (${count} wanted)`
  : isHighMmr
    ? `high-MMR matches (${count} wanted)`
    : `account ${steamAccountId}`;
log(
  `Ingesting ${target} — up to ${context.maxCalls} STRATZ calls this run${dryRun ? " (dry run: 0 calls)" : ""}.`,
);

try {
  const summary = isPublic
    ? await ingestPublicCohort(context.deps, { count: count!, dryRun })
    : isHighMmr
      ? await ingestHighMmrCohort(context.deps, { count: count!, dryRun })
      : await ingestAccountCohort(context.deps, {
          steamAccountId,
          dryRun,
          full: values.full === true,
        });
  log(
    [
      "",
      `cohort:         ${summary.cohort}`,
      `known games:    ${summary.discovered}`,
      `already cached: ${summary.alreadyCached}`,
      `fetched now:    ${summary.fetched}`,
      `skipped:        ${summary.skipped}`,
      `calls spent:    ${context.metered.callsSpent()}`,
    ].join("\n"),
  );
  if (summary.stoppedEarly !== undefined) {
    const remaining =
      summary.discovered -
      summary.alreadyCached -
      summary.fetched -
      summary.skipped;
    log(
      `\nStopped early (${summary.stoppedEarly}) — ~${remaining} games left. Re-run the same command to continue; nothing already stored is re-fetched.`,
    );
  }
} finally {
  await context.close();
}
