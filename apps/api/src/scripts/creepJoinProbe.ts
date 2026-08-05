import { readFile } from "node:fs/promises";

import { heroName, type CsEvent } from "@dotacoach/core";
import { mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * SPEC-0037 §F pre-flight — **does the creep join resolve at all?** 0 vendor
 * calls: one banked `match_playback` row against one local parse.
 *
 * §F prescribes joining creep deaths to STRATZ `csEvents` by
 * **(time, position, owner)**. That key is impossible: `location_x`/`location_y`
 * are 0.0 on every combat log entry of current builds (measured 2026-08-05,
 * commit 241f89a). The candidate replacement is (time, owner), with gold as a
 * discriminator — and whether it resolves UNIQUELY is a measurement, which is
 * what this is.
 *
 * It runs before the re-acquisition on purpose. Re-downloading the corpus costs
 * ~8 GB and about an hour, and there is exactly one replay left on disk to ask
 * this question of; asking it after the download would mean the answer arrived
 * too late to change anything.
 *
 *   pnpm probe:creep-join -- --match <id> --creeps <creeps.jsonl>
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

function argOf(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : process.argv[index + 1];
}

const matchIdArg = argOf("match");
const creepsPath = argOf("creeps");
if (matchIdArg === undefined || creepsPath === undefined) {
  console.error(
    "usage: pnpm probe:creep-join -- --match <id> --creeps <creeps.jsonl>",
  );
  process.exit(1);
}
const matchId = Number(matchIdArg);

/** One line of the parser's `--creeps-out` stream. */
interface CreepDeath {
  timeSeconds: number;
  clockSeconds: number;
  target: string;
  attackerHeroId: number;
  attackerIsIllusion: boolean;
  isDeny: boolean;
  value: number;
  lastHits: number;
  eventLocation: number;
  neutralCampType: number;
}

/**
 * Tolerances swept rather than picked — the same discipline SPEC-0035 used on
 * its agreement threshold, and for the same reason: a join that only works at
 * the one tolerance somebody chose is a join that was chosen, not measured.
 *
 * The sweep is kept in the report as the REJECTED method. It is what §F's key
 * degrades to once position is gone, and its numbers are the argument for
 * aligning by order instead.
 */
const TOLERANCES = [1, 2, 3];

/** Beyond this the two events are different events, whatever the alignment. */
const MAX_SHIFT_SECONDS = 5;
/** Cost of leaving an event unmatched. Above MAX_SHIFT so a far pair is worse. */
const GAP_COST = 2;

interface AlignedPair {
  ours: CreepDeath;
  theirs: CsEvent;
}

/**
 * Align one hero's two kill streams by ORDER, not by time window.
 *
 * Both streams are the same server's events for the same hero, so they carry
 * the same ORDER — and order is exactly what a time window throws away. When
 * two creeps die to one hero inside the same second, a ±1 s window sees two
 * indistinguishable candidates and gives up; the alignment sees a first and a
 * second on both sides and pairs them.
 *
 * Needleman-Wunsch over |Δt|: matching costs the time gap, skipping either side
 * costs GAP_COST, and pairs further apart than MAX_SHIFT_SECONDS are refused
 * outright so a missing event cannot drag an unrelated one into its place.
 */
function alignByOrder(ours: CreepDeath[], theirs: CsEvent[]): AlignedPair[] {
  const n = ours.length;
  const m = theirs.length;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  // 0 = matched, 1 = skipped ours, 2 = skipped theirs.
  const from = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));

  for (let i = 1; i <= n; i++) {
    cost[i]![0] = i * GAP_COST;
    from[i]![0] = 1;
  }
  for (let j = 1; j <= m; j++) {
    cost[0]![j] = j * GAP_COST;
    from[0]![j] = 2;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const gap = Math.abs(
        ours[i - 1]!.timeSeconds - theirs[j - 1]!.timeSeconds,
      );
      const matched =
        gap > MAX_SHIFT_SECONDS
          ? Number.POSITIVE_INFINITY
          : cost[i - 1]![j - 1]! + gap;
      const skipOurs = cost[i - 1]![j]! + GAP_COST;
      const skipTheirs = cost[i]![j - 1]! + GAP_COST;
      const best = Math.min(matched, skipOurs, skipTheirs);
      cost[i]![j] = best;
      from[i]![j] = best === matched ? 0 : best === skipOurs ? 1 : 2;
    }
  }

  const pairs: AlignedPair[] = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const step = from[i]![j]!;
    if (step === 0) {
      pairs.push({ ours: ours[i - 1]!, theirs: theirs[j - 1]! });
      i -= 1;
      j -= 1;
    } else if (step === 1) i -= 1;
    else j -= 1;
  }
  return pairs.reverse();
}

