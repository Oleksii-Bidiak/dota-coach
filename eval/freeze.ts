/**
 * eval/freeze.ts — freeze a real match into the golden set (eval/cases/).
 *
 * Fetches the raw STRATZ match payload (+ the matching hero benchmark) ONCE
 * and writes it under eval/cases/data/. Frozen payloads are never re-fetched
 * or deleted — comparability across eval runs depends on them (cases README).
 *
 * Vendor cost: at most 2 STRATZ calls per new case (match + benchmark);
 * existing files are never re-fetched. Manual script — runs outside the api's
 * daily budget counter, so don't loop it over dozens of matches blindly.
 *
 * Usage: pnpm --filter @dotacoach/eval freeze -- --match 8879735392 --account 1088267496 [--note "..."]
 * Then fill in the expectations in eval/cases/{matchId}.md.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bracketPairUp } from "@dotacoach/core";
import { createStratzClient, mapStratzMatch } from "@dotacoach/dota-client";

import { loadEnvFiles } from "../apps/api/src/env";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(CASES_DIR, "data");

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  loadEnvFiles(join(HERE, ".."));
  const matchId = Number(arg("match"));
  const steamAccountId = Number(arg("account"));
  if (!Number.isInteger(matchId) || !Number.isInteger(steamAccountId)) {
    console.error(
      "Usage: pnpm --filter @dotacoach/eval freeze -- --match <matchId> --account <steamAccountId> [--note <text>]",
    );
    process.exit(1);
  }
  const token = process.env.STRATZ_API_TOKEN;
  if (token === undefined || token === "") {
    console.error("STRATZ_API_TOKEN is not set (.env.local)");
    process.exit(1);
  }
  const client = createStratzClient({ stratzApiToken: token });

  // Match payload — frozen once, forever.
  const matchFile = join(DATA_DIR, `${matchId}.json`);
  let raw: unknown;
  if (existsSync(matchFile)) {
    console.log(`match ${matchId}: already frozen, not re-fetching`);
    raw = JSON.parse(readFileSync(matchFile, "utf8"));
  } else {
    raw = await client.fetchMatchRaw(matchId);
    writeFileSync(matchFile, JSON.stringify(raw, null, 2));
    console.log(`froze ${matchFile}`);
  }

  // Matching benchmark — the deterministic layer degrades without it, so a
  // frozen case should carry the comparison context it was judged with.
  const match = mapStratzMatch(raw);
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined) {
    console.error(`account ${steamAccountId} not found in match ${matchId}`);
    process.exit(1);
  }
  const benchmarkFile = join(DATA_DIR, `${matchId}.benchmark.json`);
  if (match.bracket === undefined) {
    console.warn("no bracket on this lobby — benchmark skipped");
  } else if (existsSync(benchmarkFile)) {
    console.log(`benchmark: already frozen, not re-fetching`);
  } else {
    const benchmarkRaw = await client.fetchHeroBenchmarkRaw(
      player.heroId,
      match.bracket,
    );
    writeFileSync(benchmarkFile, JSON.stringify(benchmarkRaw, null, 2));
    console.log(
      `froze ${benchmarkFile} (hero ${player.heroId}, ${match.bracket})`,
    );
  }

  // One pair up for the §3 comparison lesson (SPEC-0005) — same freeze
  // discipline; absent file = source silent, top pair = nothing to fetch.
  const higherBracket =
    match.bracket === undefined ? undefined : bracketPairUp(match.bracket);
  const higherFile = join(DATA_DIR, `${matchId}.benchmark-higher.json`);
  if (higherBracket === undefined) {
    console.log("top pair (or no bracket) — higher benchmark skipped");
  } else if (existsSync(higherFile)) {
    console.log(`higher benchmark: already frozen, not re-fetching`);
  } else {
    const higherRaw = await client.fetchHeroBenchmarkRaw(
      player.heroId,
      higherBracket,
    );
    writeFileSync(higherFile, JSON.stringify(higherRaw, null, 2));
    console.log(
      `froze ${higherFile} (hero ${player.heroId}, ${higherBracket})`,
    );
  }

  // Case descriptor + expectations skeleton (never overwritten).
  const caseFile = join(CASES_DIR, `${matchId}.case.json`);
  if (!existsSync(caseFile)) {
    writeFileSync(
      caseFile,
      `${JSON.stringify(
        {
          matchId,
          steamAccountId,
          note: arg("note") ?? "",
          knownIssues: [],
        },
        null,
        2,
      )}\n`,
    );
    console.log(`wrote ${caseFile} — add knownIssues after reviewing the game`);
  }
  const mdFile = join(CASES_DIR, `${matchId}.md`);
  if (!existsSync(mdFile)) {
    writeFileSync(
      mdFile,
      `# Case ${matchId}\n\n- **Captured:** ${new Date().toISOString().slice(0, 10)}\n- **Player:** steamAccountId ${steamAccountId}, hero ${player.heroId}\n\n## Why this case exists\n\n(fill in — the player's own story is a hypothesis to check, not ground truth)\n\n## What a good report must do\n\n1. ...\n`,
    );
    console.log(`wrote ${mdFile} — fill in the expectations`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
