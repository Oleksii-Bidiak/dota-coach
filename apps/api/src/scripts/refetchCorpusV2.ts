/**
 * SPEC-0022 §D — the one corpus refetch.
 *
 * Usage:
 *   pnpm refetch:v2 -- --dry-run          # counts only, 0 calls
 *   pnpm refetch:v2 -- --max-calls 200    # a bounded slice
 *   pnpm refetch:v2                       # the rest, up to the daily headroom
 *
 * ADR-0006 says a finished match is fetched once and never again. This is the
 * deliberate exception, and it is meant to happen exactly once: the query was
 * widened (SPEC-0022) and every cached row predates it.
 *
 * Three properties it must have, all of them borrowed from SPEC-0004's ingest
 * rather than reinvented:
 *
 *  - **Budgeted.** Every call goes through the daily budget, so `corpus:stats`
 *    stays truthful and the run cannot eat the interactive headroom.
 *  - **Sequential and paced.** A bulk job against a free API is a courtesy
 *    problem before it is a rate-limit problem.
 *  - **Resumable.** Killed halfway and restarted, it spends nothing on rows it
 *    already did. The marker is the data itself — a row carrying
 *    `gameVersionId` came from v2 — so there is no bookkeeping table to get out
 *    of step with reality.
 */
import { parseArgs } from "node:util";

import { MATCH_FOR_REPORT_QUERY } from "@dotacoach/dota-client";
import { sql } from "drizzle-orm";

import {
  BudgetExhaustedError,
  createBudgetedFetch,
  createPostgresCallBudget,
} from "../budget/callBudget";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import {
  BUDGET_SAFETY_FLOOR,
  DEFAULT_RUN_CALL_CAP,
  THROTTLE_MS,
} from "../corpus/run";
import {
  createMeteredFetch,
  MaxCallsReachedError,
} from "../corpus/meteredFetch";
import { createDb } from "../db";
import { matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";

/**
 * The field that says a row is v2. Chosen because it is a match-level scalar
 * that survives an unparsed match (100% fill, measured) — a marker that is
 * absent on half the corpus would make the resume logic re-fetch forever.
 */
const V2_MARKER = "gameVersionId";

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    "dry-run": { type: "boolean" },
    "max-calls": { type: "string" },
  },
});
const dryRun = args.values["dry-run"] === true;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the corpus lives in Postgres");
  process.exit(1);
}
if (!dryRun && (env.STRATZ_API_TOKEN ?? "") === "") {
  console.error("STRATZ_API_TOKEN is not set — nothing to refetch with");
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const budget = createPostgresCallBudget(db, env.STRATZ_DAILY_CALL_BUDGET);

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

try {
  // Every cached match, not one cohort: the query change orphans them all.
  const rows = await db
    .select({ matchId: matches.matchId, raw: matches.raw })
    .from(matches)
    .orderBy(sql`${matches.matchId}`);

  const pending = rows
    .filter((row) => {
      const raw = row.raw as Record<string, unknown> | null;
      return (
        raw === null || raw[V2_MARKER] === undefined || raw[V2_MARKER] === null
      );
    })
    .map((row) => row.matchId);

  console.log(
    `${rows.length} cached matches · ${rows.length - pending.length} already v2 · ` +
      `${pending.length} to refetch`,
  );

  const spentToday = await budget.used("stratz");
  const headroom =
    env.STRATZ_DAILY_CALL_BUDGET - spentToday - BUDGET_SAFETY_FLOOR;
  const requested = Number(args.values["max-calls"] ?? DEFAULT_RUN_CALL_CAP);
  const maxCalls = Math.min(requested, headroom, pending.length);

  console.log(
    `budget: ${spentToday}/${env.STRATZ_DAILY_CALL_BUDGET} spent today, ` +
      `${BUDGET_SAFETY_FLOOR} reserved for interactive use → this run may make ` +
      `${Math.max(0, maxCalls)} calls`,
  );
  const minutes = Math.round((maxCalls * THROTTLE_MS) / 60000);
  console.log(`paced at ${THROTTLE_MS}ms — about ${minutes} min\n`);

  if (dryRun) {
    console.log("--dry-run: nothing fetched, nothing written.");
    process.exit(0);
  }
  if (maxCalls <= 0) {
    console.error(
      "No headroom left today. Resume after midnight UTC — the run is " +
        "resumable, so nothing is lost.",
    );
    process.exit(1);
  }

  const metered = createMeteredFetch(
    createBudgetedFetch(fetch, budget, "stratz"),
    { maxCalls, throttleMs: THROTTLE_MS },
  );

  let written = 0;
  let failed = 0;
  try {
    for (const matchId of pending.slice(0, maxCalls)) {
      const response = await metered.fetch(STRATZ_GRAPHQL_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${env.STRATZ_API_TOKEN ?? ""}`,
          "user-agent": "STRATZ_API",
        },
        body: JSON.stringify({
          query: MATCH_FOR_REPORT_QUERY,
          variables: { matchId },
        }),
      });
      const body = (await response.json()) as {
        data?: { match?: unknown };
        errors?: { message: string }[];
      };
      if (body.errors !== undefined && body.errors.length > 0) {
        // One bad match must not end the run — but it must be visible, because
        // a silent skip looks exactly like a success in the final count.
        console.warn(
          `  match ${matchId}: ${body.errors.map((e) => e.message).join("; ")}`,
        );
        failed += 1;
        continue;
      }
      const match = body.data?.match;
      if (match === null || match === undefined) {
        console.warn(`  match ${matchId}: vendor returned no match`);
        failed += 1;
        continue;
      }
      // Replace, not merge: this is the ADR-0006 exception, and a half-old
      // half-new row would be worse than either.
      await cache.putMatch(matchId, match);
      written += 1;
      if (written % 50 === 0) {
        console.log(`  ${written}/${maxCalls} refetched`);
      }
    }
  } catch (error) {
    if (error instanceof MaxCallsReachedError) {
      console.log(`\n${error.message}`);
    } else if (error instanceof BudgetExhaustedError) {
      console.log(`\n${error.message}`);
    } else {
      throw error;
    }
  }

  const remaining = pending.length - written;
  console.log(
    `\nrefetched ${written} · failed ${failed} · ${remaining} still on v1 · ` +
      `calls spent ${metered.callsSpent()}`,
  );
  if (remaining > 0) {
    console.log("Re-run to continue — it resumes from the data, not a cursor.");
  }
  await sleep(0);
} finally {
  await db.$client.end();
}
