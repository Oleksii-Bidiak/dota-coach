import {
  assignedLane,
  isLaneCreepName,
  isLaneRegion,
  LANING_END_SECONDS,
  regionRuns,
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
 * «You misread their absence» — PRE-FLIGHT measurement, before any spec.
 * **0 vendor calls**: the `matches` cache and our own `match_replay_derived`.
 *
 *   pnpm probe:enemy-absence
 *
 * The founder's own candidate (BACKLOG, 2026-08-05), the half that warns the
 * PLAYER: their support vanished from every lane, nobody was coming — and you
 * played as though somebody was.
 *
 * **Not a repeat of SPEC-0029.** That finder takes DEATHS: the killer stood in
 * another lane, left it, crossed, killed. This takes NON-deaths — the enemy
 * left and did NOT come. Different population (the games where nothing
 * happened, which is most of them), different lesson, same machinery.
 *
 * **The honesty rule is SPEC-0029's, verbatim, and it is what shapes the
 * tables below**: positions are omniscient truth, vision is not in the data. We
 * may say «he was not visible on any lane» — that reads off the minimap. We may
 * NOT say «he was stacking your hard camp» — the jungle is fogged. So what the
 * enemy DID during an absence is used here to CLASSIFY it, never to claim the
 * player saw it.
 *
 * **This probe is a gate.** Table 3 is the one that decides, and it is
 * deliberately neutral about direction: an enemy support leaving makes the lane
 * SAFER, so farm may well go UP. Printing a mean would hide exactly the
 * population the lesson is for, so the distribution is printed instead.
 */

const CORE_LANE_ROLES: readonly Role[] = ["pos1", "pos2", "pos3"];

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

/** Seconds an enemy must be off every lane before it counts as an absence. A
 * probe parameter, swept in table 1 rather than chosen here. */
const ABSENCE_MIN_SECONDS = 25;

/** Absence seconds a (match, player) needs before its farm rate is compared at
 * all — below this the rate is one creep wide. */
const MIN_ABSENCE_SECONDS_TO_JUDGE = 60;

const percentile = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) return NaN;
  return sorted[
    Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  ]!;
};

const summarize = (values: readonly number[], digits = 2): string => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    `n=${sorted.length}  p10=${percentile(sorted, 10).toFixed(digits)}  ` +
    `p25=${percentile(sorted, 25).toFixed(digits)}  ` +
    `p50=${percentile(sorted, 50).toFixed(digits)}  ` +
    `p75=${percentile(sorted, 75).toFixed(digits)}  ` +
    `p90=${percentile(sorted, 90).toFixed(digits)}`
  );
};

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

/**
 * One stretch where an enemy laner was on no lane at all.
 *
 * `endsInLane` is what the PLAYER eventually sees: returning to the lane they
 * left reads as a farm trip, showing up in a different lane is the rotation
 * they were afraid of. That split is the whole question — if the two are
 * indistinguishable, the honest advice is "you could not know", which is not a
 * lesson.
 */
interface Absence {
  startSeconds: number;
  endSeconds: number;
  /** The lane they re-entered, or undefined if laning ended first. */
  endsInLane?: LaneRegion;
  /** They left this lane. */
  fromLane: LaneRegion;
  /** Neutrals this enemy last-hit inside the window — OUR knowledge of what
   * they were doing, never a claim about what was visible. */
  neutralKills: number;
  /** They died during it, which is why they were missing. */
  died: boolean;
}

/** Absence stretches for one enemy, from their position stream. */
function absencesOf(
  positions: readonly { timeSeconds: number; x: number; y: number }[],
  lane: LaneRegion,
): Omit<Absence, "neutralKills" | "died">[] {
  const runs = regionRuns(positions, LANING_END_SECONDS);
  const out: Omit<Absence, "neutralKills" | "died">[] = [];
  let open: { startSeconds: number } | undefined;
  for (const run of runs) {
    if (!isLaneRegion(run.region)) {
      // `regionRuns` splits by SINGLE region, and "off every lane" crosses
      // jungle and base — so adjacent non-lane runs are one absence.
      open ??= { startSeconds: run.startSeconds };
      continue;
    }
    if (open !== undefined) {
      out.push({
        startSeconds: open.startSeconds,
        endSeconds: run.startSeconds,
        endsInLane: run.region,
        fromLane: lane,
      });
      open = undefined;
    }
  }
  if (open !== undefined) {
    out.push({
      startSeconds: open.startSeconds,
      endSeconds: LANING_END_SECONDS,
      fromLane: lane,
    });
  }
  return out;
}

