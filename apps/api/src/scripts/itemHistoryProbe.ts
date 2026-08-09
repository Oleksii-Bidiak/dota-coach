/**
 * Do a player's ITEM habits drift against their OWN history? — the gate.
 *
 * ```
 * pnpm probe:item-history                       # 0 vendor calls
 * pnpm probe:item-history -- --account <steam32>
 * ```
 *
 * **Why this axis and not the bracket one.** `probe:item-decisions` showed item
 * purchases clear the banality gate; its open half was the COMPARISON. On
 * 2026-08-09 the bracket half turned out to be closed in the vendor: STRATZ
 * serves `stats.itemPurchases` only for matches it parsed, which is 5 of 521
 * public-cohort matches, and no refetch can change that (every cached match
 * already carries the v2 marker). The own-history axis needs none of it — it
 * reads the 1,135 matches of the founder's own history that already carry
 * purchases.
 *
 * **What may honestly be claimed here is narrower than it looks, and ADR-0017
 * §81-86 already fixed it**: own-history "cannot say whether a habit is bad,
 * only whether it changed". So this probe measures DRIFT, and a finding built
 * on it would be an observation about change — never a verdict that the newer
 * behaviour is worse.
 *
 * **Four ways a drift number can lie, all four measured here rather than
 * argued away:**
 *
 * 1. **It is farm wearing item clothes.** If GPM drifted across the same two
 *    windows, an "item timing slipped" line restates a row the reports have
 *    carried since v1a. §4 correlates the two drifts directly — the same
 *    banality check that gave SPEC-0039 its honest r = 0.801.
 * 2. **It is noise.** Two windows of 15 games differ by chance. §3 builds the
 *    null the founder chose for `MIN_WINRATE_GAP` (2026-07-30): the player's
 *    OWN history reshuffled, p95 of the gaps chance alone produces.
 * 3. **It is the patch.** His history spans 13 game versions. A window pair
 *    straddling a patch boundary measures Valve, not the player. §5 counts
 *    them instead of assuming they are rare.
 * 4. **The method cannot detect drift at all.** A uniformly small gap looks
 *    identical whether the metric is flat or the code is broken, so §1 runs
 *    GPM through the same machinery first — a metric known to move.
 *
 * **The item set is measured, not listed.** Naming "discipline items" by hand
 * would be content wearing the clothes of logic (`analysis-quality.md`), so an
 * item counts as hero-independent when he actually buys it across many
 * different heroes, and §2 prints that table with the numbers.
 *
 * Item NAMES come from `data/mechanics-snapshot.json` — Valve's own datafeed,
 * patch 7.41d — whose id space was shown on 2026-08-09 to be STRATZ's, 6 of 6
 * on a cross-check against the replay's combat-log names. Before that the ids
 * had to be printed bare.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import type { Match, PlayerPerformance } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createDb } from "../db";
import { matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { account: { type: "string" } },
});

/** The frozen eval account (`product-vision`), so a bare run is reproducible. */
const DEFAULT_ACCOUNT = 1088267496;
const account = Number(values.account ?? DEFAULT_ACCOUNT);

/** `analysis-quality.md`: windows of ≥15 games, and `DELTA_WINDOW` in
 * `packages/core/src/domain/progress.ts` is already 15 for exactly this
 * comparison. Reusing the number rather than minting a second one. */
const WINDOW = 15;

/** Shuffles behind the null. 400 keeps a p95 stable to the second decimal
 * without making the run something nobody re-runs. */
const SHUFFLES = 400;

/** An item is hero-independent when he buys it on at least this many DISTINCT
 * heroes. Not a judgement about Dota — a description of his own play, printed
 * with its table in §2 so the reader can move the line. */
const MIN_HEROES_FOR_INDEPENDENCE = 12;

/** Below this an item's own series is too sparse for a window median. */
const MIN_GAMES_WITH_ITEM = 2 * WINDOW;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

interface Purchase {
  time: number;
  itemId: number;
}

/** One of his games, in the order it was played. */
interface Game {
  matchId: number;
  startedAt: number;
  heroId: number;
  patch: string;
  gpm: number;
  lastHits: number;
  durationMinutes: number;
  purchases: Purchase[];
}

