/**
 * eval/capturePlayback.ts — rescue the perishable half of the golden set.
 *
 * `playbackData` is the only tier-3 data we have (positions over time), and it
 * is PERISHABLE: measured 2026-07-28, coverage is ~75% across the twelve eval
 * cases and 0% for anything older than roughly two months. Those nine cases
 * will age out. Everything else in a frozen case is durable — `stats.*` is
 * served for matches back to 2021 — so this script exists for exactly the part
 * that disappears if nobody fetches it today.
 *
 * It ADDS `eval/cases/data/{matchId}.playback.json` and touches nothing that
 * already exists. That matters for the README rule "Never delete or re-fetch":
 * the rule protects comparability of frozen payloads, and a new file alongside
 * them changes no existing report. Re-running skips whatever is already
 * captured, the same discipline as freeze.ts.
 *
 * Usage: pnpm --filter @dotacoach/eval capture:playback [-- --match <id>]
 *        (no --match = every case that has none yet)
 *
 * Vendor cost: 1 call per case. Manual script, outside the api's daily budget
 * counter — the same caveat freeze.ts carries.
 */
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { PLAYBACK_QUERY } from "@dotacoach/dota-client";

import { loadEnvFiles } from "../apps/api/src/env";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(CASES_DIR, "data");

const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
const THROTTLE_MS = 1500;

// The query and its stream-selection rationale live in
// `packages/dota-client/src/stratz/queries.ts` since SPEC-0026: the weekly
// capture CLI sends the same shape, and two copies would drift.

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

function frozenCaseIds(): string[] {
  return readdirSync(CASES_DIR)
    .filter((file) => file.endsWith(".case.json"))
    .map((file) => file.replace(".case.json", ""));
}

loadEnvFiles(join(HERE, ".."));
const token = process.env["STRATZ_API_TOKEN"];
if (token === undefined || token === "") {
  console.error("FAIL: STRATZ_API_TOKEN not found");
  process.exit(1);
}

const only = arg("match");
const ids = only === undefined ? frozenCaseIds() : [only];

let captured = 0;
let empty = 0;
let skipped = 0;
let calls = 0;

for (const [index, matchId] of ids.entries()) {
  const file = join(DATA_DIR, `${matchId}.playback.json`);
  if (existsSync(file)) {
    console.log(`  ${matchId}: already captured, skipping`);
    skipped += 1;
    continue;
  }

  if (calls > 0) await new Promise((r) => setTimeout(r, THROTTLE_MS));
  calls += 1;

  const response = await fetch(STRATZ_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "STRATZ_API",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      query: PLAYBACK_QUERY,
      variables: { matchId: Number(matchId) },
    }),
  });

  const text = await response.text();
  if (!response.ok) {
    console.log(`  ${matchId}: HTTP ${response.status} — not captured`);
    continue;
  }

  const body = JSON.parse(text) as {
    data?: { match?: { players?: { playbackData?: unknown }[] } | null };
    errors?: { message: string }[];
  };
  if (body.errors !== undefined && body.errors.length > 0) {
    console.log(
      `  ${matchId}: ${body.errors[0]?.message ?? "error"} — not captured`,
    );
    continue;
  }

  const players = body.data?.match?.players ?? [];
  const populated = players.filter((p) => p.playbackData != null).length;

  if (populated === 0) {
    // Past the retention window. Written nowhere: an empty file would look like
    // a capture and stop a future re-run from trying if coverage ever returns.
    console.log(
      `  ${matchId}: playbackData empty (past the window) — nothing to capture`,
    );
    empty += 1;
    continue;
  }

  // Compact, unlike the other frozen payloads. Those are 28 KB and indented so
  // a human can read one; these are ~2 MB of position samples that nobody will
  // ever read by eye, and indenting them costs 2.7× the bytes in git for zero
  // benefit.
  writeFileSync(file, JSON.stringify(body.data?.match));
  const kb = Math.round(text.length / 1024);
  console.log(
    `  ${matchId}: captured ${populated}/${players.length} players, ${kb} KB`,
  );
  captured += 1;
  void index;
}

console.log(
  `\ncaptured ${captured}, empty ${empty}, already had ${skipped} — ${calls} STRATZ calls`,
);
if (empty > 0) {
  console.log(
    "Empty cases are past STRATZ's ~2-month playback window and cannot be recovered.",
  );
}
