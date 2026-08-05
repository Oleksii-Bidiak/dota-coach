import { parseArgs } from "node:util";

import { accountCohort } from "../corpus/ingest";
import {
  planReplayAcquisition,
  replayAcquisitionCohorts,
  type ReplayAcquisitionPlan,
} from "../corpus/replayAcquire";
import { createPostgresReplayStore } from "../corpus/postgresReplayStore";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";
import { createPostgresEntitlementStore } from "../entitlements/postgresEntitlementStore";

/**
 * ```
 * pnpm replay:acquire -- --entitled --dry-run
 * pnpm replay:acquire -- --account <steam32> --dry-run
 * ```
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

const isEntitledRun = values.entitled === true;
const modes = [values.account !== undefined, isEntitledRun].filter(
  Boolean,
).length;
if (modes !== 1) {
  fail("Pick exactly one mode: --account <steam32> | --entitled");
}

const steamAccountId = Number(values.account);
if (
  values.account !== undefined &&
  (!Number.isInteger(steamAccountId) || steamAccountId <= 0)
) {
  fail("Usage: pnpm replay:acquire -- --account <steam32> [--dry-run]");
}

if (values["dry-run"] !== true) {
  // Refusing beats pretending. The acquisition loop (request → download →
  // parse → delete) is the next step of SPEC-0037; shipping a command that
  // silently did nothing without --dry-run would be worse than one that says
  // what it cannot do yet.
  fail(
    "Only --dry-run is implemented so far (SPEC-0037 §A, first acceptance " +
      "criterion). The acquisition loop lands next; re-run with --dry-run to " +
      "see the plan.",
  );
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — candidates come from the corpus tables");
}

const db = createDb(env.DATABASE_URL!);
try {
  const cohorts = isEntitledRun
    ? replayAcquisitionCohorts(
        await createPostgresEntitlementStore(db).list(),
        Date.now(),
      )
    : [accountCohort(steamAccountId)];

  const plan = await planReplayAcquisition(
    { replays: createPostgresReplayStore(db) },
    { cohorts },
  );
  print(plan);
} finally {
  await db.$client.end();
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
