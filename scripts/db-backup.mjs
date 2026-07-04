/**
 * Dumps the dev Postgres (docker compose service `postgres`) to
 * backups/dotacoach-<timestamp>.sql.gz.
 *
 * Usage: pnpm db:backup
 *
 * Note the honest scope: today the DB holds only the vendor cache, which is
 * re-fetchable from STRATZ — this backup is cheap insurance. It becomes
 * mandatory in v1b when user accounts/reports land (spec 0001). Production
 * uses managed Postgres with real PITR backups, not this script.
 */
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, statSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const outDir = new URL("../backups/", import.meta.url);
const outFile = fileURLToPath(new URL(`dotacoach-${timestamp}.sql.gz`, outDir));
mkdirSync(outDir, { recursive: true });

const dump = spawn(
  "docker",
  ["compose", "exec", "-T", "postgres", "pg_dump", "-U", "dotacoach", "dotacoach"],
  { stdio: ["ignore", "pipe", "inherit"] },
);

const exitCode = new Promise((resolve, reject) => {
  dump.once("error", reject); // e.g. docker binary not found
  dump.once("close", resolve);
});

function fail(reason) {
  try {
    unlinkSync(outFile);
  } catch {
    // nothing to clean up
  }
  console.error(`db:backup failed — ${reason}`);
  process.exit(1);
}

try {
  await pipeline(dump.stdout, createGzip(), createWriteStream(outFile));
  const code = await exitCode;
  if (code !== 0) fail(`pg_dump exited with ${code}. Is the container up? (docker compose up -d)`);
} catch (error) {
  fail(`${error instanceof Error ? error.message : error}. Is Docker running?`);
}

const { size } = statSync(outFile);
if (size < 100) fail("dump was empty, removed the file.");
console.log(`backup written: backups/dotacoach-${timestamp}.sql.gz (${(size / 1024).toFixed(1)} KiB)`);
