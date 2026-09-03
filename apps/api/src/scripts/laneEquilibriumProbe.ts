import {
  assignedLane,
  isLaneCreepName,
  isLaneRegion,
  lastKnownAt,
  LANING_END_SECONDS,
  MAP_COORD_MAX,
  MAP_COORD_MIN,
  MAP_WIDTH_GRID_UNITS,
  regionAt,
  type Bracket,
  type DerivedCreepDeath,
  type LaneRegion,
  type Match,
  type MatchPlayback,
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
 * Lane equilibrium — PRE-FLIGHT measurement, before any spec is written.
 * **0 vendor calls**: reads the `matches` cache and our own
 * `match_replay_derived` rows only.
 *
 *   pnpm probe:lane-equilibrium
 *
 * The same house pattern as `laneDuelProbe.ts`: a PARAMETERIZED copy of the
 * candidate rule, so the probe can run values the shipped code would refuse and
 * the constants that eventually ship can cite this output.
 *
 * **The claim under test.** `docs/archive/journals/ROADMAP-v1.md` (archived 2026-09-03) said the remaining 🔴 creep-wave
 * rows of the skill catalog need creep POSITIONS, which the parser does not
 * bank — another extraction and another re-parse. For lane equilibrium that may
 * be false, and if so this family is reachable on data already banked:
 *
 *  - a lane creep's DEATH is a position of the wave, and `creepDeaths` is
 *    banked;
 *  - `laneCreepDuel` already places a creep death on the map through the
 *    killer's position at that second (`lastKnownAt` + `regionAt`), because the
 *    combat log's own `location_x/y` are 0.0 on current builds;
 *  - how deep the wave sits needs NO new constant: `regionAt` already grows
 *    `u`/`v` from the Radiant corner and splits halves at `u + v < width`.
 *
 * **This probe is a gate, not preparation.** Three things can end the wave, and
 * the first is the most likely, which is why it is measured first:
 *
 *  1. **Density.** The stream carries only what a HERO last-hit or denied, not
 *     every creep the wave lost. Too few events per lane-minute and there is no
 *     series to build, whatever the idea's merit.
 *  2. **Banality.** SPEC-0039's own last-hit half correlates with cs@10 at
 *     r = 0.801 — it largely restates a tier-1 number the reports have carried
 *     since v1a. That number was measured before the spec was written, and so
 *     is this one.
 *  3. **Reach.** Printed the way the duel (4 reports) and non-hero (22) were,
 *     so the comparison is honest on the day it lands.
 */

/** The roles that can hold a lane, mirroring `laneOpponentOf` in analyze.ts. */
const CORE_LANE_ROLES: readonly Role[] = ["pos1", "pos2", "pos3"];

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const clampToBand = (value: number): number =>
  Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, value));

/**
 * How far along the Radiant→Dire diagonal a point sits: 0 at the Radiant
 * fountain corner, 1 at the Dire one, 0.5 on the map's own diagonal.
 *
 * **Derived from the constants `regionAt` already branches on, not calibrated.**
 * That function grows `u`/`v` from the SW (Radiant) corner and separates the
 * jungles with `u + v < width`, which IS the half-way line; this only expresses
 * the same quantity continuously. So it costs none of the patch-resilience a
 * hardcoded map coordinate would (`.claude/rules/analysis-quality.md`).
 */
const laneProgress = (x: number, y: number): number =>
  (clampToBand(x) - MAP_COORD_MIN + (clampToBand(y) - MAP_COORD_MIN)) /
  (2 * MAP_WIDTH_GRID_UNITS);

/**
 * The same position read from ONE team's point of view: positive means the wave
 * sits in the ENEMY's half, negative means it has been pushed back toward the
 * player's own tower.
 *
 * Team-relative rather than absolute for the reason the whole rules file
 * insists on: "0.62 along the diagonal" means opposite things to the two teams,
 * and a finding that says "deep" must mean one thing.
 */
const pushTowardEnemy = (progress: number, isRadiant: boolean): number =>
  isRadiant ? progress - 0.5 : 0.5 - progress;