interface JoinOutcome {
  /** STRATZ events with exactly one candidate on our side. */
  unique: number;
  /** More than one candidate, and they disagree about the unit name. */
  ambiguous: number;
  /** More than one candidate, all naming the same unit — still decodes. */
  agreeingDuplicates: number;
  /** No candidate within tolerance. */
  unmatched: number;
  /** Of the unique joins, how many had identical gold on both sides. */
  goldEqual: number;
}

function join(
  vendorEvents: CsEvent[],
  ours: CreepDeath[],
  tolerance: number,
): { outcome: JoinOutcome; pairs: Map<number, Map<string, number>> } {
  const outcome: JoinOutcome = {
    unique: 0,
    ambiguous: 0,
    agreeingDuplicates: 0,
    unmatched: 0,
    goldEqual: 0,
  };
  // npcId -> unit name -> how many joined events said so.
  const pairs = new Map<number, Map<string, number>>();

  for (const event of vendorEvents) {
    const candidates = ours.filter(
      (death) =>
        death.attackerHeroId === event.attacker &&
        Math.abs(death.timeSeconds - event.timeSeconds) <= tolerance,
    );
    if (candidates.length === 0) {
      outcome.unmatched += 1;
      continue;
    }
    const names = new Set(candidates.map((c) => c.target));
    if (candidates.length === 1) {
      outcome.unique += 1;
      if (candidates[0]!.value === event.gold) outcome.goldEqual += 1;
    } else if (names.size > 1) {
      // Two different units died to the same hero inside the tolerance. The
      // decode cannot say which one this npcId is, so it contributes nothing.
      outcome.ambiguous += 1;
      continue;
    } else {
      outcome.agreeingDuplicates += 1;
    }
    const name = [...names][0]!;
    const byName = pairs.get(event.npcId) ?? new Map<string, number>();
    byName.set(name, (byName.get(name) ?? 0) + 1);
    pairs.set(event.npcId, byName);
  }
  return { outcome, pairs };
}

