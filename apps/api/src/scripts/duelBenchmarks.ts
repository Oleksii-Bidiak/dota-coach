import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  isLaneCore,
  laneOf,
  bracketPairKey,
  bracketPairLabel,
  DUEL_MIN_SAMPLE,
  findLaneCreepDuel,
  type Bracket,
  type LaneCreepDuel,
  type Match,
  type PlayerPerformance,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq, or, sql } from "drizzle-orm";

import {
  readDerivedCreepDeaths,
  readDerivedPlayback,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm duel:benchmarks` — the bracket table SPEC-0040 / ADR-0017 ship.
 *
 * **0 vendor calls.** Reads our own parses and the cached match payloads only.
 *
 *   pnpm duel:benchmarks            # report
 *   pnpm duel:benchmarks -- --write # also regenerate the shipped table
 *
 * Why this exists at all: the lane duel is a metric no vendor computes — it
 * needs denies and per-second positions — so SPEC-0039 had to trigger on a
 * calibrated CONSTANT. `.claude/rules/analysis-quality.md` prefers a
 * comparison for a reason that has nothing to do with accuracy: a comparison
 * does not rot when a patch moves the game. This turns the constant into
 * "against your own bracket, right now".
 */

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { write: { type: "boolean" } },
});
const write = args.values.write === true;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Duels of one bracket pair, before they become percentiles.
 *
 * Kept as whole duels rather than two parallel arrays, because the trigger
 * sweep below has to ask "did THIS duel fire" — which needs the gap and the
 * deny rate of the same duel, not two independent distributions. */
interface PairSamples {
  duels: { gap: number; denyRate?: number }[];
  matches: Set<number>;
}

const gapsOf = (s: PairSamples): number[] =>
  s.duels.map((d) => d.gap).sort((a, b) => a - b);
const denyRatesOf = (s: PairSamples): number[] =>
  s.duels
    .map((d) => d.denyRate)
    .filter((r): r is number => r !== undefined)
    .sort((a, b) => a - b);

function percentile(sorted: readonly number[], p: number): number {
  const index = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[index]!;
}

/**
 * The lane opponent, the same rule the analyzer applies (`laneOpponentOf`):
 * exactly one enemy CORE in the same assigned lane, or nobody. An ambiguous
 * lane has no duel, and guessing one here would put a made-up pairing into
 * the numbers every report is later compared against.
 */
function laneOpponentOf(
  player: PlayerPerformance,
  match: Match,
): PlayerPerformance | undefined {
  const lane = laneOf(player);
  if (lane === undefined) return undefined;
  const candidates = match.players.filter(
    (other) =>
      other.isRadiant !== player.isRadiant &&
      isLaneCore(other) &&
      laneOf(other) === lane,
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

const db = createDb(env.DATABASE_URL);

try {
  // Filtered in SQL: reading every raw payload to discover which carry the
  // streams this tool needs is what exhausts the heap — a stored row
  // averages 21.09 MB across the corpus (2,015 MB over 1,178 rows at the
  // current parser version). This tool reads `creepDeaths` directly and
  // `positions` through `readDerivedPlayback`, so a candidate needs EITHER
  // (a row that only carries one still has to be visited, so the same
  // skip-or-count-unreadable decision the loop below already makes runs
  // unchanged). NODE_OPTIONS=--max-old-space-size=12288 was the workaround
  // this replaces.
  // Since SPEC-0085 (01.3-07) either stream may live in its own column
  // rather than in `raw` — either shape counts as present. Table name
  // written out (not the typed `matchReplayDerived.raw` reference) because
  // this query joins `matches`, which also has a `raw` column, and an
  // unqualified `raw` would be ambiguous.
  const creepDeathsPresent = sql`(jsonb_exists(match_replay_derived.raw, 'creepDeaths') OR match_replay_derived.creep_deaths IS NOT NULL)`;
  const positionsPresent = sql`(jsonb_exists(match_replay_derived.raw, 'positions') OR match_replay_derived.positions IS NOT NULL)`;
  const candidates = await db
    .select({ matchId: matchReplayDerived.matchId })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
    .where(or(creepDeathsPresent, positionsPresent));

  const byPair = new Map<Bracket, PairSamples>();
  let parsedMatches = 0;
  let noBracket = 0;
  let unreadable = 0;
  let duels = 0;

  // ONE row's PROJECTED payload in memory at a time — only `creepDeaths` and
  // `positions` off `matchReplayDerived.raw`; `matches.raw` stays whole
  // because `mapStratzMatch` validates the full vendor shape.
  for (const { matchId: storedId } of candidates) {
    const matchId = Number(storedId);
    const [record] = await db
      .select({
        // Column first, `raw`'s key as the legacy fallback (SPEC-0085,
        // 01.3-07) — the per-key projection this tool already used. Table
        // name spelled out for the same join-ambiguity reason as above.
        creepDeaths: sql<unknown>`coalesce(match_replay_derived.creep_deaths, match_replay_derived.raw -> 'creepDeaths')`,
        positions: sql<unknown>`coalesce(match_replay_derived.positions, match_replay_derived.raw -> 'positions')`,
        matchRaw: matches.raw,
      })
      .from(matchReplayDerived)
      .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
      .where(eq(matchReplayDerived.matchId, storedId))
      .limit(1);
    if (record === undefined) continue;

    let match: Match;
    let creeps;
    let ours;
    try {
      match = mapStratzMatch(record.matchRaw);
      // `-> 'field'` reads SQL NULL for an absent key, which becomes JS
      // `null` — not the `undefined` each schema's absence contract needs.
      // Folded back to `undefined` so a row missing a stream reads exactly
      // as it did when the whole object was passed in.
      const derived = {
        creepDeaths: record.creepDeaths ?? undefined,
        positions: record.positions ?? undefined,
      };
      creeps = readDerivedCreepDeaths(derived, matchId);
      ours = readDerivedPlayback(derived, match);
    } catch {
      unreadable += 1;
      continue;
    }
    if (creeps === undefined) continue;
    parsedMatches += 1;
    // A match whose bracket the vendor never resolved cannot be filed under
    // one, and filing it under a guess is how a benchmark starts lying.
    if (match.bracket === undefined) {
      noBracket += 1;
      continue;
    }
    const pair = bracketPairKey(match.bracket);

    for (const player of match.players) {
      if (!isLaneCore(player)) continue;
      const lane = laneOf(player);
      const opponent = laneOpponentOf(player, match);
      if (lane === undefined || opponent === undefined) continue;
      const duel: LaneCreepDuel | undefined = findLaneCreepDuel({
        creepDeaths: creeps,
        playback: ours,
        viewerHeroId: player.heroId,
        opponentHeroId: opponent.heroId,
        lane,
      });
      if (duel === undefined) continue;
      duels += 1;
      const samples = byPair.get(pair) ?? {
        duels: [],
        matches: new Set<number>(),
      };
      samples.duels.push({
        gap: duel.gap,
        ...(duel.denyRate === undefined ? {} : { denyRate: duel.denyRate }),
      });
      samples.matches.add(matchId);
      byPair.set(pair, samples);
    }
  }

  console.log("# SPEC-0040 — the lane duel, by bracket pair\n");
  console.log(
    `${parsedMatches} parsed matches read (${unreadable} unreadable, ` +
      `${noBracket} with no resolved bracket), **${duels}** core duels. ` +
      `0 vendor calls.\n`,
  );

  console.log(
    "| bracket pair | duels | matches | gap p10 | p25 | p50 | deny p25 | p50 | p75 |",
  );
  console.log(
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  );
  const admitted: [Bracket, PairSamples][] = [];
  const thin: [Bracket, PairSamples][] = [];
  for (const [pair, samples] of [...byPair].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const gaps = gapsOf(samples);
    const denies = denyRatesOf(samples);
    console.log(
      `| ${bracketPairLabel(pair)} | ${gaps.length} | ${samples.matches.size} | ` +
        `${percentile(gaps, 10)} | ${percentile(gaps, 25)} | ${percentile(gaps, 50)} | ` +
        `${denies.length === 0 ? "—" : (100 * percentile(denies, 25)).toFixed(1) + "%"} | ` +
        `${denies.length === 0 ? "—" : (100 * percentile(denies, 50)).toFixed(1) + "%"} | ` +
        `${denies.length === 0 ? "—" : (100 * percentile(denies, 75)).toFixed(1) + "%"} |`,
    );
    (gaps.length >= DUEL_MIN_SAMPLE ? admitted : thin).push([pair, samples]);
  }

  console.log(
    `\n**${admitted.length} pairs admitted** at the ${DUEL_MIN_SAMPLE}-duel ` +
      `minimum.`,
  );
  if (thin.length > 0) {
    // Named, never silently dropped: a pair missing from the table makes the
    // detector fall back to a constant, and an operator who cannot see WHICH
    // pair is thin has no way to know a whole bracket is uncovered.
    console.log(
      `Below it and therefore ABSENT from the shipped table (the detector ` +
        `falls back to the SPEC-0039 constants for these): ` +
        thin
          .map(([pair, s]) => `${bracketPairLabel(pair)} (${s.duels.length})`)
          .join(", ") +
        ".",
    );
  }
  console.log(
    `\nThe median gap is ~0 by construction — the duel is zero-sum within a ` +
      `match, so both sides of every pair are in this pool. That is why the ` +
      `trigger reads a PERCENTILE and not a distance from the median.\n`,
  );

  // Which percentile the trigger should read. That the bar now comes from the
  // corpus does not exempt the CHOICE of bar — it is a category-3 decision
  // like any other, so both candidates are printed with their fire rates next
  // to what the SPEC-0039 constants produce. Swept here rather than in
  // `probe:lane-duel` because this script already builds the duels the SHIPPED
  // rule builds; the probe's population predates the vendor-lane switch and
  // its tables are the SPEC-0039 record.
  console.log("## Which percentile the trigger reads\n");
  console.log(
    "| percentile | judged | fires | rate | gap-only | deny-only | both |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const which of ["p10", "p25"] as const) {
    let judged = 0;
    let gapOnly = 0;
    let denyOnly = 0;
    let both = 0;
    for (const [, samples] of admitted) {
      const gaps = gapsOf(samples);
      const denies = denyRatesOf(samples);
      const gapBar = percentile(gaps, which === "p10" ? 10 : 25);
      const denyBar =
        denies.length === 0
          ? undefined
          : percentile(denies, which === "p10" ? 10 : 25);
      for (const duel of samples.duels) {
        judged += 1;
        const gapHit = duel.gap <= gapBar;
        const denyHit =
          denyBar !== undefined &&
          duel.denyRate !== undefined &&
          duel.denyRate <= denyBar;
        if (gapHit && denyHit) both += 1;
        else if (gapHit) gapOnly += 1;
        else if (denyHit) denyOnly += 1;
      }
    }
    const fires = gapOnly + denyOnly + both;
    console.log(
      `| ${which} | ${judged} | ${fires} | ${((100 * fires) / Math.max(judged, 1)).toFixed(1)}% | ` +
        `${gapOnly} | ${denyOnly} | ${both} |`,
    );
  }
  console.log(
    `\nThe SPEC-0039 constants fire on 22.2% of judged core duels, measured ` +
      `over the founder's corpus alone.\n`,
  );

  if (write) {
    const target = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../../../packages/core/src/domain/duelBenchmarkTable.ts",
    );
    await writeFile(target, render(admitted, parsedMatches, duels), "utf8");
    console.log(`wrote ${admitted.length} bracket pairs to ${target}`);
  }
} finally {
  await db.$client.end();
}

