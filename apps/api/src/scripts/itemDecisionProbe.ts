import {
  bracketPairKey,
  bracketPairLabel,
  type Bracket,
  type Match,
  type PlayerPerformance,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createDb } from "../db";
import { matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Item purchases — PRE-FLIGHT measurement, before any spec.
 * **0 vendor calls**: the durable `matches` cache only.
 *
 *   pnpm probe:item-decisions
 *
 * `docs/EVENT-SOURCES.md` found this to be the one unused discrete-event stream
 * that is NOT gated on capture coverage: `stats.itemPurchases` sits on every one
 * of the cached matches, ~420k events, while every tier-3 finding we ship
 * reaches ~9% of reports. SPEC-0023 recorded item timings as having "no STRATZ
 * equivalent that anyone has confirmed"; SPEC-0022's refetch answered that on
 * 2026-07-29 and nobody built on it.
 *
 * **The hypothesis under test, and it is falsifiable in one number.** An item
 * TIMESTAMP on its own is the banal defect `.claude/rules/analysis-quality.md`
 * opens by naming — Dotabuff shows item timings. But purchases should stratify:
 * an expensive item measures FARM, while a cheap consumable measures a
 * DECISION. A TP scroll costs ~50 gold, so how many you bought is a habit, not
 * a proxy for GPM. If that split is in the data, the lesson lives in it. If
 * every item correlates with GPM alike, items are tier-1 in new clothes and the
 * wave ends with a report.
 *
 * **Two deliberate refusals, both of which make the output harder to read and
 * the measurement honest.**
 *
 *  1. **Nothing is named.** When this probe was written no VERIFIED id→name
 *     table existed and writing one from memory is exactly the unverified
 *     table ADR-0015 bans and §F refused for npcIds. That premise expired on
 *     2026-08-09: `data/mechanics-snapshot.json` (Valve's datafeed) was
 *     joined 6/6 against STRATZ ids on match 8934399513, so the repo DOES
 *     hold a verified table now — `itemHistoryProbe.ts` uses it. This probe
 *     stays id-only anyway: its tables are the SPEC-0042/0043 record and
 *     renaming their rows would orphan every number quoted from them.
 *  2. **The raw payload is read directly**, because `itemPurchases` is not on
 *     `PlayerPerformance` — nothing downstream can see it yet. Mapping it at
 *     the edge is the spec's job, and doing that before the measurement says
 *     whether there is anything to map is the order that was wrong three times
 *     this week.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Ids seen on fewer player-slots than this are the tail — no correlation
 * computed on them, because r over a handful of points is noise wearing a
 * decimal point. */
const MIN_SLOTS_FOR_A_VERDICT = 300;

/** Below the duel's own r against cs@10 (0.801) by a wide margin. Not a
 * calibrated threshold — a reading aid for the table, and the table prints the
 * raw number so the reader can disagree. */
const DECISION_R_CEILING = 0.3;

const percentile = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) return NaN;
  return sorted[
    Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  ]!;
};

const median = (values: readonly number[]): number =>
  percentile(
    [...values].sort((a, b) => a - b),
    50,
  );

const summarize = (values: readonly number[], digits = 2): string => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    `p10=${percentile(sorted, 10).toFixed(digits)} ` +
    `p50=${percentile(sorted, 50).toFixed(digits)} ` +
    `p90=${percentile(sorted, 90).toFixed(digits)}`
  );
};

/** Pearson r. NaN below two pairs or on a constant series — a correlation
 * nobody can compute must not read as 0. */
