import { parseArgs } from "node:util";

import { type Bracket, bracketPairUp } from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
} from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { BudgetExhaustedError } from "../budget/callBudget";
import { MaxCallsReachedError } from "../corpus/meteredFetch";
import { createCorpusContext } from "../corpus/run";
import { corpusLabels, matches } from "../db/schema";

/**
 * ```
 * pnpm benchmarks:warm -- --account <steam32> [--max-calls N] [--dry-run]
 * ```
 *
 * Operator CLI — fills the `benchmarks` cache for every (hero, bracket) an
 * account's corpus needs, so `pnpm report:candidates` can sweep it with real
 * bracket comparisons instead of `bench: none`. Sequential, budgeted and
 * resumable, from the same context the corpus ingest runs on.
 *
 * A cached row counts as a hit only when the CURRENT mapper can read it: after
 * a query-shape change (SPEC-0009) the stored payloads parse to nothing, and
 * the report path degrades silently rather than re-fetching them — which is
 * why the rollout also purges the table (docs/RUNBOOK.md).
 */

/** Any age: this asks "is a usable row there", not "is it fresh". */
const ANY_AGE_MS = 100 * 365 * 24 * 60 * 60 * 1000;

interface BenchmarkTarget {
  heroId: number;
  bracket: Bracket;
}

const { values } = parseArgs({
  // `pnpm benchmarks:warm -- --account 1` forwards the separator down here.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    "max-calls": { type: "string" },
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

const steamAccountId = Number(values.account);
if (!Number.isInteger(steamAccountId) || steamAccountId <= 0) {
  fail(
    "Usage: pnpm benchmarks:warm -- --account <steam32> [--max-calls <n>] [--dry-run]",
  );
}

const maxCalls =
  values["max-calls"] === undefined ? undefined : Number(values["max-calls"]);
if (maxCalls !== undefined && (!Number.isInteger(maxCalls) || maxCalls <= 0)) {
  fail("--max-calls must be a positive integer");
}

const dryRun = values["dry-run"] === true;
const context = await createCorpusContext({ maxCalls, dryRun, log });

/** A row the mapper cannot read is not a cache hit, however recent it is. */
function isUsable(raw: unknown, target: BenchmarkTarget): boolean {
  try {
    return (
      mapStratzHeroBenchmark(raw, target.heroId, target.bracket) !== undefined
    );
  } catch {
    return false;
  }
}

try {
  const cohort = `account:${steamAccountId}`;
  const rows = await context.db
    .select({ raw: matches.raw })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, cohort));

  // The two keys a report asks for: the player's own bracket, and one pair up
  // for the §3 comparison lesson. Both are cached under the medal, so a hero
  // played across pairs needs a row per pair.
  const wanted = new Map<string, BenchmarkTarget>();
  let unreadable = 0;
  for (const row of rows) {
    try {
      const match = mapStratzMatch(row.raw);
      const player = match.players.find(
        (p) => p.steamAccountId === steamAccountId,
      );
      if (player === undefined || match.bracket === undefined) {
        unreadable += 1;
        continue;
      }
      for (const bracket of [match.bracket, bracketPairUp(match.bracket)]) {
        if (bracket === undefined) continue;
        wanted.set(`${player.heroId}:${bracket}`, {
          heroId: player.heroId,
          bracket,
        });
      }
    } catch {
      unreadable += 1;
    }
  }

  const missing: BenchmarkTarget[] = [];
  for (const target of wanted.values()) {
    const raw = await context.deps.cache.getBenchmark(
      target.heroId,
      target.bracket,
      ANY_AGE_MS,
    );
    if (raw !== undefined && isUsable(raw, target)) continue;
    missing.push(target);
  }

  log(
    `${rows.length} corpus matches in ${cohort}${unreadable > 0 ? ` (${unreadable} unusable)` : ""} → ` +
      `${wanted.size} (hero, bracket) benchmarks needed, ${wanted.size - missing.length} already cached.`,
  );
  if (dryRun) {
    log(`dry run — ${missing.length} calls would be made. None were.`);
  } else {
    log(
      `Fetching ${missing.length}, up to ${context.maxCalls} calls this run.\n`,
    );
    let fetched = 0;
    let skipped = 0;
    let stoppedEarly: string | undefined;
    for (const target of missing) {
      try {
        const raw = await context.deps.dotaClient.fetchHeroBenchmarkRaw(
          target.heroId,
          target.bracket,
        );
        await context.deps.cache.putBenchmark(
          target.heroId,
          target.bracket,
          raw,
        );
        fetched += 1;
        if (fetched % 25 === 0) {
          log(`… ${fetched} fetched, ${missing.length - fetched} to go`);
        }
      } catch (error) {
        // One bad hero must not end the run; a spent ceiling or budget must.
        if (error instanceof DotaClientError) {
          log(
            `skipped hero ${target.heroId} / ${target.bracket}: ${error.message}`,
          );
          skipped += 1;
          continue;
        }
        if (
          error instanceof MaxCallsReachedError ||
          error instanceof BudgetExhaustedError
        ) {
          log(error.message);
          stoppedEarly = error.name;
          break;
        }
        throw error;
      }
    }
    log(
      [
        "",
        `needed:      ${wanted.size}`,
        `fetched now: ${fetched}`,
        `skipped:     ${skipped}`,
        `calls spent: ${context.metered.callsSpent()}`,
      ].join("\n"),
    );
    if (stoppedEarly !== undefined) {
      log(
        `\nStopped early (${stoppedEarly}) — re-run the same command to continue; nothing already stored is re-fetched.`,
      );
    }
  }
} finally {
  await context.close();
}
