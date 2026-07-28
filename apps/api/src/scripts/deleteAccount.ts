import { parseArgs } from "node:util";

import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";
import { deleteAccount, RETAINED_TABLES } from "../services/accountDeletion";

/**
 * ```
 * pnpm gdpr:delete -- --account <steam32>                     # dry run
 * pnpm gdpr:delete -- --account <steam32> --confirm <steam32> # erases
 * ```
 *
 * Operator CLI for the right to erasure (SPEC-0010). Not an endpoint, and not
 * because endpoints are hard: ADR-0009 requires a VERIFIED identity before
 * anything irreversible, and a session today proves only that someone typed an
 * account id. Self-service opens with Steam OpenID.
 *
 * A dry run is the default and the account id must be typed twice to erase.
 * Both exist because this is the one command in the repo whose mistakes cannot
 * be undone.
 */
const { values } = parseArgs({
  // `pnpm gdpr:delete -- --account 1` forwards the separator down here.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    confirm: { type: "string" },
  },
});

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const steamAccountId = Number(values.account);
if (!Number.isInteger(steamAccountId) || steamAccountId <= 0) {
  fail(
    "Usage: pnpm gdpr:delete -- --account <steam32> [--confirm <steam32>]\n" +
      "Without --confirm this is a dry run and deletes nothing.",
  );
}

const dryRun = values.confirm === undefined;
if (!dryRun && Number(values.confirm) !== steamAccountId) {
  fail(
    `--confirm ${values.confirm} does not match --account ${steamAccountId}. Nothing was deleted.`,
  );
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  // No in-memory fallback on purpose: a deletion tool that silently does
  // nothing is worse than one that refuses to start.
  fail("DATABASE_URL is not set — refusing to run an erasure against nothing");
}

const db = createDb(env.DATABASE_URL!);
try {
  const report = await deleteAccount(db, steamAccountId, { dryRun });
  const label = dryRun ? "would delete" : "deleted";
  console.log(
    [
      `account ${steamAccountId} — ${dryRun ? "DRY RUN, nothing was written" : "ERASED"}`,
      "",
      // Printed from the counts themselves, not zipped against DELETED_TABLES
      // by position — a report that silently pairs the wrong number with the
      // wrong table is exactly the kind of lie this command must not tell.
      ...Object.entries(report.deleted).map(
        ([table, rows]) => `  ${table.padEnd(24)} ${label} ${rows}`,
      ),
      "",
      `  kept: ${RETAINED_TABLES.join(", ")}`,
      "  (matches is a shared cache — each row is a public game holding nine",
      "   other players who did not ask to be deleted; see docs/PRIVACY.md)",
    ].join("\n"),
  );
  if (dryRun) {
    console.log(
      `\nRe-run with --confirm ${steamAccountId} to erase. This cannot be undone.`,
    );
  }
} finally {
  await db.$client.end();
}
