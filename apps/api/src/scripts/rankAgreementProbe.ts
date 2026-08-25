import { inArray, sql } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import {
  BRACKETS,
  bracketFromRankTier,
  type Bracket,
  type DerivedPlayerRank,
} from "@dotacoach/core";

import { readDerivedPlayerRanks } from "../corpus/readDerivedPlayback";
import { createPostgresDerivedReplayReader } from "../corpus/derivedReplayReader";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { corpusLabels } from "../db/schema";
import { createDb } from "../db";
import { derivedStreamColumn, rawResidueColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:rank-agreement
 * ```
 *
 * SPEC-0050 §C / ADR-0019 **gate 2**: the replay says every player's rank, and
 * every report today is labelled from STRATZ's lobby-AVERAGE `rank`. This run
 * compares the two on every banked match holding both. 0 vendor calls.
 *
 * **It opens nothing and switches nothing.** Gate 2 opens on a founder decision
 * that cites this number; gate 6's mixing rule (the archive keeps the vendor's
 * labels) stands untouched either way. No pass/fail threshold is set here, and
 * this file must not invent one.
 *
 * **The comparison rule was fixed in the spec BEFORE any of these numbers
 * existed** — per-match replay label = `bracketFromRankTier(median of the
 * non-zero rank tiers)` — precisely so the measurement is not free to pick the
 * flattering aggregate after seeing the data. The vendor's number is a lobby
 * average, so a per-match aggregate is the only like-for-like comparison, and
 * the median is the one least moved by a single smurf.
 */

/**
 * An eleventh slot exists on `m_vecPlayerData` and reads 0 when it is there —
 * while 0 ALSO happens to real players, so the two are indistinguishable by
 * value. A zero share over every banked row therefore carries some mechanical
 * floor, and a zero share over slots 0–9 assumes an index alignment with
 * `m_vecPlayerTeamData` that nobody has measured.
 *
 * Both are printed, neither is corrected into the other — the correction is the
 * unmeasured part — and the run counts how many matches carried a slot-10 row
 * at all, so the size of that floor is a number rather than an assumption.
 */
const HERO_SLOTS = 10;

/** Even counts average the two middles — the house form (`analysis/period.ts`). */
function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** §C's per-match replay label, and the only place it is computed. */
function replayBracket(ranks: readonly DerivedPlayerRank[]): {
  bracket: Bracket | undefined;
  nonZero: number;
} {
  const nonZero = ranks
    .map((rank) => rank.rankTier)
    .filter((tier) => tier !== 0);
  const mid = median(nonZero);
  return {
    bracket:
      mid === undefined ? undefined : bracketFromRankTier(Math.round(mid)),
    nonZero: nonZero.length,
  };
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);
const replays = createPostgresDerivedReplayReader(db);

// Since SPEC-0085 (01.3-07) a decomposed row's playerRanks may live in its
// own column rather than in `raw` — either shape counts as present (CR-01
// fix, the same pattern `disableCrowdProbe.ts` already uses).
const playerRanksPresent = sql`(jsonb_exists(${rawResidueColumn()}, 'playerRanks') OR ${derivedStreamColumn("playerRanks")} IS NOT NULL)`;
const rows = await db.execute<{ match_id: string }>(
  sql`select match_id::text from match_replay_derived where ${playerRanksPresent}`,
);
console.log(`${rows.length} banked match(es) carry the rank stream\n`);

const matchIds = rows.map((row) => Number(row.match_id));
/** A match can belong to several cohorts; each one counts it. */
const cohortsByMatch = new Map<number, string[]>();
if (matchIds.length > 0) {
  const labels = await db
    .select({ matchId: corpusLabels.matchId, cohort: corpusLabels.cohort })
    .from(corpusLabels)
    .where(inArray(corpusLabels.matchId, matchIds));
  for (const label of labels) {
    const list = cohortsByMatch.get(label.matchId) ?? [];
    list.push(label.cohort);
    cohortsByMatch.set(label.matchId, list);
  }
}

/** Every exclusion is counted; none is silent. */
let noCachedMatch = 0;
let noRankStream = 0;
let emptyRankStream = 0;
let noVendorBracket = 0;
let noReplayBracket = 0;
let compared = 0;

/** vendor bracket → replay bracket → matches. */
const matrix = new Map<Bracket, Map<Bracket, number>>();
/** How many non-zero tiers each per-match median was taken over. */
const medianDepth = new Map<number, number>();
/** Matches whose wire named the eleventh slot at all, and what it read. */
let matchesWithSlotTen = 0;
let slotTenNonZero = 0;
/** cohort → [zeros over all slots, rows over all slots, zeros in 0–9, rows 0–9]. */
const zerosByCohort = new Map<
  string,
  { zeroAll: number; rowsAll: number; zeroHero: number; rowsHero: number }
>();

for (const matchId of matchIds) {
  const cached = await cache.getMatch(matchId);
  if (cached === undefined || cached === null) {
    noCachedMatch += 1;
    continue;
  }
  const match = mapStratzMatch(cached);
  const ranks = readDerivedPlayerRanks(
    await replays.getDerived(matchId),
    matchId,
  );
  if (ranks === undefined) {
    noRankStream += 1;
    continue;
  }
  if (ranks.length === 0) emptyRankStream += 1;
  const slotTen = ranks.find((rank) => rank.slot === HERO_SLOTS);
  if (slotTen !== undefined) {
    matchesWithSlotTen += 1;
    if (slotTen.rankTier !== 0) slotTenNonZero += 1;
  }

  for (const cohort of cohortsByMatch.get(matchId) ?? ["(no cohort label)"]) {
    const tally = zerosByCohort.get(cohort) ?? {
      zeroAll: 0,
      rowsAll: 0,
      zeroHero: 0,
      rowsHero: 0,
    };
    for (const rank of ranks) {
      tally.rowsAll += 1;
      if (rank.rankTier === 0) tally.zeroAll += 1;
      if (rank.slot < HERO_SLOTS) {
        tally.rowsHero += 1;
        if (rank.rankTier === 0) tally.zeroHero += 1;
      }
    }
    zerosByCohort.set(cohort, tally);
  }

  const vendor = match.bracket;
  const { bracket: replay, nonZero } = replayBracket(ranks);
  medianDepth.set(nonZero, (medianDepth.get(nonZero) ?? 0) + 1);
  if (vendor === undefined) {
    noVendorBracket += 1;
    continue;
  }
  if (replay === undefined) {
    noReplayBracket += 1;
    continue;
  }
  compared += 1;
  const row = matrix.get(vendor) ?? new Map<Bracket, number>();
  row.set(replay, (row.get(replay) ?? 0) + 1);
  matrix.set(vendor, row);
}

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;

console.log("=== population, with every exclusion named");
console.log(`  banked rows carrying the stream        ${matchIds.length}`);
console.log(`  no cached match payload                ${noCachedMatch}`);
console.log(`  stream absent after the read edge      ${noRankStream}`);
console.log(`  stream present but EMPTY               ${emptyRankStream}`);
console.log(`  no vendor bracket (STRATZ rank null)   ${noVendorBracket}`);
console.log(
  `  no replay bracket (every tier was 0)   ${noReplayBracket}  → «no rank on record» for the whole lobby`,
);
console.log(`  compared                               ${compared}`);

console.log(`\n=== agreement PER BRACKET (never in total — ADR-0019 gate 2)`);
console.log(
  "keyed by the VENDOR's label, which is the reference being tested.",
);
console.log("  vendor bracket      n   exact      ±1 bracket   >1 bracket");
for (const vendor of BRACKETS) {
  const row = matrix.get(vendor);
  if (row === undefined) continue;
  let n = 0;
  let exact = 0;
  let offByOne = 0;
  let offByMore = 0;
  for (const [replay, count] of row) {
    n += count;
    const distance = Math.abs(
      BRACKETS.indexOf(replay) - BRACKETS.indexOf(vendor),
    );
    if (distance === 0) exact += count;
    else if (distance === 1) offByOne += count;
    else offByMore += count;
  }
  console.log(
    `  ${vendor.padEnd(12)} ${n.toString().padStart(6)}   ` +
      `${exact.toString().padStart(4)} ${pct(exact, n).padStart(7)}   ` +
      `${offByOne.toString().padStart(4)} ${pct(offByOne, n).padStart(7)}   ` +
      `${offByMore.toString().padStart(4)} ${pct(offByMore, n).padStart(7)}`,
  );
}

console.log(`\n=== the full confusion matrix (rows: vendor · columns: replay)`);
console.log(
  "printed so «per bracket» is true whichever side a reader keys on — an",
);
console.log("aggregate hid the main term once already (SPEC-0045, per hero).");
console.log(
  `  ${"".padEnd(12)}${BRACKETS.map((b) => b.slice(0, 4).padStart(6)).join("")}`,
);
for (const vendor of BRACKETS) {
  const row = matrix.get(vendor);
  if (row === undefined) continue;
  console.log(
    `  ${vendor.padEnd(12)}${BRACKETS.map((replay) =>
      (row.get(replay) ?? 0).toString().padStart(6),
    ).join("")}`,
  );
}

console.log(`\n=== «no rank on record» (rankTier = 0) per cohort`);
console.log(
  "TWO denominators, because they answer different questions and the",
);
console.log("difference between them is not measured: an ELEVENTH slot exists");
console.log(
  "and reads 0, while 0 also happens to REAL players, so the two are",
);
console.log("indistinguishable by value. Slots 0–9 assume an index alignment");
console.log("with m_vecPlayerTeamData that nothing here has checked.");
console.log(
  `  matches whose wire named slot 10: ${matchesWithSlotTen} of ${matchIds.length}` +
    ` — of those, ${slotTenNonZero} read anything other than 0`,
);
console.log("  cohort                        all slots            slots 0–9");
for (const [cohort, tally] of [...zerosByCohort].sort((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  console.log(
    `  ${cohort.padEnd(28)}${tally.zeroAll.toString().padStart(6)}/${tally.rowsAll
      .toString()
      .padEnd(6)} ${pct(tally.zeroAll, tally.rowsAll).padStart(7)}   ` +
      `${tally.zeroHero.toString().padStart(6)}/${tally.rowsHero
        .toString()
        .padEnd(6)} ${pct(tally.zeroHero, tally.rowsHero).padStart(7)}`,
  );
}

console.log(
  `\n=== how many non-zero tiers each per-match median was taken over`,
);
console.log(
  "no minimum is applied — the spec authorises none — so this is what",
);
console.log("a reader needs to judge the medians above.");
for (const [depth, count] of [...medianDepth].sort((a, b) => a[0] - b[0])) {
  console.log(`  ${depth.toString().padStart(2)} tier(s)   ${count}`);
}
process.exit(0);