const percentile = (sorted: readonly number[], p: number): number =>
  sorted.length === 0
    ? NaN
    : sorted[
        Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
      ]!;

const median = (values: readonly number[]): number =>
  percentile(
    [...values].sort((a, b) => a - b),
    50,
  );

function pearson(pairs: readonly (readonly [number, number])[]): number {
  if (pairs.length < 2) return NaN;
  const n = pairs.length;
  const meanA = pairs.reduce((s, [a]) => s + a, 0) / n;
  const meanB = pairs.reduce((s, [, b]) => s + b, 0) / n;
  let top = 0;
  let sqA = 0;
  let sqB = 0;
  for (const [a, b] of pairs) {
    top += (a - meanA) * (b - meanB);
    sqA += (a - meanA) ** 2;
    sqB += (b - meanB) ** 2;
  }
  return sqA === 0 || sqB === 0 ? NaN : top / Math.sqrt(sqA * sqB);
}

/** Valve's datafeed names, so a table can say `item_ward_sentry` and not `43`. */
function loadItemNames(): Map<number, string> {
  const file = path.join(
    process.cwd(),
    "../..",
    "data",
    "mechanics-snapshot.json",
  );
  const snapshot = JSON.parse(readFileSync(file, "utf8")) as {
    patch: string;
    takenAt: string;
    items: Record<string, { name?: string }>;
  };
  const names = new Map<number, string>();
  for (const [id, item] of Object.entries(snapshot.items)) {
    if (item.name !== undefined) names.set(Number(id), item.name);
  }
  console.log(
    `item names: ${names.size} from Valve's datafeed, patch ${snapshot.patch}, ` +
      `taken ${snapshot.takenAt}\n`,
  );
  return names;
}

const db = createDb(env.DATABASE_URL);

