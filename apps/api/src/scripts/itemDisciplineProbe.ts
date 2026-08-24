import { readFileSync } from "node:fs";
import path from "node:path";

import {
  bracketPairKey,
  bracketPairLabel,
  isLaneCore,
  type Bracket,
  type DerivedItemPurchase,
  type Match,
  type PlayerPerformance,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { readDerivedItemPurchases } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * SPEC-0043 pre-flight — the ten pre-registered factors, and NOTHING else.
 * **0 vendor calls**: `match_replay_derived` joined to the durable `matches`
 * cache. Its report is pasted at the top of the spec before §B's bars freeze;
 * adding a factor here is a spec change in the same commit.
 *
 *   pnpm probe:item-discipline
 *
 * Replay-only on both sides by construction (SPEC-0042 §D): every purchase
 * number below comes from our parser's banked stream, never from the vendor's
 * `itemPurchases` — the two count different quantities (components, recipes,
 * the dispenser pseudo-item) and must not meet. The ONE deliberate exception
 * is factor 8, which compares stream PRESENCE against the vendor's final
 * INVENTORY (`item0Id..item5Id`) — an inventory is not a purchase count, and
 * the spec states that distinction as what keeps the factor legal.
 *
 * Conservative defaults this probe fixes for the generator to copy (recorded
 * here because the spec's §B says one rule ships in finder AND generator):
 *
 *  - **Role**: a slot resolves through `isLaneCore` ONLY when the vendor gave
 *    it a `laneRole` or a `role`; a slot with neither is EXCLUDED and counted,
 *    never defaulted to "support" (a default would file every unresolved slot
 *    on one side of the split and skew that cell's distribution).
 *  - **Frame**: every derived row that carries the purchase stream joins its
 *    match's OWN bracket pair — the duel-benchmark rule. No cohort filter:
 *    today that is the SPEC-0042 §C public draw plus the one re-parsed
 *    account match, and the report prints the composition.
 *  - **Buyer join**: `buyerHeroId` against the roster's `heroId`; a purchase
 *    whose buyer is not on the roster was already dropped by the parser.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const TP_KEY = "item_tpscroll";
const SMOKE_KEY = "item_smoke_of_deceit";

/** §C's floor, restated locally until the finder exists to own the export. */
const MIN_CELL = 100;

const PAIRS: Bracket[] = ["herald", "crusader", "legend", "divine"];
const ROLES = ["core", "support"] as const;
type CoarseRole = (typeof ROLES)[number];

const percentile = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) return NaN;
  return sorted[
    Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  ]!;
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

/** The role rule the generator will copy — see the doc comment above. */
function resolvedRole(player: PlayerPerformance): CoarseRole | undefined {
  if (player.laneRole === undefined && player.role === undefined)
    return undefined;
  return isLaneCore(player) ? "core" : "support";
}

/** Valve's datafeed names (patch-stamped snapshot) — factor 8's join only. */
function loadItemNames(): {
  byId: Map<number, string>;
  nameSet: Set<string>;
  patch: string;
} {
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
  const byId = new Map<number, string>();
  for (const [id, item] of Object.entries(snapshot.items)) {
    if (item.name !== undefined) byId.set(Number(id), item.name);
  }
  return { byId, nameSet: new Set(byId.values()), patch: snapshot.patch };
}

interface SlotSample {
  pair: Bracket;
  role: CoarseRole;
  durationMinutes: number;
  gpm: number;
  deaths: number;
  lastHits: number;
  networth?: number;
  /** Deduped TP count with clock in [0, durationSeconds]. */
  tpCount: number;
  tpPer30: number;
  /** Deduped TP count with clock in [0, 1800]; only for games ≥ 30:00. */
  tpBy30?: number;
  smokeCount: number;
}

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

const db = createDb(env.DATABASE_URL);

try {
  const names = loadItemNames();
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  const slots: SlotSample[] = [];
  let frameMatches = 0;
  let noStream = 0;
  let unmappable = 0;
  let noBracket = 0;
  let unresolvedRole = 0;
  let totalRosterSlots = 0;
  let misaligned = 0;

  // Frame-wide event tallies (factors 2, 5, 6).
  let tpEvents = 0;
  let tpPreHorn = 0;
  let tpBeyondDuration = 0;
  let tpDupes = 0;
  let tpTimeDupes = 0;
  let allEvents = 0;
  let allDupes = 0;
  let allTimeDupes = 0;
  let allBeyondDuration = 0;

  // Factor 8 accumulators.
  let finalItems = 0;
  let finalMatched = 0;
  let finalUnnamed = 0;
  const missByName = new Map<string, number>();
  let recipeJudgeable = 0;
  let recipePreceded = 0;

  for (const row of rows) {
    const matchId = Number(row.matchId);
    // One try around both reads (the duelBenchmarks/killerJoin convention): a
    // shape error on ONE row must degrade the report by one row, not abort a
    // whole measurement run with the db handle closing behind it.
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
    const durationMinutes = match.durationSeconds / 60;
    if (durationMinutes <= 0) continue;
    frameMatches += 1;

    const byHero = new Map<number, DerivedItemPurchase[]>();
    for (const purchase of purchases) {
      const list = byHero.get(purchase.buyerHeroId) ?? [];
      list.push(purchase);
      byHero.set(purchase.buyerHeroId, list);
    }
    // Factor 5/6 tallies over every event, not only rostered heroes' — the
    // parser only emits rostered buyers, so the two populations are equal.
    // Duplicates are measured at BOTH granularities because they answer
    // different questions: the clock is second-coarse, so an identical
    // (item, clockSeconds) pair is EITHER a double-logged event OR two honest
    // purchases inside one second — indistinguishable there. `timeSeconds` is
    // the replay's float timestamp: two entries at the exact same instant
    // cannot be two clicks, so that count is the double-logging floor.
    for (const [, events] of byHero) {
      allEvents += events.length;
      const keys = new Set(events.map((e) => `${e.item}@${e.clockSeconds}`));
      allDupes += events.length - keys.size;
      const timeKeys = new Set(events.map((e) => `${e.item}@${e.timeSeconds}`));
      allTimeDupes += events.length - timeKeys.size;
      for (const e of events) {
        if (e.clockSeconds > match.durationSeconds) allBeyondDuration += 1;
      }
      const tp = events.filter((e) => e.item === TP_KEY);
      tpEvents += tp.length;
      const tpKeys = new Set(tp.map((e) => e.clockSeconds));
      tpDupes += tp.length - tpKeys.size;
      const tpTimeKeys = new Set(tp.map((e) => e.timeSeconds));
      tpTimeDupes += tp.length - tpTimeKeys.size;
      for (const e of tp) {
        if (e.clockSeconds < 0) tpPreHorn += 1;
        if (e.clockSeconds > match.durationSeconds) tpBeyondDuration += 1;
      }
    }

    // A match whose bracket the vendor never resolved cannot be filed under a
    // pair — the duel-benchmark rule, verbatim.
    const pair =
      match.bracket === undefined ? undefined : bracketPairKey(match.bracket);
    if (pair === undefined) noBracket += 1;

    const rawPlayers = ((row.matchRaw as Record<string, unknown>).players ??
      []) as Record<string, unknown>[];

    // NOTE: the header sentence "roster slots → frame (excluded)" balances
    // only while `noBracket` is 0 — a role-resolved slot in a bracketless
    // match would leave both counters without being named there.
    match.players.forEach((player, index) => {
      totalRosterSlots += 1;
      const events = byHero.get(player.heroId) ?? [];

      // Deduped window counts — the rule factor 5 records: one purchase per
      // (hero, item, exact timeSeconds). The float instant is the honest key:
      // it removes what cannot be two clicks and keeps a real double-buy that
      // lands inside one clock second (see the factor-5 tallies above).
      const dedupCount = (item: string, upToSeconds: number): number => {
        const instants = new Set<number>();
        for (const e of events) {
          if (e.item !== item) continue;
          if (e.clockSeconds < 0 || e.clockSeconds > upToSeconds) continue;
          instants.add(e.timeSeconds);
        }
        return instants.size;
      };

      const role = resolvedRole(player);
      if (role === undefined) {
        unresolvedRole += 1;
      } else if (pair !== undefined) {
        const tpCount = dedupCount(TP_KEY, match.durationSeconds);
        slots.push({
          pair,
          role,
          durationMinutes,
          gpm: player.goldPerMinute,
          deaths: player.deaths,
          lastHits: player.lastHits,
          ...(player.networth === undefined
            ? {}
            : { networth: player.networth }),
          tpCount,
          tpPer30: (30 * tpCount) / durationMinutes,
          ...(durationMinutes >= 30
            ? { tpBy30: dedupCount(TP_KEY, 1800) }
            : {}),
          smokeCount: dedupCount(SMOKE_KEY, match.durationSeconds),
        });
      }

      // Factor 8 — final inventory vs stream presence. Zipped by index with
      // the itemDecisionProbe alignment check; `neutral0Id` is deliberately
      // not read (a neutral item is a drop, not a purchase).
      const rawPlayer = rawPlayers[index];
      if (rawPlayer === undefined) return;
      const rawAccount = rawPlayer.steamAccountId;
      if (
        typeof rawAccount === "number" &&
        rawAccount !== player.steamAccountId
      ) {
        misaligned += 1;
        return;
      }
      const streamNames = new Set(events.map((e) => e.item));
      for (const key of FINAL_SLOT_KEYS) {
        const id = rawPlayer[key];
        if (typeof id !== "number" || id <= 0) continue;
        const name = names.byId.get(id);
        if (name === undefined) {
          finalUnnamed += 1;
          continue;
        }
        finalItems += 1;
        if (streamNames.has(name)) finalMatched += 1;
        else missByName.set(name, (missByName.get(name) ?? 0) + 1);
      }
      // The recipe signature, over stream entries whose item HAS a recipe id
      // in the snapshot (an item with a free recipe has none and cannot be
      // judged this way — counted out, not counted against).
      for (const entry of events) {
        if (!entry.item.startsWith("item_")) continue;
        if (entry.item.startsWith("item_recipe_")) continue;
        const recipeName = `item_recipe_${entry.item.slice("item_".length)}`;
        if (!names.nameSet.has(recipeName)) continue;
        recipeJudgeable += 1;
        // Explicit "≤ same clock", not an index into a sorted array — a
        // same-second recipe must count regardless of sort-tie order.
        const preceded = events.some(
          (e) => e.item === recipeName && e.clockSeconds <= entry.clockSeconds,
        );
        if (preceded) recipePreceded += 1;
      }
    });
  }

  const cell = (pair: Bracket, role: CoarseRole): SlotSample[] =>
    slots.filter((s) => s.pair === pair && s.role === role);

  console.log("# SPEC-0043 pre-flight — `pnpm probe:item-discipline`\n");
  console.log(
    `${frameMatches} matches carry the purchase stream (${noStream} banked ` +
      `rows predate it, ${unmappable} unmappable), ${noBracket} of them with ` +
      `no resolved bracket. ${totalRosterSlots} roster slots → ` +
      `**${slots.length}** in the role×pair frame (${unresolvedRole} with ` +
      `neither \`laneRole\` nor \`role\` — excluded, never defaulted). ` +
      `Item names: Valve datafeed snapshot, patch ${names.patch}. ` +
      `0 vendor calls.\n`,
  );
  if (misaligned > 0) {
    console.log(
      `> ⚠ ${misaligned} raw slots disagreed with the mapped roster about ` +
        `whose account they are — factor 8 skipped them.\n`,
    );
  }

  console.log("## 1. Method control — known correlations first\n");
  console.log(
    "If these are not high, nothing below may be read as a finding.\n",
  );
  console.log("| pair | n | r |\n| --- | ---: | ---: |");
  const controlNetworth = slots
    .filter((s) => s.networth !== undefined)
    .map((s) => [s.networth!, s.gpm] as const);
  const controlLastHits = slots.map((s) => [s.lastHits, s.gpm] as const);
  console.log(
    `| net worth vs GPM | ${controlNetworth.length} | ` +
      `${pearson(controlNetworth).toFixed(3)} |`,
  );
  console.log(
    `| last hits vs GPM | ${controlLastHits.length} | ` +
      `${pearson(controlLastHits).toFixed(3)} |\n`,
  );

  console.log("## 2. TP distributions — the eight cells\n");
  console.log(
    `Deduped post-horn counts (clock in [0, duration]). Frame-wide: ` +
      `**${tpEvents}** TP events (${tpPreHorn} pre-horn — the key ` +
      `\`${TP_KEY}\` ${tpEvents > 0 ? "exists" : "DOES NOT EXIST"} in this ` +
      `frame).\n`,
  );
  const distributionTable = (metric: (s: SlotSample) => number): void => {
    console.log(
      "| pair | role | n | zero-buyers | p10 | p25 | p50 | p75 |\n" +
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const pair of PAIRS) {
      for (const role of ROLES) {
        const values = cell(pair, role)
          .map(metric)
          .sort((a, b) => a - b);
        if (values.length === 0) continue;
        const zeros = values.filter((v) => v === 0).length;
        console.log(
          `| ${bracketPairLabel(pair)} | ${role} | ${values.length}` +
            `${values.length < MIN_CELL ? " ⚠" : ""} | ` +
            `${((100 * zeros) / values.length).toFixed(1)}% | ` +
            `${percentile(values, 10)} | ${percentile(values, 25)} | ` +
            `${percentile(values, 50)} | ${percentile(values, 75)} |`,
        );
      }
    }
  };
  distributionTable((s) => s.tpCount);
  console.log(
    `\nCells marked ⚠ sit below the ${MIN_CELL}-slot floor and would be ` +
      `ABSENT from the shipped table.\n`,
  );

  console.log("## 3 + 4. Banality axes and the normalization sweep\n");
  console.log(
    "One table for both factors: factor 4 picks the metric by lowest " +
      "|r(metric, duration)|, factor 3's abort criterion (|r vs deaths| ≥ " +
      "0.5 ⇒ the finding does not ship) is then read on the CHOSEN row.\n",
  );
  interface Candidate {
    label: string;
    pairsOf: (s: SlotSample) => readonly [number, number] | undefined;
    metric: (s: SlotSample) => number | undefined;
  }
  const candidates: Candidate[] = [
    {
      label: "raw count [0, duration]",
      metric: (s) => s.tpCount,
      pairsOf: (s) => [s.tpCount, s.gpm],
    },
    {
      label: "per-30-min rate",
      metric: (s) => s.tpPer30,
      pairsOf: (s) => [s.tpPer30, s.gpm],
    },
    {
      label: "count by 30:00 (games ≥ 30:00)",
      metric: (s) => s.tpBy30,
      pairsOf: (s) => (s.tpBy30 === undefined ? undefined : [s.tpBy30, s.gpm]),
    },
  ];
  console.log(
    "| metric | n | r(GPM) | r(deaths) | r(duration) |\n" +
      "| --- | ---: | ---: | ---: | ---: |",
  );
  const byCandidate = new Map<
    string,
    { rGpm: number; rDeaths: number; rDuration: number; n: number }
  >();
  for (const candidate of candidates) {
    const judged = slots.filter((s) => candidate.metric(s) !== undefined);
    const rGpm = pearson(judged.map((s) => [candidate.metric(s)!, s.gpm]));
    const rDeaths = pearson(
      judged.map((s) => [candidate.metric(s)!, s.deaths]),
    );
    const rDuration = pearson(
      judged.map((s) => [candidate.metric(s)!, s.durationMinutes]),
    );
    byCandidate.set(candidate.label, {
      rGpm,
      rDeaths,
      rDuration,
      n: judged.length,
    });
    console.log(
      `| ${candidate.label} | ${judged.length} | ${rGpm.toFixed(3)} | ` +
        `${rDeaths.toFixed(3)} | ${rDuration.toFixed(3)} |`,
    );
  }
  const chosen = [...byCandidate.entries()].sort(
    (a, b) => Math.abs(a[1].rDuration) - Math.abs(b[1].rDuration),
  )[0]!;
  console.log(
    `\n**Factor 4 choice (lowest duration confound): ${chosen[0]}**, ` +
      `|r(duration)| = ${Math.abs(chosen[1].rDuration).toFixed(3)}.`,
  );
  console.log(
    `**Factor 3 verdict on the chosen metric: |r(deaths)| = ` +
      `${Math.abs(chosen[1].rDeaths).toFixed(3)} — ` +
      `${Math.abs(chosen[1].rDeaths) >= 0.5 ? "ABORT: the finding does not ship" : "below the 0.5 abort bar, the finding may ship"}.** ` +
      `Per-role r(deaths) on the same metric: ` +
      ROLES.map((role) => {
        const judged = slots.filter(
          (s) =>
            s.role === role &&
            candidates.find((c) => c.label === chosen[0])!.metric(s) !==
              undefined,
        );
        const r = pearson(
          judged.map((s) => [
            candidates.find((c) => c.label === chosen[0])!.metric(s)!,
            s.deaths,
          ]),
        );
        return `${role} ${r.toFixed(3)} (n=${judged.length})`;
      }).join(", ") +
      ".\n",
  );

  console.log("## 5. Duplicates — the dedup rule\n");
  console.log(
    `Two granularities, because the clock cannot tell a double-logged event ` +
      `from two honest purchases inside one second, while an identical float ` +
      `\`timeSeconds\` cannot be two clicks.\n`,
  );
  console.log(
    `| key | TP dupes | share | all-item dupes | share |\n` +
      `| --- | ---: | ---: | ---: | ---: |\n` +
      `| (hero, item, clockSeconds) | ${tpDupes} / ${tpEvents} | ` +
      `${((100 * tpDupes) / Math.max(tpEvents, 1)).toFixed(2)}% | ` +
      `${allDupes} / ${allEvents} | ` +
      `${((100 * allDupes) / Math.max(allEvents, 1)).toFixed(2)}% |\n` +
      `| (hero, item, exact timeSeconds) | ${tpTimeDupes} / ${tpEvents} | ` +
      `${((100 * tpTimeDupes) / Math.max(tpEvents, 1)).toFixed(2)}% | ` +
      `${allTimeDupes} / ${allEvents} | ` +
      `${((100 * allTimeDupes) / Math.max(allEvents, 1)).toFixed(2)}% |`,
  );
  console.log(
    `\nThe applied rule, for the finder and generator to copy: **one purchase ` +
      `per (hero, item, exact timeSeconds)** — it drops what cannot be two ` +
      `clicks and keeps a same-second double-buy. The gap between the two ` +
      `rows above is the share the coarser clock key would have deleted ` +
      `wrongly. (SPEC-0042 §D's 26 duplicates were measured at the clock ` +
      `key.)\n`,
  );

  console.log("## 6. The window's upper edge\n");
  console.log(
    `Purchases with clock > durationSeconds: TP **${tpBeyondDuration}** of ` +
      `${tpEvents} ` +
      `(${((100 * tpBeyondDuration) / Math.max(tpEvents, 1)).toFixed(2)}%); ` +
      `all items ${allBeyondDuration} of ${allEvents} ` +
      `(${((100 * allBeyondDuration) / Math.max(allEvents, 1)).toFixed(2)}%). ` +
      `The distributions above already clamp to [0, durationSeconds].\n`,
  );

  console.log("## 7. Trigger sweep — p10 vs p25, per cell\n");
  console.log(
    "Counts are integers, so a bar fires on ties and the real rate exceeds " +
      "the nominal percentile — that is what this table measures.\n",
  );
  console.log(
    "| pair | role | n | p10 bar | fires | p25 bar | fires |\n" +
      "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
  );
  const chosenMetric = candidates.find((c) => c.label === chosen[0])!.metric;
  const fireTotals = { p10: 0, p25: 0, judged: 0 };
  for (const pair of PAIRS) {
    for (const role of ROLES) {
      const values = cell(pair, role)
        .map((s) => chosenMetric(s))
        .filter((v): v is number => v !== undefined)
        .sort((a, b) => a - b);
      if (values.length < MIN_CELL) continue;
      const bar10 = percentile(values, 10);
      const bar25 = percentile(values, 25);
      const fires10 = values.filter((v) => v <= bar10).length;
      const fires25 = values.filter((v) => v <= bar25).length;
      fireTotals.p10 += fires10;
      fireTotals.p25 += fires25;
      fireTotals.judged += values.length;
      console.log(
        `| ${bracketPairLabel(pair)} | ${role} | ${values.length} | ` +
          `${bar10} | ${((100 * fires10) / values.length).toFixed(1)}% | ` +
          `${bar25} | ${((100 * fires25) / values.length).toFixed(1)}% |`,
      );
    }
  }
  console.log(
    `\nPooled: p10 fires on ` +
      `${((100 * fireTotals.p10) / Math.max(fireTotals.judged, 1)).toFixed(1)}%, ` +
      `p25 on ` +
      `${((100 * fireTotals.p25) / Math.max(fireTotals.judged, 1)).toFixed(1)}% ` +
      `of ${fireTotals.judged} judged slots.\n`,
  );

  // The discrete alternative, swept because a percentile bar on a zero-heavy
  // integer distribution collapses onto the zero mass: the sharpest honest
  // deficit claim is "bought NONE in a long game", and its fire rate is the
  // cell's zero-share among games long enough for the absence to mean
  // something.
  console.log("### The discrete alternative — zero TPs bought, game ≥ 30:00\n");
  console.log(
    "| pair | role | n (≥30:00) | zero-buyers | share |\n" +
      "| --- | --- | ---: | ---: | ---: |",
  );
  const zeroCells: {
    pair: Bracket;
    role: CoarseRole;
    n: number;
    zeros: number;
  }[] = [];
  for (const pair of PAIRS) {
    for (const role of ROLES) {
      const long = cell(pair, role).filter((s) => s.durationMinutes >= 30);
      if (long.length === 0) continue;
      const zeros = long.filter((s) => s.tpCount === 0).length;
      zeroCells.push({ pair, role, n: long.length, zeros });
      console.log(
        `| ${bracketPairLabel(pair)} | ${role} | ${long.length}` +
          `${long.length < MIN_CELL ? " ⚠" : ""} | ${zeros} | ` +
          `${((100 * zeros) / long.length).toFixed(1)}% |`,
      );
    }
  }
  const zeroJudged = zeroCells.reduce((sum, c) => sum + c.n, 0);
  const zeroFires = zeroCells.reduce((sum, c) => sum + c.zeros, 0);
  console.log(
    `\nPooled: zero TPs across a whole ≥30:00 game on ` +
      `${((100 * zeroFires) / Math.max(zeroJudged, 1)).toFixed(1)}% ` +
      `of ${zeroJudged} long-game slots. Cells marked ⚠ sit below the ` +
      `${MIN_CELL}-slot floor.`,
  );
  // The frozen §B admission (founder in-chat, 2026-08-09): a cell exists only
  // where zero-buying is MINORITY behaviour, so the standing copy cannot
  // refute itself the way «42.5% of your pool also bought none» would.
  const CAP = 0.25;
  const capped = zeroCells.filter(
    (c) => c.n >= MIN_CELL && c.zeros / c.n <= CAP,
  );
  const cappedJudged = capped.reduce((sum, c) => sum + c.n, 0);
  const cappedFires = capped.reduce((sum, c) => sum + c.zeros, 0);
  console.log(
    `With the frozen commonness cap (zero share ≤ ${(100 * CAP).toFixed(0)}%): ` +
      `${capped.length} of ${zeroCells.length} cells admitted (` +
      capped.map((c) => `${bracketPairLabel(c.pair)} ${c.role}`).join(", ") +
      `), firing on ` +
      `${((100 * cappedFires) / Math.max(cappedJudged, 1)).toFixed(1)}% ` +
      `of ${cappedJudged} admitted slots.\n`,
  );

  console.log(
    "## 8. Assembled-entry semantics (banked for the key-item spec)\n",
  );
  console.log(
    "Stream PRESENCE against the vendor's final INVENTORY — an inventory is " +
      "not a purchase count, which is what keeps this factor inside §D's " +
      "ban. Six inventory slots plus backpack; `neutral0Id` excluded (a " +
      "drop, not a purchase).\n",
  );
  console.log(
    `**${finalMatched} of ${finalItems}** final-inventory items ` +
      `(${((100 * finalMatched) / Math.max(finalItems, 1)).toFixed(1)}%) have ` +
      `a purchase entry of the same name for the same hero` +
      `${finalUnnamed > 0 ? ` (${finalUnnamed} ids not in the snapshot — counted out)` : ""}. ` +
      `Misses by name, top 20:\n`,
  );
  const misses = [...missByName.entries()].sort((a, b) => b[1] - a[1]);
  console.log("| final item | misses |\n| --- | ---: |");
  for (const [name, count] of misses.slice(0, 20)) {
    console.log(`| ${name} | ${count} |`);
  }
  console.log(
    `\nRecipe signature: of ${recipeJudgeable} stream entries whose item has ` +
      `an \`item_recipe_*\` id in the snapshot, **${recipePreceded}** ` +
      `(${((100 * recipePreceded) / Math.max(recipeJudgeable, 1)).toFixed(1)}%) ` +
      `are preceded (≤ same clock) by that recipe entry for the same hero. ` +
      `Items with a FREE recipe have no recipe id and are not judged here.\n`,
  );

  console.log("## 9. Smokes — recorded, not shipped\n");
  distributionTable((s) => s.smokeCount);
  console.log("");

  console.log("## 10. Band spread — the chosen metric's medians\n");
  console.log(`| role | ${PAIRS.map(bracketPairLabel).join(" | ")} | spread |`);
  console.log(`| --- | ${PAIRS.map(() => "---:").join(" | ")} | ---: |`);
  for (const role of ROLES) {
    const medians = PAIRS.map((pair) => {
      const values = cell(pair, role)
        .map((s) => chosenMetric(s))
        .filter((v): v is number => v !== undefined)
        .sort((a, b) => a - b);
      return values.length < MIN_CELL ? NaN : percentile(values, 50);
    });
    const known = medians.filter((m) => !Number.isNaN(m));
    console.log(
      `| ${role} | ` +
        `${medians.map((m) => (Number.isNaN(m) ? "—" : m.toFixed(2))).join(" | ")} | ` +
        `${known.length < 2 ? "—" : (Math.max(...known) - Math.min(...known)).toFixed(2)} |`,
    );
  }
  console.log(
    "\nA flat row means the comparison buys patch-resilience and a pool " +
      "standing, never rank discrimination — the SPEC-0040 duel result, and " +
      "the copy rules already assume it.\n",
  );
} finally {
  await db.$client.end();
}
