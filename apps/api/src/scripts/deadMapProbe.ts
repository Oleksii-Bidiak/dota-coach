import { parseArgs } from "node:util";

import {
  heroName,
  lastKnownAt,
  OBSERVER_LIFETIME_SECONDS,
  type Match,
  type MatchPlayback,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { corpusLabels, matches, matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Dead-map-death calibration probe (wave 9, pre-spec). Measures, over every
 * corpus match that has captured playback, the raw ingredients the detector
 * would fire on — so its thresholds can be category-3 "derived from the
 * corpus and shown to be" instead of guesses. 0 vendor calls: reads the
 * `matches` cache and `match_playback` only.
 *
 * Per death of the probed player (killer known from `deathEvents`):
 * - killer displacement over the 30 s / 60 s before the death (grid units —
 *   the occupied minimap band is x 60..196, so the map is ~136 units wide);
 * - the same displacement for every OTHER enemy hero at the same moment
 *   (the contrast population: what "not rotating" looks like);
 * - distance from the nearest living-position ally at death time;
 * - whether the player's team had NO observer alive at that moment
 *   (`OBSERVER_LIFETIME_SECONDS`, same constant as SPEC-0025).
 */

const FOUNDER_STEAM32 = 1_088_267_496;
const LANING_END_SECONDS = 600;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { account: { type: "string" } },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

const dist = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.hypot(a.x - b.x, a.y - b.y);

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const index = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[index]!;
}

const summarize = (values: number[]): string => {
  const sorted = [...values].sort((a, b) => a - b);
  return `n=${sorted.length}  p25=${percentile(sorted, 25).toFixed(1)}  p50=${percentile(sorted, 50).toFixed(1)}  p75=${percentile(sorted, 75).toFixed(1)}  p90=${percentile(sorted, 90).toFixed(1)}`;
};

interface DeathProbe {
  matchId: number;
  timeSeconds: number;
  laning: boolean;
  killer: string;
  killerMove30?: number;
  killerMove60?: number;
  /** Distance killer-at-(t−60) → victim-at-t: how far the kill traveled. */
  killerApproach60?: number;
  nearestAlly?: number;
  dark: boolean;
}

try {
  const cohort = `account:${account}`;
  const rows = await db
    .select({
      matchId: corpusLabels.matchId,
      raw: matches.raw,
      playbackRaw: matchPlayback.raw,
    })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .innerJoin(matchPlayback, eq(matchPlayback.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, cohort));
  console.log(`${rows.length} corpus matches with playback in ${cohort}\n`);

  const deaths: DeathProbe[] = [];
  const contrastMove30: number[] = [];
  const contrastMove60: number[] = [];
  let noKillerDeaths = 0;
  let noPositionKillers = 0;

  for (const row of rows) {
    let match: Match;
    let playback: MatchPlayback;
    try {
      match = mapStratzMatch(row.raw);
      playback = mapStratzPlayback(row.playbackRaw);
    } catch {
      continue;
    }
    const self = match.players.find((p) => p.steamAccountId === account);
    if (self?.deathEvents === undefined) continue;

    const byHero = new Map(playback.players.map((p) => [p.heroId, p]));
    const selfPlayback = byHero.get(self.heroId);
    const allies = playback.players.filter(
      (p) => p.isRadiant === self.isRadiant && p.heroId !== self.heroId,
    );
    const enemies = playback.players.filter(
      (p) => p.isRadiant !== self.isRadiant,
    );
    // Team observer times: the same all-or-nothing rule as SPEC-0025 — one
    // teammate without ward data and darkness is unknowable, skip the flag.
    const teamPlayers = match.players.filter(
      (p) => p.isRadiant === self.isRadiant,
    );
    const wardDataComplete = teamPlayers.every(
      (p) => p.wardEvents !== undefined,
    );
    const observerTimes = teamPlayers.flatMap((p) =>
      (p.wardEvents ?? [])
        .filter((w) => w.kind === "observer")
        .map((w) => w.timeSeconds),
    );

    for (const death of self.deathEvents) {
      const t = death.timeSeconds;
      // Same rule as the finder (SPEC-0028): the approach window must lie
      // entirely after the horn — pre-game/first-minute kills are excluded,
      // both mechanism halves are trivially true for everyone there.
      if (t < 60) continue;
      const killerId = death.killerHeroId;
      if (killerId === undefined) {
        noKillerDeaths += 1;
        continue;
      }
      const killer = byHero.get(killerId);
      const killerAtT = killer?.positions && lastKnownAt(killer.positions, t);
      const killerAt30 = killer?.positions && lastKnownAt(killer.positions, t - 30);
      const killerAt60 = killer?.positions && lastKnownAt(killer.positions, t - 60);
      if (killerAtT === undefined) {
        noPositionKillers += 1;
        continue;
      }
      const victimAtT =
        selfPlayback?.positions && lastKnownAt(selfPlayback.positions, t);

      const allyDistances = allies
        .map((a) => a.positions && lastKnownAt(a.positions, t))
        .filter((p): p is { x: number; y: number } => p !== undefined)
        .map((p) => (victimAtT === undefined ? NaN : dist(p, victimAtT)))
        .filter((d) => !Number.isNaN(d));

      const dark =
        wardDataComplete &&
        !observerTimes.some((w) => w <= t && w + OBSERVER_LIFETIME_SECONDS > t);

      deaths.push({
        matchId: row.matchId,
        timeSeconds: t,
        laning: t <= LANING_END_SECONDS,
        killer: heroName(killerId),
        killerMove30:
          killerAt30 === undefined ? undefined : dist(killerAtT, killerAt30),
        killerMove60:
          killerAt60 === undefined ? undefined : dist(killerAtT, killerAt60),
        killerApproach60:
          killerAt60 === undefined || victimAtT === undefined
            ? undefined
            : dist(killerAt60, victimAtT),
        nearestAlly:
          allyDistances.length === allies.length
            ? Math.min(...allyDistances)
            : undefined,
        dark,
      });

      // Contrast: every OTHER enemy's movement over the same windows.
      for (const enemy of enemies) {
        if (enemy.heroId === killerId || enemy.positions === undefined)
          continue;
        const atT = lastKnownAt(enemy.positions, t);
        const at30 = lastKnownAt(enemy.positions, t - 30);
        const at60 = lastKnownAt(enemy.positions, t - 60);
        if (atT && at30) contrastMove30.push(dist(atT, at30));
        if (atT && at60) contrastMove60.push(dist(atT, at60));
      }
    }
  }

  const killed = deaths.length;
  const laning = deaths.filter((d) => d.laning);
  console.log(
    `${killed} hero-kill deaths probed (${laning.length} laning ≤${LANING_END_SECONDS}s); ` +
      `${noKillerDeaths} deaths had no killerHeroId, ${noPositionKillers} killers had no positions\n`,
  );

  const values = (
    list: DeathProbe[],
    key: "killerMove30" | "killerMove60" | "killerApproach60" | "nearestAlly",
  ): number[] =>
    list.map((d) => d[key]).filter((v): v is number => v !== undefined);

  console.log("Killer movement in the window before the death (grid units):");
  console.log(`  30s all:    ${summarize(values(deaths, "killerMove30"))}`);
  console.log(`  60s all:    ${summarize(values(deaths, "killerMove60"))}`);
  console.log(`  60s laning: ${summarize(values(laning, "killerMove60"))}`);
  console.log("Non-killer enemies at the same moments (contrast):");
  console.log(`  30s:        ${summarize(contrastMove30)}`);
  console.log(`  60s:        ${summarize(contrastMove60)}`);
  console.log(`Killer approach (killer@t−60 → victim@t):`);
  console.log(`  all:        ${summarize(values(deaths, "killerApproach60"))}`);
  console.log(`Nearest ally at death (grid units):`);
  console.log(`  all:        ${summarize(values(deaths, "nearestAlly"))}`);
  console.log(`  laning:     ${summarize(values(laning, "nearestAlly"))}`);

  const darkDeaths = deaths.filter((d) => d.dark);
  const darkMatches = new Set(darkDeaths.map((d) => d.matchId)).size;
  const darkLaning = darkDeaths.filter((d) => d.laning).length;
  console.log(
    `\nDeaths with NO allied observer alive: ${darkDeaths.length}/${killed} (${((darkDeaths.length / killed) * 100).toFixed(1)}%)` +
      ` — in ${darkMatches} matches; ${darkLaning} of them laning`,
  );
  console.log(
    `  killer approach for DARK deaths: ${summarize(values(darkDeaths, "killerApproach60"))}`,
  );
  console.log(
    `  nearest ally for DARK deaths:    ${summarize(values(darkDeaths, "nearestAlly"))}`,
  );

  // The other honest story: a laning gank — the killer arrived from far away
  // while the victim was in lane, regardless of ward state.
  console.log("\nLaning rotation-gank candidates (killerApproach60 ≥ K):");
  const laningMatches = new Set(laning.map((d) => d.matchId)).size;
  for (const k of [30, 40, 50]) {
    const hits = laning.filter((d) => (d.killerApproach60 ?? 0) >= k);
    const inMatches = new Set(hits.map((d) => d.matchId)).size;
    console.log(
      `  ≥${k}: ${hits.length}/${laning.length} laning deaths, ` +
        `${inMatches}/${laningMatches} matches-with-laning-deaths (${((inMatches / laningMatches) * 100).toFixed(1)}%)`,
    );
  }

  // Candidate trigger table: how often would each combo fire, per match?
  console.log("\nTrigger candidates (deaths matching / matches with ≥1):");
  const matchesWithPlayback = new Set(deaths.map((d) => d.matchId)).size;
  for (const move of [30, 40, 50]) {
    for (const ally of [20, 30]) {
      const hits = deaths.filter(
        (d) =>
          (d.killerMove60 ?? 0) >= move &&
          (d.nearestAlly ?? 0) >= ally &&
          d.dark,
      );
      const inMatches = new Set(hits.map((d) => d.matchId)).size;
      console.log(
        `  move60≥${move} & ally≥${ally} & dark: ${hits.length} deaths, ` +
          `${inMatches}/${matchesWithPlayback} matches (${((inMatches / matchesWithPlayback) * 100).toFixed(1)}%)`,
      );
    }
  }
  for (const move of [30, 40, 50]) {
    const hits = deaths.filter((d) => (d.killerMove60 ?? 0) >= move && d.dark);
    const inMatches = new Set(hits.map((d) => d.matchId)).size;
    console.log(
      `  move60≥${move} & dark (no ally clause): ${hits.length} deaths, ` +
        `${inMatches}/${matchesWithPlayback} matches (${((inMatches / matchesWithPlayback) * 100).toFixed(1)}%)`,
    );
  }

  // The spec's candidate shape: dark + the killer ARRIVED from far away
  // (approach = killer@t−60 → victim@t), aggregated per match for severity.
  console.log(
    "\nSpec candidates — dark & killerApproach60 ≥ K (deaths / ≥1-match / ≥2-match):",
  );
  for (const k of [0, 20, 30, 40]) {
    const hits = darkDeaths.filter((d) => (d.killerApproach60 ?? 0) >= k);
    const perMatch = new Map<number, number>();
    for (const d of hits)
      perMatch.set(d.matchId, (perMatch.get(d.matchId) ?? 0) + 1);
    const one = perMatch.size;
    const two = [...perMatch.values()].filter((n) => n >= 2).length;
    console.log(
      `  ≥${k}: ${hits.length} deaths, ≥1: ${one}/${matchesWithPlayback} (${((one / matchesWithPlayback) * 100).toFixed(1)}%), ` +
        `≥2: ${two}/${matchesWithPlayback} (${((two / matchesWithPlayback) * 100).toFixed(1)}%)`,
    );
  }
} finally {
  await db.$client.end();
}