try {
  const itemNames = loadItemNames();
  const rows = await db
    .select({ matchId: matches.matchId, raw: matches.raw })
    .from(matches);

  const games: Game[] = [];
  let misaligned = 0;
  let noPurchases = 0;

  for (const row of rows) {
    let match: Match;
    try {
      match = mapStratzMatch(row.raw);
    } catch {
      continue;
    }
    const raw = row.raw as Record<string, unknown>;
    const rawPlayers = (raw.players ?? []) as Record<string, unknown>[];
    const startedAt = Number(raw.startDateTime);
    const patch = String(raw.gameVersionId ?? "?");
    const durationMinutes = match.durationSeconds / 60;
    if (durationMinutes <= 0 || !Number.isFinite(startedAt)) continue;

    match.players.forEach((player: PlayerPerformance, index: number) => {
      if (player.steamAccountId !== account) return;
      // Same load-bearing zip as `probe:item-decisions`, checked the same way:
      // the mapper preserves payload order, and if it ever stops, this reads
      // one player's purchases against another's GPM and every drift below
      // comes out as noise — indistinguishable from an honest null.
      const rawAccount = rawPlayers[index]?.steamAccountId;
      if (
        typeof rawAccount === "number" &&
        rawAccount !== player.steamAccountId
      ) {
        misaligned += 1;
        return;
      }
      const stats = rawPlayers[index]?.stats as
        { itemPurchases?: Purchase[] | null } | undefined;
      const purchases = stats?.itemPurchases;
      // The vendor sends `null` for a match it did not parse. Treating that as
      // "bought nothing" would fabricate a zero into every window median.
      if (!Array.isArray(purchases) || purchases.length === 0) {
        noPurchases += 1;
        return;
      }
      games.push({
        matchId: row.matchId,
        startedAt,
        heroId: player.heroId,
        patch,
        gpm: player.goldPerMinute,
        lastHits: player.lastHits,
        durationMinutes,
        purchases,
      });
    });
  }

  games.sort((a, b) => a.startedAt - b.startedAt);

  console.log(
    `# The own-history axis for item purchases — account ${account}\n`,
  );
  console.log(
    `${games.length} of his games carry purchases (${noPurchases} slots the ` +
      `vendor never parsed, ${misaligned} misaligned). 0 vendor calls.\n`,
  );
  if (misaligned > 0) {
    console.log(
      `⚠ ${misaligned} slots failed the zip check — every number below is suspect.\n`,
    );
  }
  if (games.length < 2 * WINDOW) {
    console.log(`Not enough games for two windows of ${WINDOW}. Stopping.`);
    process.exit(0);
  }

  /** Last WINDOW against the WINDOW before it — `computeStatDeltas`' shape. */
  const windowGap = (series: readonly number[]): number | undefined => {
    if (series.length < 2 * WINDOW) return undefined;
    const recent = series.slice(-WINDOW);
    const earlier = series.slice(-2 * WINDOW, -WINDOW);
    return median(recent) - median(earlier);
  };

  /** p95 of |gap| over reshuffles of his OWN series — the founder's chosen
   * null (2026-07-30). Deterministic: seeded, so a re-run reproduces. */
  const nullGap = (series: readonly number[]): number => {
    let seed = series.length * 7919 + 104729;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const gaps: number[] = [];
    for (let i = 0; i < SHUFFLES; i += 1) {
      const shuffled = [...series];
      for (let j = shuffled.length - 1; j > 0; j -= 1) {
        const k = Math.floor(random() * (j + 1));
        [shuffled[j], shuffled[k]] = [shuffled[k]!, shuffled[j]!];
      }
      const gap = windowGap(shuffled);
      if (gap !== undefined) gaps.push(Math.abs(gap));
    }
    return percentile(
      gaps.sort((a, b) => a - b),
      95,
    );
  };

  const verdict = (gap: number | undefined, noise: number): string => {
    if (gap === undefined) return "—";
    return Math.abs(gap) > noise
      ? `${gap >= 0 ? "+" : ""}${gap.toFixed(2)}  BEATS its own noise (${noise.toFixed(2)})`
      : `${gap >= 0 ? "+" : ""}${gap.toFixed(2)}  within noise (${noise.toFixed(2)})`;
  };

  // ── §1 control ────────────────────────────────────────────────────────────
  console.log(`## 1. Control — can this machinery see a drift that exists?\n`);
  console.log(
    `A uniformly small gap reads the same whether nothing moved or the code is\n` +
      `broken, so two metrics nobody doubts go through the identical windows.\n`,
  );
  const gpmSeries = games.map((g) => g.gpm);
  const lastHitSeries = games.map((g) => g.lastHits);
  const durationSeries = games.map((g) => g.durationMinutes);
  for (const [label, series] of [
    ["GPM", gpmSeries],
    ["last hits", lastHitSeries],
    ["game minutes", durationSeries],
  ] as const) {
    console.log(
      `  ${label.padEnd(14)} last ${WINDOW} vs previous ${WINDOW}: ` +
        `${verdict(windowGap(series), nullGap(series))}`,
    );
  }
  const durationGap = windowGap(durationSeries);
  if (
    durationGap !== undefined &&
    Math.abs(durationGap) > nullGap(durationSeries)
  ) {
    console.log(
      `\n  ⚠ GAME LENGTH itself drifted by ${durationGap.toFixed(1)} minutes, which is a\n` +
        `    confound for everything below and not a finding about items: a per-10-min\n` +
        `    rate and a late item's first-buy MINUTE both move when games get shorter.\n` +
        `    That is what the "r vs duration" column in §3 exists to expose per item.`,
    );
  }

  // ── §2 which items are hero-independent, measured ─────────────────────────
  console.log(`\n## 2. Which items are his, not his hero's\n`);
  const heroesPerItem = new Map<number, Set<number>>();
  const gamesPerItem = new Map<number, number>();
  for (const game of games) {
    const seen = new Set<number>();
    for (const purchase of game.purchases) {
      if (!heroesPerItem.has(purchase.itemId)) {
        heroesPerItem.set(purchase.itemId, new Set());
      }
      heroesPerItem.get(purchase.itemId)!.add(game.heroId);
      seen.add(purchase.itemId);
    }
    for (const id of seen)
      gamesPerItem.set(id, (gamesPerItem.get(id) ?? 0) + 1);
  }
  const heroesPlayed = new Set(games.map((g) => g.heroId)).size;

  /** Purchases per game that bought it — the split `probe:item-decisions`
   * measured, reused rather than re-derived. An item bought ONCE has a
   * meaningless per-10-min rate (it is exactly `10/duration`, so the column
   * reads the game's length back to you); an item bought repeatedly has a
   * meaningless "first buy". Each therefore gets the metric it can carry. */
  const CONSUMABLE_MIN_PER_BUYER = 1.5;

  const candidates = [...heroesPerItem.entries()]
    .filter(
      ([id, heroes]) =>
        heroes.size >= MIN_HEROES_FOR_INDEPENDENCE &&
        (gamesPerItem.get(id) ?? 0) >= MIN_GAMES_WITH_ITEM,
    )
    .map(([id, heroes]) => {
      let events = 0;
      for (const game of games) {
        events += game.purchases.filter((p) => p.itemId === id).length;
      }
      const perBuyer = events / (gamesPerItem.get(id) ?? 1);
      return {
        id,
        heroes: heroes.size,
        games: gamesPerItem.get(id) ?? 0,
        perBuyer,
      };
    })
    .sort((a, b) => b.games - a.games);

  const consumables = candidates.filter(
    (c) => c.perBuyer >= CONSUMABLE_MIN_PER_BUYER,
  );
  const oneOffs = candidates.filter(
    (c) => c.perBuyer < CONSUMABLE_MIN_PER_BUYER,
  );
  console.log(
    `He played ${heroesPlayed} heroes. An item counts as hero-independent at ` +
      `≥${MIN_HEROES_FOR_INDEPENDENCE} distinct\nheroes and ≥${MIN_GAMES_WITH_ITEM} ` +
      `games carrying it — ${candidates.length} qualify, of which\n` +
      `**${consumables.length} consumables** (≥${CONSUMABLE_MIN_PER_BUYER} per buying game) and ` +
      `**${oneOffs.length} one-offs**.\n`,
  );
  console.log(`| item | heroes | games | per buying game |`);
  console.log(`| --- | ---: | ---: | ---: |`);
  for (const c of [...consumables].slice(0, 12)) {
    console.log(
      `| ${itemNames.get(c.id) ?? `id ${c.id}`} | ${c.heroes} | ${c.games} | ${c.perBuyer.toFixed(2)} |`,
    );
  }

  // ── §3 drift, against his own shuffled null ───────────────────────────────
  console.log(`\n## 3. Drift, against his own reshuffled history\n`);
  console.log(
    `Each class gets the only metric it can carry. The check column is r against\n` +
      `game LENGTH: a metric that tracks duration is reporting the game, not him —\n` +
      `the correction \`probe:item-decisions\` forced on itself, and the one this\n` +
      `probe's first draft walked straight back into (every rate came out ≈0.24,\n` +
      `which is \`10/duration\` and nothing else).\n`,
  );

  interface DriftRow {
    id: number;
    n: number;
    level: number;
    gap: number;
    noise: number;
    farmGap: number;
    rDuration: number;
  }

  const measure = (
    ids: readonly { id: number }[],
    metric: (game: Game, id: number) => number | undefined,
  ): DriftRow[] => {
    const out: DriftRow[] = [];
    for (const { id } of ids) {
      const series: number[] = [];
      const gpmForItem: number[] = [];
      const durationPairs: [number, number][] = [];
      for (const game of games) {
        const value = metric(game, id);
        if (value === undefined) continue;
        series.push(value);
        gpmForItem.push(game.gpm);
        durationPairs.push([value, game.durationMinutes]);
      }
      const gap = windowGap(series);
      const farmGap = windowGap(gpmForItem);
      if (gap === undefined || farmGap === undefined) continue;
      out.push({
        id,
        n: series.length,
        level: median(series),
        gap,
        noise: nullGap(series),
        farmGap,
        rDuration: pearson(durationPairs),
      });
    }
    return out;
  };

  const report = (
    label: string,
    unit: string,
    rows: readonly DriftRow[],
  ): void => {
    console.log(`\n### 3${label}\n`);
    console.log(
      `| item | games | ${unit} | last ${WINDOW} vs previous ${WINDOW} | r vs duration |`,
    );
    console.log(`| --- | ---: | ---: | --- | ---: |`);
    for (const row of rows.slice(0, 14)) {
      console.log(
        `| ${itemNames.get(row.id) ?? `id ${row.id}`} | ${row.n} | ` +
          `${row.level.toFixed(2)} | ${verdict(row.gap, row.noise)} | ` +
          `${Number.isNaN(row.rDuration) ? "n/a" : row.rDuration.toFixed(2)} |`,
      );
    }
    const beats = rows.filter((r) => Math.abs(r.gap) > r.noise).length;
    // A p95 null run N times manufactures 0.05·N winners out of nothing. Saying
    // "11 of 99 drifted" without that number is the selection bias
    // `analysis-quality.md` names — extreme windows exist in pure noise — and it
    // is the difference between a finding and a coincidence with a decimal point.
    const byChance = rows.length * 0.05;
    console.log(
      `\n**${beats} of ${rows.length}** drift past their own noise — against ` +
        `**${byChance.toFixed(1)} expected by chance alone**\n` +
        `(a p95 null, run ${rows.length} times). The excess is ` +
        `${(beats - byChance).toFixed(1)}, and only the excess is signal.`,
    );
  };

  const consumableRows = measure(consumables, (game, id) => {
    const count = game.purchases.filter((p) => p.itemId === id).length;
    return count === 0 ? undefined : (count / game.durationMinutes) * 10;
  });
  const oneOffRows = measure(oneOffs, (game, id) => {
    const times = game.purchases
      .filter((p) => p.itemId === id)
      .map((p) => p.time);
    return times.length === 0 ? undefined : Math.min(...times) / 60;
  });

  report(
    "a. Consumables — purchases per 10 minutes",
    "rate p50",
    consumableRows,
  );
  report("b. One-offs — FIRST buy, in minutes", "minute p50", oneOffRows);

  // ── §4 banality ───────────────────────────────────────────────────────────
  console.log(`\n## 4. Is the drift just farm drifting?\n`);
  for (const [label, rows] of [
    ["consumable rate", consumableRows],
    ["one-off first-buy minute", oneOffRows],
  ] as const) {
    const r = pearson(rows.map((row) => [row.gap, row.farmGap] as const));
    console.log(
      `  r(${label} drift, GPM drift over the same windows) = ` +
        `**${Number.isNaN(r) ? "n/a" : r.toFixed(3)}** over ${rows.length} items.`,
    );
  }
  console.log(
    `\nSPEC-0039's lane duel restates cs@10 at 0.801; the closer these sit to\n` +
      `that, the more a drift finding is a farm finding wearing item clothes.`,
  );

  // ── §5 the patch ──────────────────────────────────────────────────────────
  console.log(`\n## 5. Or is it the patch?\n`);
  const recent = games.slice(-WINDOW);
  const earlier = games.slice(-2 * WINDOW, -WINDOW);
  const patchesRecent = new Set(recent.map((g) => g.patch));
  const patchesEarlier = new Set(earlier.map((g) => g.patch));
  const straddles = [...patchesRecent].some((p) => !patchesEarlier.has(p));
  console.log(
    `  last ${WINDOW} games:     patches ${[...patchesRecent].join(", ")}\n` +
      `  previous ${WINDOW} games: patches ${[...patchesEarlier].join(", ")}\n` +
      `  → the window pair ${straddles ? "**STRADDLES** a patch change" : "sits inside one patch"}.`,
  );
  console.log(
    `\nA straddling pair measures Valve as much as the player, and nothing in a\n` +
      `drift number says which. Any spec built on this owes that check per player.`,
  );

  // ── §6 reach ──────────────────────────────────────────────────────────────
  console.log(`\n## 6. Reach\n`);
  const heroCounts = new Map<number, number>();
  for (const game of games) {
    heroCounts.set(game.heroId, (heroCounts.get(game.heroId) ?? 0) + 1);
  }
  const heroesWithTwoWindows = [...heroCounts.values()].filter(
    (n) => n >= 2 * WINDOW,
  ).length;
  console.log(
    `  ${games.length} games carry purchases — a hero-agnostic drift line could\n` +
      `  reach every one of them once ${2 * WINDOW} games exist.\n` +
      `  ${heroesWithTwoWindows} of ${heroesPlayed} heroes have ${2 * WINDOW}+ games, i.e. enough\n` +
      `  for a PER-HERO window pair.\n\n` +
      `  Compare: the lane duel reaches 4 reports, non-hero deaths 22, rotation\n` +
      `  deaths 52 — all capped by a 9.8% parse rate this axis does not pay.`,
  );
} finally {
  await db.$client.end();
}