/** One (match, player) laning slot with the enemy absences it faced. */
interface Slot {
  matchId: number;
  lane: LaneRegion;
  role: Role;
  absences: Absence[];
  /** Match-clock seconds of the player's own lane-creep last hits. */
  lastHitSeconds: number[];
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
  const slots: Slot[] = [];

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
    const laning = creeps.filter(
      (death) => death.timeSeconds <= LANING_END_SECONDS,
    );

    for (const player of match.players) {
      const lane = assignedLane(player.role, player.isRadiant);
      if (player.role === undefined || lane === undefined) continue;

      // The enemies who were standing in THIS player's lane — the ones whose
      // disappearance this player was actually reading.
      const opponents = match.players.filter(
        (other) =>
          other.isRadiant !== player.isRadiant &&
          assignedLane(other.role, other.isRadiant) === lane,
      );

      const absences: Absence[] = [];
      for (const enemy of opponents) {
        const positions = positionsOf.get(enemy.heroId);
        if (positions === undefined) continue;
        for (const gap of absencesOf(positions, lane)) {
          if (gap.endSeconds - gap.startSeconds < ABSENCE_MIN_SECONDS) continue;
          absences.push({
            ...gap,
            neutralKills: laning.filter(
              (death) =>
                death.attackerHeroId === enemy.heroId &&
                death.target.startsWith("npc_dota_neutral_") &&
                death.timeSeconds >= gap.startSeconds &&
                death.timeSeconds <= gap.endSeconds,
            ).length,
            died: (enemy.deathTimes ?? []).some(
              (time) => time >= gap.startSeconds && time <= gap.endSeconds,
            ),
          });
        }
      }
      if (absences.length === 0) continue;

      slots.push({
        matchId,
        lane,
        role: player.role,
        absences,
        lastHitSeconds: laning
          .filter(
            (death) =>
              death.attackerHeroId === player.heroId &&
              !death.isDeny &&
              isLaneCreepName(death.target),
          )
          .map((death) => death.timeSeconds),
      });
    }
  }

  console.log("# «You misread their absence» — pre-flight, before any spec\n");
  console.log(
    `${rows.length} rows with a parsed replay; **${matchesRead}** carried a ` +
      `creep stream (${noCreepStream} did not, ${unmappable} unmappable). ` +
      `Laning phase = the first ${LANING_END_SECONDS / 60} minutes. ` +
      `0 vendor calls.\n`,
  );

  const allAbsences = slots.flatMap((slot) => slot.absences);
  const lengths = allAbsences.map((a) => a.endSeconds - a.startSeconds);

  console.log("## 1. Prevalence\n");
  console.log(
    `- **${allAbsences.length} absences** of ≥${ABSENCE_MIN_SECONDS}s across ` +
      `**${slots.length}** (match, player) laning slots — ` +
      `${(allAbsences.length / Math.max(slots.length, 1)).toFixed(1)} per slot`,
  );
  console.log(`- length in seconds: ${summarize(lengths, 0)}`);
  const covered = slots.map((slot) => {
    const seconds = slot.absences.reduce(
      (sum, a) => sum + (a.endSeconds - a.startSeconds),
      0,
    );
    return (100 * seconds) / LANING_END_SECONDS;
  });
  console.log(
    `- share of the laning phase a slot spent with an enemy laner missing: ` +
      `${summarize(covered, 1)}%\n`,
  );

  console.log(
    "## 2. What they were doing — OUR knowledge, not a visibility claim\n",
  );
  const classify = (absence: Absence): string => {
    if (absence.died) return "died";
    if (absence.endsInLane === undefined) return "laning ended first";
    if (absence.endsInLane !== absence.fromLane)
      return "ROTATED to another lane";
    return absence.neutralKills > 0
      ? "returned — killed neutrals (farm/stack)"
      : "returned — no neutrals killed";
  };
  const byClass = new Map<string, number>();
  for (const absence of allAbsences) {
    const key = classify(absence);
    byClass.set(key, (byClass.get(key) ?? 0) + 1);
  }
  console.log("| what the absence was | n | share |\n| --- | ---: | ---: |");
  for (const [key, count] of [...byClass].sort((a, b) => b[1] - a[1])) {
    console.log(`| ${key} | ${count} | ${pct(count, allAbsences.length)} |`);
  }
  console.log(
    "\n**The split that matters is «rotated» against «returned»** — the first " +
      "is the gank the player feared, the second is the farm trip they read as " +
      "one. If the two cannot be told apart the honest advice is «you could " +
      "not know», which is not a lesson.\n",
  );

  console.log("## 3. The cost — the gate\n");
  console.log(
    "The player's own lane last hits per minute INSIDE enemy-absence windows " +
      "against their OWN rate outside them, in the same laning phase. A " +
      "comparison to their own history, so it carries no threshold and cannot " +
      "rot across patches.\n",
  );
  console.log(
    "**Direction is not assumed.** An enemy leaving makes the lane safer and " +
      "farm may go UP; a mean would hide the population the lesson is for, so " +
      "the distribution is what is printed.\n",
  );

  const rateDeltas = (keep: (absence: Absence) => boolean): number[] => {
    const out: number[] = [];
    for (const slot of slots) {
      const windows = slot.absences.filter(keep);
      const inside = windows.reduce(
        (sum, a) => sum + (a.endSeconds - a.startSeconds),
        0,
      );
      if (inside < MIN_ABSENCE_SECONDS_TO_JUDGE) continue;
      const outside = LANING_END_SECONDS - inside;
      if (outside < MIN_ABSENCE_SECONDS_TO_JUDGE) continue;
      const insideHits = slot.lastHitSeconds.filter((time) =>
        windows.some((a) => time >= a.startSeconds && time <= a.endSeconds),
      ).length;
      const outsideHits = slot.lastHitSeconds.length - insideHits;
      out.push((60 * insideHits) / inside - (60 * outsideHits) / outside);
    }
    return out;
  };

  // A death is NOT a read. The player watched the kill and knows exactly where
  // that hero is — the fountain — so the whole death-to-walk-back stretch is an
  // absence nobody had to interpret. It is 20.8% of them, and leaving it in
  // would dilute every arm below with the one class the lesson cannot be about.
  const wasRead = (a: Absence): boolean => !a.died;
  const farmTrip = (a: Absence): boolean =>
    wasRead(a) && a.endsInLane === a.fromLane;
  const arms: [string, (absence: Absence) => boolean][] = [
    ["every absence the player had to read", wasRead],
    ["returned to the same lane (farm trip)", farmTrip],
    [
      "…of those, killed neutrals — the lesson's own population",
      (a) => farmTrip(a) && a.neutralKills > 0,
    ],
    [
      "…and lasting ≥45s",
      (a) => farmTrip(a) && a.endSeconds - a.startSeconds >= 45,
    ],
    [
      "…and lasting ≥60s",
      (a) => farmTrip(a) && a.endSeconds - a.startSeconds >= 60,
    ],
    [
      "CONTROL — rotated to another lane",
      (a) =>
        wasRead(a) && a.endsInLane !== undefined && a.endsInLane !== a.fromLane,
    ],
  ];
  console.log(
    "| window | slots | Δ last hits/min (inside − outside) | share worse |",
  );
  console.log("| --- | ---: | --- | ---: |");
  for (const [label, keep] of arms) {
    const deltas = rateDeltas(keep);
    const worse = deltas.filter((delta) => delta < 0).length;
    console.log(
      `| ${label} | ${deltas.length} | ${summarize(deltas)} | ` +
        `${pct(worse, deltas.length)} |`,
    );
  }
  console.log(
    "\nA distribution centred on 0 and identical across the arms means the " +
      "absence costs nothing and there is no mechanism. A left tail that is " +
      "FATTER on farm trips than on real rotations is the lesson: those are " +
      "the players who paid for a gank that was never coming.\n",
  );

  console.log("## 4. Reach\n");
  console.log("| rule | slots | share |\n| --- | ---: | ---: |");
  for (const drop of [1, 2, 3]) {
    const firing = slots.filter((slot) => {
      const windows = slot.absences.filter(
        (a) => !a.died && a.endsInLane === a.fromLane && a.neutralKills > 0,
      );
      const inside = windows.reduce(
        (sum, a) => sum + (a.endSeconds - a.startSeconds),
        0,
      );
      if (inside < MIN_ABSENCE_SECONDS_TO_JUDGE) return false;
      const outside = LANING_END_SECONDS - inside;
      if (outside < MIN_ABSENCE_SECONDS_TO_JUDGE) return false;
      const insideHits = slot.lastHitSeconds.filter((time) =>
        windows.some((a) => time >= a.startSeconds && time <= a.endSeconds),
      ).length;
      const outsideHits = slot.lastHitSeconds.length - insideHits;
      return (60 * insideHits) / inside - (60 * outsideHits) / outside <= -drop;
    });
    console.log(
      `| farm-trip absence + ≥${drop} last hits/min lost | ${firing.length} | ` +
        `${pct(firing.length, slots.length)} |`,
    );
  }
  console.log(
    `\nAgainst what already ships: the lane duel reaches 4 reports, the ` +
      `non-hero death 22, rotation deaths 52. Denominator here: ` +
      `**${slots.length}** laning slots across ${matchesRead} matches.\n`,
  );

  const cores = slots.filter((slot) => CORE_LANE_ROLES.includes(slot.role));
  console.log(
    `Cores hold ${cores.length} of those slots — the population whose farm ` +
      `rate is the point.\n`,
  );
} finally {
  await db.$client.end();
}
