/**
 * eval/topUpFrozen.ts — SPEC-0022 §E: widen the frozen golden-set payloads.
 *
 * Usage:
 *   pnpm --filter @dotacoach/eval topup:v2 -- --dry-run   # 0 calls, says what is missing
 *   pnpm --filter @dotacoach/eval topup:v2                # 1 call per case still on v1
 *
 * The cases README forbids deleting or re-fetching a frozen payload, and this
 * does neither: it ADDS the keys v2 introduced and refuses to change one that
 * is already there. The rule stands untouched — the same reading the README
 * itself applied when playback was captured alongside.
 *
 * A conflict stops that case and names the path. It does not stop the others:
 * one vendor inconsistency should be visible, not contagious.
 *
 * Vendor cost: at most one call per case, twelve in total, and none for a case
 * already carrying `gameVersionId`. Runs outside the api's budget counter like
 * the rest of the eval tooling — which is why it is capped by the number of
 * frozen cases and cannot loop.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { MATCH_FOR_REPORT_QUERY } from "@dotacoach/dota-client";

import { loadEnvFiles } from "../apps/api/src/env";
import { addedPaths, FrozenConflictError, mergeFrozen } from "./mergeFrozen";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(HERE, "cases", "data");
const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
const V2_MARKER = "gameVersionId";

const dryRun = process.argv.includes("--dry-run");

// From the repo root, not this script's cwd — the same call every other eval
// script makes, and the reason is that `.env.local` lives one level up.
loadEnvFiles(join(HERE, ".."));
const token = process.env["STRATZ_API_TOKEN"];
if (!dryRun && (token === undefined || token === "")) {
  console.error("STRATZ_API_TOKEN is not set — run with --dry-run to survey");
  process.exit(1);
}

/** Frozen match payloads: `{matchId}.json`, never the benchmark or playback ones. */
const frozen = readdirSync(DATA_DIR)
  .filter((file) => /^\d+\.json$/.test(file))
  .map((file) => ({
    matchId: Number(file.replace(".json", "")),
    path: join(DATA_DIR, file),
  }));

async function fetchV2(matchId: number): Promise<Record<string, unknown>> {
  const response = await fetch(STRATZ_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token ?? ""}`,
      "user-agent": "STRATZ_API",
    },
    body: JSON.stringify({
      query: MATCH_FOR_REPORT_QUERY,
      variables: { matchId },
    }),
  });
  const text = await response.text();
  let body: { data?: { match?: unknown }; errors?: { message: string }[] };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    throw new Error(
      `HTTP ${response.status}, non-JSON: ${text.slice(0, 100).replace(/\s+/g, " ")}`,
    );
  }
  if (body.errors !== undefined && body.errors.length > 0) {
    throw new Error(body.errors.map((e) => e.message).join("; "));
  }
  const match = body.data?.match;
  if (match === null || match === undefined) {
    throw new Error("vendor returned no match");
  }
  return match as Record<string, unknown>;
}

let merged = 0;
let skipped = 0;
let failed = 0;

for (const { matchId, path } of frozen) {
  const current = JSON.parse(readFileSync(path, "utf8")) as Record<
    string,
    unknown
  >;
  // The frozen files are stored as the match object itself, not the envelope.
  if (current[V2_MARKER] !== undefined) {
    skipped += 1;
    continue;
  }
  if (dryRun) {
    console.log(`${matchId}: on v1, would fetch`);
    merged += 1;
    continue;
  }

  try {
    const fetched = await fetchV2(matchId);
    const added = addedPaths(current, fetched);
    const next = mergeFrozen(current, fetched);
    // Indented: unlike the playback captures, these are read by eye when a
    // case is being argued about.
    writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`);
    merged += 1;
    console.log(`${matchId}: merged, +${added.length} paths`);
    for (const p of added.slice(0, 6)) console.log(`    ${p}`);
    if (added.length > 6) console.log(`    …and ${added.length - 6} more`);
  } catch (error) {
    failed += 1;
    if (error instanceof FrozenConflictError) {
      console.error(`${matchId}: REFUSED — ${error.message}`);
    } else {
      console.error(`${matchId}: ${(error as Error).message}`);
    }
  }
}

console.log(
  `\n${merged} ${dryRun ? "would be merged" : "merged"} · ${skipped} already v2 · ${failed} failed`,
);
if (failed > 0) process.exit(1);