function pearson(pairs: readonly (readonly [number, number])[]): number {
  if (pairs.length < 2) return NaN;
  const n = pairs.length;
  const meanA = pairs.reduce((sum, [a]) => sum + a, 0) / n;
  const meanB = pairs.reduce((sum, [, b]) => sum + b, 0) / n;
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

interface Purchase {
  time: number;
  itemId: number;
}

/** One player-slot's purchases, with the numbers a verdict needs beside them. */
interface Slot {
  gpm: number;
  durationMinutes: number;
  bracket?: Bracket;
  /** Coarse and available more often than `role` — enough for "is this a
   * core", which is the only question pooling asks. */
  laneRole?: "core" | "light-support" | "hard-support";
  purchases: Purchase[];
}

/** Per-id accumulation across every slot that bought it at least once. */
interface ItemStats {
  slots: number;
  events: number;
  /** (purchases per 10 min, GPM) for every slot that bought it. */
  ratePairs: [number, number][];
  /** (first purchase second, GPM) for every slot that bought it. */
  firstPairs: [number, number][];
  /** (purchases per 10 min, duration minutes) — the normalisation check. */
  durationPairs: [number, number][];
  firstTimes: number[];
  ratesByBracket: Map<Bracket, number[]>;
}

const db = createDb(env.DATABASE_URL);

try {
  const rows = await db
    .select({ matchId: matches.matchId, raw: matches.raw })
    .from(matches);

  const slots: Slot[] = [];
  let unmappable = 0;
  let noPurchases = 0;
  let misaligned = 0;
  const controlNetworth: [number, number][] = [];
  const controlLastHits: [number, number][] = [];
  const controlDuration: [number, number][] = [];
  let matchesAllCovered = 0;
  let matchesNoneCovered = 0;

  for (const row of rows) {
    let match: Match;
    try {
      match = mapStratzMatch(row.raw);
    } catch {
      unmappable += 1;
      continue;
    }
    const durationMinutes = match.durationSeconds / 60;
    if (durationMinutes <= 0) continue;

    // The raw players array, in the SAME order the mapper produced its own —
    // the mapper preserves payload order, which is what lets the two be zipped.
    const rawPlayers = ((row.raw as Record<string, unknown>).players ??
      []) as Record<string, unknown>[];

    match.players.forEach((player: PlayerPerformance, index: number) => {
      // THE LOAD-BEARING ASSUMPTION, checked rather than trusted: the mapper
      // maps `players` in payload order (`map.ts:229`), which is the only
      // reason a raw row may be zipped to a mapped one by index. If that ever
      // stops holding, every correlation below attaches one player's GPM to
      // another's purchases and comes out uniformly near zero — which is
      // indistinguishable from "there is no signal here", the exact conclusion
      // this probe exists to draw honestly.
      const rawAccount = rawPlayers[index]?.steamAccountId;
      if (
        typeof rawAccount === "number" &&
        rawAccount !== player.steamAccountId
      ) {
        misaligned += 1;
        return;
      }
      const stats = rawPlayers[index]?.stats as
        { itemPurchases?: Purchase[] } | undefined;
      // The vendor sends `null`, not an absent key, on slots it has no
      // purchases for — measured, and worth the explicit branch: `?? []` here
      // would silently turn "the vendor said nothing" into "this player bought
      // nothing", which is the fabricated-zero the rules forbid.
      const purchases = stats?.itemPurchases;
      if (!Array.isArray(purchases) || purchases.length === 0) {
        noPurchases += 1;
        return;
      }
      if (player.networth !== undefined) {
        controlNetworth.push([player.networth, player.goldPerMinute]);
      }
      controlLastHits.push([player.lastHits, player.goldPerMinute]);
      controlDuration.push([durationMinutes, player.goldPerMinute]);
      slots.push({
        gpm: player.goldPerMinute,
        durationMinutes,
        ...(match.bracket === undefined ? {} : { bracket: match.bracket }),
        ...(player.laneRole === undefined ? {} : { laneRole: player.laneRole }),
        purchases,
      });
    });
    // Is the gap per MATCH (a caching-era artefact the refetch can close) or
    // per PLAYER (a vendor limit that caps reach forever)? The two have
    // opposite consequences, and only this split tells them apart.
    const covered = match.players.filter((_, index) => {
      const stats = rawPlayers[index]?.stats as
        { itemPurchases?: unknown } | undefined;
      return (
        Array.isArray(stats?.itemPurchases) && stats.itemPurchases.length > 0
      );
    }).length;
    if (covered === match.players.length) matchesAllCovered += 1;
    else if (covered === 0) matchesNoneCovered += 1;
  }

  const byItem = new Map<number, ItemStats>();
  for (const slot of slots) {
    const counts = new Map<number, number>();
    const firsts = new Map<number, number>();
    for (const purchase of slot.purchases) {
      counts.set(purchase.itemId, (counts.get(purchase.itemId) ?? 0) + 1);
      const seen = firsts.get(purchase.itemId);
      if (seen === undefined || purchase.time < seen) {
        firsts.set(purchase.itemId, purchase.time);
      }
    }
    for (const [itemId, count] of counts) {
      const stats = byItem.get(itemId) ?? {
        slots: 0,
        events: 0,
        ratePairs: [],
        firstPairs: [],
        durationPairs: [],
        firstTimes: [],
        ratesByBracket: new Map<Bracket, number[]>(),
      };
      const ratePer10 = (10 * count) / slot.durationMinutes;
      stats.slots += 1;
      stats.events += count;
      stats.ratePairs.push([ratePer10, slot.gpm]);
      stats.firstPairs.push([firsts.get(itemId)!, slot.gpm]);
      stats.durationPairs.push([ratePer10, slot.durationMinutes]);
      stats.firstTimes.push(firsts.get(itemId)!);
      if (slot.bracket !== undefined) {
        const pair = bracketPairKey(slot.bracket);
        const list = stats.ratesByBracket.get(pair) ?? [];
        list.push(ratePer10);
        stats.ratesByBracket.set(pair, list);
      }
      byItem.set(itemId, stats);
    }
  }

  const frequent = [...byItem]
    .filter(([, stats]) => stats.slots >= MIN_SLOTS_FOR_A_VERDICT)
    .sort((a, b) => b[1].events - a[1].events);

  console.log("# Item purchases — pre-flight, before any spec\n");
  console.log(
    `${rows.length} cached matches (${unmappable} unmappable), ` +
      `**${slots.length}** player-slots carrying purchases ` +
      `(${noPurchases} without). **${byItem.size}** distinct item ids, ` +
      `${slots.reduce((sum, slot) => sum + slot.purchases.length, 0)} events. ` +
      `0 vendor calls.\n`,
  );
  console.log(
    "**Nothing below is named — by record-stability, not necessity.** A " +
      "verified id→name table exists since 2026-08-09 " +
      "(`data/mechanics-snapshot.json`, joined 6/6 against STRATZ ids); these " +
      "tables stay id-keyed because they are the SPEC-0042/0043 record.\n",
  );

  if (misaligned > 0) {
    console.log(
      `> ⚠ **${misaligned} player-slots were dropped because the raw row and ` +
        `the mapped one disagreed about whose account it is.** Every number ` +
        `below is suspect until that is understood.\n`,
    );
  }

  // Bought more than once per buyer ⇒ a consumable, where a RATE is the
  // meaningful quantity. Bought once ⇒ the rate is mechanically 10/duration
  // and says nothing; its TIMING is the question instead. This split is not a
  // taste: the first run's `r(rate, duration)` column came back at -0.7..-0.9
  // for single-purchase ids, which is that artefact and nothing else.
  const perBuyer = (stats: ItemStats): number => stats.events / stats.slots;
  const CONSUMABLE_MIN_PER_BUYER = 1.5;

  console.log("## 0. Control — does the method detect a correlation at all?\n");
  console.log(
    "Every correlation below came back small, and a uniformly small r is what " +
      "a BROKEN pairing looks like as much as a real null. So the method is " +
      "run first against pairs whose answer is known: net worth and last hits " +
      "against GPM are the same quantity seen twice and must come out high. If " +
      "they do not, nothing further in this file may be read as a finding.\n",
  );
  const control: [string, [number, number][]][] = [
    ["net worth vs GPM", controlNetworth],
    ["last hits vs GPM", controlLastHits],
    ["duration vs GPM", controlDuration],
  ];
  console.log("| pair | n | r |\n| --- | ---: | ---: |");
  for (const [label, pairs] of control) {
    console.log(
      `| ${label} | ${pairs.length} | ${pearson(pairs).toFixed(3)} |`,
    );
  }
  console.log("");

  console.log("## 1 + 2. Inventory and the banality axis\n");
  console.log(
    "**Consumables and one-off items are separated, and that is a correction " +
      "the first run forced.** For an item bought exactly once, a rate per 10 " +
      "minutes is mechanically `10/duration` and measures game length — the " +
      "`r(rate, duration)` column came back at −0.7…−0.9 on those ids. So a " +
      "rate is only computed where it means something, and one-off items are " +
      "judged on their TIMING instead.\n",
  );
  console.log(
    "`r(rate, GPM)` is the gate: high means the item is a proxy for farm and a " +
      "finding on it restates a tier-1 row the reports have carried since v1a. " +
      "The reference, recorded before the run: SPEC-0039's last-hit half sits " +
      "at **r = 0.801** against cs@10 and shipped knowing it.\n",
  );
  const consumables = frequent.filter(
    ([, stats]) => perBuyer(stats) >= CONSUMABLE_MIN_PER_BUYER,
  );
  const oneOffs = frequent.filter(
    ([, stats]) => perBuyer(stats) < CONSUMABLE_MIN_PER_BUYER,
  );

  console.log(
    `### Consumables — ${consumables.length} ids bought ≥${CONSUMABLE_MIN_PER_BUYER}× ` +
      `per buyer, where a RATE means something\n`,
  );
  console.log(
    "| item id | slots | per buyer | per 10 min (p10/p50/p90) | r(rate, GPM) | r(rate, dur) |",
  );
  console.log("| ---: | ---: | ---: | --- | ---: | ---: |");
  for (const [itemId, stats] of consumables.slice(0, 15)) {
    const rates = stats.ratePairs.map(([rate]) => rate);
    console.log(
      `| ${itemId} | ${stats.slots} | ${perBuyer(stats).toFixed(1)} | ` +
        `${summarize(rates)} | ${pearson(stats.ratePairs).toFixed(3)} | ` +
        `${pearson(stats.durationPairs).toFixed(3)} |`,
    );
  }

  console.log(
    `\n### One-off items — ${oneOffs.length} ids, judged on TIMING because a ` +
      `rate would only measure game length\n`,
  );
  console.log(
    "| item id | slots | per buyer | first buy s (p10/p50/p90) | r(first, GPM) |",
  );
  console.log("| ---: | ---: | ---: | --- | ---: |");
  for (const [itemId, stats] of oneOffs.slice(0, 15)) {
    console.log(
      `| ${itemId} | ${stats.slots} | ${perBuyer(stats).toFixed(2)} | ` +
        `${summarize(stats.firstTimes, 0)} | ` +
        `${pearson(stats.firstPairs).toFixed(3)} |`,
    );
  }

  const decisionItems = frequent.filter(
    ([, stats]) => Math.abs(pearson(stats.ratePairs)) < DECISION_R_CEILING,
  );
  const farmItems = frequent.filter(
    ([, stats]) => Math.abs(pearson(stats.ratePairs)) >= DECISION_R_CEILING,
  );
  console.log(
    `\n**${decisionItems.length} of ${frequent.length}** frequent ids sit below ` +
      `|r| ${DECISION_R_CEILING} against GPM — the candidate DECISION layer. ` +
      `${farmItems.length} sit at or above it, i.e. they mostly restate farm.\n`,
  );

  console.log("## 3. Is there anything to compare against — brackets\n");
  console.log(
    "The risk recorded before the run: SPEC-0040 measured the duel's gap " +
      "distribution as IDENTICAL across all four brackets, so a bracket " +
      "comparison bought patch-resilience and no rank discrimination. If that " +
      "repeats here, the comparison has to be against the player's OWN history, " +
      "and that must be visible in the numbers rather than chosen by taste.\n",
  );
  // The four PAIRS, keyed by their lower medal — the same grouping ADR-0017
  // fixed for the duel benchmarks, so the two tables can never disagree about
  // which bracket a player is in.
  const brackets: Bracket[] = ["herald", "crusader", "legend", "divine"];
  console.log(
    "**Consumables only.** A one-off item's rate is `10/duration`, so putting " +
      "it in this table would report that one bracket plays shorter games and " +
      "call it an itemisation difference.\n",
  );
  // Game length by bracket, because a consumable RATE is per 10 minutes and a
  // bracket that plays shorter games would show a higher rate for every item at
  // once. Without this row a duration difference reads as an itemisation
  // lesson — and id 1123, the widest spread below, also carries the strongest
  // duration correlation, which is exactly what that confound looks like.
  const durationByBracket = new Map<Bracket, number[]>();
  for (const slot of slots) {
    if (slot.bracket === undefined) continue;
    const pair = bracketPairKey(slot.bracket);
    const list = durationByBracket.get(pair) ?? [];
    list.push(slot.durationMinutes);
    durationByBracket.set(pair, list);
  }
  console.log(
    `| item id | r(rate,GPM) | r(rate,dur) | ${brackets.map(bracketPairLabel).join(" | ")} | spread |`,
  );
  console.log(
    `| ---: | ---: | ---: | ${brackets.map(() => "---:").join(" | ")} | ---: |`,
  );
  const durations = brackets.map((bracket) => {
    const values = durationByBracket.get(bracket);
    return values === undefined || values.length < 50 ? NaN : median(values);
  });
  console.log(
    `| _median game minutes_ | — | — | ` +
      `${durations.map((d) => (Number.isNaN(d) ? "—" : d.toFixed(1))).join(" | ")} | ` +
      `${(Math.max(...durations.filter((d) => !Number.isNaN(d))) - Math.min(...durations.filter((d) => !Number.isNaN(d)))).toFixed(1)} |`,
  );
  for (const [itemId, stats] of consumables.slice(0, 15)) {
    const medians = brackets.map((bracket) => {
      const values = stats.ratesByBracket.get(bracket);
      return values === undefined || values.length < 50 ? NaN : median(values);
    });
    const known = medians.filter((value) => !Number.isNaN(value));
    const spread =
      known.length < 2 ? NaN : Math.max(...known) - Math.min(...known);
    console.log(
      `| ${itemId} | ${pearson(stats.ratePairs).toFixed(3)} | ` +
        `${pearson(stats.durationPairs).toFixed(3)} | ` +
        `${medians.map((m) => (Number.isNaN(m) ? "—" : m.toFixed(2))).join(" | ")} | ` +
        `${Number.isNaN(spread) ? "—" : spread.toFixed(2)} |`,
    );
  }
  console.log(
    "\nA spread near zero means every bracket buys it at the same rate and " +
      "there is no bracket lesson in it, however uncorrelated with farm it is.\n",
  );

  console.log("## 3b. The same question WITHIN a role\n");
  console.log(
    "Pooling roles is what killed the duel's signal until SPEC-0040 split it " +
      "core-against-core, and consumables are the most role-bound thing on the " +
      "list — a support buys wards, a carry does not. So the bracket question " +
      "is asked again inside one role at a time. Only pairs with ≥50 slots " +
      "print.\n",
  );
  const roles: NonNullable<Slot["laneRole"]>[] = [
    "core",
    "light-support",
    "hard-support",
  ];
  console.log(
    `| item id | role | ${brackets.map(bracketPairLabel).join(" | ")} | spread |`,
  );
  console.log(
    `| ---: | --- | ${brackets.map(() => "---:").join(" | ")} | ---: |`,
  );
  for (const [itemId] of consumables.slice(0, 5)) {
    for (const role of roles) {
      const medians = brackets.map((bracket) => {
        const rates = slots
          .filter(
            (slot) =>
              slot.laneRole === role &&
              slot.bracket !== undefined &&
              bracketPairKey(slot.bracket) === bracket,
          )
          .map((slot) => {
            const count = slot.purchases.filter(
              (purchase) => purchase.itemId === itemId,
            ).length;
            return (10 * count) / slot.durationMinutes;
          });
        return rates.length < 50 ? NaN : median(rates);
      });
      const known = medians.filter((value) => !Number.isNaN(value));
      if (known.length < 2) continue;
      console.log(
        `| ${itemId} | ${role} | ` +
          `${medians.map((m) => (Number.isNaN(m) ? "—" : m.toFixed(2))).join(" | ")} | ` +
          `${(Math.max(...known) - Math.min(...known)).toFixed(2)} |`,
      );
    }
  }
  console.log(
    "\nNote the denominator changes here: every slot of the role is counted, " +
      "including those that bought NONE of the item, so these medians are not " +
      "comparable with table 3's buyers-only ones. That is deliberate — " +
      '"how much does a support at this rank buy" is the question a report ' +
      "would ask, and it must include the supports who bought nothing.\n",
  );

  console.log("## 4. Reach — and a correction to `docs/EVENT-SOURCES.md`\n");
  const totalSlots = slots.length + noPurchases;
  console.log(
    `That note said the stream "sits on every one of the cached matches". At ` +
      `the MATCH level that is true — the key is present on all ${rows.length}. ` +
      `At the SLOT level it is not: **${slots.length} of ${totalSlots} ` +
      `(${((100 * slots.length) / Math.max(totalSlots, 1)).toFixed(1)}%)** ` +
      `player-slots carry a non-empty array and the rest carry \`null\`. Reach ` +
      `is a per-player question, so the slot number is the honest one.\n`,
  );
  console.log(
    "| matches whose viewer-side slots ALL carry purchases | matches with NONE | mixed |",
  );
  console.log("| ---: | ---: | ---: |");
  console.log(
    `| ${matchesAllCovered} | ${matchesNoneCovered} | ` +
      `${rows.length - matchesAllCovered - matchesNoneCovered} |\n`,
  );
  console.log(
    "All-or-nothing per match points at WHEN a match was cached rather than at " +
      "the player: SPEC-0022's refetch widened the query on 2026-07-29, and " +
      "anything cached before it and never refetched cannot carry the field. " +
      "A mixed split would mean the opposite — that the vendor withholds it per " +
      "player — and would cap reach permanently.\n",
  );
} finally {
  await db.$client.end();
}
