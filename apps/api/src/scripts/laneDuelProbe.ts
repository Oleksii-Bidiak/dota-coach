import { parseArgs } from "node:util";

import {
  assignedLane,
  bracketPairKey,
  DUEL_BENCHMARKS as BENCHMARKS,
  type Bracket,
  lastKnownAt,
  LANING_END_SECONDS,
  regionAt,
  type DerivedCreepDeath,
  type Match,
  type MatchPlayback,
  type PlayerPerformance,
  type Role,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import {
  readDerivedCreepDeaths,
  readDerivedPlayback,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Lane ranged-creep duel — PRE-FLIGHT measurement, before SPEC-0039 is
 * written. **0 vendor calls**: reads the `matches` cache and our own
 * `match_replay_derived` rows only.
 *
 *   pnpm probe:lane-duel
 *
 * The house pattern this follows is `241f89a` («read the combat log before
 * designing against it») and `rotationProbe.ts`: the probe keeps a
 * PARAMETERIZED COPY of the candidate rule so it can run values the shipped
 * code would refuse, and the constants that eventually ship cite this output.
 *
 * Three questions, all of which the plan deferred to a measurement rather
 * than to an opinion:
 *
 *  1. Does «only creeps killed inside the pair's own lane region» hold as a
 *     filter, and what does it cost? (Table 2.)
 *  2. What does the duel actually look like — is there an imbalance worth a
 *     finding, and where would a threshold sit? (Tables 3 and 4.)
 *  3. When the OPPONENT takes a ranged creep, where was the player? That
 *     split is the §1 mechanism the coaching-rate floor is short of, so it
 *     has to exist in the data before a detector claims it. (Table 5.)
 *
 * Why the ranged creep and not every creep: it is the contested one. Each
 * ranged creep death is a two-sided event — the enemy's ranged creep is a
 * last hit for one player and a DENY for the other — and denies are a stream
 * STRATZ `csEvents` do not carry at all (measured, SPEC-0037 §F), so this is
 * material no vendor can serve.
 */

/** The roles that can hold a lane, mirroring `laneOpponentOf` in analyze.ts. */
const CORE_LANE_ROLES: readonly Role[] = ["pos1", "pos2", "pos3"];

/** Valve's own keys for the two ranged lane creeps — read off the combat log,
 * never inferred from `npcId` (which is opaque outside the decoded table). */
const RANGED_CREEP = new Set([
  "npc_dota_creep_goodguys_ranged",
  "npc_dota_creep_badguys_ranged",
]);

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { verbose: { type: "boolean" } },
});
const verbose = args.values.verbose ?? false;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

type Lane = "top" | "mid" | "bottom";

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const index = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[index]!;
}

const summarize = (values: readonly number[]): string => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    `n=${sorted.length}  p10=${percentile(sorted, 10).toFixed(1)}  ` +
    `p25=${percentile(sorted, 25).toFixed(1)}  p50=${percentile(sorted, 50).toFixed(1)}  ` +
    `p75=${percentile(sorted, 75).toFixed(1)}  p90=${percentile(sorted, 90).toFixed(1)}`
  );
};

/**
 * The lane opponent, a copy of `laneOpponentOf` (analyze.ts) because that one
 * is private to the analyzer. Same rule: exactly one enemy CORE in the same
 * assigned lane, or nobody — an ambiguous lane has no duel.
 */
