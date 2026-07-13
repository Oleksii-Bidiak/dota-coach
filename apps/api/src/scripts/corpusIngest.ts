import { parseArgs } from "node:util";

import { ingestAccountCohort } from "../corpus/ingest";
import { createCorpusContext } from "../corpus/run";

/**
 * `pnpm corpus:ingest -- --account <steam32> [--max-calls N] [--dry-run]`
 *
 * Operator CLI (SPEC-0004) — never an endpoint. Sequential, budgeted,
 * resumable: matches are immutable, so re-running continues where the last run
 * stopped and already-collected games cost nothing.
 *
 * `--public` / `--high-mmr` are P1 (ADR-0008) and rejected until their id
 * discovery is live-verified.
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
  },
});

const log = (message: string): void => {
  console.log(message);
};

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

if (values.public === true || values["high-mmr"] === true) {
  fail(
    "Cohorts --public and --high-mmr are P1 (ADR-0008): their id-discovery endpoints must be live-verified first. Only --account is implemented.",
  );
}

const steamAccountId = Number(values.account);
if (!Number.isInteger(steamAccountId) || steamAccountId <= 0) {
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

log(
  `Ingesting account ${steamAccountId} — up to ${context.maxCalls} STRATZ calls this run${dryRun ? " (dry run: 0 calls)" : ""}.`,
);

try {
  const summary = await ingestAccountCohort(context.deps, {
    steamAccountId,
    dryRun,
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
