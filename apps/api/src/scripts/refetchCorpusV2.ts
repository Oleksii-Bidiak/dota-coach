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
import { eq, sql } from "drizzle-orm";

import {
  BudgetExhaustedError,
  createBudgetedFetch,
  createPostgresCallBudget,
} from "../budget/callBudget";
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

/** Consecutive non-JSON answers before the run gives up and asks to be re-run. */
const MAX_CONSECUTIVE_FAILURES = 3;
/** Pause after a non-JSON answer — longer than the normal pace, on purpose. */
const BACKOFF_MS = 30_000;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    "dry-run": { type: "boolean" },
    "max-calls": { type: "string" },
    "throttle-ms": { type: "string" },
  },
});
const dryRun = args.values["dry-run"] === true;
/**
 * The v2 payload is 3x heavier than v1 and the vendor answers 503/504 — not
 * 429 — after a few hundred of them. That is their infrastructure struggling
 * rather than a rate limit we are breaking, so the lever that helps is a
 * gentler pace, not a smaller batch.
 */
const throttleMs = Number(args.values["throttle-ms"] ?? THROTTLE_MS);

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
const budget = createPostgresCallBudget(db, env.STRATZ_DAILY_CALL_BUDGET);

/**
 * The ADR-0006 exception, and it lives HERE rather than on the `VendorCache`
 * port on purpose.
 *
 * `putMatch` is `onConflictDoNothing` because a finished match is immutable and
 * first write wins — that invariant protects every production caller and must
 * keep doing so. This script is the one sanctioned overwrite in the product's
 * life (SPEC-0022), so it gets its own door, in the only file allowed through
 * it. A `replaceMatch` on the shared port would be an invitation to a second
 * caller who does not have a spec behind them.
 */
async function replaceMatch(matchId: number, raw: unknown): Promise<void> {
  const fetchedAt = new Date();
  await db
    .insert(matches)
    .values({ matchId, raw, fetchedAt })
    // `fetchedAt` too, and the first version forgot it: rows carried today's
    // payload while claiming they were fetched two weeks ago. A cache row that
    // lies about its own age is worse than a stale one, because everything
    // downstream reasons about staleness from that column.
    .onConflictDoUpdate({ target: matches.matchId, set: { raw, fetchedAt } });
}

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
  const minutes = Math.round((maxCalls * throttleMs) / 60000);
  console.log(`paced at ${throttleMs}ms — about ${minutes} min\n`);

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
    { maxCalls, throttleMs },
  );

  let written = 0;
  let failed = 0;
  let consecutiveFailures = 0;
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
      // A vendor under strain answers with an HTML error page, not JSON, and
      // `response.json()` throws on it. The first long run died that way at
      // call ~900 — with the work safe, because resume reads the data, but
      // still dead. A bulk job against a free API has to survive the vendor
      // having a bad minute.
      const text = await response.text();
      let body: {
        data?: { match?: unknown };
        errors?: { message: string }[];
      };
      try {
        body = JSON.parse(text) as typeof body;
      } catch {
        consecutiveFailures += 1;
        console.warn(
          `  match ${matchId}: HTTP ${response.status}, non-JSON response ` +
            `(${text.slice(0, 80).replace(/\s+/g, " ")}…)`,
        );
        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          console.error(
            `\nStopping: ${consecutiveFailures} non-JSON responses in a row. ` +
              `That is the vendor asking us to stop, not a bug to push through. ` +
              `Re-run later — progress is kept.`,
          );
          break;
        }
        // Back off before the next one rather than keeping the pace.
        await new Promise((resolve) => setTimeout(resolve, BACKOFF_MS));
        failed += 1;
        continue;
      }
      consecutiveFailures = 0;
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
      await replaceMatch(matchId, match);
      written += 1;

      // Verify PERSISTENCE on the very first row, not on the batch.
      //
      // The first version of this script called `cache.putMatch`, which is
      // `onConflictDoNothing` — "a finished match is immutable, first write
      // wins, ever" (ADR-0006). Every write was silently discarded and the run
      // reported 200 successes. The cost of finding that out afterwards was 200
      // calls; the cost of finding it out here is one.
      if (written === 1) {
        const [check] = await db
          .select({ raw: matches.raw })
          .from(matches)
          .where(eq(matches.matchId, matchId))
          .limit(1);
        const stored = check?.raw as Record<string, unknown> | undefined;
        if (stored?.[V2_MARKER] === undefined) {
          throw new Error(
            `Wrote match ${matchId} and read back a row without ${V2_MARKER}. ` +
              `The write is not landing — stopping after one call rather than ` +
              `spending the rest of the corpus on it.`,
          );
        }
        console.log("  first row verified in the database — continuing");
      }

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
} finally {
  await db.$client.end();
}
