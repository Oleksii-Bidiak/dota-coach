import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createGzip } from "node:zlib";

import { BACKUP_KEEP, pruneBackups } from "../corpus/backupRetention";
import { formatBytes } from "../corpus/dataBudget";

/**
 * Dumps the dev Postgres (docker compose service `postgres`) to
 * `backups/dotacoach-<timestamp>.sql.gz`, then prunes to the most recent
 * `BACKUP_KEEP` dumps (SPEC-0037 ⚠ Q4).
 *
 * Usage: `pnpm db:backup`
 *
 * Production uses managed Postgres with real PITR backups, not this script.
 * This is the operator's insurance before a risky local operation — the RUNBOOK
 * asks for one before the first real erasure.
 *
 * Moved out of `scripts/db-backup.mjs` when Q4's retention policy landed: the
 * policy has to be pinned by a test, and a bare `.mjs` at the repo root belongs
 * to no package and is therefore reachable by no test runner here.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const backupsDir = join(repoRoot, "backups");
const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const outName = `dotacoach-${timestamp}.sql.gz`;
const outFile = join(backupsDir, outName);

/** A dump this small is a failed one — an empty file is worse than no file. */
const MIN_PLAUSIBLE_DUMP_BYTES = 100;

await mkdir(backupsDir, { recursive: true });

const dump = spawn(
  "docker",
  [
    "compose",
    "exec",
    "-T",
    "postgres",
    "pg_dump",
    "-U",
    "dotacoach",
    "dotacoach",
  ],
  { cwd: repoRoot, stdio: ["ignore", "pipe", "inherit"] },
);

const dumpExit = new Promise<number>((resolve, reject) => {
  dump.once("error", reject); // e.g. docker binary not found
  dump.once("close", (code) => resolve(code ?? 0));
});

async function fail(reason: string): Promise<never> {
  await rm(outFile, { force: true });
  console.error(`db:backup failed — ${reason}`);
  process.exit(1);
}

try {
  await pipeline(dump.stdout, createGzip(), createWriteStream(outFile));
  const code = await dumpExit;
  if (code !== 0) {
    await fail(
      `pg_dump exited with ${code}. Is the container up? (docker compose up -d)`,
    );
  }
} catch (error) {
  await fail(
    `${error instanceof Error ? error.message : String(error)}. Is Docker running?`,
  );
}

const { size } = await stat(outFile);
if (size < MIN_PLAUSIBLE_DUMP_BYTES) {
  await fail("dump was empty, removed the file.");
}
console.log(`backup written: backups/${outName} (${formatBytes(size)})`);

// After the dump, never before: a prune that ran first could delete the only
// good backup and then fail to write its replacement.
const pruned = await pruneBackups(backupsDir);
if (pruned.length === 0) {
  console.log(`kept ${BACKUP_KEEP} most recent dumps, nothing to prune`);
} else {
  const freed = pruned.reduce((sum, entry) => sum + entry.bytes, 0);
  console.log(
    `pruned ${pruned.length} older dump(s), freed ${formatBytes(freed)}:`,
  );
  for (const entry of pruned) {
    console.log(`  ${entry.name} (${formatBytes(entry.bytes)})`);
  }
}
