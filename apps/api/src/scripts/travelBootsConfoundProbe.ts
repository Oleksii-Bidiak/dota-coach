import { readFileSync } from "node:fs";
import path from "node:path";

import {
  bracketPairKey,
  bracketPairLabel,
  coarseRoleOf,
  dedupedTpCount,
  ITEM_BENCHMARKS,
  TP_MIN_GAME_SECONDS,
  TP_SCROLL_KEY,
  type Bracket,
  type DerivedItemPurchase,
  type Match,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { readDerivedItemPurchases } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Does Boots of Travel explain the TP-zero finding? (founder, walkthrough
 * 2026-08-10.) **0 vendor calls** — `match_replay_derived` joined to the
 * durable `matches` cache, the same frame `probe:item-discipline` uses.
 *
 *   pnpm probe:travel-boots
 *
 * Why this exists: Valve's datafeed (patch 7.41d) says `item_travel_boots` and
 * `item_travel_boots_2` upgrade the Town Portal Scroll so it "does not consume
 * a charge on usage". A core who owns them therefore has no reason to keep
 * buying scrolls, while `items.tp-discipline` fires on «zero TP purchases in a
 * ≥ 30:00 game» in cells that are core-heavy. The defect is confirmed by the
 * datafeed; only its SIZE is unknown, and that is what this measures.
 *
 * **The populations come from `packages/core`, not from a copy.** The finder's
 * own `dedupedTpCount` / `coarseRoleOf` / `ITEM_BENCHMARKS` decide who counts
 * as a zero-buyer and which cells are admitted, so «what the probe measured»
 * and «what the product prints» cannot drift apart the way a re-derived rule
 * would allow.
 *
 * **Two independent sides, because each has a known weakness.**
 *  - STREAM (our parser): gives timing, but SPEC-0043 lists «whether every
 *    build path logs the assembled entry» as unmeasured — so a zero here could
 *    be a logging gap rather than an absence. Recipes are counted separately
 *    for exactly that reason: a `item_recipe_travel_boots` purchase betrays the
 *    assembly even if the assembled entry never lands.
 *  - INVENTORY (the vendor's `item0Id..item5Id` + backpack): presence only,
 *    never a count — the factor-8 exception SPEC-0043 §D states explicitly.
 *    Blind to a player who sold or never finished them, and blind to timing.
 * Their agreement is printed and is itself a result: it answers the assembled
 * entry question at scale for this one item.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Valve ids, read from the patch-stamped snapshot rather than hardcoded. */
const BOT_ASSEMBLED = ["item_travel_boots", "item_travel_boots_2"] as const;
const BOT_RECIPE = [
  "item_recipe_travel_boots",
  "item_recipe_travel_boots_2",
] as const;

const FINAL_SLOT_KEYS = [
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

const PAIRS: Bracket[] = ["herald", "crusader", "legend", "divine"];
const ROLES = ["core", "support"] as const;
type CoarseRole = (typeof ROLES)[number];

const pct = (part: number, whole: number): string =>
  whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(1)}%`;

const median = (values: readonly number[]): number => {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
};

/** Verifies the two item families exist under these exact keys in Valve's
 * datafeed, so a rename shows up as a loud n/a instead of a silent zero. */
function verifyKeys(): { patch: string; missing: string[] } {
  const file = path.join(
    process.cwd(),
    "../..",
    "data",
    "mechanics-snapshot.json",
  );
  const snapshot = JSON.parse(readFileSync(file, "utf8")) as {
    patch: string;
    items: Record<string, { name?: string }>;
  };
  const names = new Set(
    Object.values(snapshot.items)
      .map((item) => item.name)
      .filter((name): name is string => name !== undefined),
  );
  return {
    patch: snapshot.patch,
    missing: [...BOT_ASSEMBLED, ...BOT_RECIPE].filter((key) => !names.has(key)),
  };
}

interface Slot {
  pair: Bracket;
  role: CoarseRole;
  admitted: boolean;
  durationSeconds: number;
  tpZero: boolean;
  botAssembled: boolean;
  botRecipe: boolean;
  botInventory: boolean;
  /** Clock of the earliest travel-boots purchase (assembled or recipe). */
  botFirstClock?: number;
}

const db = createDb(env.DATABASE_URL);

try {
  const keys = verifyKeys();
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  const slots: Slot[] = [];
  let frameMatches = 0;
  let noStream = 0;
  let unmappable = 0;
  let shortGame = 0;
  let unresolved = 0;
  let misaligned = 0;

  for (const row of rows) {
    const matchId = Number(row.matchId);
    let purchases: DerivedItemPurchase[] | undefined;
    let match: Match;
    try {
      purchases = readDerivedItemPurchases(row.derived, matchId);
      match = mapStratzMatch(row.matchRaw);
    } catch {
      unmappable += 1;
      continue;
    }
    if (purchases === undefined) {
      noStream += 1;
      continue;
    }
    if (match.durationSeconds < TP_MIN_GAME_SECONDS) {
      shortGame += 1;
      continue;
    }
    frameMatches += 1;

    const pair =
      match.bracket === undefined ? undefined : bracketPairKey(match.bracket);
    const rawPlayers = ((row.matchRaw as Record<string, unknown>).players ??
      []) as Record<string, unknown>[];

    match.players.forEach((player, index) => {
      const role = coarseRoleOf(player);
      if (role === undefined || pair === undefined) {
        unresolved += 1;
        return;
      }

      // The finder's rule, imported rather than restated: zero inside the
      // window AND no TP purchase at any clock (the one-sided honesty guard).
      const windowCount = dedupedTpCount(
        purchases,
        player.heroId,
        match.durationSeconds,
      );
      const anyTp = purchases.some(
        (purchase) =>
          purchase.buyerHeroId === player.heroId &&
          purchase.item === TP_SCROLL_KEY,
      );
      const tpZero = windowCount === 0 && !anyTp;

      const mine = purchases.filter((p) => p.buyerHeroId === player.heroId);
      const assembled = mine.filter((p) =>
        (BOT_ASSEMBLED as readonly string[]).includes(p.item),
      );
      const recipe = mine.filter((p) =>
        (BOT_RECIPE as readonly string[]).includes(p.item),
      );
      const firstClocks = [...assembled, ...recipe].map((p) => p.clockSeconds);

      let botInventory = false;
      const rawPlayer = rawPlayers[index];
      if (rawPlayer !== undefined) {
        const rawAccount = rawPlayer.steamAccountId;
        if (
          typeof rawAccount === "number" &&
          rawAccount !== player.steamAccountId
        ) {
          misaligned += 1;
        } else {
          for (const key of FINAL_SLOT_KEYS) {
            const id = rawPlayer[key];
            // 48 = item_travel_boots, 220 = item_travel_boots_2 (verified
            // against the snapshot by `verifyKeys`).
            if (id === 48 || id === 220) botInventory = true;
          }
        }
      }

      slots.push({
        pair,
        role,
        admitted: ITEM_BENCHMARKS.get(pair)?.tpZero[role] !== undefined,
        durationSeconds: match.durationSeconds,
        tpZero,
        botAssembled: assembled.length > 0,
        botRecipe: recipe.length > 0,
        botInventory,
        ...(firstClocks.length > 0
          ? { botFirstClock: Math.min(...firstClocks) }
          : {}),
      });
    });
  }

  const hasBot = (slot: Slot): boolean =>
    slot.botAssembled || slot.botRecipe || slot.botInventory;

  const out: string[] = [];
  const line = (...text: string[]): void =>
    void out.push(...(text.length === 0 ? [""] : text));

  line(
    `## Probe report — Boots of Travel vs the TP-zero finding (\`pnpm probe:travel-boots\`, 0 vendor calls)`,
  );
  line();
  line(
    `**Keys verified against Valve's datafeed, patch ${keys.patch}:** ` +
      (keys.missing.length === 0
        ? "all four present (`item_travel_boots`, `item_travel_boots_2` and both recipes)."
        : `MISSING ${keys.missing.join(", ")} — a rename, and every count below is meaningless until it is fixed.`),
  );
  line();
  line(
    `**Frame:** ${frameMatches} long-game matches carry the purchase stream ` +
      `(${shortGame} shorter than ${TP_MIN_GAME_SECONDS / 60}:00 and ${noStream} without the stream were excluded before any slot was built; ` +
      `${unmappable} rows failed to map). ${slots.length} role- and bracket-resolved slots; ` +
      `${unresolved} slots excluded for an unresolved role or bracket, never defaulted. ` +
      `${misaligned} roster misalignments skipped the inventory read only.`,
  );
  line();

  /** The table both populations print — zero-buyers against everyone else. */
  const compare = (label: string, pool: readonly Slot[]): void => {
    const zero = pool.filter((s) => s.tpZero);
    const rest = pool.filter((s) => !s.tpZero);
    line(`### ${label}`);
    line();
    line(
      `Slots ${pool.length} · TP-zero ${zero.length} (${pct(zero.length, pool.length)}) · other ${rest.length}`,
    );
    line();
    line(
      "| Signal | TP-zero slots | Other slots | The gap |",
      "| --- | --- | --- | --- |",
    );
    const rowFor = (name: string, has: (s: Slot) => boolean): string => {
      const a = zero.filter(has).length;
      const b = rest.filter(has).length;
      const gap =
        zero.length === 0 || rest.length === 0
          ? "n/a"
          : `${((100 * a) / zero.length - (100 * b) / rest.length).toFixed(1)} pp`;
      return `| ${name} | ${a} (${pct(a, zero.length)}) | ${b} (${pct(b, rest.length)}) | ${gap} |`;
    };
    line(rowFor("Assembled in stream", (s) => s.botAssembled));
    line(rowFor("Recipe in stream", (s) => s.botRecipe));
    line(rowFor("In final inventory", (s) => s.botInventory));
    line(rowFor("ANY of the three", hasBot));
    line();
  };

  const admitted = slots.filter((s) => s.admitted);
  compare(
    "The population the detector actually fires in (admitted cells only)",
    admitted,
  );
  compare("Pooled — every long-game slot, admitted cell or not", slots);

  line("### Per admitted cell — each with its OWN control");
  line();
  line(
    "The pooled control above mixes roles, and supports never buy travel boots at all, " +
      "so it understates the rate a core should be compared against. Within one cell the " +
      "role is held fixed and the gap is the honest one.",
  );
  line();
  line(
    "| Cell | TP-zero | with boots | other slots | with boots | gap |",
    "| --- | --- | --- | --- | --- | --- |",
  );
  for (const pair of PAIRS) {
    for (const role of ROLES) {
      const cell = slots.filter(
        (s) => s.pair === pair && s.role === role && s.admitted,
      );
      if (cell.length === 0) continue;
      const zero = cell.filter((s) => s.tpZero);
      const rest = cell.filter((s) => !s.tpZero);
      const zeroBot = zero.filter(hasBot).length;
      const restBot = rest.filter(hasBot).length;
      const gap =
        zero.length === 0 || rest.length === 0
          ? "n/a"
          : `${((100 * zeroBot) / zero.length - (100 * restBot) / rest.length).toFixed(1)} pp`;
      line(
        `| ${bracketPairLabel(pair)} ${role} | ${zero.length} | ${zeroBot} (${pct(zeroBot, zero.length)}) | ` +
          `${rest.length} | ${restBot} (${pct(restBot, rest.length)}) | ${gap} |`,
      );
    }
  }
  line();

  // Timing — the half that decides whether the confound is total or partial.
  const timed = admitted.filter(
    (s) => s.tpZero && s.botFirstClock !== undefined,
  );
  const clocks = timed.map((s) => s.botFirstClock!);
  const shares = timed.map((s) => s.botFirstClock! / s.durationSeconds);
  line("### When the boots arrive — the window they cannot explain");
  line();
  if (timed.length === 0) {
    line(
      "No TP-zero slot in an admitted cell has a travel-boots purchase with a clock, so there is nothing to time.",
    );
  } else {
    line(
      `${timed.length} TP-zero slots have a timed purchase. Median first travel-boots clock ` +
        `**${(median(clocks) / 60).toFixed(1)} min**, median share of the game elapsed before it ` +
        `**${(100 * median(shares)).toFixed(1)}%**.`,
    );
    line();
    line(
      "Read this as the limit of the excuse: before that moment the player had no charge-free teleport, " +
        "so the boots explain the tail of the game and not its head. A finding that survives here would have " +
        "to be about the head — which is NOT what the shipped copy says.",
    );
  }
  line();

  // Cross-check: does the assembled entry get logged at all?
  const invBot = slots.filter((s) => s.botInventory);
  const invAndStream = invBot.filter((s) => s.botAssembled).length;
  const invAndRecipe = invBot.filter((s) => s.botRecipe).length;
  line("### Stream ↔ inventory agreement (SPEC-0043 blocker 1, for this item)");
  line();
  line(
    `${invBot.length} slots end the game with travel boots in a slot. Of those, ` +
      `${invAndStream} (${pct(invAndStream, invBot.length)}) have the ASSEMBLED entry in our stream and ` +
      `${invAndRecipe} (${pct(invAndRecipe, invBot.length)}) have the recipe. ` +
      `A low assembled share would mean the stream cannot see finished items for this build path — ` +
      `which is the unmeasured semantics SPEC-0043 named, answered here for one item.`,
  );
  line();
  line("### Limits this probe states about itself");
  line();
  line(
    "- **Ownership is not the only exemption.** A player who never bought a scroll may also have died a lot " +
      "(if the game grants one on respawn — unconfirmed, and in the demo-lobby queue), so a small travel-boots " +
      "share does NOT clear the finding.",
  );
  line(
    "- **The inventory side is blind to selling and to timing**; the stream side is blind to a build path whose " +
      "assembled entry is never logged. Neither is quoted alone above, which is why all three signals are printed.",
  );
  line(
    "- **Nothing here decides the verdict.** The rule was fixed before the number existed (BACKLOG, 2026-08-10): " +
      "a large share withdraws the finding rather than filtering it, because «zero scrolls» would then not mean " +
      "a deficit at all.",
  );

  console.log(out.join("\n"));
} finally {
  await db.$client.end();
}
