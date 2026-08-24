import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { sql, type SQL } from "drizzle-orm";

import { createPostgresReplayStore } from "../corpus/postgresReplayStore";
import { DERIVED_STREAMS, formatCoveragePair } from "../corpus/streamManifest";
import { createGoReplayParser, PARSER_VERSION } from "../corpus/replayParse";
import { createDb } from "../db";
import { derivedStreamColumn, rawResidueColumn } from "../db/derivedPayload";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm replay:reparse-local [-- --dry-run]
 * ```
 *
 * Re-parses the `.dem` files ALREADY on disk and re-banks their rows. **0
 * vendor calls, 0 transfer** — the files are here.
 *
 * **Why this exists as a second door.** `replay:acquire` skips any match that
 * already has a derived row (`planReplayAcquisition`: `parsed.has(matchId)`),
 * which is correct — that rule is what stops the weekly run re-downloading the
 * whole corpus. But it also means a replay sitting on disk whose row was banked
 * by an OLDER parser is unreachable by the loop forever, and that is exactly
 * the state SPEC-0045 created: 16 replays on disk, all with rows from a parse
 * that predates `parser_version`, none of them carrying the damage or modifier
 * streams.
 *
 * **It does NOT delete the replay**, which is the one place it deliberately
 * disagrees with the acquisition loop (founder decision, 2026-08-11). Those
 * files are the only `.dem` we hold, and 45 of their cohort-mates already
 * answer `unreachable` from this network — deleting them to save disk would
 * trade an asset we cannot re-obtain for space the budget is not short of.
 *
 * Sequential and unbudgeted: nothing here leaves the machine, so there is no
 * quota to spend and no reason to burst. A parse is ~2 minutes of CPU.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { "dry-run": { type: "boolean" } },
});

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const replayDir = join(repoRoot, "data/replays");

const files = readdirSync(replayDir)
  .filter((name) => name.endsWith(".dem") || name.endsWith(".dem.bz2"))
  .sort();

console.log(
  `${files.length} replay(s) on disk, target parser version ${PARSER_VERSION}`,
);
if (values["dry-run"] === true) {
  for (const file of files) console.log(`  would re-parse ${file}`);
  console.log("\nDry run: nothing parsed, nothing written.");
  process.exit(0);
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — there is nowhere to bank the rows");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);
const store = createPostgresReplayStore(db);
// Same intermediate-file convention as the acquisition loop, so the JSONL
// lands beside the replay and is removed by the parser's own `finally`.
const parser = createGoReplayParser(
  join(repoRoot, "services/replay-parser"),
  (demPath) => `${demPath}.jsonl`,
  (message) => console.log(`    ${message}`),
);

/** Every array on the payload, by name, so an empty stream is visible. */
function sizes(derived: unknown): string {
  const row = derived as Record<string, unknown>;
  return Object.entries(row)
    .filter(([, value]) => Array.isArray(value))
    .map(([name, value]) => `${name} ${(value as unknown[]).length}`)
    .join(", ");
}

/**
 * D-22's coverage pair, printed per stream, READ FROM THE DATABASE after the
 * run rather than counted from this run's own accumulator (SPEC-0085,
 * 01.3-07). A run's log says what THIS run did; the question a coverage
 * figure answers is what the CORPUS holds. Sixteen rows out of 1,178 is the
 * shape of this corpus — the other 1,162 are past ADR-0013's window and can
 * never be re-parsed, and a summary that counted only what it touched would
 * print `16 of 16`: the flattering half, quoted alone, exactly the defect
 * D-22 exists to name.
 */
async function printCoveragePairs(
  db: ReturnType<typeof createDb>,
): Promise<void> {
  const rawColumn = rawResidueColumn();
  const presenceOf = (key: (typeof DERIVED_STREAMS)[number]["key"]): SQL =>
    sql`(${derivedStreamColumn(key)} is not null or jsonb_exists(${rawColumn}, ${key}::text))`;

  // Stream-independent second denominator: rows that carry AT LEAST ONE
  // registered stream, whichever it is. Built as one OR across every
  // stream's own presence test, so it is provably a SUPERSET of every
  // individual `banked` count below — `parser_version IS NOT NULL` was
  // tried first and rejected: measured live (01.3-07 Task 5), 68 rows carry
  // `positions` (present since before `parser_version` existed) but have
  // `parser_version IS NULL`, which would have printed `1,178 of 1,178
  // banked positions / 1,110 of 1,178 in total` — the numerator EXCEEDING
  // its own second denominator, which is not a fact about the corpus, it is
  // a bug in the query.
  const anyStreamPresent = DERIVED_STREAMS.map((s) => presenceOf(s.key)).reduce(
    (acc, cond) => sql`(${acc} or ${cond})`,
  );
  const selection: Record<string, SQL<number>> = {
    population: sql<number>`count(*)::int`,
    bankedAny: sql<number>`count(*) filter (where ${anyStreamPresent})::int`,
  };
  for (const { key } of DERIVED_STREAMS) {
    selection[key] =
      sql<number>`count(*) filter (where ${presenceOf(key)})::int`;
  }
  const [row] = await db.select(selection).from(matchReplayDerived);
  if (row === undefined) return;
  console.log("\nD-22 coverage pair, read from the database:");
  for (const { key } of DERIVED_STREAMS) {
    console.log(
      `  ${formatCoveragePair({
        stream: key,
        banked: (row[key] ?? 0) as number,
        bankedAny: row.bankedAny ?? 0,
        population: row.population ?? 0,
      })}`,
    );
  }
}

let parsed = 0;
let failed = 0;
for (const file of files) {
  // A file name is `<matchId>.dem.bz2`; anything else is not ours to bank.
  const matchId = Number(file.split(".")[0]);
  if (!Number.isSafeInteger(matchId) || matchId <= 0) {
    console.log(`  ${file}: not a match id, skipped`);
    continue;
  }
  try {
    const derived = await parser.parse(join(replayDir, file));
    // `putDerived` validates the shape before writing and stamps
    // PARSER_VERSION, so a parser regression fails here rather than banking.
    await store.putDerived(matchId, derived);
    await store.clearAttempt(matchId);
    parsed += 1;
    // The stream sizes, because "banked" alone is what a run that quietly
    // wrote empty arrays would also print. A shape check proves well-formed,
    // never non-empty.
    console.log(
      `  ${matchId}: re-parsed and banked, replay kept — ${sizes(derived)}`,
    );
  } catch (error) {
    failed += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.log(`  ${matchId}: FAILED — ${message}`);
  }
}

await printCoveragePairs(db);

console.log(`\nre-parsed ${parsed}, failed ${failed}, deleted 0`);
process.exit(failed > 0 ? 1 : 0);
