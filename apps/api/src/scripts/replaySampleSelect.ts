import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { bracketFromRankTier, HERO_CDN_NAMES } from "@dotacoach/core";
import { and, inArray, sql } from "drizzle-orm";

import {
  deriveFamilies,
  FAMILY_NAMES,
  randomControlSample,
  selectReplaySample,
  type FamilyOutcome,
  type MatchCandidate,
  type ReplaySampleDatafeed,
  type ReplaySampleResult,
} from "../corpus/replaySample";
import { REPLAY_WINDOW_DAYS } from "../corpus/replayPlan";
import { formatCoveragePair } from "../corpus/streamManifest";
import { createDb } from "../db";
import { matches, matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm replay:sample-select
 * ```
 *
 * SPEC-0089 — designs the replay sample the whole inventory rests on.
 * **0 vendor calls and 0 `.dem` parses**, by construction: this script never
 * opens a vendor client and never spawns the parser. It reads cached
 * `matches` rows already sitting in Postgres and Valve's own datafeed
 * (`data/mechanics-snapshot.json`), and writes nothing to the database — the
 * selection door only, never an acquisition door. Run this BEFORE any
 * acquisition, per `docs/RUNBOOK.md` § 1c: it is what turns "should we spend
 * quota" into a measured question instead of an intuition.
 *
 * The two constants below are SPEC-0089 §B, pre-registered before this
 * script's first real run ever produced a number — they may not move once a
 * greedy trace exists (§B's own falsifiable prediction: the ceiling is
 * expected to bind first).
 */
const MIN_NEW_HEROES_PER_MATCH = 3;
const MAX_GREEDY_MATCHES = 12;

/** SPEC-0089 §E's control — fixed so two runs over an unchanged corpus agree. */
const CONTROL_SEED = 89;

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "../../../..");
const REPLAY_DIR = join(REPO_ROOT, "data/replays");
const DATAFEED_PATH = join(REPO_ROOT, "data/mechanics-snapshot.json");

const BATCH_SIZE = 500;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// ---------------------------------------------------------------------- args

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    limit: { type: "string" },
    json: { type: "string" },
  },
});

const limit =
  values.limit === undefined ? undefined : Number.parseInt(values.limit, 10);
if (limit !== undefined && (!Number.isInteger(limit) || limit <= 0)) {
  fail("--limit must be a positive integer");
}

// -------------------------------------------------------------- the datafeed

function loadDatafeed(): ReplaySampleDatafeed {
  const raw = JSON.parse(readFileSync(DATAFEED_PATH, "utf8")) as {
    patch: string;
    takenAt: string;
    abilities: Record<
      string,
      { id: number; name: string; displayName: string; desc: string }
    >;
    items: Record<
      string,
      { id: number; name: string; displayName: string; desc: string }
    >;
  };
  return {
    patch: raw.patch,
    takenAt: raw.takenAt,
    abilities: raw.abilities,
    items: raw.items,
  };
}

// ------------------------------------------------------------- on-disk set

function loadOnDiskMatchIds(): Set<number> {
  const files = existsSync(REPLAY_DIR) ? readdirSync(REPLAY_DIR) : [];
  const ids = new Set<number>();
  for (const file of files) {
    const found = /^(\d+)\.dem/.exec(file);
    if (found !== undefined && found !== null) ids.add(Number(found[1]));
  }
  return ids;
}

// ------------------------------------------------------------- the pool

interface RawPlayer {
  heroId?: number | null;
  item0Id?: number | null;
  item1Id?: number | null;
  item2Id?: number | null;
  item3Id?: number | null;
  item4Id?: number | null;
  item5Id?: number | null;
  backpack0Id?: number | null;
  backpack1Id?: number | null;
  backpack2Id?: number | null;
}

function isRawPlayerArray(value: unknown): value is RawPlayer[] {
  return Array.isArray(value);
}

/**
 * Reads only what SPEC-0089 §A names — the match id, `startDateTime`,
 * `rank` and the `players` array — never the whole `raw` column. Filtered in
 * SQL with the same in-window predicate `listCandidates` uses; read in
 * bounded batches keyed by ascending match id, matching
 * `damageEnumProbe.ts`'s memory-safe shape rather than the OOM tools' bulk
 * `select raw`.
 */
async function loadInWindowRows(
  db: ReturnType<typeof createDb>,
  since: number,
): Promise<
  {
    matchId: number;
    startDateTime: number;
    rank: number | null;
    players: unknown;
  }[]
> {
  const rows: {
    matchId: number;
    startDateTime: number;
    rank: number | null;
    players: unknown;
  }[] = [];
  let cursor: number | undefined;

  for (;;) {
    const conditions = [
      sql`(${matches.raw}->>'startDateTime')::bigint >= ${since}`,
      sql`EXISTS (SELECT 1 FROM corpus_labels WHERE corpus_labels.match_id = ${matches.matchId})`,
    ];
    if (cursor !== undefined)
      conditions.push(sql`${matches.matchId} > ${cursor}`);

    const batch = await db
      .select({
        matchId: matches.matchId,
        startDateTime: sql<string>`(${matches.raw}->>'startDateTime')::bigint`,
        rank: sql<number | null>`(${matches.raw}->>'rank')::int`,
        players: sql<unknown>`${matches.raw}->'players'`,
      })
      .from(matches)
      .where(and(...conditions))
      .orderBy(matches.matchId)
      .limit(BATCH_SIZE);

    if (batch.length === 0) break;
    for (const row of batch) {
      rows.push({
        matchId: row.matchId,
        startDateTime: Number(row.startDateTime),
        rank: row.rank,
        players: row.players,
      });
    }
    cursor = batch[batch.length - 1]!.matchId;
    if (batch.length < BATCH_SIZE) break;
  }
  return rows;
}

const ITEM_FIELDS = [
  "item0Id",
  "item1Id",
  "item2Id",
  "item3Id",
  "item4Id",
  "item5Id",
  "backpack0Id",
  "backpack1Id",
  "backpack2Id",
] as const;

function heroIdsAndItemIdsOf(players: unknown): {
  heroIds: Set<number>;
  itemIds: Set<number>;
} {
  const rows = isRawPlayerArray(players) ? players : [];
  const heroIds = new Set<number>();
  const itemIds = new Set<number>();
  for (const player of rows) {
    if (typeof player.heroId === "number") heroIds.add(player.heroId);
    for (const field of ITEM_FIELDS) {
      const value = player[field];
      if (typeof value === "number") itemIds.add(value);
    }
  }
  return { heroIds, itemIds };
}

/**
 * SPEC-0089's own kill rule bar: the hero coverage the 16 on-disk replays
 * deliver ON THEIR OWN — regardless of whether they are still inside the
 * 57-day acquisition window (several are not; being on disk is what matters
 * for a free re-parse, not the window). The designed sample must beat this,
 * never merely the random control, or the greedy is not buying anything.
 */
async function loadOnDiskHeroCoverage(
  db: ReturnType<typeof createDb>,
  onDiskIds: readonly number[],
): Promise<{ heroCount: number; matchCount: number }> {
  if (onDiskIds.length === 0) return { heroCount: 0, matchCount: 0 };
  const rows = await db
    .select({ players: sql<unknown>`${matches.raw}->'players'` })
    .from(matches)
    .where(inArray(matches.matchId, [...onDiskIds]));
  const heroIds = new Set<number>();
  for (const row of rows) {
    for (const heroId of heroIdsAndItemIdsOf(row.players).heroIds) {
      heroIds.add(heroId);
    }
  }
  return { heroCount: heroIds.size, matchCount: rows.length };
}

function toCandidates(
  rows: {
    matchId: number;
    startDateTime: number;
    rank: number | null;
    players: unknown;
  }[],
  onDiskIds: ReadonlySet<number>,
): MatchCandidate[] {
  return rows.map((row) => {
    const { heroIds, itemIds } = heroIdsAndItemIdsOf(row.players);
    return {
      matchId: row.matchId,
      startDateTime: row.startDateTime,
      bracket: bracketFromRankTier(row.rank ?? undefined),
      heroIds: [...heroIds],
      itemIds: [...itemIds],
      onDisk: onDiskIds.has(row.matchId),
    };
  });
}

// ------------------------------------------------------------- report

function formatFamilyOutcome(outcome: FamilyOutcome): string {
  const header = `  ${outcome.family}: `;
  if (outcome.status === "unmet") {
    return `${header}family unmet — no in-window candidate carries ${outcome.family}`;
  }
  const via =
    outcome.status === "covered-by-greedy"
      ? "already covered by greedy"
      : "forced";
  const basisText =
    outcome.basis === undefined
      ? ""
      : ` — ${outcome.basis.kind}: ${outcome.basis.text}`;
  return `${header}${via}, match ${outcome.satisfiedBy}${basisText}`;
}

function printReport(
  result: ReplaySampleResult,
  control: ReturnType<typeof randomControlSample>,
  poolSize: number,
  datafeed: ReplaySampleDatafeed,
  derivedBankedCount: number,
  onDiskBaseline: { heroCount: number; matchCount: number },
): void {
  console.log(
    `pool: ${poolSize.toLocaleString("en-US")} in-window matches ` +
      `(window ${REPLAY_WINDOW_DAYS} days), datafeed patch ${datafeed.patch}, taken ${datafeed.takenAt}`,
  );
  console.log(
    formatCoveragePair({
      stream: "positions",
      banked: derivedBankedCount,
      bankedAny: derivedBankedCount,
      population: poolSize,
    }),
  );
  console.log("");

  console.log("selection:");
  for (const pick of result.picks) {
    const via = pick.reason === "greedy" ? "greedy" : `family:${pick.family}`;
    const basisText =
      pick.basis === undefined
        ? ""
        : ` — ${pick.basis.kind}: ${pick.basis.text}`;
    console.log(
      `  match ${pick.matchId} (${via}) +${pick.newHeroIds.length} new heroes, ` +
        `${pick.onDisk ? "on disk" : "to acquire"}, bracket ${pick.bracket ?? "uncalibrated"}${basisText}`,
    );
  }
  console.log(`bound by: ${result.boundBy}`);
  console.log("");

  console.log(
    `achieved coverage: ${result.coveredHeroIds.length} of ${result.heroDenominator} heroes, ` +
      `${Object.keys(result.bracketCounts).length} of ${result.bracketDenominator} brackets`,
  );
  console.log(
    `greedy vs random control: greedy ${result.coveredHeroIds.length} of ${result.heroDenominator} heroes / ` +
      `control ${control.coveredHeroIds.length} of ${control.heroDenominator} heroes (seed ${CONTROL_SEED}, size ${control.matchIds.length})`,
  );
  console.log(
    `on disk / to acquire: ${result.onDiskCount} / ${result.toAcquireCount}`,
  );
  console.log("");

  // SPEC-0089's KILL RULE — the bar the greedy must beat, per its own
  // verification protocol: the on-disk 16 replays' OWN hero coverage,
  // regardless of window (several of the 16 have already aged out of the
  // 57-day acquisition window, but stay readable for free via reparse).
  const killRuleFired =
    result.coveredHeroIds.length <= onDiskBaseline.heroCount;
  console.log(
    `SPEC-0089 kill rule: greedy ${result.coveredHeroIds.length} heroes vs ` +
      `on-disk-${onDiskBaseline.matchCount} baseline ${onDiskBaseline.heroCount} heroes — ` +
      `${killRuleFired ? "FIRED (greedy does not beat the on-disk baseline — buys nothing)" : "did not fire (greedy beats the on-disk baseline)"}`,
  );
  console.log("");

  console.log("families:");
  for (const family of FAMILY_NAMES) {
    const outcome = result.families.find((f) => f.family === family);
    if (outcome !== undefined) console.log(formatFamilyOutcome(outcome));
  }
}

// ------------------------------------------------------------------- run

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — the pool is read from the cached corpus");
}

const db = createDb(env.DATABASE_URL!);

try {
  const since =
    Math.floor(Date.now() / 1000) - REPLAY_WINDOW_DAYS * 24 * 60 * 60;
  const rawRows = await loadInWindowRows(db, since);
  const onDiskIds = loadOnDiskMatchIds();
  let candidates = toCandidates(rawRows, onDiskIds).sort(
    (a, b) => a.matchId - b.matchId,
  );
  if (limit !== undefined) candidates = candidates.slice(0, limit);

  if (candidates.length === 0) {
    fail(
      "no in-window candidates found — nothing to select from (run corpus:ingest first)",
    );
  }

  const derivedRows = await db
    .select({ matchId: matchReplayDerived.matchId })
    .from(matchReplayDerived)
    .where(
      inArray(
        matchReplayDerived.matchId,
        candidates.map((c) => c.matchId),
      ),
    );
  const derivedBankedCount = derivedRows.length;

  const datafeed = loadDatafeed();
  const families = deriveFamilies(datafeed, HERO_CDN_NAMES);

  const result = selectReplaySample({
    candidates,
    families,
    minNewHeroesPerMatch: MIN_NEW_HEROES_PER_MATCH,
    maxGreedyMatches: MAX_GREEDY_MATCHES,
  });

  const control = randomControlSample(
    candidates,
    result.picks.length,
    CONTROL_SEED,
  );

  const onDiskBaseline = await loadOnDiskHeroCoverage(db, [...onDiskIds]);

  printReport(
    result,
    control,
    candidates.length,
    datafeed,
    derivedBankedCount,
    onDiskBaseline,
  );

  if (values.json !== undefined) {
    writeFileSync(
      values.json,
      JSON.stringify({ result, control, poolSize: candidates.length }, null, 2),
    );
    console.log(`\nwrote ${values.json}`);
  }
} finally {
  await db.$client.end();
}