const db = createDb(env.DATABASE_URL);
try {
  const [row] = await db
    .select({ raw: matchPlayback.raw })
    .from(matchPlayback)
    .where(eq(matchPlayback.matchId, matchId));
  if (row?.raw == null) {
    console.error(`no match_playback row for ${matchId}`);
    process.exit(1);
  }

  const playback = mapStratzPlayback(row.raw);
  const ours = (await readFile(creepsPath, "utf8"))
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as CreepDeath);

  console.log(`# SPEC-0037 §F pre-flight — the creep join on ${matchId}\n`);
  console.log(
    `Our parse: **${ours.length}** hero-credited unit deaths. ` +
      `STRATZ: **${playback.players.reduce((n, p) => n + (p.csEvents?.length ?? 0), 0)}** ` +
      `csEvents across ${playback.players.length} players. 0 vendor calls.\n`,
  );

  // ---- clock ---------------------------------------------------------------
  // The combat log carries server time; the parser's own clock is pause
  // corrected. If they disagree, every join below is measuring the wrong thing.
  const clockGap = ours.map((d) => d.timeSeconds - d.clockSeconds);
  const maxGap = Math.max(...clockGap.map(Math.abs));
  console.log(
    `## Clock\n\nLog timestamp minus the parser's own clock: ` +
      `max |gap| **${maxGap.toFixed(2)} s** over ${ours.length} entries ` +
      `(expected < 1 s if the log's timestamp is server time and the horn ` +
      `subtraction is right).\n`,
  );

  // ---- completeness --------------------------------------------------------
  // last_hits is the attacker's running counter, so the final value per hero is
  // Valve's own answer to "how many did we miss".
  console.log("## Completeness — our count vs Valve's own last-hit counter\n");
  console.log("| hero | our kills | final last_hits | gap |");
  console.log("| --- | ---: | ---: | ---: |");
  const heroes = [...new Set(ours.map((d) => d.attackerHeroId))];
  for (const heroId of heroes) {
    const mine = ours.filter(
      (d) => d.attackerHeroId === heroId && !d.isDeny,
    );
    const finalCount = Math.max(...mine.map((d) => d.lastHits));
    console.log(
      `| ${heroName(heroId) ?? heroId} | ${mine.length} | ${finalCount} | ` +
        `${finalCount - mine.length} |`,
    );
  }

  // ---- the rejected method -------------------------------------------------
  // What §F's key degrades to with position gone. Printed because the case for
  // aligning by order is a number, not a preference.
  console.log("\n## Rejected: a time window around (time, owner)\n");
  console.log(
    "| ±s | unique | duplicates agreeing | ambiguous | unmatched | gold equal on unique |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: |");
  const vendorEvents = playback.players.flatMap((p) => p.csEvents ?? []);
  for (const tolerance of TOLERANCES) {
    const o = join(vendorEvents, ours, tolerance).outcome;
    console.log(
      `| ${tolerance} | ${o.unique} | ${o.agreeingDuplicates} | ${o.ambiguous} | ` +
        `${o.unmatched} | ${o.goldEqual}/${o.unique} ` +
        `(${o.unique === 0 ? "—" : `${((100 * o.goldEqual) / o.unique).toFixed(1)}%`}) |`,
    );
  }

  // ---- the join ------------------------------------------------------------
  // Run twice. Our stream carries 81 denies; theirs is 61 events smaller than
  // ours, and a deny inserted into an aligned run shifts everything after it by
  // one — which is exactly the shape of the contradictions the first run left
  // (an id that is 295/300 one creep, with three of the OTHER team's creep in
  // it). So "does STRATZ count denies?" is not a detail, it is the difference
  // between a clean join and a rule that rejects its own best evidence.
  console.log("\n## The join: per-hero alignment by order\n");
  console.log(
    "| our stream | aligned | mean |Δt| | max |Δt| | ids contradicted |",
  );
  console.log("| --- | ---: | ---: | ---: | ---: |");

  function alignAll(includeDenies: boolean): Map<number, Map<string, number>> {
    const byName = new Map<number, Map<string, number>>();
    let aligned = 0;
    let shiftSum = 0;
    let maxShift = 0;
    for (const player of playback.players) {
      const theirs = player.csEvents ?? [];
      const mine = ours
        .filter(
          (d) =>
            d.attackerHeroId === player.heroId &&
            (includeDenies || !d.isDeny),
        )
        .sort((a, b) => a.timeSeconds - b.timeSeconds);
      if (theirs.length === 0 || mine.length === 0) continue;
      for (const pair of alignByOrder(mine, theirs)) {
        aligned += 1;
        const shift = Math.abs(pair.ours.timeSeconds - pair.theirs.timeSeconds);
        shiftSum += shift;
        maxShift = Math.max(maxShift, shift);
        const names =
          byName.get(pair.theirs.npcId) ?? new Map<string, number>();
        names.set(pair.ours.target, (names.get(pair.ours.target) ?? 0) + 1);
        byName.set(pair.theirs.npcId, names);
      }
    }
    const contradicted = [...byName.values()].filter((n) => n.size > 1).length;
    console.log(
      `| ${includeDenies ? "as extracted" : "denies excluded"} | ` +
        `${aligned}/${vendorEvents.length} ` +
        `(${((100 * aligned) / vendorEvents.length).toFixed(1)}%) | ` +
        `${(shiftSum / aligned).toFixed(2)} s | ${maxShift.toFixed(2)} s | ` +
        `${contradicted} |`,
    );
    return byName;
  }

  alignAll(true);
  const byName = alignAll(false);

  // ---- what is the combat log's `value`? -----------------------------------
  // It agrees with STRATZ's gold on ~1.3% of window joins, so the (time, owner,
  // gold) key the acquisition notes proposed is dead. What the field IS matters
  // beyond the join: `findSpaceCreationRuns` sums `event.gold`, so a field we
  // cannot name is a field we must not map into that slot.
  console.log("\n## The combat log's `value` against STRATZ's `gold`\n");
  const pairs: AlignedPair[] = [];
  for (const player of playback.players) {
    const theirs = player.csEvents ?? [];
    const mine = ours
      .filter(
        (d) =>
          d.attackerHeroId === player.heroId && !d.isDeny,
      )
      .sort((a, b) => a.timeSeconds - b.timeSeconds);
    if (theirs.length === 0 || mine.length === 0) continue;
    pairs.push(...alignByOrder(mine, theirs));
  }
  const withGold = pairs.filter((p) => p.theirs.gold !== undefined);
  const equal = withGold.filter((p) => p.ours.value === p.theirs.gold).length;
  const ratios = withGold
    .filter((p) => p.theirs.gold! > 0)
    .map((p) => p.ours.value / p.theirs.gold!)
    .sort((a, b) => a - b);
  console.log(
    `${withGold.length} aligned pairs carry a vendor gold. Identical: ` +
      `**${equal}** (${((100 * equal) / withGold.length).toFixed(1)}%). ` +
      `ours/theirs P50 **${ratios[Math.floor(ratios.length / 2)]?.toFixed(2)}**, ` +
      `P05 ${ratios[Math.floor(ratios.length * 0.05)]?.toFixed(2)}, ` +
      `P95 ${ratios[Math.floor(ratios.length * 0.95)]?.toFixed(2)}.\n`,
  );
  console.log("| t | unit | our `value` | vendor gold | vendor xp |");
  console.log("| ---: | --- | ---: | ---: | ---: |");
  for (const p of withGold.slice(0, 6)) {
    console.log(
      `| ${p.theirs.timeSeconds} | ${p.ours.target.replace("npc_dota_", "")} | ` +
        `${p.ours.value} | ${p.theirs.gold} | ${p.theirs.xp ?? "—"} |`,
    );
  }
  for (const p of withGold.slice(-3)) {
    console.log(
      `| ${p.theirs.timeSeconds} | ${p.ours.target.replace("npc_dota_", "")} | ` +
        `${p.ours.value} | ${p.theirs.gold} | ${p.theirs.xp ?? "—"} |`,
    );
  }
  console.log(
    "\nThe table below is the **denies-excluded** run — see the report section " +
      "in the spec for why that is a finding about STRATZ, not a filter " +
      "chosen to flatter the number.\n",
  );

  // ---- unanimity -----------------------------------------------------------
  // §F's rule verbatim: an id enters the table only when every joined event in
  // every match agreed. One contradiction means the JOIN is wrong — which is
  // why the join had to be made exact before the rule could be applied at all.
  console.log("## Unanimity per npcId\n");
  const decided = [...byName].sort(
    (a, b) =>
      [...b[1].values()].reduce((n, v) => n + v, 0) -
      [...a[1].values()].reduce((n, v) => n + v, 0),
  );
  let unanimous = 0;
  let contradicted = 0;
  console.log("| npcId | events | unanimous? | unit name(s) |");
  console.log("| ---: | ---: | --- | --- |");
  for (const [npcId, byName] of decided) {
    const total = [...byName.values()].reduce((n, v) => n + v, 0);
    const ok = byName.size === 1;
    if (ok) unanimous += 1;
    else contradicted += 1;
    console.log(
      `| ${npcId} | ${total} | ${ok ? "yes" : "**NO**"} | ` +
        `${[...byName].map(([n, c]) => `${n}×${c}`).join(", ")} |`,
    );
  }
  console.log(
    `\n**${unanimous} unanimous / ${contradicted} contradicted** across ` +
      `${decided.length} npcIds seen in this match.`,
  );
} finally {
  await db.$client.end();
}
