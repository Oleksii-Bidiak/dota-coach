/**
 * eval/freeze.ts — freeze a real match into the golden set (eval/cases/).
 *
 * Fetches the raw STRATZ match payload (+ the matching hero benchmark) ONCE
 * and writes it under eval/cases/data/. Frozen payloads are never re-fetched
 * or deleted — comparability across eval runs depends on them (cases README).
 *
 * The match payload is immutable and stays frozen forever. The two benchmark
 * payloads are bracket AGGREGATES, not the player's game: when the query shape
 * changes (SPEC-0009) the frozen ones stop being readable at all, and
 * `--refresh-benchmarks` re-fetches them in place. That moves the
 * comparability boundary — record the date in eval/cases/README.md.
 *
 * Vendor cost: at most 2 STRATZ calls per new case (match + benchmark);
 * existing files are never re-fetched. Manual script — runs outside the api's
 * daily budget counter, so don't loop it over dozens of matches blindly.
 *
 * `--from-cache` freezes from the Postgres corpus cache at 0 vendor calls.
 * The VALUES are identical by construction: `matches.raw` is exactly what
 * `fetchMatchRaw` returned (ADR-0006 stores the raw payload once, forever)
 * and `benchmarks.raw` is exactly `fetchHeroBenchmarkRaw`'s return. The
 * bytes may differ — jsonb preserves values, not key order or whitespace —
 * which is fine, because everything that reads a frozen file parses it.
 * A match or benchmark absent from the cache fails loudly; drop the flag to
 * pay the vendor calls instead.
 *
 * Usage: pnpm --filter @dotacoach/eval freeze -- --match 8879735392 --account 1088267496 [--note "..."] [--from-cache]
 *        pnpm --filter @dotacoach/eval freeze -- --all --refresh-benchmarks
 * Then fill in the expectations in eval/cases/{matchId}.md.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bracketPairUp, type Bracket } from "@dotacoach/core";
import { createStratzClient, mapStratzMatch } from "@dotacoach/dota-client";

import { createPostgresVendorCache } from "../apps/api/src/cache/postgresVendorCache";
import { createDb } from "../apps/api/src/db";
import { loadEnvFiles } from "../apps/api/src/env";

/**
 * What freezing actually consumes — satisfied by the real STRATZ client and by
 * the cache-backed reader, so `freezeCase` cannot tell them apart.
 */
interface FreezeSource {
  fetchMatchRaw(matchId: number): Promise<unknown>;
  fetchHeroBenchmarkRaw(heroId: number, bracket: Bracket): Promise<unknown>;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(CASES_DIR, "data");

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

/** Every already-frozen case, for `--all`. */
function frozenCases(): { matchId: number; steamAccountId: number }[] {
  return readdirSync(CASES_DIR)
    .filter((file) => file.endsWith(".case.json"))
    .map((file) => {
      const descriptor = JSON.parse(
        readFileSync(join(CASES_DIR, file), "utf8"),
      ) as { matchId: number; steamAccountId: number };
      return {
        matchId: descriptor.matchId,
        steamAccountId: descriptor.steamAccountId,
      };
    })
    .sort((a, b) => a.matchId - b.matchId);
}

async function freezeCase(
  client: FreezeSource,
  matchId: number,
  steamAccountId: number,
  refreshBenchmarks: boolean,
): Promise<void> {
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
    // Thrown, not process.exit(1): exit() skips main()'s finally, leaving
    // the --from-cache DB connection open (review finding, 2026-08-03).
    throw new Error(`account ${steamAccountId} not found in match ${matchId}`);
  }
  const benchmarkFile = join(DATA_DIR, `${matchId}.benchmark.json`);
  if (match.bracket === undefined) {
    console.warn("no bracket on this lobby — benchmark skipped");
  } else if (existsSync(benchmarkFile) && !refreshBenchmarks) {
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
  } else if (existsSync(higherFile) && !refreshBenchmarks) {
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

async function main(): Promise<void> {
  loadEnvFiles(join(HERE, ".."));
  const refreshBenchmarks = process.argv.includes("--refresh-benchmarks");
  const all = process.argv.includes("--all");
  const cases = all
    ? frozenCases()
    : [
        {
          matchId: Number(arg("match")),
          steamAccountId: Number(arg("account")),
        },
      ];
  if (
    cases.length === 0 ||
    cases.some(
      (c) =>
        !Number.isInteger(c.matchId) || !Number.isInteger(c.steamAccountId),
    )
  ) {
    console.error(
      "Usage: pnpm --filter @dotacoach/eval freeze -- --match <matchId> --account <steamAccountId> [--note <text>]\n" +
        "       pnpm --filter @dotacoach/eval freeze -- --all --refresh-benchmarks",
    );
    process.exit(1);
  }
  const fromCache = process.argv.includes("--from-cache");
  let source: FreezeSource;
  let cleanup = async (): Promise<void> => {};
  if (fromCache) {
    const databaseUrl = process.env.DATABASE_URL;
    if (databaseUrl === undefined || databaseUrl === "") {
      console.error("DATABASE_URL is not set — --from-cache reads Postgres");
      process.exit(1);
    }
    const db = createDb(databaseUrl);
    const cache = createPostgresVendorCache(db);
    // The freeze wants the stored row whatever its age — staleness is a
    // serving concern, and the README records the benchmark boundary anyway.
    const ANY_AGE_MS = 1000 * 60 * 60 * 24 * 365 * 100;
    source = {
      fetchMatchRaw: async (matchId) => {
        const raw = await cache.getMatch(matchId);
        if (raw === undefined) {
          throw new Error(
            `match ${matchId} is not in the corpus cache — drop --from-cache to fetch it`,
          );
        }
        return raw;
      },
      fetchHeroBenchmarkRaw: async (heroId, bracket) => {
        const raw = await cache.getBenchmark(heroId, bracket, ANY_AGE_MS);
        if (raw === undefined) {
          throw new Error(
            `benchmark (hero ${heroId}, ${bracket}) is not cached — drop --from-cache or warm it`,
          );
        }
        return raw;
      },
    };
    cleanup = async (): Promise<void> => {
      await db.$client.end();
    };
    console.log("--from-cache: reading the Postgres corpus, 0 vendor calls");
  } else {
    const token = process.env.STRATZ_API_TOKEN;
    if (token === undefined || token === "") {
      console.error("STRATZ_API_TOKEN is not set (.env.local)");
      process.exit(1);
    }
    source = createStratzClient({ stratzApiToken: token });
  }

  try {
    for (const { matchId, steamAccountId } of cases) {
      if (all) console.log(`\n── ${matchId} ──`);
      await freezeCase(source, matchId, steamAccountId, refreshBenchmarks);
    }
  } finally {
    await cleanup();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
