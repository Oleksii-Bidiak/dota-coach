/**
 * Live verification of the STRATZ queries in src/stratz/queries.ts.
 *
 * Usage: pnpm --filter @dotacoach/dota-client verify:live
 * Optional: STRATZ_VERIFY_ACCOUNT=<steam32> to probe a specific account.
 *
 * Runs every production query against the real API using the token from the
 * repo-root `.env.local` / `.env` and prints ONE compact line per query —
 * raw payloads are never printed (they belong in the Postgres cache, not in
 * a terminal or an AI context). After a green run, flip the "live-verified"
 * rows in `.claude/skills/stratz-graphql/references/query-patterns.md`.
 *
 * Quota cost: ≤5 calls per run. Measured limits (2026-07-28, from live response
 * headers): 15 000/day, 1 500/hour, 150/minute, 8/second.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import {
  createStratzClient,
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzMatchFacts,
} from "../src/index";
import type { Bracket, MatchSummary } from "@dotacoach/core";

// loadEnvFile never overrides already-set vars: real env wins, first file wins.
for (const candidate of [
  ".env.local",
  ".env",
  "../../.env.local",
  "../../.env",
]) {
  const path = resolve(process.cwd(), candidate);
  if (existsSync(path)) process.loadEnvFile(path);
}

const token = process.env["STRATZ_API_TOKEN"];
if (token === undefined || token === "") {
  console.error("FAIL: STRATZ_API_TOKEN not found in env / .env.local / .env");
  process.exit(1);
}

/**
 * Public probe accounts — the dota-analytics probe account first (verified
 * public 2026-06-18), well-known public pro accounts as fallbacks. No
 * personal data involved; we only need *some* account with parsed ranked
 * matches to exercise the query shapes.
 */
const PROBE_ACCOUNTS = process.env["STRATZ_VERIFY_ACCOUNT"]
  ? [Number(process.env["STRATZ_VERIFY_ACCOUNT"])]
  : [70388657, 86745912, 105248644];

const client = createStratzClient({ stratzApiToken: token });

let failed = false;
async function step(name: string, run: () => Promise<string>): Promise<void> {
  try {
    console.log(`PASS ${name}: ${await run()}`);
  } catch (error) {
    failed = true;
    let message = error instanceof Error ? error.message : String(error);
    // The vendor diagnostic lives in `detail` — essential here, log-only in prod.
    if (error instanceof DotaClientError && error.detail !== undefined) {
      message += ` — ${error.detail}`;
    }
    console.error(`FAIL ${name}: ${message}`);
  }
}

let matches: MatchSummary[] = [];
let probeAccount: number | undefined;
await step("recent ranked matches", async () => {
  let lastError: unknown;
  for (const account of PROBE_ACCOUNTS) {
    try {
      matches = await client.fetchRecentRankedMatches(account, 5);
      if (matches.length > 0) {
        probeAccount = account;
        const first = matches[0]!;
        return `account ${account}: ${matches.length} rows; latest hero ${first.heroId} ${first.won ? "WIN" : "LOSS"} ${Math.round(first.durationSeconds / 60)}min`;
      }
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError !== undefined) throw lastError;
  throw new Error("query shape OK but no probe account returned rows");
});

await step("match history page + facts mapping", async () => {
  if (probeAccount === undefined)
    throw new Error("skipped: no account from step 1");
  const rows = await client.fetchPlayerMatchHistoryRaw(probeAccount, {
    take: 100,
    skip: 0,
  });
  if (rows.length === 0) return "0 rows (shape OK)";
  const facts = rows.map((row) => mapStratzMatchFacts(row));
  const has = (predicate: (f: (typeof facts)[number]) => boolean) =>
    `${facts.filter(predicate).length}/${facts.length}`;
  return (
    `${facts.length} rows; role ${has((f) => f.role !== undefined)}, ` +
    `gpm ${has((f) => f.goldPerMinute !== undefined)}, ` +
    `lobbyRank ${has((f) => f.lobbyAverageRank !== undefined)}, ` +
    `party-known ${has((f) => f.inParty !== undefined)}, ` +
    `imp ${has((f) => f.imp !== undefined)}`
  );
});

let bracket: Bracket | undefined;
let heroId: number | undefined;
await step("match payload + mapping", async () => {
  const matchId = matches[0]?.matchId;
  if (matchId === undefined)
    throw new Error("skipped: no match id from step 1");
  const raw = await client.fetchMatchRaw(matchId);
  const match = mapStratzMatch(raw);
  bracket = match.bracket;
  heroId = match.players[0]?.heroId;
  const counted = (predicate: (p: (typeof match.players)[number]) => boolean) =>
    `${match.players.filter(predicate).length}/${match.players.length}`;
  return (
    `match ${matchId}: ranked=${String(match.isRanked)}, bracket=${match.bracket ?? "?"}, ` +
    `roles ${counted((p) => p.role !== undefined)}, ` +
    `cs@10 ${counted((p) => p.lastHitsAtTen !== undefined)}, ` +
    `deathTimes ${counted((p) => p.deathTimes !== undefined)}, ` +
    `obsWards ${counted((p) => p.observerWardsPlaced !== undefined)}, ` +
    `imp ${counted((p) => p.imp !== undefined)}`
  );
});

await step("hero benchmark", async () => {
  if (heroId === undefined) throw new Error("skipped: no hero from step 2");
  const target = bracket ?? "legend";
  const raw = await client.fetchHeroBenchmarkRaw(heroId, target);
  const mapped = mapStratzHeroBenchmark(raw, heroId, target);
  if (mapped === undefined) {
    return `response shape OK for hero ${heroId} @ ${target}, but no usable rows (report degrades — spec-allowed)`;
  }
  // Reports the SPEC-0009 shape (minute buckets + pool), not the pre-0009 one.
  // The old line read `mapped.metrics` / `mapped.sampleSize`, which that spec
  // deleted — and this file sat outside tsconfig's include, so the compiler
  // never said so and the repo's own re-verification path threw at runtime.
  return `hero ${heroId} @ ${target}: ${mapped.minutes.length} minute buckets, pool ${mapped.poolSize ?? "?"}, ${mapped.role ?? "pooled"}`;
});

process.exit(failed ? 1 : 0);
