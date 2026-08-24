import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  ITEM_MIN_SAMPLE,
  TP_MIN_GAME_SECONDS,
  TP_ZERO_COMMONNESS_CAP,
  bracketPairKey,
  bracketPairLabel,
  coarseRoleOf,
  dedupedTpCount,
  type Bracket,
  type Match,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq, sql } from "drizzle-orm";

import { readDerivedItemPurchases } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm item:benchmarks` — the TP-zero table SPEC-0043 §C ships.
 *
 * **0 vendor calls.** Our own parses joined to the cached match payloads.
 *
 *   pnpm item:benchmarks            # report + drift check vs the shipped table
 *   pnpm item:benchmarks -- --write # regenerate the shipped table
 *
 * The counting rule and the role split are IMPORTED from the finder module
 * (`dedupedTpCount`, `coarseRoleOf`) — one rule on both sides, so the pool a
 * player is compared against cannot drift from the rule that measures the
 * player. Cells are grouped by the MATCH's own bracket, never the cohort
 * label (the SPEC-0040 rule), and a cell is admitted only where it is thick
 * enough to answer (`ITEM_MIN_SAMPLE`) AND where zero-buying is minority
 * behaviour (`TP_ZERO_COMMONNESS_CAP`) — both omission reasons are printed
 * by name, because a silently missing cell reads as coverage.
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

const PAIRS: Bracket[] = ["herald", "crusader", "legend", "divine"];
const ROLES = ["core", "support"] as const;
type CoarseRole = (typeof ROLES)[number];

interface CellSamples {
  /** Per-30-minute TP rates of every long-game slot, zero-buyers included. */
  ratesPer30: number[];
  zeros: number;
}

const percentile = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) return NaN;
  return sorted[
    Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  ]!;
};

const TABLE_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../packages/core/src/domain/itemBenchmarkTable.ts",
);

const db = createDb(env.DATABASE_URL);

try {
  // Filtered in SQL: reading every raw payload to discover which carry an
  // itemPurchases stream is what exhausts the heap — a stored row averages
  // 21.09 MB across the corpus (2,015 MB over 1,178 rows at the current
  // parser version), and this tool reads nothing off `matchReplayDerived.raw`
  // but `itemPurchases`. NODE_OPTIONS=--max-old-space-size=12288 was the
  // workaround this replaces.
  // Since SPEC-0085 (01.3-07) a decomposed row's itemPurchases may live in
  // its own column rather than in `raw` — either shape counts as present.
  // Table name written out (not the typed `matchReplayDerived.raw`
  // reference) because this query joins `matches`, which also has a `raw`
  // column, and an unqualified `raw` would be ambiguous.
  const itemPurchasesPresent = sql`(jsonb_exists(match_replay_derived.raw, 'itemPurchases') OR match_replay_derived.item_purchases IS NOT NULL)`;
  const candidates = await db
    .select({ matchId: matchReplayDerived.matchId })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
    .where(itemPurchasesPresent);

  const cells = new Map<string, CellSamples>();
  const key = (pair: Bracket, role: CoarseRole): string => `${pair}:${role}`;
  let frameMatches = 0;
  let unreadable = 0;
  let noBracket = 0;
  let longSlots = 0;

  // ONE row's PROJECTED payload in memory at a time — `itemPurchases` only
  // off `matchReplayDerived.raw`; `matches.raw` stays whole because
  // `mapStratzMatch` validates the full vendor shape, not a slice of it.
  for (const { matchId: storedId } of candidates) {
    const matchId = Number(storedId);
    const [record] = await db
      .select({
        // Column first, `raw`'s key as the legacy fallback (SPEC-0085,
        // 01.3-07) — the per-key projection this tool already used. Table
        // name spelled out for the same join-ambiguity reason as above.
        itemPurchases: sql<unknown>`coalesce(match_replay_derived.item_purchases, match_replay_derived.raw -> 'itemPurchases')`,
        matchRaw: matches.raw,
      })
      .from(matchReplayDerived)
      .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
      .where(eq(matchReplayDerived.matchId, storedId))
      .limit(1);
    if (record === undefined) continue;

    let purchases;
    let match: Match;
    try {
      // `-> 'itemPurchases'` reads SQL NULL for an absent key, which becomes
      // JS `null` — not the `undefined` the schema's `.optional()` needs.
      // Folded back to `undefined` so a row that never carried the stream
      // reads exactly as it did when the whole object was passed in.
      purchases = readDerivedItemPurchases(
        { itemPurchases: record.itemPurchases ?? undefined },
        matchId,
      );
      match = mapStratzMatch(record.matchRaw);
    } catch {
      unreadable += 1;
      continue;
    }
    if (purchases === undefined) continue;
    if (match.durationSeconds < TP_MIN_GAME_SECONDS) continue;
    frameMatches += 1;
    // A match whose bracket the vendor never resolved cannot be filed under a
    // pair — the duel-benchmark rule, verbatim.
    if (match.bracket === undefined) {
      noBracket += 1;
      continue;
    }
    const pair = bracketPairKey(match.bracket);
    for (const player of match.players) {
      const role = coarseRoleOf(player);
      if (role === undefined) continue;
      const count = dedupedTpCount(
        purchases,
        player.heroId,
        match.durationSeconds,
      );
      const samples = cells.get(key(pair, role)) ?? {
        ratesPer30: [],
        zeros: 0,
      };
      samples.ratesPer30.push((30 * count) / (match.durationSeconds / 60));
      if (count === 0) samples.zeros += 1;
      cells.set(key(pair, role), samples);
      longSlots += 1;
    }
  }

  console.log("# SPEC-0043 — TP-zero benchmark, by role and bracket pair\n");
  console.log(
    `${frameMatches} parsed long-game matches read (${unreadable} unreadable, ` +
      `${noBracket} with no resolved bracket), **${longSlots}** role-resolved ` +
      `slots. 0 vendor calls.\n`,
  );

  console.log(
    "| pair | role | n | zero share | per-30 p50 | verdict |\n" +
      "| --- | --- | ---: | ---: | ---: | --- |",
  );
  const admitted: {
    pair: Bracket;
    role: CoarseRole;
    sampleSize: number;
    zeroShare: number;
    ratePer30P50: number;
  }[] = [];
  for (const pair of PAIRS) {
    for (const role of ROLES) {
      const samples = cells.get(key(pair, role));
      if (samples === undefined) continue;
      const n = samples.ratesPer30.length;
      const zeroShare = samples.zeros / n;
      const p50 = percentile(
        [...samples.ratesPer30].sort((a, b) => a - b),
        50,
      );
      // Both reasons named, never merged: an operator reading "omitted" must
      // know whether the pool is thin or the absence is simply the norm there.
      const verdict =
        n < ITEM_MIN_SAMPLE
          ? `omitted — thin (< ${ITEM_MIN_SAMPLE})`
          : zeroShare > TP_ZERO_COMMONNESS_CAP
            ? `omitted — zero-buying too common (> ${(100 * TP_ZERO_COMMONNESS_CAP).toFixed(0)}%)`
            : "admitted";
      console.log(
        `| ${bracketPairLabel(pair)} | ${role} | ${n} | ` +
          `${((100 * samples.zeros) / n).toFixed(1)}% | ${p50.toFixed(2)} | ${verdict} |`,
      );
      if (verdict === "admitted") {
        admitted.push({
          pair,
          role,
          sampleSize: n,
          zeroShare: Number(zeroShare.toFixed(4)),
          ratePer30P50: Number(p50.toFixed(2)),
        });
      }
    }
  }
  console.log(
    `\n**${admitted.length} cells admitted.** The detector is silent for every ` +
      `omitted cell — there is deliberately no fallback constant on this path ` +
      `(SPEC-0043 §B).\n`,
  );

  const rendered = render(admitted, frameMatches, longSlots);
  if (write) {
    await writeFile(TABLE_PATH, rendered, "utf8");
    console.log(`wrote ${admitted.length} cells to ${TABLE_PATH}`);
  } else {
    // The drift mode SPEC-0043 §C promises: staleness is one command away
    // from visible, because nothing else forces a regeneration.
    try {
      const shipped = await readFile(TABLE_PATH, "utf8");
      console.log(
        shipped === rendered
          ? "Shipped table is IN SYNC with this corpus."
          : "Shipped table DIFFERS from this corpus — rerun with -- --write " +
              "(after a full acquisition wave, per the RUNBOOK).",
      );
    } catch {
      console.log(
        `No shipped table at ${TABLE_PATH} yet — run with -- --write.`,
      );
    }
  }
} finally {
  await db.$client.end();
}

function render(
  admitted: {
    pair: Bracket;
    role: CoarseRole;
    sampleSize: number;
    zeroShare: number;
    ratePer30P50: number;
  }[],
  frameMatches: number,
  longSlots: number,
): string {
  const byPair = new Map<Bracket, typeof admitted>();
  for (const cell of admitted) {
    const list = byPair.get(cell.pair) ?? [];
    list.push(cell);
    byPair.set(cell.pair, list);
  }
  const rows = [...byPair]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([pair, cellList]) => {
      const roles = cellList
        .map(
          (cell) =>
            `        ${cell.role}: { sampleSize: ${cell.sampleSize}, ` +
            `zeroShare: ${cell.zeroShare}, ratePer30P50: ${cell.ratePer30P50} },`,
        )
        .join("\n");
      return `  [\n    "${pair}",\n    {\n      tpZero: {\n${roles}\n      },\n    },\n  ],`;
    })
    .join("\n");
  return `// GENERATED by \`pnpm item:benchmarks -- --write\` (SPEC-0043, ADR-0017).
// Do not edit by hand: every number is an aggregate over our own parsed
// replays, and a hand-written one would be exactly the unverified reference
// ADR-0017 exists to keep out.
//
// Built from ${frameMatches} parsed long-game matches and ${longSlots} role-resolved
// slots — the frame stamp IS the version (regenerate after every acquisition
// wave, RUNBOOK «Після хвилі добору»). Not patch-scoped, and it cannot be
// (ADR-0014).
//
// A role×pair cell is present only where the corpus can honestly answer:
// sample ≥ ITEM_MIN_SAMPLE AND zero-buying is minority behaviour
// (zeroShare ≤ TP_ZERO_COMMONNESS_CAP). Everything absent = the detector is
// silent, never "fine".

import type { ItemBenchmark } from "./itemBenchmark";
import type { Bracket } from "./player";

/** Bracket PAIR (lower medal, via \`bracketPairKey\`) → the TP-zero cells. */
export const ITEM_BENCHMARKS: ReadonlyMap<Bracket, ItemBenchmark> = new Map([
${rows}
]);
`;
}