function render(
  admitted: [Bracket, PairSamples][],
  parsedMatches: number,
  duels: number,
): string {
  const rows = admitted
    .map(([pair, samples]) => {
      const gaps = gapsOf(samples);
      const denies = denyRatesOf(samples);
      return (
        `  ["${pair}", {\n` +
        `    gapP05: ${percentile(gaps, 5)},\n` +
        `    gapP10: ${percentile(gaps, 10)},\n` +
        `    gapP25: ${percentile(gaps, 25)},\n` +
        `    gapP50: ${percentile(gaps, 50)},\n` +
        `    denyRateP05: ${denies.length === 0 ? "undefined" : percentile(denies, 5).toFixed(4)},\n` +
        `    denyRateP10: ${denies.length === 0 ? "undefined" : percentile(denies, 10).toFixed(4)},\n` +
        `    denyRateP25: ${denies.length === 0 ? "undefined" : percentile(denies, 25).toFixed(4)},\n` +
        `    denyRateP50: ${denies.length === 0 ? "undefined" : percentile(denies, 50).toFixed(4)},\n` +
        `    sampleSize: ${gaps.length},\n` +
        `  }],`
      );
    })
    .join("\n");
  return `// GENERATED by \`pnpm duel:benchmarks -- --write\` (SPEC-0040, ADR-0017).
// Do not edit by hand: every number is an aggregate over our own parsed
// replays, and a hand-written one would be exactly the unverified reference
// ADR-0017 exists to keep out.
//
// Built from ${parsedMatches} parsed matches and ${duels} core duels.
// **Not patch-scoped, and it cannot be** (ADR-0014): our corpus spans patches
// the same way a vendor aggregate does. Rebuild after a wave of acquisition.

import type { DuelBenchmark } from "./duelBenchmark";
import type { Bracket } from "./player";

/**
 * Bracket PAIR (the lower medal, via \`bracketPairKey\`) → its duel
 * distribution. A pair below the minimum sample is ABSENT rather than present
 * with zeros: absent means "we cannot answer this", which is true, while
 * zeros would be a fabricated comparison.
 */
export const DUEL_BENCHMARKS: ReadonlyMap<Bracket, DuelBenchmark> = new Map([
${rows}
]);
`;
}