const percentile = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) return NaN;
  return sorted[
    Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  ]!;
};

const summarize = (values: readonly number[], digits = 3): string => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    `n=${sorted.length}  p10=${percentile(sorted, 10).toFixed(digits)}  ` +
    `p25=${percentile(sorted, 25).toFixed(digits)}  ` +
    `p50=${percentile(sorted, 50).toFixed(digits)}  ` +
    `p75=${percentile(sorted, 75).toFixed(digits)}  ` +
    `p90=${percentile(sorted, 90).toFixed(digits)}`
  );
};

const median = (values: readonly number[]): number =>
  percentile(
    [...values].sort((a, b) => a - b),
    50,
  );

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

/** Pearson r. Returns NaN below two pairs or on a constant series — a
 * correlation nobody can compute must not read as 0. */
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

const LANING_MINUTES = Math.floor(LANING_END_SECONDS / 60);

/** One lane of one match: the wave's absolute progress per laning minute. */
type LaneSeries = Map<number, number>;

/**
 * One hero-credited neutral-camp kill during laning — a PULL candidate.
 *
 * The lane comes from the KILLER, not from the camp's position: a camp sits in
 * the jungle and belongs to no corridor, while `assignedLane` already answers
 * "whose lane is this player holding" for supports as well as cores. So no camp
 * geometry is introduced, and nothing here is a hardcoded coordinate.
 *
 * "Candidate" is the honest word — an offlaner farming a camp produces the same
 * event. What separates a pull from farming is not a name but the WAVE's
 * response, which is the whole measurement.
 */
interface PullCandidate {
  matchId: number;
  lane: LaneRegion;
  minute: number;
  isRadiant: boolean;
  /** Where the puller stood. A camp is never inside a corridor, so this tells
   * a pull beside the lane from a hero farming the far jungle. */
  region: string;
}

/** One (match, player) — the unit tables 2, 4 and 5 count. */
interface LaningPlayer {
  matchId: number;
  lane: LaneRegion;
  role: Role;
  isRadiant: boolean;
  bracket?: Bracket;
  /** Minutes where this player's lane had enough events to place the wave. */
  push: Map<number, number>;
  /** This player's deaths inside the laning phase, with whether they happened
   * in their OWN lane corridor. */
  deaths: { time: number; inLane: boolean }[];
  csAtTen?: number;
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

  let matchesRead = 0;
  let noCreepStream = 0;
  let unmappable = 0;
  let noRole = 0;
  /** Lane-creep deaths dropped because nothing could place them. */
  let unplaceable = 0;
  let byOwnedUnit = 0;
  let offLane = 0;
  let placed = 0;

  /** Events per (match, lane, minute) — table 1, the density gate. */
  const cellSizes: number[] = [];
  const players: LaningPlayer[] = [];
  /** Absolute wave progress per match per lane per minute — section 6 reads it
   * as a before/after, which is why it outlives the per-match loop. */
  const seriesByMatch = new Map<number, Map<LaneRegion, LaneSeries>>();
  const pulls: PullCandidate[] = [];