function laneOpponentOf(
  player: PlayerPerformance,
  match: Match,
): PlayerPerformance | undefined {
  if (player.role === undefined) return undefined;
  const lane = assignedLane(player.role, player.isRadiant);
  if (lane === undefined) return undefined;
  const candidates = match.players.filter(
    (other) =>
      other.isRadiant !== player.isRadiant &&
      other.role !== undefined &&
      CORE_LANE_ROLES.includes(other.role) &&
      assignedLane(other.role, other.isRadiant) === lane,
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

/** One ranged-creep death that belongs to a duel, with everything the
 * candidate rules need to judge it. */
interface DuelEvent {
  timeSeconds: number;
  /** Whose hands: the viewer or the opponent. */
  byViewer: boolean;
  /** A deny — the killer's own team's creep. */
  isDeny: boolean;
  /** Killed by a unit the hero owns, not the hero (`attackerUnit`). */
  byOwnedUnit: boolean;
  /** The killer's region at that second, or undefined with no sample. */
  killerRegion?: string;
  /** True when the killer stood in the pair's own lane corridor. */
  inLane: boolean;
  /** Distance viewer → opponent at that second, when both are known. */
  pairDistance?: number;
  /** The viewer's own region at that second (the mechanism split). */
  viewerRegion?: string;
}

/** One (match, viewer) duel — the unit every table below counts. */
interface Duel {
  matchId: number;
  lane: Lane;
  role: Role;
  steamAccountId: number;
  /** The match's own bracket pair, for the SPEC-0040 percentile sweep. */
  pair?: Bracket;
  events: DuelEvent[];
  /** viewer − opponent total last hits at 10:00, for the banality check.
   * Absent when either side's vendor series could not be reconciled. */
  csGapAtTen?: number;
}

const db = createDb(env.DATABASE_URL);

try {
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  const duels: Duel[] = [];
  let matchesRead = 0;
  let noCreepStream = 0;
  let unmappable = 0;
  let noLaneOpponent = 0;
  let noRole = 0;
  /** Ranged deaths in the pair's lane taken by neither of the two. */
  let thirdPartyInLane = 0;

  for (const row of rows) {
    let match: Match;
    let ours: MatchPlayback;
    let creeps: DerivedCreepDeath[] | undefined;
    try {
      match = mapStratzMatch(row.matchRaw);
      creeps = readDerivedCreepDeaths(row.derived, Number(row.matchId));
      ours = readDerivedPlayback(row.derived, match);
    } catch {
      unmappable += 1;
      continue;
    }
    if (creeps === undefined) {
      noCreepStream += 1;
      continue;
    }
    matchesRead += 1;

    const positionsOf = new Map(
      ours.players.map((p) => [p.heroId, p.positions]),
    );
    const ranged = creeps.filter(
      (death) =>
        RANGED_CREEP.has(death.target) &&
        death.timeSeconds <= LANING_END_SECONDS &&
        death.attackerHeroId > 0,
    );

    for (const player of match.players) {
      if (player.role === undefined) {
        noRole += 1;
        continue;
      }
      const lane = assignedLane(player.role, player.isRadiant);
      const opponent = laneOpponentOf(player, match);
      if (lane === undefined || opponent === undefined) {
        noLaneOpponent += 1;
        continue;
      }

      const events: DuelEvent[] = [];
      for (const death of ranged) {
        const byViewer = death.attackerHeroId === player.heroId;
        const byOpponent = death.attackerHeroId === opponent.heroId;
        const killerHeroId = byViewer ? player.heroId : opponent.heroId;
        const killerAt = lastKnownAt(
          positionsOf.get(killerHeroId),
          death.timeSeconds,
        );
        const killerRegion =
          killerAt === undefined ? undefined : regionAt(killerAt.x, killerAt.y);

        if (!byViewer && !byOpponent) {
          // Context for table 2: how much of this lane's ranged supply a
          // third hero took. Judged by the ACTUAL killer's position, so it
          // needs its own lookup.
          const otherAt = lastKnownAt(
            positionsOf.get(death.attackerHeroId),
            death.timeSeconds,
          );
          if (otherAt !== undefined && regionAt(otherAt.x, otherAt.y) === lane)
            thirdPartyInLane += 1;
          continue;
        }

        const viewerAt = lastKnownAt(
          positionsOf.get(player.heroId),
          death.timeSeconds,
        );
        const opponentAt = lastKnownAt(
          positionsOf.get(opponent.heroId),
          death.timeSeconds,
        );
        events.push({
          timeSeconds: death.timeSeconds,
          byViewer,
          isDeny: death.isDeny,
          byOwnedUnit: death.attackerUnit !== undefined,
          ...(killerRegion === undefined ? {} : { killerRegion }),
          inLane: killerRegion === lane,
          ...(viewerAt === undefined || opponentAt === undefined
            ? {}
            : {
                pairDistance: Math.hypot(
                  viewerAt.x - opponentAt.x,
                  viewerAt.y - opponentAt.y,
                ),
              }),
          ...(viewerAt === undefined
            ? {}
            : { viewerRegion: regionAt(viewerAt.x, viewerAt.y) }),
        });
      }
      duels.push({
        matchId: Number(row.matchId),
        lane,
        role: player.role,
        steamAccountId: player.steamAccountId,
        ...(match.bracket === undefined
          ? {}
          : { pair: bracketPairKey(match.bracket) }),
        events,
        ...(player.lastHitsAtTen === undefined ||
        opponent.lastHitsAtTen === undefined
          ? {}
          : { csGapAtTen: player.lastHitsAtTen - opponent.lastHitsAtTen }),
      });
    }
  }

  console.log("# Lane ranged-creep duel — pre-flight (SPEC-0039)\n");
  console.log(
    `${rows.length} matches with a parsed replay; **${matchesRead}** carried a ` +
      `creep stream (${noCreepStream} without, ${unmappable} unmappable). ` +
      `**0 vendor calls.**\n`,
  );

  // ---- Table 1: does the duel resolve at all? ------------------------------
  const withEvents = duels.filter((d) => d.events.length > 0);
  console.log("## 1. Coverage — how often a duel exists to judge\n");
  console.log("| | count |");
  console.log("| --- | ---: |");
  console.log(
    `| (match, player) pairs with a resolved lane opponent | ${duels.length} |`,
  );
  console.log(
    `| …of them carrying ≥1 ranged-creep event | ${withEvents.length} |`,
  );
  console.log(`| player-slots skipped: no role in the payload | ${noRole} |`);
  console.log(
    `| player-slots skipped: no single core enemy in that lane | ${noLaneOpponent} |`,
  );
  console.log(
    `\nA duel exists for **${pct(withEvents.length, matchesRead * 10)}** of all ` +
      `player-slots in the ${matchesRead} matches read.\n`,
  );

  // ---- Table 2: the lane-region filter (founder question 1) ---------------
  const all = duels.flatMap((d) => d.events);
  const inLane = all.filter((e) => e.inLane);
  const noKillerSample = all.filter((e) => e.killerRegion === undefined);
  const byRegion = new Map<string, number>();
  for (const e of all) {
    const key = e.killerRegion ?? "(no sample)";
    byRegion.set(key, (byRegion.get(key) ?? 0) + 1);
  }
  console.log("## 2. Founder question 1 — does the lane-region filter hold?\n");
  console.log(
    `Every ranged-creep death ≤${LANING_END_SECONDS}s taken by one of the two ` +
      `duellists, classified by where the KILLER stood at that second ` +
      `(our own per-second positions; the combat log's own \`location_x/y\` ` +
      `are 0.0 and unusable).\n`,
  );
  console.log("| killer's region | events | share |");
  console.log("| --- | ---: | ---: |");
  for (const [region, count] of [...byRegion].sort((a, b) => b[1] - a[1])) {
    console.log(`| ${region} | ${count} | ${pct(count, all.length)} |`);
  }
  console.log(
    `\n**In the pair's OWN lane: ${inLane.length} of ${all.length} ` +
      `(${pct(inLane.length, all.length)})**, no position sample for ` +
      `${noKillerSample.length}. A third hero took ${thirdPartyInLane} more ` +
      `ranged creeps inside these lanes — the supply the duel never sees.\n`,
  );

  // ---- Table 3: the duel balance (with and without the filter) ------------
  console.log("## 3. What the duel looks like — the viewer's share\n");
  console.log(
    `Split by the VIEWER's role, because the pairing is not symmetric: ` +
      `\`laneOpponentOf\` requires the OPPONENT to be a core, while the viewer ` +
      `can be any role. A pos5 measured against the enemy pos3 is two ` +
      `populations, not a duel — the same objection SPEC-0009 §E raised ` +
      `against comparing role-blind benchmarks.\n`,
  );
  for (const [label, filter, roles] of [
    ["all events, any viewer role", (): boolean => true, undefined],
    [
      "lane-filtered, any viewer role",
      (e: DuelEvent): boolean => e.inLane,
      undefined,
    ],
    [
      "lane-filtered, CORE viewer only",
      (e: DuelEvent): boolean => e.inLane,
      CORE_LANE_ROLES,
    ],
    [
      "lane-filtered, SUPPORT viewer only",
      (e: DuelEvent): boolean => e.inLane,
      ["pos4", "pos5"] as readonly Role[],
    ],
  ] as const) {
    const shares: number[] = [];
    const gaps: number[] = [];
    const totals: number[] = [];
    for (const duel of duels) {
      if (roles !== undefined && !roles.includes(duel.role)) continue;
      const events = duel.events.filter(filter);
      const lastHits = events.filter((e) => !e.isDeny);
      if (lastHits.length === 0) continue;
      const mine = lastHits.filter((e) => e.byViewer).length;
      shares.push((100 * mine) / lastHits.length);
      gaps.push(mine - (lastHits.length - mine));
      totals.push(lastHits.length);
    }
    console.log(`**${label}** — last hits only (denies are table 4).\n`);
    console.log(
      `- viewer's share of the pair's ranged last hits, %: ${summarize(shares)}`,
    );
    console.log(`- signed gap (viewer − opponent): ${summarize(gaps)}`);
    console.log(
      `- ranged last hits contested per duel: ${summarize(totals)}\n`,
    );
  }

  // ---- Table 4: denies (founder question 2) -------------------------------
  //
  // CORE viewers only, for the reason table 3 measured: a support paired
  // against an enemy core is not a duel, and averaging the two hides both.
  const coreDuels = duels.filter((d) => CORE_LANE_ROLES.includes(d.role));
  const denies = all.filter((e) => e.isDeny);
  const denyPerDuel = coreDuels.map(
    (d) => d.events.filter((e) => e.isDeny && e.byViewer && e.inLane).length,
  );
  const oppDenyPerDuel = coreDuels.map(
    (d) => d.events.filter((e) => e.isDeny && !e.byViewer && e.inLane).length,
  );
  console.log("## 4. Founder question 2 — is the deny its own finding?\n");
  console.log(
    `${denies.length} of ${all.length} duel events are denies ` +
      `(${pct(denies.length, all.length)}) — a stream \`csEvents\` do not ` +
      `carry at all. Per-duel numbers are CORE viewers, lane-filtered.\n`,
  );
  console.log(`- viewer's ranged denies per duel: ${summarize(denyPerDuel)}`);
  console.log(
    `- opponent's ranged denies per duel: ${summarize(oppDenyPerDuel)}`,
  );
  const zeroDeny = denyPerDuel.filter((n) => n === 0).length;
  console.log(
    `- duels where the viewer denied ZERO ranged creeps: ${zeroDeny} ` +
      `(${pct(zeroDeny, denyPerDuel.length)})\n`,
  );

  // ---- Table 5: the mechanism (founder question 3 + the §1 split) ---------
  const opponentTook = coreDuels.flatMap((d) =>
    d.events.filter((e) => !e.byViewer && !e.isDeny && e.inLane),
  );
  const mechanismRows = new Map<string, number>();
  const distances: number[] = [];
  for (const duel of coreDuels) {
    for (const e of duel.events) {
      if (e.byViewer || e.isDeny || !e.inLane) continue;
      const key =
        e.viewerRegion === undefined
          ? "(no sample for the viewer)"
          : e.viewerRegion === duel.lane
            ? "viewer WAS in the lane"
            : `viewer elsewhere: ${e.viewerRegion}`;
      mechanismRows.set(key, (mechanismRows.get(key) ?? 0) + 1);
      if (e.pairDistance !== undefined) distances.push(e.pairDistance);
    }
  }
  console.log("## 5. The §1 mechanism — where was the player?\n");
  console.log(
    `For each of the ${opponentTook.length} ranged creeps the OPPONENT ` +
      `last-hit in the lane, where the viewer stood at that second. CORE ` +
      `viewers only.\n`,
  );
  console.log("| viewer's whereabouts | events | share |");
  console.log("| --- | ---: | ---: |");
  for (const [key, count] of [...mechanismRows].sort((a, b) => b[1] - a[1])) {
    console.log(`| ${key} | ${count} | ${pct(count, opponentTook.length)} |`);
  }
  console.log(
    `\nDistance viewer → opponent at those moments (grid units): ` +
      `${summarize(distances)}\n`,
  );

  // ---- Table 6: founder question 3 — the owned-unit exception -------------
  const owned = all.filter((e) => e.byOwnedUnit);
  console.log(
    "## 6. Founder question 3 — creeps taken by the hero's own unit\n",
  );
  console.log(
    `${owned.length} of ${all.length} duel events (${pct(owned.length, all.length)}) ` +
      `were killed by a unit the hero owns rather than the hero. The hero was ` +
      `not necessarily there, so these cannot carry the «you were standing ` +
      `right there» mechanism — the question is whether they leave the ` +
      `denominator or only the mechanism.\n`,
  );

  // ---- Table 7: is this novel, or a restatement of cs@10? ----------------
  //
  // The banality check, and the one that can kill the whole detector: if the
  // ranged-creep gap just tracks the cs@10 gap the reports have carried since
  // v1a, then this is a tier-1 stat in tier-3 clothing. What would justify it
  // is the OFF-DIAGONAL — duels where the totals look level and the contested
  // creep does not.
  const paired = coreDuels
    .map((duel) => {
      const inLane = duel.events.filter((e) => e.inLane && !e.isDeny);
      const mine = inLane.filter((e) => e.byViewer).length;
      return {
        rangedGap: mine - (inLane.length - mine),
        csGap: duel.csGapAtTen,
        contested: inLane.length,
      };
    })
    .filter(
      (row): row is typeof row & { csGap: number } => row.csGap !== undefined,
    );
  const mean = (values: readonly number[]): number =>
    values.reduce((sum, v) => sum + v, 0) / Math.max(values.length, 1);
  const meanRanged = mean(paired.map((p) => p.rangedGap));
  const meanCs = mean(paired.map((p) => p.csGap));
  let covariance = 0;
  let varRanged = 0;
  let varCs = 0;
  for (const row of paired) {
    covariance += (row.rangedGap - meanRanged) * (row.csGap - meanCs);
    varRanged += (row.rangedGap - meanRanged) ** 2;
    varCs += (row.csGap - meanCs) ** 2;
  }
  const r = covariance / Math.sqrt(Math.max(varRanged * varCs, 1e-9));
  console.log("## 7. Banality check — is this just cs@10 again?\n");
  console.log(
    `Pearson r between the ranged-creep gap and the cs@10 gap ` +
      `(viewer − lane opponent), over ${paired.length} core duels where both ` +
      `are known: **r = ${r.toFixed(3)}**.\n`,
  );
  const behindRanged = paired.filter((p) => p.rangedGap <= -4);
  const behindBoth = behindRanged.filter((p) => p.csGap <= -10);
  console.log(
    `Of the ${behindRanged.length} duels ≥4 ranged creeps behind, ` +
      `**${behindRanged.length - behindBoth.length}** ` +
      `(${pct(behindRanged.length - behindBoth.length, behindRanged.length)}) ` +
      `are NOT ≥10 cs@10 behind — the cases a cs@10 line would miss.\n`,
  );

  // ---- Table 8: the calibration sweep ------------------------------------
  console.log("## 8. Calibration — fire rate per candidate trigger\n");
  console.log(
    `Over ${coreDuels.length} core duels. «away» counts the opponent's ranged ` +
      `last hits taken while the viewer was OUTSIDE the lane — the positioning ` +
      `mechanism; the rest are «you were standing there».\n`,
  );
  console.log(
    "| gap ≤ | min contested | fires | rate | median away-events when it fires |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: |");
  for (const minContested of [8, 12, 14]) {
    for (const gapMax of [-3, -4, -5, -6, -7, -8]) {
      const fired = coreDuels.filter((duel) => {
        const inLane = duel.events.filter((e) => e.inLane && !e.isDeny);
        if (inLane.length < minContested) return false;
        const mine = inLane.filter((e) => e.byViewer).length;
        return mine - (inLane.length - mine) <= gapMax;
      });
      const away = fired.map(
        (duel) =>
          duel.events.filter(
            (e) =>
              e.inLane &&
              !e.isDeny &&
              !e.byViewer &&
              e.viewerRegion !== undefined &&
              e.viewerRegion !== duel.lane,
          ).length,
      );
      console.log(
        `| ${gapMax} | ${minContested} | ${fired.length} | ` +
          `${pct(fired.length, coreDuels.length)} | ` +
          `${percentile(
            [...away].sort((a, b) => a - b),
            50,
          )} |`,
      );
    }
  }
  console.log("");

  // ---- Table 9: the deny duel — the half no vendor can serve -------------
  //
  // A ranged creep of the VIEWER's own team dies to a hero: either the viewer
  // denied it, or the lane opponent last-hit it. That set is a closed
  // denominator and a real choice, and STRATZ `csEvents` cannot express it at
  // all — they exclude denies (measured, SPEC-0037 §F). If this is weakly
  // correlated with cs@10, it is the part of the duel that is not a
  // restatement.
  const denyRows = coreDuels
    .map((duel) => {
      const own = duel.events.filter(
        (e) =>
          e.inLane && ((e.isDeny && e.byViewer) || (!e.isDeny && !e.byViewer)),
      );
      const denied = own.filter((e) => e.isDeny).length;
      return { chances: own.length, denied, csGap: duel.csGapAtTen };
    })
    .filter((row) => row.chances >= 8);
  const denyRates = denyRows.map((row) => (100 * row.denied) / row.chances);
  console.log("## 9. The deny duel — the half no vendor carries\n");
  console.log(
    `Ranged creeps of the viewer's OWN team that a hero killed in the lane: ` +
      `the viewer denied it, or the lane opponent took it. ` +
      `${denyRows.length} core duels have ≥8 such chances.\n`,
  );
  console.log(`- deny rate, %: ${summarize(denyRates)}`);
  const withCs = denyRows.filter(
    (row): row is typeof row & { csGap: number } => row.csGap !== undefined,
  );
  const rates = withCs.map((row) => (100 * row.denied) / row.chances);
  const cs = withCs.map((row) => row.csGap);
  const mRate = mean(rates);
  const mCs2 = mean(cs);
  let cov2 = 0;
  let vr = 0;
  let vc = 0;
  for (let i = 0; i < withCs.length; i += 1) {
    cov2 += (rates[i]! - mRate) * (cs[i]! - mCs2);
    vr += (rates[i]! - mRate) ** 2;
    vc += (cs[i]! - mCs2) ** 2;
  }
  console.log(
    `- Pearson r against the cs@10 gap: **${(cov2 / Math.sqrt(Math.max(vr * vc, 1e-9))).toFixed(3)}** ` +
      `(n=${withCs.length}) — compare with 0.801 for the last-hit gap.\n`,
  );
  for (const floor of [0, 10, 20, 30]) {
    const fired = denyRows.filter(
      (row) => (100 * row.denied) / row.chances <= floor,
    ).length;
    console.log(
      `- deny rate ≤ ${floor}% fires on ${fired}/${denyRows.length} ` +
        `(${pct(fired, denyRows.length)})`,
    );
  }
  console.log("");

  // ---- Table 10: the off-diagonal trigger --------------------------------
  console.log("## 10. The off-diagonal — lost the creep, level on cs@10\n");
  console.log("| ranged gap ≤ | cs@10 gap > | fires | rate |");
  console.log("| ---: | ---: | ---: | ---: |");
  for (const gapMax of [-3, -4, -5]) {
    for (const csFloor of [-5, -10]) {
      const fired = paired.filter(
        (row) => row.rangedGap <= gapMax && row.csGap > csFloor,
      ).length;
      console.log(
        `| ${gapMax} | ${csFloor} | ${fired} | ${pct(fired, coreDuels.length)} |`,
      );
    }
  }
  console.log("");

  // ---- Table 11: the SHIPPED trigger, and the values it beat -------------
  //
  // The founder took both halves in one finding (2026-08-06), so the trigger
  // is a union: a duel is "lost" if the last-hit gap OR the deny rate says so.
  // Every row here is a candidate the spec must be able to name — the rule is
  // that a threshold states the fire rate it produces AND the rate the
  // rejected value produced.
  interface DuelScore {
    contested: number;
    gap: number;
    denyChances: number;
    denied: number;
  }
  const scored: DuelScore[] = coreDuels.map((duel) => {
    // Mirrors the SHIPPED rule exactly, `byOwnedUnit` exclusion included —
    // otherwise this table would quote a fire rate the detector cannot
    // reproduce, which is the one thing a calibration comment must not do.
    const inLane = duel.events.filter((e) => e.inLane && !e.byOwnedUnit);
    const lastHits = inLane.filter((e) => !e.isDeny);
    const mine = lastHits.filter((e) => e.byViewer).length;
    const own = inLane.filter(
      (e) => (e.isDeny && e.byViewer) || (!e.isDeny && !e.byViewer),
    );
    return {
      contested: lastHits.length,
      gap: mine - (lastHits.length - mine),
      denyChances: own.length,
      denied: own.filter((e) => e.isDeny).length,
    };
  });
  console.log("## 11. The union trigger — both halves, one finding\n");
  console.log(
    `Over ${scored.length} core duels. A duel is judged only with enough ` +
      `contested creeps; it FIRES when either half says the player lost it.\n`,
  );
  console.log(
    "| min contested | gap ≤ | deny rate ≤ | fires | rate | gap-only | deny-only | both |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const minContested of [8, 12]) {
    for (const [gapMax, denyMax] of [
      [-4, 10],
      [-5, 10],
      [-5, 5],
      [-6, 10],
      [-6, 5],
      [-7, 10],
    ] as const) {
      const judged = scored.filter((s) => s.contested >= minContested);
      const gapHit = (s: DuelScore): boolean => s.gap <= gapMax;
      const denyHit = (s: DuelScore): boolean =>
        s.denyChances >= 8 && (100 * s.denied) / s.denyChances <= denyMax;
      const fired = judged.filter((s) => gapHit(s) || denyHit(s));
      const both = judged.filter((s) => gapHit(s) && denyHit(s));
      console.log(
        `| ${minContested} | ${gapMax} | ${denyMax}% | ${fired.length} | ` +
          `${pct(fired.length, judged.length)} | ` +
          `${judged.filter((s) => gapHit(s) && !denyHit(s)).length} | ` +
          `${judged.filter((s) => denyHit(s) && !gapHit(s)).length} | ` +
          `${both.length} (${pct(both.length, judged.length)}) |`,
      );
    }
  }
  // The deny-chance minimum on its own — the one threshold whose comment
  // could not name a rejected value's rate until this swept it.
  console.log(
    "\n| min deny chances | duels answerable on that half | union fires | rate |",
  );
  console.log("| ---: | ---: | ---: | ---: |");
  for (const minChances of [4, 8, 12]) {
    const judged = scored.filter((s) => s.contested >= 12);
    const answerable = judged.filter((s) => s.denyChances >= minChances);
    const fired = judged.filter(
      (s) =>
        s.gap <= -6 ||
        (s.denyChances >= minChances && s.denied / s.denyChances <= 0.05),
    );
    console.log(
      `| ${minChances} | ${answerable.length} | ${fired.length} | ` +
        `${pct(fired.length, judged.length)} |`,
    );
  }
  console.log(
    `\nJudged duels at min-contested 12: ` +
      `${scored.filter((s) => s.contested >= 12).length}/${scored.length}; ` +
      `at 8: ${scored.filter((s) => s.contested >= 8).length}.\n`,
  );

  // ---- Table 12: the ONE player the corpus reports are written for -------
  //
  // Every table above counts all ten players; `report:candidates` writes one
  // report per match for the corpus account. Those denominators differ by
  // ~10×, so the corpus-wide contribution of this detector has to be read
  // here and not inferred from the fire rate above.
  const FOUNDER = 1_088_267_496;
  const mine = coreDuels.filter((d) => d.steamAccountId === FOUNDER);
  const judged = mine.filter((duel) => {
    const inLane = duel.events.filter((e) => e.inLane && !e.byOwnedUnit);
    return inLane.filter((e) => !e.isDeny).length >= 12;
  });
  const fired = judged.filter((duel) => {
    const inLane = duel.events.filter((e) => e.inLane && !e.byOwnedUnit);
    const lastHits = inLane.filter((e) => !e.isDeny);
    const mineLh = lastHits.filter((e) => e.byViewer).length;
    const own = inLane.filter(
      (e) => (e.isDeny && e.byViewer) || (!e.isDeny && !e.byViewer),
    );
    const gap = mineLh - (lastHits.length - mineLh);
    return (
      gap <= -6 ||
      (own.length >= 8 &&
        own.filter((e) => e.isDeny).length / own.length <= 0.05)
    );
  });
  console.log(`## 12. The corpus account (${FOUNDER}) alone\n`);
  console.log(
    `Core duels: **${mine.length}** of ${matchesRead} parsed matches. ` +
      `Judgeable (≥12 contested): **${judged.length}**. ` +
      `Trigger fires: **${fired.length}** ` +
      `(${pct(fired.length, judged.length)} of judged, ` +
      `${pct(fired.length, matchesRead)} of parsed matches).\n`,
  );
  console.log(
    `Cross-check against the \`lane-duel\` line of \`pnpm report:candidates\`: ` +
      `a SMALLER number there would mean the insight fired and was then ` +
      `trimmed by the 4–7 cap in \`selectInsights\`, which is a different ` +
      `problem from a detector that stayed silent. **Measured 2026-08-06: the ` +
      `two agree exactly (8 and 8), so nothing is being trimmed.**\n` +
      `What the gap against the ${pct(146, 658)} corpus-wide rate actually is: ` +
      `the duel is zero-sum, so across all ten players it is symmetric by ` +
      `construction — a single account below it is winning its own ranged ` +
      `creeps more often than losing them. That is a fact about the player, ` +
      `not a defect in the detector.\n`,
  );

  // ---- Table 13: which PERCENTILE the bracket trigger reads ---------------
  //
  // SPEC-0040 replaces the constants with "below your bracket's pNN". Which NN
  // is a category-3 choice like any other, so it is swept and its fire rate
  // stated next to the rejected one — the fact that the bar now comes from the
  // corpus does not exempt the choice of bar.
  console.log("## 13. The bracket trigger — which percentile\n");
  console.log(
    `Only duels whose bracket pair is in the shipped table can be judged this ` +
      `way; the rest fall back to the constants and are excluded from the ` +
      `denominator here.\n`,
  );
  console.log(
    "| percentile | judged | fires | rate | gap-only | deny-only | both |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const which of ["p10", "p25"] as const) {
    let judged = 0;
    let gapOnly = 0;
    let denyOnly = 0;
    let both = 0;
    for (const duel of coreDuels) {
      const bench =
        duel.pair === undefined ? undefined : BENCHMARKS.get(duel.pair);
      if (bench === undefined) continue;
      const inLane = duel.events.filter((e) => e.inLane && !e.byOwnedUnit);
      const lastHits = inLane.filter((e) => !e.isDeny);
      if (lastHits.length < 12) continue;
      judged += 1;
      const mineLh = lastHits.filter((e) => e.byViewer).length;
      const gap = mineLh - (lastHits.length - mineLh);
      const own = inLane.filter(
        (e) => (e.isDeny && e.byViewer) || (!e.isDeny && !e.byViewer),
      );
      const gapBar = which === "p10" ? bench.gapP10 : bench.gapP25;
      // Only the GAP percentile is swept: the table stores one deny
      // percentile below the median (p25), so there is no second candidate to
      // compare against and pretending otherwise would print the same column
      // twice.
      const denyBar = bench.denyRateP25;
      const gapHit = gap <= gapBar;
      const denyHit =
        denyBar !== undefined &&
        own.length >= 8 &&
        own.filter((e) => e.isDeny).length / own.length <= denyBar;
      if (gapHit && denyHit) both += 1;
      else if (gapHit) gapOnly += 1;
      else if (denyHit) denyOnly += 1;
    }
    const fires = gapOnly + denyOnly + both;
    console.log(
      `| ${which} | ${judged} | ${fires} | ${pct(fires, judged)} | ` +
        `${gapOnly} | ${denyOnly} | ${both} |`,
    );
  }
  console.log(
    `\nFor comparison, the SPEC-0039 constants fire on 22.2% of judged core ` +
      `duels corpus-wide.\n`,
  );

  if (verbose) {
    console.log("## Worst duels by signed gap (for eyeballing a real match)\n");
    const worst = duels
      .map((d) => {
        const lastHits = d.events.filter((e) => !e.isDeny && e.inLane);
        const mine = lastHits.filter((e) => e.byViewer).length;
        return { ...d, mine, theirs: lastHits.length - mine };
      })
      .filter((d) => d.mine + d.theirs >= 5)
      .sort((a, b) => a.mine - a.theirs - (b.mine - b.theirs))
      .slice(0, 15);
    console.log("| match | lane | role | viewer | opponent |");
    console.log("| ---: | --- | --- | ---: | ---: |");
    for (const d of worst) {
      console.log(
        `| ${d.matchId} | ${d.lane} | ${d.role} | ${d.mine} | ${d.theirs} |`,
      );
    }
  }
} finally {
  await db.$client.end();
}
