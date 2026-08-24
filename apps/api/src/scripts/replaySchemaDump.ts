import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { spawnGoParser } from "../corpus/goParserLauncher";

/**
 * ```
 * pnpm replay:schema-dump [-- --replay <file.dem.bz2>]
 * ```
 *
 * Regenerates `docs/generated/replay-schema.json` — the inventory of every
 * combat-log field and every entity property one replay carries. **0 vendor
 * calls, 0 transfer**: it reads a `.dem` already on disk.
 *
 * **Why this is generated and not written.** The question "does the replay
 * carry a field for X?" is asked every session, and until this file existed the
 * only thing to answer it with was a markdown table copied by hand out of one
 * census run — a snapshot with no way to tell a stale line from a current one.
 * A hand-written inventory of a machine-readable fact is how an invented field
 * survives: nothing contradicts it, and the doc that holds it looks like
 * evidence. The rule this artifact carries is in CLAUDE.md — a field that is
 * not in the dump does not exist, and the honest answer is «немає в дампі».
 *
 * It interprets nothing. Field names, how many entries carry each field, and
 * one sample value; no meanings. `docs/REPLAY-INVENTORY.md` is where a field
 * earns a meaning, and it must cite this file for the field's existence.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { replay: { type: "string" } },
});

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const replayDir = join(repoRoot, "data/replays");
const parserDir = join(repoRoot, "services/replay-parser");
const outPath = join(repoRoot, "docs/generated/replay-schema.json");

const onDisk = existsSync(replayDir)
  ? readdirSync(replayDir)
      .filter((name) => name.endsWith(".dem") || name.endsWith(".dem.bz2"))
      .sort()
  : [];

const chosen = values.replay ?? onDisk[0];
if (chosen === undefined) {
  // Named rather than swallowed: an empty `data/replays` is the normal state
  // between acquisition waves (replays die in under 57 days, ADR-0013), and a
  // dump that silently produced nothing would read as "no fields exist".
  console.error(
    `No .dem on disk in ${replayDir}.\n` +
      "Get one, then re-run:\n" +
      "  pnpm replay:acquire -- --account <steam32>   (vendor calls)\n" +
      "  or drop a replay downloaded by the Dota client into data/replays/",
  );
  process.exit(1);
}

const demPath = join(replayDir, chosen);
console.log(`censusing ${chosen} → docs/generated/replay-schema.json`);

// The launch mode (built binary vs `go run`) is decided by measurement in
// goParserLauncher.ts, once per process, shared with replayParse.ts's bulk
// acquisition loop — this script no longer has an opinion about it.
const child = spawnGoParser(parserDir, [demPath, "--census-json"]);

let stdout = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk: string) => {
  stdout += chunk;
});

// The shared launcher pipes stderr where this script used to inherit it
// (`stdio: ["ignore", "pipe", "inherit"]`). An unread pipe is bounded —
// roughly 64 KB — and a child blocks once it fills, so stderr must be
// DRAINED rather than left unread. This is prevention, not a measured
// deadlock: census mode prints only a container line to stderr today.
let stderr = "";
child.stderr.setEncoding("utf8");
child.stderr.on("data", (chunk: string) => {
  stderr += chunk;
});

child.on("close", (code) => {
  if (code !== 0) {
    console.error(`replay-parser exited ${code ?? "unknown"}`);
    if (stderr.trim() !== "") {
      console.error(stderr.trim());
    }
    process.exit(1);
  }
  // Parsed before writing so a truncated or non-JSON stdout fails here rather
  // than landing in the repo as a corrupt artifact that greps find nothing in.
  const parsed: unknown = JSON.parse(stdout);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
  console.log(`wrote ${outPath}`);
});