  for (const row of rows) {
    const matchId = Number(row.matchId);
    let match: Match;
    let ours: MatchPlayback;
    let creeps: DerivedCreepDeath[] | undefined;
    try {
      match = mapStratzMatch(row.matchRaw);
      creeps = readDerivedCreepDeaths(row.derived, matchId);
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

    const laneOf = new Map<number, LaneRegion>();
    const radiantOf = new Map<number, boolean>();
    for (const player of match.players) {
      const lane = assignedLane(player.role, player.isRadiant);
      if (lane !== undefined) laneOf.set(player.heroId, lane);
      radiantOf.set(player.heroId, player.isRadiant);
    }

    // (lane, minute) -> every placed wave position in that cell.
    const cells = new Map<string, number[]>();
    for (const death of creeps) {
      if (death.timeSeconds > LANING_END_SECONDS || death.attackerHeroId <= 0) {
        continue;
      }
      // A kill by a unit the hero owns cannot be placed by the HERO's position
      // — that is the case where the hero was somewhere else entirely, which is
      // the whole reason `attackerUnit` is kept on the stream.
      if (death.attackerUnit !== undefined) {
        if (isLaneCreepName(death.target)) byOwnedUnit += 1;
        continue;
      }
      // A neutral killed by a laner is a PULL CANDIDATE — collected in the same
      // pass because it needs the same placement the wave does.
      if (death.target.startsWith("npc_dota_neutral_")) {
        const lane = laneOf.get(death.attackerHeroId);
        const isRadiant = radiantOf.get(death.attackerHeroId);
        const at = lastKnownAt(
          positionsOf.get(death.attackerHeroId),
          death.timeSeconds,
        );
        if (lane !== undefined && isRadiant !== undefined && at !== undefined) {
          pulls.push({
            matchId,
            lane,
            minute: Math.floor(death.timeSeconds / 60),
            isRadiant,
            region: regionAt(at.x, at.y),
          });
        }
        continue;
      }
      if (!isLaneCreepName(death.target)) continue;
      const killerAt = lastKnownAt(
        positionsOf.get(death.attackerHeroId),
        death.timeSeconds,
      );
      if (killerAt === undefined) {
        unplaceable += 1;
        continue;
      }
      const region = regionAt(killerAt.x, killerAt.y);
      if (!isLaneRegion(region)) {
        offLane += 1;
        continue;
      }
      placed += 1;
      const key = `${region}:${Math.floor(death.timeSeconds / 60)}`;
      const cell = cells.get(key);
      const progress = laneProgress(killerAt.x, killerAt.y);
      if (cell === undefined) cells.set(key, [progress]);
      else cell.push(progress);
    }

    const series = new Map<LaneRegion, LaneSeries>();
    for (const [key, values] of cells) {
      cellSizes.push(values.length);
      const [lane, minute] = key.split(":") as [LaneRegion, string];
      const existing = series.get(lane) ?? new Map<number, number>();
      existing.set(Number(minute), median(values));
      series.set(lane, existing);
    }
    seriesByMatch.set(matchId, series);

    for (const player of match.players) {
      if (player.role === undefined) {
        noRole += 1;
        continue;
      }
      const lane = assignedLane(player.role, player.isRadiant);
      if (lane === undefined) {
        noRole += 1;
        continue;
      }
      const laneSeries = series.get(lane);
      if (laneSeries === undefined) continue;
      const push = new Map<number, number>();
      for (const [minute, progress] of laneSeries) {
        push.set(minute, pushTowardEnemy(progress, player.isRadiant));
      }
      players.push({
        matchId,
        lane,
        role: player.role,
        isRadiant: player.isRadiant,
        ...(match.bracket === undefined ? {} : { bracket: match.bracket }),
        push,
        deaths: (player.deathTimes ?? [])
          .filter((time) => time <= LANING_END_SECONDS)
          .map((time) => {
            // WHERE the player died, not only when. Without this the test is
            // diluted by deaths that had nothing to do with the lane — a gank
            // in the enemy jungle counts against the lane's equilibrium — and
            // a null result from a diluted test is weak evidence.
            const at = lastKnownAt(positionsOf.get(player.heroId), time);
            return {
              time,
              inLane: at !== undefined && regionAt(at.x, at.y) === lane,
            };
          }),
        ...(player.lastHitsAtTen === undefined
          ? {}
          : { csAtTen: player.lastHitsAtTen }),
      });
    }
  }

  console.log("# Lane equilibrium — pre-flight, before any spec\n");
  console.log(
    `${rows.length} rows with a parsed replay; **${matchesRead}** carried a ` +
      `creep stream (${noCreepStream} did not, ${unmappable} unmappable). ` +
      `Laning phase = the first ${LANING_MINUTES} minutes. 0 vendor calls.\n`,
  );
  console.log(
    `Lane-creep deaths: **${placed} placed**, ${offLane} killed outside any ` +
      `lane corridor, ${byOwnedUnit} taken by a unit the hero owns (the hero ` +
      `was elsewhere, so their position cannot place it), ${unplaceable} with ` +
      `no position sample. ${noRole} player-slots had no assignable lane.\n`,
  );

  console.log("## 1. Density — the gate\n");
  console.log(
    "Events per (match, lane, minute). The stream carries only what a HERO " +
      "last-hit or denied, so this is the question that decides whether a " +
      "series exists at all.\n",
  );
  console.log(`- placed events per filled cell: ${summarize(cellSizes, 1)}`);
  const filledCells = cellSizes.length;
  const possibleCells = matchesRead * 3 * LANING_MINUTES;
  console.log(
    `- filled cells: **${filledCells} of ${possibleCells}** possible ` +
      `(${pct(filledCells, possibleCells)}) — ${matchesRead} matches × 3 lanes ` +
      `× ${LANING_MINUTES} minutes`,
  );
  const cellsAtLeast = (n: number): string =>
    pct(cellSizes.filter((size) => size >= n).length, filledCells);
  console.log(
    `- of the filled cells, ≥2 events: ${cellsAtLeast(2)}, ≥3: ${cellsAtLeast(3)}, ` +
      `≥5: ${cellsAtLeast(5)}\n`,
  );

  console.log("## 2. Is it cs@10 wearing a new name?\n");
  const judged = players.filter(
    (p) => p.csAtTen !== undefined && p.push.size >= 3,
  );
  const meanPush = (p: LaningPlayer): number =>
    [...p.push.values()].reduce((sum, value) => sum + value, 0) / p.push.size;
  const cores = judged.filter((p) => CORE_LANE_ROLES.includes(p.role));
  console.log(
    `| population | n | r(mean push, cs@10) |\n| --- | ---: | ---: |\n` +
      `| every laner | ${judged.length} | ${pearson(
        judged.map((p) => [meanPush(p), p.csAtTen!] as const),
      ).toFixed(3)} |\n` +
      `| cores only | ${cores.length} | ${pearson(
        cores.map((p) => [meanPush(p), p.csAtTen!] as const),
      ).toFixed(3)} |\n`,
  );
  console.log(
    "SPEC-0039's last-hit half sits at r = 0.801 against the same number and " +
      "was shipped knowing it. Anything near that here is a second retelling " +
      "of a tier-1 row, and the founder decides with the number in front of " +
      "him rather than after the spec is written.\n",
  );

  console.log("## 3. How the wave is actually distributed\n");
  const pushValues = players.flatMap((p) => [...p.push.values()]);
  console.log(`- push, all lane-minutes: ${summarize(pushValues)}`);
  for (const lane of ["top", "mid", "bottom"] as const) {
    const forLane = players
      .filter((p) => p.lane === lane)
      .flatMap((p) => [...p.push.values()]);
    console.log(`- ${lane}: ${summarize(forLane)}`);
  }
  console.log(
    "\nA push of 0 is the map diagonal; positive is the enemy's half. " +
      "Without spread there is nothing to compare a player against.\n",
  );

  console.log("## 4. The mechanism candidate\n");
  console.log(
    "Does dying concentrate in the minutes the lane was pushed INTO the " +
      "enemy's half? That joint is what would make this a §1 mechanism " +
      '("the lane was shoved to their tower and you died there") rather than ' +
      'the observation "your lane sat deeper than average".\n',
  );
  console.log(
    "**Both directions are printed, not only the hypothesised one.** Pushed " +
      "INTO the enemy half is exposure to a rotation; pushed back onto your " +
      "own tower is being dived and zoned. Either would be a mechanism, and " +
      "measuring only the one I expected would be how a null gets manufactured.\n",
  );
  console.log(
    "**Deaths in the player's OWN lane corridor are counted separately** — a " +
      "gank in the enemy jungle says nothing about where the wave stood, and " +
      "counting it dilutes the very signal under test.\n",
  );
  console.log(
    "| window | lane-minutes | all deaths in them | in-lane deaths in them |",
  );
  console.log("| --- | ---: | ---: | ---: |");
  const windows: [string, (push: number) => boolean][] = [
    ["push > 0.00 (enemy half)", (push) => push > 0],
    ["push > 0.02", (push) => push > 0.02],
    ["push > 0.05", (push) => push > 0.05],
    ["push > 0.08", (push) => push > 0.08],
    ["push < -0.02 (own tower)", (push) => push < -0.02],
    ["push < -0.05", (push) => push < -0.05],
    ["push < -0.08", (push) => push < -0.08],
  ];
  for (const [label, inWindow] of windows) {
    let windowMinutes = 0;
    let allMinutes = 0;
    let deathsIn = 0;
    let deathsAll = 0;
    let inLaneIn = 0;
    let inLaneAll = 0;
    for (const player of players) {
      allMinutes += player.push.size;
      for (const value of player.push.values()) {
        if (inWindow(value)) windowMinutes += 1;
      }
      for (const death of player.deaths) {
        const push = player.push.get(Math.floor(death.time / 60));
        if (push === undefined) continue;
        deathsAll += 1;
        if (inWindow(push)) deathsIn += 1;
        if (!death.inLane) continue;
        inLaneAll += 1;
        if (inWindow(push)) inLaneIn += 1;
      }
    }
    console.log(
      `| ${label} | ${windowMinutes} (${pct(windowMinutes, allMinutes)}) | ` +
        `${deathsIn} (${pct(deathsIn, deathsAll)}) | ` +
        `${inLaneIn} (${pct(inLaneIn, inLaneAll)}) |`,
    );
  }
  console.log(
    "\nThe lane-minute share is the base rate. A death share ABOVE it is the " +
      "signal; equal shares mean the wave's depth says nothing about dying.\n",
  );

  console.log("## 5. Reach\n");
  console.log("| rule | reports | share of parsed |\n| --- | ---: | ---: |");
  for (const [minutes, threshold] of [
    [3, 0.02],
    [3, 0.05],
    [5, 0.05],
    [5, 0.08],
  ] as const) {
    const firing = players.filter(
      (p) =>
        [...p.push.values()].filter((value) => value > threshold).length >=
          minutes &&
        p.deaths.some(
          (death) =>
            death.inLane &&
            (p.push.get(Math.floor(death.time / 60)) ?? -1) > threshold,
        ),
    );
    console.log(
      `| ≥${minutes} min above ${threshold.toFixed(2)} + a death in one | ` +
        `${firing.length} | ${pct(firing.length, players.length)} |`,
    );
  }
  console.log(
    `\nAgainst the two parser findings already shipped: the lane duel reaches ` +
      `4 reports and the non-hero death 22. Denominator here: ` +
      `**${players.length}** (match, player) laning slots across ` +
      `${matchesRead} parsed matches.\n`,
  );

  console.log("## 6. The pull — does the wave answer it?\n");
  console.log(
    "Section 4 died on causality: at minute granularity a player dying and " +
      "the wave rolling onto them cannot be told apart. A PULL does not have " +
      "that problem, because it is an ACT with a timestamp — so the question " +
      "becomes directional: after a laner clears a camp, where does their " +
      "lane's wave go in the NEXT minute?\n",
  );
  console.log(
    "**Expect the wave to come back toward the PULLER**, which is the opposite " +
      "of this probe's first guess and is what pulling is for: the pull feeds " +
      "your own creeps to the camp, so the enemy wave then pushes at you and " +
      "the lane sits near your tower where it is safe to farm. A negative mean " +
      "is the pull working.\n",
  );
  console.log(
    "**The honest control is the quiet baseline, not the enemy arm.** Reading " +
      "the same event from the other side is the same number negated — " +
      "arithmetic, not evidence. It is printed only to make that visible. What " +
      "the effect must beat is lane-minutes where NEITHER team cleared a camp.\n",
  );

  /** Push delta for `lane` between `minute` and `minute + span`, from the
   * perspective of the team that acted. */
  const pushDelta = (
    matchId: number,
    lane: LaneRegion,
    minute: number,
    isRadiant: boolean,
    span: number,
  ): number | undefined => {
    const laneSeries = seriesByMatch.get(matchId)?.get(lane);
    const before = laneSeries?.get(minute);
    const after = laneSeries?.get(minute + span);
    if (before === undefined || after === undefined) return undefined;
    return (
      pushTowardEnemy(after, isRadiant) - pushTowardEnemy(before, isRadiant)
    );
  };

  /** Every (match, lane, minute, team) with no camp cleared by EITHER team —
   * the base rate a pull has to beat. */
  const pulledCells = new Set(
    pulls.map((pull) => `${pull.matchId}:${pull.lane}:${pull.minute}`),
  );
  const quietDeltas: number[] = [];
  for (const [matchId, series] of seriesByMatch) {
    for (const [lane, laneSeries] of series) {
      for (const minute of laneSeries.keys()) {
        if (pulledCells.has(`${matchId}:${lane}:${minute}`)) continue;
        for (const isRadiant of [true, false]) {
          const delta = pushDelta(matchId, lane, minute, isRadiant, 1);
          if (delta !== undefined) quietDeltas.push(delta);
        }
      }
    }
  }

  console.log("| event | n | mean Δpush (+1 min) | median | mean (+2 min) |");
  console.log("| --- | ---: | ---: | ---: | ---: |");
  const mean = (values: readonly number[]): number =>
    values.length === 0
      ? NaN
      : values.reduce((sum, value) => sum + value, 0) / values.length;

  const arms: [string, (pull: PullCandidate) => boolean][] = [
    ["the puller's own team", () => true],
    ["…puller stood in own jungle", (pull) => pull.region.endsWith("_jungle")],
    [
      "…puller stood in the corridor",
      (pull) => isLaneRegion(pull.region as never),
    ],
  ];
  for (const [label, keep] of arms) {
    const kept = pulls.filter(keep);
    const own1 = kept
      .map((p) => pushDelta(p.matchId, p.lane, p.minute, p.isRadiant, 1))
      .filter((d): d is number => d !== undefined);
    const own2 = kept
      .map((p) => pushDelta(p.matchId, p.lane, p.minute, p.isRadiant, 2))
      .filter((d): d is number => d !== undefined);
    console.log(
      `| ${label} | ${own1.length} | ${mean(own1).toFixed(4)} | ` +
        `${median(own1).toFixed(4)} | ${mean(own2).toFixed(4)} |`,
    );
  }
  // The control arm: the SAME events read from the other team's side.
  const enemy1 = pulls
    .map((p) => pushDelta(p.matchId, p.lane, p.minute, !p.isRadiant, 1))
    .filter((d): d is number => d !== undefined);
  console.log(
    `| CONTROL — same events, enemy's side | ${enemy1.length} | ` +
      `${mean(enemy1).toFixed(4)} | ${median(enemy1).toFixed(4)} | — |`,
  );
  console.log(
    `| CONTROL — lane-minutes with no camp cleared | ${quietDeltas.length} | ` +
      `${mean(quietDeltas).toFixed(4)} | ${median(quietDeltas).toFixed(4)} | — |\n`,
  );

  const byRegion = new Map<string, number>();
  for (const pull of pulls) {
    byRegion.set(pull.region, (byRegion.get(pull.region) ?? 0) + 1);
  }
  console.log(
    `**${pulls.length} camp clears by a laner** inside the laning phase, by ` +
      `where the puller stood: ` +
      [...byRegion]
        .sort((a, b) => b[1] - a[1])
        .map(([region, count]) => `${region} ${count}`)
        .join(", ") +
      ".\n",
  );
  console.log(
    "**A ceiling this measurement cannot pass, and it is structural rather " +
      "than a tuning problem.** A pull's own signature event — the lane creeps " +
      "dying to the neutrals inside the camp — is INVISIBLE here: the stream " +
      "is hero-credited by construction (SPEC-0037 §F), and nobody last-hits " +
      "those creeps. So the wave is only ever seen through hero last hits, and " +
      "a pull is observed as its shadow rather than as itself. Whatever the " +
      "effect below, it is a lower bound.\n",
  );
} finally {
  await db.$client.end();
}
