import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  findDeadMapDeaths,
  findRotationDeaths,
  findGiftedSpaceWindows,
  formatMatchClock,
  heroName,
  isLaneRegion,
  LANING_END_SECONDS,
  MAP_COORD_MAX,
  MAP_COORD_MIN,
  regionAt,
  regionRuns,
  // Stage A (SPEC-0034) imports its trigger rather than re-declaring it — the
  // sweep harness below keeps its parameterised copy, which is a different job.
  ISOLATION_MIN_DISTANCE,
  SPACE_ATTENTION_MIN_ENEMY_SECONDS,
  SPACE_DEATH_AFTER_RUN_SECONDS,
  SPACE_DWELL_MIN_SECONDS,
  SPACE_RESPONDER_MIN_SECONDS,
  SPACE_SOLO_MIN_SHARE,
  type LaneRegion,
  type MapRegion,
  type Match,
  type MatchPlayback,
  type PlayerPerformance,
  type PositionSample,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { corpusLabels, matches, matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Space-creation calibration probe (wave 11, pre-spec). 0 vendor calls —
 * reads the `matches` cache, `match_playback`, and the nine committed golden
 * captures. Questions, in dependency order:
 *
 * 0. Does the position stream PAUSE while a hero is dead? The window logic
 *    needs a dead-mask; its semantics («dead from death until the next
 *    sample») are only right if samples stop during death and resume at
 *    respawn. Measured, not assumed.
 * 1. What do `csEvents.attacker`/`npcId` actually mean? Banned from
 *    detectors since SPEC-0027 pending exactly this probe. If an event is
 *    "the OWNER killed a creep at (x,y)", allied csEvents inside a window
 *    become the honest «поки союзники фармили» corroboration. `mapLocation`
 *    doubles as an independent cross-check of the SPEC-0029 geometry.
 * 2. Candidate definition — an ATTENTION WINDOW: a maximal stretch where
 *    ≥E living enemies are within R of the viewer while every living ally
 *    is ≥ISO away (the viewer is the lone object of attention) and the
 *    viewer is alive. Swept over R × ISO × E × minimum duration.
 * 3. Anatomy at the reference combo: where windows sit (region, phase,
 *    enemy-half share), how they end (survived vs died), and how dying
 *    windows overlap the shipped dead-map / rotation-death findings.
 * 4. Ally farm during windows (valid only if table 1 verifies semantics).
 * 5. The mirror — enemy holders pinning ≥2 of OUR heroes: the «подарований
 *    простір» rate, measured for the spec's future-work section.
 * 6. Golden captures incl. the WK case 8879735392 — the founder's own
 *    split-push game is the ground truth the definition must reproduce.
 */

const FOUNDER_STEAM32 = 1_088_267_496;
const W = MAP_COORD_MAX - MAP_COORD_MIN; // 136 — occupied band (SPEC-0021)
const HERE = dirname(fileURLToPath(import.meta.url));
const GOLDEN_DIR = join(HERE, "../../../../eval/cases/data");

/**
 * The eval cases that HAVE a `.playback.json` — nine of the thirteen. One list
 * for every table in this file, because two lists is how one of them ends up
 * naming a capture that does not exist (a claim `npcIdProbe.ts` made about
 * this file, and it was never true).
 */
const GOLDEN_IDS = [
  "8842816425",
  "8865035960",
  "8879735392",
  "8890274107",
  "8898385147",
  "8900814909",
  "8900951296",
  "8901170402",
  "8901261840",
] as const;

// Reference combo used by every non-sweep table; update after reading the
// sweep and re-run — spec numbers must come from a run where REF equals the
// pick. Scale anchors: kill proximity ≤15 means "next to" (SPEC-0029),
// nearest-ally p90 at death is 18.1, a lane corridor is 28 wide.
const REF = {
  radius: 16,
  iso: 20,
  minEnemies: 2,
  minWindowSeconds: 30,
  gapMergeSeconds: 5,
};
/** A death within this many seconds after a window's end counts as the
 * window's outcome — the attention converted into a kill. */
const DEATH_AFTER_WINDOW_SECONDS = 5;

// Candidate B — solo-lane PRESSURE runs, region-level. The proximity sweep's
// first run exposed two facts: 57.7% of proximity windows are the LANING
// dual-lane (an offlaner "holds two" because that is the lane assignment,
// not a decision), and the WK split-push never fires — the answer to a push
// arrives in the LANE, not within 16 units of the pusher. So candidate B:
// post-laning only, the viewer's own regionRuns dwell in a lane while solo,
// attention = enemy-seconds spent in THAT SAME lane region.
// The PICKED values ship in core's `spaceCreation.ts`; this file keeps a
// parameterized COPY on purpose — it is the sweep harness those constants'
// calibration comments cite, so it must be able to run values the shipped
// code refuses. One shipped divergence: the finder demands positions AND
// death data for all ten (miscounting silence rule) where the probe judged
// optimistically — finder 45/131 vs probe 46/131.
const REF_PRESSURE = {
  /** Min viewer dwell in the lane region (regionRuns semantics, 12 s merge). */
  dwellSeconds: 60,
  /** The viewer is solo: nearest living ally ≥ this for ≥ soloShare of run. */
  iso: 20,
  soloShare: 0.8,
  /** Attention: total living-enemy seconds inside the run's lane region. */
  minEnemySeconds: 45,
};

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

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

const clock = (t: number): string => formatMatchClock(t);

// ---------------------------------------------------------------------------
// Per-second tracks
// ---------------------------------------------------------------------------

interface Track {
  /** Fill-forward position per match second; undefined before first sample. */
  pos: ({ x: number; y: number } | undefined)[];
  /** Dead-mask: from each death until the first sample after it. */
  dead: boolean[];
}

function buildTrack(
  positions: readonly PositionSample[],
  deathTimes: readonly number[],
  duration: number,
): Track {
  const pos = new Array<{ x: number; y: number } | undefined>(duration + 1);
  let cursor = 0;
  let last: { x: number; y: number } | undefined;
  for (let t = 0; t <= duration; t += 1) {
    while (cursor < positions.length && positions[cursor]!.timeSeconds <= t) {
      const s = positions[cursor]!;
      last = { x: s.x, y: s.y };
      cursor += 1;
    }
    pos[t] = last;
  }
  const dead = new Array<boolean>(duration + 1).fill(false);
  for (const d of deathTimes) {
    const next = positions.find((s) => s.timeSeconds > d);
    const until = Math.min(next?.timeSeconds ?? duration, duration);
    for (let t = Math.max(0, Math.floor(d)); t <= until; t += 1) {
      dead[t] = true;
    }
  }
  return { pos, dead };
}

// ---------------------------------------------------------------------------
// Loaded corpus
// ---------------------------------------------------------------------------

interface Covered {
  matchId: number;
  match: Match;
  playback: MatchPlayback;
  self: PlayerPerformance;
  duration: number;
  /** Tracks by heroId — all players that have a position stream. */
  tracks: Map<number, Track>;
  /** Per second: min distance to a LIVING tracked ally (∞ if none near). */
  allyMin: number[];
  /** Per second: distance to each living tracked enemy, with its heroId. */
  enemyDists: { heroId: number; d: number }[][];
  /** Seconds where ≥1 ally had no track at all — isolation is optimistic. */
  incompleteAllySeconds: number;
  selfDeathTimes: number[];
}

const deathTimesOf = (p: PlayerPerformance): number[] =>
  p.deathTimes ?? (p.deathEvents ?? []).map((d) => d.timeSeconds);

function prepare(match: Match, playback: MatchPlayback): Covered | undefined {
  const self = match.players.find((p) => p.steamAccountId === account);
  if (self === undefined) return undefined;
  const duration = match.durationSeconds;
  const byHero = new Map(playback.players.map((p) => [p.heroId, p]));
  if (byHero.get(self.heroId)?.positions === undefined) return undefined;

  const tracks = new Map<number, Track>();
  for (const player of match.players) {
    const positions = byHero.get(player.heroId)?.positions;
    if (positions === undefined) continue;
    tracks.set(
      player.heroId,
      buildTrack(positions, deathTimesOf(player), duration),
    );
  }

  const allies = match.players.filter(
    (p) => p.isRadiant === self.isRadiant && p.heroId !== self.heroId,
  );
  const enemies = match.players.filter((p) => p.isRadiant !== self.isRadiant);
  const selfTrack = tracks.get(self.heroId)!;

  const allyMin = new Array<number>(duration + 1).fill(Infinity);
  const enemyDists: { heroId: number; d: number }[][] = new Array(duration + 1);
  let incompleteAllySeconds = 0;
  for (let t = 0; t <= duration; t += 1) {
    const at = selfTrack.pos[t];
    enemyDists[t] = [];
    if (at === undefined) continue;
    let incomplete = false;
    for (const ally of allies) {
      const track = tracks.get(ally.heroId);
      if (track === undefined) {
        incomplete = true;
        continue;
      }
      const p = track.pos[t];
      if (p === undefined || track.dead[t] === true) continue;
      allyMin[t] = Math.min(allyMin[t]!, dist(at, p));
    }
    if (incomplete) incompleteAllySeconds += 1;
    for (const enemy of enemies) {
      const track = tracks.get(enemy.heroId);
      const p = track?.pos[t];
      if (track === undefined || p === undefined || track.dead[t] === true)
        continue;
      enemyDists[t]!.push({ heroId: enemy.heroId, d: dist(at, p) });
    }
  }

  return {
    matchId: match.matchId,
    match,
    playback,
    self,
    duration,
    tracks,
    allyMin,
    enemyDists,
    incompleteAllySeconds,
    selfDeathTimes: deathTimesOf(self),
  };
}

// ---------------------------------------------------------------------------
// Attention windows
// ---------------------------------------------------------------------------

interface WindowOptions {
  radius: number;
  iso: number;
  minEnemies: number;
  minWindowSeconds: number;
  gapMergeSeconds: number;
}

interface AttentionWindow {
  t0: number;
  t1: number;
  durationSeconds: number;
  peakEnemies: number;
  /** Enemies within radius for ≥50% of the window's seconds. */
  heldHeroIds: number[];
  /** Majority region of the viewer across the window. */
  region: MapRegion;
  /** Share of window seconds spent on the enemy half of the map. */
  enemyHalfShare: number;
  died: boolean;
  deathT?: number;
}

function findWindows(c: Covered, opts: WindowOptions): AttentionWindow[] {
  const selfTrack = c.tracks.get(c.self.heroId)!;
  const qualifies = (t: number): boolean => {
    if (selfTrack.pos[t] === undefined || selfTrack.dead[t] === true)
      return false;
    if ((c.allyMin[t] ?? Infinity) < opts.iso) return false;
    const near = c.enemyDists[t]!.filter((e) => e.d <= opts.radius).length;
    return near >= opts.minEnemies;
  };

  // Raw qualifying runs, then merge runs separated by short gaps — an enemy
  // flickering across the radius line for a second must not split a window.
  const runs: { t0: number; t1: number }[] = [];
  let start: number | undefined;
  for (let t = 60; t <= c.duration; t += 1) {
    if (qualifies(t)) {
      start ??= t;
    } else if (start !== undefined) {
      runs.push({ t0: start, t1: t - 1 });
      start = undefined;
    }
  }
  if (start !== undefined) runs.push({ t0: start, t1: c.duration });
  const mergedRuns: { t0: number; t1: number }[] = [];
  for (const run of runs) {
    const last = mergedRuns[mergedRuns.length - 1];
    if (last !== undefined && run.t0 - last.t1 <= opts.gapMergeSeconds) {
      last.t1 = run.t1;
    } else {
      mergedRuns.push({ ...run });
    }
  }

  const windows: AttentionWindow[] = [];
  for (const run of mergedRuns) {
    const durationSeconds = run.t1 - run.t0;
    if (durationSeconds < opts.minWindowSeconds) continue;
    let peakEnemies = 0;
    let enemyHalfSeconds = 0;
    const nearSeconds = new Map<number, number>();
    const regionSeconds = new Map<MapRegion, number>();
    for (let t = run.t0; t <= run.t1; t += 1) {
      const at = selfTrack.pos[t];
      if (at === undefined) continue;
      const near = c.enemyDists[t]!.filter((e) => e.d <= opts.radius);
      peakEnemies = Math.max(peakEnemies, near.length);
      for (const e of near)
        nearSeconds.set(e.heroId, (nearSeconds.get(e.heroId) ?? 0) + 1);
      const u =
        Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, at.x)) - MAP_COORD_MIN;
      const v =
        Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, at.y)) - MAP_COORD_MIN;
      const onDireHalf = u + v > W;
      if (onDireHalf === c.self.isRadiant) enemyHalfSeconds += 1;
      const region = regionAt(at.x, at.y);
      regionSeconds.set(region, (regionSeconds.get(region) ?? 0) + 1);
    }
    const total = run.t1 - run.t0 + 1;
    const heldHeroIds = [...nearSeconds.entries()]
      .filter(([, s]) => s >= total / 2)
      .map(([heroId]) => heroId);
    const region = [...regionSeconds.entries()].sort(
      (a, b) => b[1] - a[1],
    )[0]![0];
    const deathT = c.selfDeathTimes.find(
      (d) => d >= run.t0 && d <= run.t1 + DEATH_AFTER_WINDOW_SECONDS,
    );
    windows.push({
      t0: run.t0,
      t1: run.t1,
      durationSeconds,
      peakEnemies,
      heldHeroIds,
      region,
      enemyHalfShare: enemyHalfSeconds / total,
      died: deathT !== undefined,
      ...(deathT === undefined ? {} : { deathT }),
    });
  }
  return windows;
}

// ---------------------------------------------------------------------------
// Candidate B: solo-lane pressure runs (region-level attention)
// ---------------------------------------------------------------------------

interface PressureRun {
  region: LaneRegion;
  t0: number;
  t1: number;
  durationSeconds: number;
  soloShare: number;
  /** Total living-enemy seconds spent inside this lane region during the run. */
  enemySeconds: number;
  /** `arrived` — first seen in the lane >10 s after the run began, i.e. the
   * enemy came while the viewer was already holding it. */
  responders: { heroId: number; seconds: number; arrived: boolean }[];
  /** Share of run seconds the viewer spent on the enemy half of the map —
   * pushing IN (≥0.5) reads as space creation, own-half reads as holding. */
  enemyHalfShare: number;
  /** The viewer's own creep kills during the run — held the lane AND farmed. */
  selfCs: number;
  alliedCs: number;
  alliedCsGold: number;
  /** Allies (of 4) carrying NO `csEvents` stream at all — their farm is unknown. */
  alliesWithoutCsStream: number;
  /** Counted allied events whose `gold` field is absent (`?? 0` today). */
  alliedEventsWithoutGold: number;
  /** Allies whose majority region during the run is a lane ≠ this run's. */
  alliesInOtherLanes: number;
  died: boolean;
  deathT?: number;
}

interface PressureOptions {
  dwellSeconds: number;
  iso: number;
  soloShare: number;
  minEnemySeconds: number;
}

function findPressureRuns(c: Covered, opts: PressureOptions): PressureRun[] {
  const selfPlayback = c.playback.players.find(
    (p) => p.heroId === c.self.heroId,
  );
  const runs = regionRuns(selfPlayback?.positions ?? [], c.duration);
  const enemies = c.match.players.filter(
    (p) => p.isRadiant !== c.self.isRadiant,
  );
  const allies = c.playback.players.filter(
    (p) => p.isRadiant === c.self.isRadiant && p.heroId !== c.self.heroId,
  );
  const found: PressureRun[] = [];
  for (const run of runs) {
    if (!isLaneRegion(run.region)) continue;
    const t0 = Math.max(run.startSeconds, LANING_END_SECONDS);
    // A death inside the run truncates it: 25% of deaths keep sampling at
    // the corpse (Table 0 p25 gap = 1 s), so the tail past the death would
    // count corpse seconds as presence.
    const deathInRun = c.selfDeathTimes.find(
      (d) => d >= t0 && d <= Math.min(run.endSeconds, c.duration),
    );
    const t1 = Math.min(deathInRun ?? Infinity, run.endSeconds, c.duration);
    const durationSeconds = t1 - t0;
    if (durationSeconds < opts.dwellSeconds) continue;

    let soloSeconds = 0;
    let enemySeconds = 0;
    let enemyHalfSeconds = 0;
    const selfTrack = c.tracks.get(c.self.heroId)!;
    const responderSeconds = new Map<number, number>();
    const responderFirstSeen = new Map<number, number>();
    for (let t = t0; t <= t1; t += 1) {
      if ((c.allyMin[t] ?? Infinity) >= opts.iso) soloSeconds += 1;
      const at = selfTrack.pos[t];
      if (at !== undefined) {
        const u =
          Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, at.x)) -
          MAP_COORD_MIN;
        const v =
          Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, at.y)) -
          MAP_COORD_MIN;
        if (u + v > W === c.self.isRadiant) enemyHalfSeconds += 1;
      }
      for (const enemy of enemies) {
        const track = c.tracks.get(enemy.heroId);
        const p = track?.pos[t];
        if (track === undefined || p === undefined || track.dead[t] === true)
          continue;
        if (regionAt(p.x, p.y) === run.region) {
          enemySeconds += 1;
          responderSeconds.set(
            enemy.heroId,
            (responderSeconds.get(enemy.heroId) ?? 0) + 1,
          );
          if (!responderFirstSeen.has(enemy.heroId))
            responderFirstSeen.set(enemy.heroId, t);
        }
      }
    }
    const soloShare = soloSeconds / (t1 - t0 + 1);
    if (soloShare < opts.soloShare) continue;
    if (enemySeconds < opts.minEnemySeconds) continue;

    const selfCs = (
      c.playback.players.find((p) => p.heroId === c.self.heroId)?.csEvents ?? []
    ).filter((e) => e.timeSeconds >= t0 && e.timeSeconds <= t1).length;
    let alliedCs = 0;
    let alliedCsGold = 0;
    let alliesInOtherLanes = 0;
    let alliesWithoutCsStream = 0;
    let alliedEventsWithoutGold = 0;
    for (const ally of allies) {
      if (ally.csEvents === undefined) alliesWithoutCsStream += 1;
      for (const e of ally.csEvents ?? []) {
        if (e.timeSeconds >= t0 && e.timeSeconds <= t1) {
          alliedCs += 1;
          alliedCsGold += e.gold ?? 0;
          if (e.gold === undefined) alliedEventsWithoutGold += 1;
        }
      }
      const track = c.tracks.get(ally.heroId);
      if (track === undefined) continue;
      const regionSeconds = new Map<MapRegion, number>();
      for (let t = t0; t <= t1; t += 1) {
        const p = track.pos[t];
        if (p === undefined || track.dead[t] === true) continue;
        const r = regionAt(p.x, p.y);
        regionSeconds.set(r, (regionSeconds.get(r) ?? 0) + 1);
      }
      const top = [...regionSeconds.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top !== undefined && isLaneRegion(top[0]) && top[0] !== run.region)
        alliesInOtherLanes += 1;
    }

    const deathT = c.selfDeathTimes.find((d) => d >= t0 && d <= t1 + 5);
    found.push({
      region: run.region,
      t0,
      t1,
      durationSeconds,
      soloShare,
      enemySeconds,
      responders: [...responderSeconds.entries()]
        .map(([heroId, seconds]) => ({
          heroId,
          seconds,
          arrived: (responderFirstSeen.get(heroId) ?? t0) > t0 + 10,
        }))
        .sort((a, b) => b.seconds - a.seconds),
      enemyHalfShare: enemyHalfSeconds / (t1 - t0 + 1),
      selfCs,
      alliedCs,
      alliedCsGold,
      alliesWithoutCsStream,
      alliedEventsWithoutGold,
      alliesInOtherLanes,
      died: deathT !== undefined,
      ...(deathT === undefined ? {} : { deathT }),
    });
  }
  return found;
}

/** The mirror: windows where ONE enemy holds ≥minEnemies of the viewer's
 * team (isolation measured against the holder's own teammates). Returns
 * whether the viewer was among the held for ≥50% of the window. */
interface MirrorWindow {
  holderHeroId: number;
  t0: number;
  t1: number;
  durationSeconds: number;
  viewerHeld: boolean;
  holderDied: boolean;
}

function findMirrorWindows(c: Covered, opts: WindowOptions): MirrorWindow[] {
  const found: MirrorWindow[] = [];
  const enemies = c.match.players.filter(
    (p) => p.isRadiant !== c.self.isRadiant,
  );
  const viewerTeam = c.match.players.filter(
    (p) => p.isRadiant === c.self.isRadiant,
  );
  for (const holder of enemies) {
    const holderTrack = c.tracks.get(holder.heroId);
    if (holderTrack === undefined) continue;
    const holderMates = enemies.filter((p) => p.heroId !== holder.heroId);
    const holderDeaths = deathTimesOf(holder);

    const qualifies = (t: number): { held: number[] } | undefined => {
      const at = holderTrack.pos[t];
      if (at === undefined || holderTrack.dead[t] === true) return undefined;
      for (const mate of holderMates) {
        const track = c.tracks.get(mate.heroId);
        const p = track?.pos[t];
        if (track === undefined || p === undefined || track.dead[t] === true)
          continue;
        if (dist(at, p) < opts.iso) return undefined;
      }
      const held: number[] = [];
      for (const target of viewerTeam) {
        const track = c.tracks.get(target.heroId);
        const p = track?.pos[t];
        if (track === undefined || p === undefined || track.dead[t] === true)
          continue;
        if (dist(at, p) <= opts.radius) held.push(target.heroId);
      }
      return held.length >= opts.minEnemies ? { held } : undefined;
    };

    let start: number | undefined;
    const viewerSeconds = new Map<number, number>();
    const flush = (endT: number): void => {
      if (start === undefined) return;
      const t0 = start;
      start = undefined;
      const durationSeconds = endT - t0;
      if (durationSeconds < opts.minWindowSeconds) return;
      const viewerHeldSeconds = viewerSeconds.get(t0) ?? 0;
      found.push({
        holderHeroId: holder.heroId,
        t0,
        t1: endT,
        durationSeconds,
        viewerHeld: viewerHeldSeconds >= (endT - t0 + 1) / 2,
        holderDied: holderDeaths.some(
          (d) => d >= t0 && d <= endT + DEATH_AFTER_WINDOW_SECONDS,
        ),
      });
    };
    for (let t = 60; t <= c.duration; t += 1) {
      const q = qualifies(t);
      if (q !== undefined) {
        start ??= t;
        if (q.held.includes(c.self.heroId)) {
          viewerSeconds.set(start, (viewerSeconds.get(start) ?? 0) + 1);
        }
      } else if (start !== undefined) {
        flush(t - 1);
      }
    }
    flush(c.duration);
  }
  return found;
}

// ---------------------------------------------------------------------------
// Stage A (SPEC-0034) — the mirror on the REGION model
// ---------------------------------------------------------------------------

/**
 * «Подарований простір»: an ENEMY holds a lane region alone while ≥2 of OUR
 * heroes spend real time in it and nobody converts the numbers advantage.
 *
 * Mirror of `findPressureRuns` with the sides swapped, and the reason it has
 * to be re-measured at all: the 16.8% in SPEC-0034's problem statement is the
 * PROXIMITY artifact's rate (`findMirrorWindows` above), and the direct
 * detector rejected that model with numbers — 57.7% of its windows were the
 * laning assignment. The mirror inherits the rejection, so the spec forbids
 * quoting 16.8% as the mirror's rate until this function has answered.
 *
 * Unlike the sweep harness above, the trigger constants are IMPORTED from the
 * shipped finder (SPEC-0034 acceptance: a re-declared threshold fails review).
 * What stays parameterised here is only what the spec leaves OPEN — the three
 * rules Stage A must raise rather than decide, so each is measured both ways
 * instead of being picked by the implementer.
 */
interface MirrorRun {
  holderHeroId: number;
  region: LaneRegion;
  t0: number;
  t1: number;
  dwellSeconds: number;
  /** Holder's solo share, measured against the holder's OWN teammates. */
  soloShare: number;
  /** Total living viewer-team seconds inside the region during the window. */
  ourSeconds: number;
  /** OPEN RULE 1: our heroes with ≥1 s vs with ≥ SPACE_RESPONDER_MIN_SECONDS. */
  attendersAny: number;
  attendersNamed: number;
  /** Seconds the viewer personally spent in the region. */
  viewerSeconds: number;
  /** The conversion cut, at the shipped grace and at the spec's 15 s. */
  holderDiedWithinShippedGrace: boolean;
  holderDiedWithin15: boolean;
  /** OPEN RULE 3: holder deaths in the same span, split by who gets the credit. */
  holderDeathsInSpan: number;
  holderDeathsUnattributed: number;
  /** OPEN RULE 2: interior death — the viewer only, or any attender. */
  viewerDiedInside: boolean;
  attenderDiedInside: boolean;
  /** Farm-loss ingredients. Absent when a viewer-team cs stream is missing. */
  ourCsElsewhere?: number;
  ourCsInRegion?: number;
  /** The window was cut short by the holder's own death — see the truncation. */
  truncatedByHolderDeath: boolean;
}

/** The spec's conversion grace, which is NOT the shipped run-end grace (5 s). */
const MIRROR_CONVERSION_GRACE_SECONDS = 15;

function findMirrorRuns(c: Covered): MirrorRun[] {
  const ours = c.match.players.filter((p) => p.isRadiant === c.self.isRadiant);
  const theirs = c.match.players.filter(
    (p) => p.isRadiant !== c.self.isRadiant,
  );
  const byHero = new Map(c.playback.players.map((p) => [p.heroId, p]));

  // Farm-loss denominator ingredients, computed once per match. A viewer-team
  // player whose source carries no cs stream makes the team total UNKNOWN —
  // absent, not zero (the finder's rule, same reason).
  // Both halves are needed and both are checked: the cs stream says WHAT was
  // taken, the position track says WHERE the taker stood. Missing either makes
  // the number unknown rather than smaller — the finder's rule, same reason.
  const ourCsKnown = ours.every(
    (p) =>
      byHero.get(p.heroId)?.csEvents !== undefined && c.tracks.has(p.heroId),
  );

  const found: MirrorRun[] = [];
  for (const holder of theirs) {
    const holderPlayback = byHero.get(holder.heroId);
    const holderTrack = c.tracks.get(holder.heroId);
    if (holderPlayback?.positions === undefined || holderTrack === undefined) {
      continue;
    }
    const holderMates = theirs.filter((p) => p.heroId !== holder.heroId);
    const holderDeaths = (holder.deathEvents ?? []).map((d) => ({
      timeSeconds: d.timeSeconds,
      byUs:
        d.killerHeroId !== undefined &&
        ours.some((p) => p.heroId === d.killerHeroId),
      attributed: d.killerHeroId !== undefined,
    }));

    const holderDeathTimes = deathTimesOf(holder);

    for (const run of regionRuns(holderPlayback.positions, c.duration)) {
      if (!isLaneRegion(run.region)) continue;
      const t0 = Math.max(run.startSeconds, LANING_END_SECONDS);
      const rawEnd = Math.min(run.endSeconds, c.duration);
      // The holder stops holding the moment they die, and the window has to
      // end there. `regionRuns` has NO time-continuity check (`regions.ts`:
      // consecutive samples in one region merge across any gap) while the
      // position stream PAUSES during death — so a holder who dies mid-lane
      // and respawns back into the same lane yields ONE run spanning the gap,
      // and every second of it would count our presence as attention denied
      // to an enemy who was not there.
      //
      // Same treatment `findPressureRuns` gives the viewer 250 lines up, for
      // the measured reason stated there (25% of deaths keep sampling at the
      // corpse), and the same shape as the shipped D1. Unlike D1 the
      // truncation is REACHABLE here: a holder death by US is the conversion
      // cut and drops the window anyway, but a death to anything else —
      // neutrals, a tower, a teammate's deny — is not a conversion and must
      // still end the window rather than extend it.
      const deathInRun = holderDeathTimes.find((d) => d >= t0 && d <= rawEnd);
      const t1 = Math.min(deathInRun ?? Infinity, rawEnd);
      const dwellSeconds = t1 - t0;
      if (dwellSeconds < SPACE_DWELL_MIN_SECONDS) continue;

      let soloSeconds = 0;
      let ourSeconds = 0;
      const perHero = new Map<number, number>();
      for (let t = t0; t <= t1; t += 1) {
        const at = holderTrack.pos[t];
        if (at !== undefined && holderTrack.dead[t] !== true) {
          let nearestMate = Infinity;
          for (const mate of holderMates) {
            const track = c.tracks.get(mate.heroId);
            const p = track?.pos[t];
            if (
              track === undefined ||
              p === undefined ||
              track.dead[t] === true
            )
              continue;
            nearestMate = Math.min(nearestMate, dist(at, p));
          }
          if (nearestMate >= ISOLATION_MIN_DISTANCE) soloSeconds += 1;
        }
        for (const oneOfOurs of ours) {
          const track = c.tracks.get(oneOfOurs.heroId);
          const p = track?.pos[t];
          if (track === undefined || p === undefined || track.dead[t] === true)
            continue;
          if (regionAt(p.x, p.y) !== run.region) continue;
          ourSeconds += 1;
          perHero.set(
            oneOfOurs.heroId,
            (perHero.get(oneOfOurs.heroId) ?? 0) + 1,
          );
        }
      }
      const totalSeconds = t1 - t0 + 1;
      if (soloSeconds / totalSeconds < SPACE_SOLO_MIN_SHARE) continue;
      if (ourSeconds < SPACE_ATTENTION_MIN_ENEMY_SECONDS) continue;

      const attenders = [...perHero.entries()];
      const inWindow = (time: number, grace: number): boolean =>
        time >= t0 && time <= t1 + grace;
      const died = (grace: number): boolean =>
        holderDeaths.some((d) => d.byUs && inWindow(d.timeSeconds, grace));

      const diedInside = (heroId: number): boolean => {
        const player = ours.find((p) => p.heroId === heroId);
        return player === undefined
          ? false
          : deathTimesOf(player).some((d) => d >= t0 && d <= t1);
      };

      let ourCsElsewhere = 0;
      let ourCsInRegion = 0;
      if (ourCsKnown) {
        for (const oneOfOurs of ours) {
          const track = c.tracks.get(oneOfOurs.heroId);
          for (const event of byHero.get(oneOfOurs.heroId)?.csEvents ?? []) {
            if (event.timeSeconds < t0 || event.timeSeconds > t1) continue;
            // Where the KILLER stood, not where the creep did — and it is the
            // same place: Table 1 of this probe measures dist(event, owner@t)
            // at ≤5 units on 99.0% of 283 009 events (≤10 on 99.7%, >20 on
            // 0.1%). The track is preferred over `CsEvent.x/y` because those
            // are absent on 4.6% of events while the track is not.
            const at = track?.pos[Math.floor(event.timeSeconds)];
            if (at === undefined) continue;
            if (regionAt(at.x, at.y) === run.region) ourCsInRegion += 1;
            else ourCsElsewhere += 1;
          }
        }
      }

      found.push({
        holderHeroId: holder.heroId,
        region: run.region,
        t0,
        t1,
        dwellSeconds,
        soloShare: soloSeconds / totalSeconds,
        ourSeconds,
        attendersAny: attenders.length,
        attendersNamed: attenders.filter(
          ([, seconds]) => seconds >= SPACE_RESPONDER_MIN_SECONDS,
        ).length,
        viewerSeconds: perHero.get(c.self.heroId) ?? 0,
        holderDiedWithinShippedGrace: died(SPACE_DEATH_AFTER_RUN_SECONDS),
        holderDiedWithin15: died(MIRROR_CONVERSION_GRACE_SECONDS),
        holderDeathsInSpan: holderDeaths.filter((d) =>
          inWindow(d.timeSeconds, MIRROR_CONVERSION_GRACE_SECONDS),
        ).length,
        holderDeathsUnattributed: holderDeaths.filter(
          (d) =>
            !d.attributed &&
            inWindow(d.timeSeconds, MIRROR_CONVERSION_GRACE_SECONDS),
        ).length,
        viewerDiedInside: diedInside(c.self.heroId),
        attenderDiedInside: attenders.some(([heroId]) => diedInside(heroId)),
        truncatedByHolderDeath: deathInRun !== undefined,
        ...(ourCsKnown ? { ourCsElsewhere, ourCsInRegion } : {}),
      });
    }
  }
  return found.sort((a, b) => a.t0 - b.t0);
}

/**
 * Whether the match is complete by the FINDER's rule rather than the probe's.
 * The shipped finder demands positions AND death data for all ten (45/131 vs
 * the probe's optimistic 46/131 on the direct detector), and Stage B will ship
 * on the finder — so Stage A's headline rate uses the strict denominator and
 * names the loose one beside it.
 */
function isCompleteByFinderRule(c: Covered): boolean {
  const byHero = new Map(c.playback.players.map((p) => [p.heroId, p]));
  if (c.playback.players.length !== 10) return false;
  return c.match.players.every(
    (p) =>
      byHero.get(p.heroId)?.positions !== undefined &&
      (p.deathTimes !== undefined || p.deathEvents !== undefined),
  );
}

/**
 * SPEC-0034 §Stage A: the attention must come from ≥2 of our heroes. WHICH
 * heroes count toward the two is the rule Stage A raises rather than settles,
 * so every rate below is printed under both readings.
 */
const MIRROR_MIN_ATTENDERS = 2;

type AttenderRule = "any-second" | "named";

const attenders = (r: MirrorRun, rule: AttenderRule): number =>
  rule === "named" ? r.attendersNamed : r.attendersAny;

/** A window nobody converted — the thing the spec is about. */
const isGifted = (r: MirrorRun, rule: AttenderRule): boolean =>
  attenders(r, rule) >= MIRROR_MIN_ATTENDERS &&
  !r.holderDiedWithin15 &&
  !r.viewerDiedInside;

function reportStageA(covered: Covered[]): void {
  console.log(
    "\n==== Stage A (SPEC-0034): the mirror on the REGION model ====",
  );
  console.log(
    `trigger, imported from spaceCreation.ts: holder dwell ≥${SPACE_DWELL_MIN_SECONDS}s in a lane region (post-${LANING_END_SECONDS}s), ` +
      `holder solo (nearest own teammate ≥${ISOLATION_MIN_DISTANCE}) for ≥${SPACE_SOLO_MIN_SHARE * 100}% of it, ` +
      `our living seconds in that region ≥${SPACE_ATTENTION_MIN_ENEMY_SECONDS}`,
  );

  const strict = covered.filter(isCompleteByFinderRule);
  const all = covered.map((c) => ({ c, runs: findMirrorRuns(c) }));
  const strictSet = new Set(strict.map((c) => c.matchId));
  const scored = all.filter((a) => strictSet.has(a.c.matchId));
  const n = scored.length;
  console.log(
    `denominator: ${n} matches complete by the FINDER rule, of ${covered.length} covered (the probe-optimistic rate is quoted beside every headline)`,
  );

  const runs = scored.flatMap((a) => a.runs);
  const looseRuns = all.flatMap((a) => a.runs);
  console.log(
    `windows before any cut: ${runs.length} (loose ${looseRuns.length})`,
  );

  // THE HEADLINE, under both readings of «≥2 of ours» — the rule Stage A
  // raises. A window attended by ONE of our heroes is not a mirror at all, so
  // the ≥2 clause belongs to the trigger, not to the reporting.
  console.log(
    "\nTHE HEADLINE — matches with ≥1 UNCONVERTED mirror window, by OPEN RULE 1:",
  );
  for (const rule of ["any-second", "named"] as const) {
    const label =
      rule === "named"
        ? `a hero counts with ≥${SPACE_RESPONDER_MIN_SECONDS}s there`
        : "a hero counts with any second there";
    const windows = runs.filter((r) => isGifted(r, rule)).length;
    const matches = scored.filter((a) =>
      a.runs.some((r) => isGifted(r, rule)),
    ).length;
    const loose = all.filter((a) =>
      a.runs.some((r) => isGifted(r, rule)),
    ).length;
    console.log(
      `  ${label}: ${matches}/${n} matches (${pct(matches, n)}), ${windows} windows` +
        `  [loose denominator: ${loose}/${covered.length} (${pct(loose, covered.length)})]`,
    );
  }
  const withoutClause = scored.filter((a) =>
    a.runs.some((r) => !r.holderDiedWithin15 && !r.viewerDiedInside),
  ).length;
  console.log(
    `  without the ≥${MIRROR_MIN_ATTENDERS}-attender clause at all (an upper bound, not a candidate): ` +
      `${withoutClause}/${n} (${pct(withoutClause, n)})`,
  );
  console.log(
    `the REJECTED proximity model's number, for contrast: 16.8% (findMirrorWindows, radius/iso around the holder) — not the mirror's rate, and never to be quoted as one`,
  );

  // Everything below reads the ANY-SECOND set, which is the superset of both
  // readings; the named subset is named wherever it differs.
  const gifted = runs.filter((r) => isGifted(r, "any-second"));

  console.log("\nthe cuts, each counted on its own:");
  console.log(
    `  windows CUT SHORT by the holder's own death (before any cut below): ${runs.filter((r) => r.truncatedByHolderDeath).length}/${runs.length}` +
      ` — without this truncation the window would run through the death and respawn, counting our presence against an enemy who was not there`,
  );
  console.log(
    `  converted (holder died to us ≤${MIRROR_CONVERSION_GRACE_SECONDS}s): ${runs.filter((r) => r.holderDiedWithin15).length}/${runs.length}` +
      `  — at the shipped ${SPACE_DEATH_AFTER_RUN_SECONDS}s grace it would be ${runs.filter((r) => r.holderDiedWithinShippedGrace).length}`,
  );
  console.log(
    `  interior VIEWER death (the spec's rule): ${runs.filter((r) => r.viewerDiedInside).length}/${runs.length}`,
  );
  console.log(
    `  interior ANY-ATTENDER death (OPEN RULE 2, the wider reading): ${runs.filter((r) => r.attenderDiedInside).length}/${runs.length}` +
      ` — it would additionally drop ${gifted.filter((r) => r.attenderDiedInside).length} of the ${gifted.length} surviving windows`,
  );
  const spanDeaths = runs.reduce((sum, r) => sum + r.holderDeathsInSpan, 0);
  const unattributed = runs.reduce(
    (sum, r) => sum + r.holderDeathsUnattributed,
    0,
  );
  console.log(
    `  OPEN RULE 3 — holder deaths inside the window+grace: ${spanDeaths}, of which UNATTRIBUTED ${unattributed}` +
      ` (today an unattributed holder death is NOT a conversion; ${unattributed === 0 ? "the corpus has no case, so the rule is moot on this data" : "the rule decides those windows"})`,
  );

  // The tightening ladder (founder decision 2026-08-10, Stage A sitting): the
  // «ship» branch was answered against 16.8% and the region model says
  // 41.8–51.8%, so Stage B ships only once a trigger reads as an EVENT rather
  // than as a description of Dota. Each rung ADDS one clause to the one above
  // it, so the reader can see what each clause costs rather than being handed
  // a chosen combination. The first two rungs are the readings above; rungs 3+
  // are new and were never measured together before.
  console.log("\nTHE TIGHTENING LADDER (each rung adds one clause):");
  const ladder: [string, (r: MirrorRun) => boolean][] = [
    [
      "1. any second, viewer-death drop (the base)",
      (r) => isGifted(r, "any-second"),
    ],
    [
      `2. + a hero counts only at ≥${SPACE_RESPONDER_MIN_SECONDS}s`,
      (r) => isGifted(r, "named"),
    ],
    [
      "3. + drop on ANY attender's interior death",
      (r) => isGifted(r, "named") && !r.attenderDiedInside,
    ],
    [
      // Not a further rung but a BRANCH off 3: it adds the only clause with a
      // stated reason behind it (a finding about an episode the viewer was not
      // in is a different product), where rungs 4-5 buy their reduction with
      // fresh constants nothing in the corpus justifies yet.
      "3b. rung 3 + the viewer was actually THERE (≥1s)",
      (r) =>
        isGifted(r, "named") && !r.attenderDiedInside && r.viewerSeconds > 0,
    ],
    [
      "4. + holder dwell ≥90s",
      (r) =>
        isGifted(r, "named") && !r.attenderDiedInside && r.dwellSeconds >= 90,
    ],
    [
      "5. + our seconds in the region ≥90",
      (r) =>
        isGifted(r, "named") &&
        !r.attenderDiedInside &&
        r.dwellSeconds >= 90 &&
        r.ourSeconds >= 90,
    ],
    [
      "6. + the viewer was actually THERE (≥1s)",
      (r) =>
        isGifted(r, "named") &&
        !r.attenderDiedInside &&
        r.dwellSeconds >= 90 &&
        r.ourSeconds >= 90 &&
        r.viewerSeconds > 0,
    ],
  ];
  for (const [label, keep] of ladder) {
    const windows = runs.filter(keep).length;
    const matchCount = scored.filter((a) => a.runs.some(keep)).length;
    console.log(
      `  ${label.padEnd(46)} ${String(matchCount).padStart(3)}/${n} matches (${pct(matchCount, n).padStart(6)}), ${windows} windows`,
    );
  }
  console.log(
    `  for scale, the strength this mirrors (macro.space-creation) fires on 32.4% of covered reports`,
  );

  // The ladder above is the DECISION instrument and it predates the shipped
  // finder. Once the trigger froze, the two must not drift — the travel-boots
  // probe's rule, applied here: import what shipped instead of re-deriving it,
  // so «what the probe measured» and «what the product prints» cannot disagree.
  const shipped = (c: Covered): boolean =>
    findGiftedSpaceWindows({
      playback: c.playback,
      viewer: { steamAccountId: account },
      playerDeaths: c.match.players.map((p) => {
        const deaths =
          p.deathEvents ??
          p.deathTimes?.map((timeSeconds) => ({ timeSeconds }));
        return {
          heroId: p.heroId,
          ...(deaths === undefined ? {} : { deaths }),
        };
      }),
    }).length > 0;
  const shippedStrict = scored.filter((a) => shipped(a.c)).length;
  const shippedLoose = all.filter((a) => shipped(a.c)).length;
  console.log(
    `  CROSS-CHECK, the SHIPPED finder on the same rows: ${shippedStrict}/${n} strict, ${shippedLoose}/${covered.length} loose` +
      ` — rung 3b and this line must agree on the strict denominator`,
  );

  console.log("\nanatomy of the UNCONVERTED windows (any-second reading):");
  console.log(`  dwell: ${summarize(gifted.map((r) => r.dwellSeconds))}`);
  console.log(
    `  our seconds in the region: ${summarize(gifted.map((r) => r.ourSeconds))}`,
  );
  console.log(
    `  our attenders (any second): ${summarize(gifted.map((r) => r.attendersAny))}`,
  );
  console.log(
    `  viewer's own seconds there: ${summarize(gifted.map((r) => r.viewerSeconds))}`,
  );
  const byLane = new Map<LaneRegion, number>();
  for (const r of gifted) byLane.set(r.region, (byLane.get(r.region) ?? 0) + 1);
  console.log(
    `  by lane: ${[...byLane.entries()].map(([lane, count]) => `${lane} ${count}`).join(", ")}`,
  );

  // The farm-loss proxy ships its INGREDIENTS, not a verdict: the denominator
  // is one of the rules Stage A raises, and normalising by a guessed baseline
  // is exactly the fabricated number this wave just spent a commit removing.
  const withCs = gifted.filter((r) => r.ourCsElsewhere !== undefined);
  console.log(
    `\nfarm-loss INGREDIENTS (denominator is OPEN — not normalised here):`,
  );
  console.log(
    `  windows with a complete viewer-team cs stream: ${withCs.length}/${gifted.length}`,
  );
  console.log(
    `  our cs in OTHER regions during the window: ${summarize(withCs.map((r) => r.ourCsElsewhere!))}`,
  );
  console.log(
    `  our cs INSIDE the held region during the window: ${summarize(withCs.map((r) => r.ourCsInRegion!))}`,
  );
  console.log(
    `  window length (s), same rows: ${summarize(withCs.map((r) => r.dwellSeconds))}`,
  );
}

/** Per-golden verdicts — the «say which» rule, case by case. */
function reportStageAGolden(goldenIds: readonly string[]): void {
  console.log("\n==== Stage A: the golden captures, case by case ====");
  for (const id of goldenIds) {
    let c: Covered | undefined;
    try {
      c = prepare(
        mapStratzMatch(
          JSON.parse(readFileSync(join(GOLDEN_DIR, `${id}.json`), "utf8")),
        ),
        mapStratzPlayback(
          JSON.parse(
            readFileSync(join(GOLDEN_DIR, `${id}.playback.json`), "utf8"),
          ),
        ),
      );
    } catch {
      console.log(`${id}: unreadable fixture`);
      continue;
    }
    if (c === undefined) {
      console.log(`${id}: viewer stream missing`);
      continue;
    }
    const runs = findMirrorRuns(c);
    const gifted = runs.filter((r) => isGifted(r, "any-second"));
    const complete = isCompleteByFinderRule(c)
      ? ""
      : "  [finder-rule INCOMPLETE]";
    console.log(
      `${id}: ${runs.length} windows, ${gifted.length} unconverted${complete}${id === "8879735392" ? "  ← the WK case" : ""}`,
    );
    for (const r of gifted) {
      console.log(
        `    ${clock(r.t0)}–${clock(r.t1)}  ${r.region}  ${heroName(r.holderHeroId)} solo=${(r.soloShare * 100).toFixed(0)}%` +
          `  ourSec=${r.ourSeconds}  attenders=${r.attendersAny}/${r.attendersNamed}  viewerSec=${r.viewerSeconds}` +
          `  csElsewhere=${r.ourCsElsewhere ?? "unknown"}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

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
  console.log(`${rows.length} corpus matches with playback in ${cohort}`);

  const covered: Covered[] = [];
  for (const row of rows) {
    try {
      const c = prepare(
        mapStratzMatch(row.raw),
        mapStratzPlayback(row.playbackRaw),
      );
      if (c !== undefined) covered.push(c);
    } catch {
      continue;
    }
  }
  const n = covered.length;
  console.log(`${n} usable (viewer position stream present)\n`);

  // ---- Table 0: does the position stream pause while dead? ---------------
  console.log("==== Table 0: death → next-sample behaviour ====");
  const gaps: number[] = [];
  const jumpFromDeathSpot: number[] = [];
  for (const c of covered) {
    for (const player of c.match.players) {
      const positions = c.playback.players.find(
        (p) => p.heroId === player.heroId,
      )?.positions;
      if (positions === undefined) continue;
      for (const d of deathTimesOf(player)) {
        const before = positions.filter((s) => s.timeSeconds <= d);
        const spot = before[before.length - 1];
        const next = positions.find((s) => s.timeSeconds > d);
        if (next === undefined || spot === undefined) continue;
        gaps.push(next.timeSeconds - d);
        jumpFromDeathSpot.push(dist(next, spot));
      }
    }
  }
  console.log(`gap death→next sample (s):    ${summarize(gaps)}`);
  console.log(`next sample dist from spot:   ${summarize(jumpFromDeathSpot)}`);
  console.log(
    "(long gaps + a fountain-sized jump ⇒ the stream pauses while dead and the dead-mask «death until next sample» is faithful)\n",
  );

  // ---- Table 1: csEvents semantics ---------------------------------------
  console.log(
    "==== Table 1: csEvents semantics (SPEC-0027 unverified fields) ====",
  );
  let streams = 0;
  let events = 0;
  let withXY = 0;
  let near5 = 0;
  let near10 = 0;
  let far20 = 0;
  let attackerIsOwnerHero = 0;
  let attackerIsAnyHero = 0;
  let creep = 0;
  let neutral = 0;
  let goldPresent = 0;
  const distinctAttackersPerStream: number[] = [];
  const locationRegions = new Map<string, Map<MapRegion, number>>();
  let sampled = false;
  for (const c of covered) {
    const heroIds = new Set(c.match.players.map((p) => p.heroId));
    for (const player of c.playback.players) {
      const cs = player.csEvents;
      if (cs === undefined || cs.length === 0) continue;
      streams += 1;
      const track = c.tracks.get(player.heroId);
      const attackers = new Set<number>();
      for (const e of cs) {
        events += 1;
        attackers.add(e.attacker);
        if (e.attacker === player.heroId) attackerIsOwnerHero += 1;
        if (heroIds.has(e.attacker)) attackerIsAnyHero += 1;
        if (e.isCreep) creep += 1;
        if (e.isNeutral) neutral += 1;
        if (e.gold !== undefined) goldPresent += 1;
        if (e.x !== undefined && e.y !== undefined) {
          withXY += 1;
          const at =
            track?.pos[
              Math.min(c.duration, Math.max(0, Math.floor(e.timeSeconds)))
            ];
          if (at !== undefined) {
            const d = dist({ x: e.x, y: e.y }, at);
            if (d <= 5) near5 += 1;
            if (d <= 10) near10 += 1;
            if (d > 20) far20 += 1;
          }
          const region = regionAt(e.x, e.y);
          const byRegion =
            locationRegions.get(e.mapLocation) ?? new Map<MapRegion, number>();
          byRegion.set(region, (byRegion.get(region) ?? 0) + 1);
          locationRegions.set(e.mapLocation, byRegion);
        }
      }
      distinctAttackersPerStream.push(attackers.size);
      if (!sampled) {
        sampled = true;
        console.log(
          `sample stream (match ${c.matchId}, ${heroName(player.heroId)}, heroId ${player.heroId}):`,
        );
        for (const e of cs.slice(0, 5)) {
          console.log(
            `  t=${e.timeSeconds}  attacker=${e.attacker}  npcId=${e.npcId}  creep=${e.isCreep}  neutral=${e.isNeutral}  gold=${e.gold ?? "—"}  loc=${e.mapLocation}`,
          );
        }
      }
    }
  }
  console.log(`streams: ${streams}, events: ${events}`);
  console.log(
    `attacker === owner heroId: ${pct(attackerIsOwnerHero, events)};  attacker ∈ match hero ids: ${pct(attackerIsAnyHero, events)};  distinct attackers/stream: ${summarize(distinctAttackersPerStream)}`,
  );
  console.log(
    `xy present: ${pct(withXY, events)};  dist(event, owner@t): ≤5 ${pct(near5, withXY)}, ≤10 ${pct(near10, withXY)}, >20 ${pct(far20, withXY)}`,
  );
  console.log(
    `isCreep: ${pct(creep, events)};  isNeutral: ${pct(neutral, events)};  gold present: ${pct(goldPresent, events)}`,
  );
  console.log("mapLocation × shipped regionAt (top locations):");
  const topLocations = [...locationRegions.entries()]
    .map(([loc, byRegion]) => ({
      loc,
      total: [...byRegion.values()].reduce((a, b) => a + b, 0),
      byRegion,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);
  for (const { loc, total, byRegion } of topLocations) {
    const top = [...byRegion.entries()].sort((a, b) => b[1] - a[1])[0]!;
    console.log(
      `  ${loc.padEnd(16)} n=${String(total).padStart(6)}  → ${top[0]} ${pct(top[1], total)}`,
    );
  }
  console.log("");

  // ---- Table 2: attention-window sweep -----------------------------------
  console.log("==== Table 2: attention-window sweep (viewer) ====");
  console.log(
    "qualify: ≥E living enemies ≤R, every living ally ≥ISO, viewer alive, t≥60; windows ≥W s after 5 s gap-merge",
  );
  console.log(
    "R   ISO  E  W    windows  m≥1          m≥2  medDur  died%  ownBase%",
  );
  const combos: WindowOptions[] = [];
  for (const radius of [12, 16, 20, 25])
    for (const iso of [20, 30])
      for (const minWindowSeconds of [20, 30, 45])
        combos.push({
          radius,
          iso,
          minEnemies: 2,
          minWindowSeconds,
          gapMergeSeconds: REF.gapMergeSeconds,
        });
  for (const radius of [16, 20])
    combos.push({
      radius,
      iso: 20,
      minEnemies: 3,
      minWindowSeconds: 30,
      gapMergeSeconds: REF.gapMergeSeconds,
    });
  for (const opts of combos) {
    const all = covered.map((c) => ({ c, windows: findWindows(c, opts) }));
    const total = all.reduce((a, b) => a + b.windows.length, 0);
    const with1 = all.filter((a) => a.windows.length >= 1).length;
    const with2 = all.filter((a) => a.windows.length >= 2).length;
    const durations = all
      .flatMap((a) => a.windows)
      .map((w) => w.durationSeconds)
      .sort((a, b) => a - b);
    const died = all.flatMap((a) => a.windows).filter((w) => w.died).length;
    const ownBase = all.flatMap((a) =>
      a.windows.filter(
        (w) => w.region === (a.c.self.isRadiant ? "radiant_base" : "dire_base"),
      ),
    ).length;
    console.log(
      `${String(opts.radius).padEnd(4)}${String(opts.iso).padEnd(5)}${opts.minEnemies}  ${String(opts.minWindowSeconds).padEnd(3)}  ` +
        `${String(total).padStart(5)}  ${String(with1).padStart(3)} (${pct(with1, n).padStart(5)})  ${String(with2).padStart(3)}  ` +
        `${percentile(durations, 50).toFixed(0).padStart(4)}s  ${pct(died, total).padStart(5)}  ${pct(ownBase, total)}`,
    );
  }

  console.log("\ngap-merge sensitivity at REF:");
  for (const gapMergeSeconds of [0, 5, 10]) {
    const all = covered.flatMap((c) =>
      findWindows(c, { ...REF, gapMergeSeconds }),
    );
    const durations = all.map((w) => w.durationSeconds).sort((a, b) => a - b);
    console.log(
      `  merge ${gapMergeSeconds}s: ${all.length} windows, median ${percentile(durations, 50).toFixed(0)}s`,
    );
  }
  console.log("");

  // ---- Table 2b: solo-lane pressure sweep (candidate B) ------------------
  console.log(
    "==== Table 2b: solo-lane pressure runs (post-laning, region-level) ====",
  );
  console.log(
    `viewer lane regionRun clipped to >${LANING_END_SECONDS}s, solo (nearest ally ≥${REF_PRESSURE.iso}) for ≥${REF_PRESSURE.soloShare * 100}% of the run; attention = living-enemy seconds in the SAME lane`,
  );
  console.log(
    "dwell  minEnemySec   runs  m≥1          m≥2  medDur  medEnemySec  ≥2resp%  died%",
  );
  for (const dwellSeconds of [45, 60, 90]) {
    for (const minEnemySeconds of [20, 45, 90]) {
      const opts = { ...REF_PRESSURE, dwellSeconds, minEnemySeconds };
      const all = covered.map((c) => findPressureRuns(c, opts));
      const flat = all.flat();
      const with1 = all.filter((r) => r.length >= 1).length;
      const with2 = all.filter((r) => r.length >= 2).length;
      const durs = flat.map((r) => r.durationSeconds).sort((a, b) => a - b);
      const es = flat.map((r) => r.enemySeconds).sort((a, b) => a - b);
      const twoResp = flat.filter(
        (r) => r.responders.filter((x) => x.seconds >= 15).length >= 2,
      ).length;
      const died = flat.filter((r) => r.died).length;
      console.log(
        `${String(dwellSeconds).padEnd(7)}${String(minEnemySeconds).padEnd(12)}${String(flat.length).padStart(5)}  ${String(with1).padStart(3)} (${pct(with1, n).padStart(5)})  ${String(with2).padStart(3)}  ${percentile(durs, 50).toFixed(0).padStart(4)}s  ${percentile(es, 50).toFixed(0).padStart(8)}s  ${pct(twoResp, flat.length).padStart(6)}  ${pct(died, flat.length)}`,
      );
    }
  }
  for (const [label, opts] of [
    ["solo≥0.6", { ...REF_PRESSURE, soloShare: 0.6 }],
    ["iso 30  ", { ...REF_PRESSURE, iso: 30 }],
  ] as const) {
    const all = covered.map((c) => findPressureRuns(c, opts));
    const flat = all.flat();
    const with1 = all.filter((r) => r.length >= 1).length;
    console.log(
      `  ${label}: ${flat.length} runs in ${with1}/${n} (${pct(with1, n)})`,
    );
  }

  const pressAll = covered.map((c) => ({
    c,
    runs: findPressureRuns(c, REF_PRESSURE),
  }));
  const pressRuns = pressAll.flatMap((a) => a.runs);
  const pressMatches = pressAll.filter((a) => a.runs.length > 0).length;
  console.log(
    `\nanatomy at pressure REF (dwell≥${REF_PRESSURE.dwellSeconds}, enemySec≥${REF_PRESSURE.minEnemySeconds}):`,
  );
  console.log(
    `  runs: ${pressRuns.length} in ${pressMatches}/${n} matches (${pct(pressMatches, n)})`,
  );
  const byLane = new Map<LaneRegion, number>();
  for (const r of pressRuns)
    byLane.set(r.region, (byLane.get(r.region) ?? 0) + 1);
  console.log(
    `  by lane: ${[...byLane.entries()]
      .map(([lane, count]) => `${lane} ${count}`)
      .join(", ")}`,
  );
  console.log(
    `  responders with ≥15 s: ${summarize(pressRuns.map((r) => r.responders.filter((x) => x.seconds >= 15).length))}`,
  );
  const namedResponders = pressRuns.flatMap((r) =>
    r.responders.filter((x) => x.seconds >= 15),
  );
  console.log(
    `  named responders who ARRIVED (first seen >t0+10): ${pct(namedResponders.filter((x) => x.arrived).length, namedResponders.length)}`,
  );
  console.log(
    `  runs with NO responder ≥15 s (diffuse transit only): ${pressRuns.filter((r) => r.responders.every((x) => x.seconds < 15)).length}/${pressRuns.length}`,
  );
  console.log(
    `  allied cs during run: ${summarize(pressRuns.map((r) => r.alliedCs))}`,
  );
  console.log(
    `  allied cs gold during run: ${summarize(pressRuns.map((r) => r.alliedCsGold))}`,
  );
  // How much of that gold number is honest. Two independent holes, and the
  // fix for the finder (founder decision 2026-08-10, option (b)) needs both
  // sized: an ally with NO csEvents stream at all, and — on a source that DOES
  // carry the stream — an event whose `gold` field is simply absent
  // (`playback.ts` says ~7% of real events). Today both go through `?? 0`.
  const runsMissingStream = pressRuns.filter(
    (r) => r.alliesWithoutCsStream > 0,
  ).length;
  const runsMissingGold = pressRuns.filter(
    (r) => r.alliedEventsWithoutGold > 0,
  ).length;
  const alliedEvents = pressRuns.reduce((sum, r) => sum + r.alliedCs, 0);
  const alliedEventsNoGold = pressRuns.reduce(
    (sum, r) => sum + r.alliedEventsWithoutGold,
    0,
  );
  console.log(
    `  runs with an ally carrying NO cs stream: ${runsMissingStream}/${pressRuns.length} (${pct(runsMissingStream, pressRuns.length)})`,
  );
  console.log(
    `  runs with ≥1 counted allied event lacking gold: ${runsMissingGold}/${pressRuns.length} (${pct(runsMissingGold, pressRuns.length)})`,
  );
  console.log(
    `  counted allied events lacking gold: ${alliedEventsNoGold}/${alliedEvents} (${pct(alliedEventsNoGold, alliedEvents)})`,
  );
  const affected = pressRuns.filter((r) => r.alliedEventsWithoutGold > 0);
  console.log(
    `  per AFFECTED run, events lacking gold: ${summarize(affected.map((r) => r.alliedEventsWithoutGold))}`,
  );
  // The understatement, sized against the copy's own rounding step (100 gold).
  // An ESTIMATE and labelled one — it never leaves this probe; it exists only
  // to say whether omitting the number costs more honesty than keeping it.
  console.log(
    `  est. understatement per affected run (missing × run mean gold/event): ${summarize(
      affected.map((r) =>
        Math.round(
          (r.alliedCsGold /
            Math.max(1, r.alliedCs - r.alliedEventsWithoutGold)) *
            r.alliedEventsWithoutGold,
        ),
      ),
    )}`,
  );
  console.log(
    `  allies majority-in-OTHER-lane: ${summarize(pressRuns.map((r) => r.alliesInOtherLanes))}`,
  );
  console.log(
    `  self cs during run: ${summarize(pressRuns.map((r) => r.selfCs))}`,
  );
  const pushing = pressRuns.filter((r) => r.enemyHalfShare >= 0.5);
  const holding = pressRuns.filter((r) => r.enemyHalfShare < 0.5);
  console.log(
    `  enemy-half split: pushing-in ${pushing.length} (died ${pushing.filter((r) => r.died).length}), own-half holding ${holding.length} (died ${holding.filter((r) => r.died).length})`,
  );
  console.log(
    `  died in/after run: ${pressRuns.filter((r) => r.died).length}/${pressRuns.length}`,
  );
  const survMatches = pressAll.filter((a) =>
    a.runs.some((r) => !r.died),
  ).length;
  console.log(
    `  survived-only (a died run is no strength): ${pressRuns.filter((r) => !r.died).length} runs in ${survMatches}/${n} (${pct(survMatches, n)})`,
  );
  const pushMatches = pressAll.filter((a) =>
    a.runs.some((r) => !r.died && r.enemyHalfShare >= 0.5),
  ).length;
  console.log(
    `  survived pushing-in (enemyHalf ≥50%) matches: ${pushMatches}/${n} (${pct(pushMatches, n)})`,
  );
  console.log("");

  // ---- Table 3: REF window anatomy ---------------------------------------
  console.log(
    `==== Table 3: anatomy at REF (R=${REF.radius} ISO=${REF.iso} E≥${REF.minEnemies} W≥${REF.minWindowSeconds}s) ====`,
  );
  const refAll = covered.map((c) => ({ c, windows: findWindows(c, REF) }));
  const refWindows = refAll.flatMap((a) => a.windows);
  const refMatches = refAll.filter((a) => a.windows.length > 0);
  console.log(
    `windows: ${refWindows.length} in ${refMatches.length}/${n} matches (${pct(refMatches.length, n)})`,
  );
  const phases: [string, (w: AttentionWindow) => boolean][] = [
    ["laning ≤10:00", (w): boolean => w.t1 <= 600],
    ["mid 10–25:00", (w): boolean => w.t0 > 600 && w.t1 <= 1500],
    ["late >25:00", (w): boolean => w.t0 > 1500],
  ];
  for (const [label, test] of phases) {
    const inPhase = refWindows.filter(test).length;
    console.log(`  ${label}: ${inPhase} (${pct(inPhase, refWindows.length)})`);
  }
  const regionCounts = new Map<MapRegion, number>();
  for (const w of refWindows)
    regionCounts.set(w.region, (regionCounts.get(w.region) ?? 0) + 1);
  console.log("  viewer region (majority):");
  for (const [region, count] of [...regionCounts.entries()].sort(
    (a, b) => b[1] - a[1],
  )) {
    console.log(`    ${region}: ${count} (${pct(count, refWindows.length)})`);
  }
  console.log(
    `  enemy-half share: ${summarize(refWindows.map((w) => w.enemyHalfShare * 100))} (%)`,
  );
  console.log(
    `  peak enemies: 2→${refWindows.filter((w) => w.peakEnemies === 2).length}, 3→${refWindows.filter((w) => w.peakEnemies === 3).length}, 4+→${refWindows.filter((w) => w.peakEnemies >= 4).length}`,
  );
  const survived = refWindows.filter((w) => !w.died);
  const fatal = refWindows.filter((w) => w.died);
  console.log(
    `  outcome: survived ${survived.length} (${pct(survived.length, refWindows.length)}), died ${fatal.length}`,
  );
  const incomplete = covered
    .map((c) => c.incompleteAllySeconds)
    .filter((s) => s > 0).length;
  console.log(
    `  matches with ally-track holes (isolation optimistic there): ${incomplete}/${n}`,
  );

  // Overlap of fatal windows with the shipped tier-3 finders.
  let fatalCount = 0;
  let alsoDeadMap = 0;
  let alsoRotation = 0;
  for (const { c, windows } of refAll) {
    const fatalT = windows
      .filter((w) => w.deathT !== undefined)
      .map((w) => w.deathT!);
    if (fatalT.length === 0) continue;
    fatalCount += fatalT.length;
    const deathEvents = c.self.deathEvents ?? [];
    const team = c.match.players.filter(
      (p) => p.isRadiant === c.self.isRadiant,
    );
    const wardsComplete = team.every((p) => p.wardEvents !== undefined);
    const observerTimes = team
      .flatMap((p) => p.wardEvents ?? [])
      .filter((w) => w.kind === "observer")
      .map((w) => w.timeSeconds)
      .sort((a, b) => a - b);
    const deadMap = new Set(
      (
        findDeadMapDeaths({
          playback: c.playback,
          viewer: { steamAccountId: account },
          deathEvents,
          teamObserverTimes: wardsComplete ? observerTimes : undefined,
        }) ?? []
      ).map((d) => d.timeSeconds),
    );
    const rotation = new Set(
      findRotationDeaths({
        playback: c.playback,
        viewer: { steamAccountId: account },
        deathEvents,
        excludeTimes: [...deadMap],
      }).map((d) => d.timeSeconds),
    );
    for (const t of fatalT) {
      if (deadMap.has(t)) alsoDeadMap += 1;
      if (rotation.has(t)) alsoRotation += 1;
    }
  }
  console.log(
    `  fatal-window deaths already taught elsewhere: dead-map ${alsoDeadMap}/${fatalCount}, rotation-death ${alsoRotation}/${fatalCount}\n`,
  );

  // ---- Table 4: ally farm during REF windows -----------------------------
  console.log(
    "==== Table 4: allied cs during REF windows (needs Table 1 verified) ====",
  );
  const perWindowCs: number[] = [];
  const farmRatios: number[] = [];
  for (const { c, windows } of refAll) {
    const allies = c.playback.players.filter(
      (p) => p.isRadiant === c.self.isRadiant && p.heroId !== c.self.heroId,
    );
    const allCs = allies.flatMap((p) => p.csEvents ?? []);
    const matchRate = allCs.length / Math.max(1, c.duration);
    for (const w of windows) {
      const inWindow = allCs.filter(
        (e) => e.timeSeconds >= w.t0 && e.timeSeconds <= w.t1,
      ).length;
      perWindowCs.push(inWindow);
      const windowRate = inWindow / Math.max(1, w.durationSeconds);
      if (matchRate > 0) farmRatios.push(windowRate / matchRate);
    }
  }
  console.log(`allied cs events per window:  ${summarize(perWindowCs)}`);
  console.log(
    `window farm rate / match rate: ${summarize(farmRatios)} (≥1 ⇒ farm did NOT slow while the viewer held attention)\n`,
  );

  // ---- Table 5: the mirror — enemy holders -------------------------------
  console.log(
    "==== Table 5: mirror — one enemy holding ≥2 of OUR team (REF) ====",
  );
  const mirror = covered.map((c) => ({
    c,
    windows: findMirrorWindows(c, REF),
  }));
  const mirrorWindows = mirror.flatMap((m) => m.windows);
  const mirrorMatches = mirror.filter((m) => m.windows.length > 0).length;
  const viewerHeld = mirrorWindows.filter((w) => w.viewerHeld);
  const converted = mirrorWindows.filter((w) => w.holderDied);
  console.log(
    `holder-windows: ${mirrorWindows.length} in ${mirrorMatches}/${n} matches (${pct(mirrorMatches, n)}); ` +
      `viewer among the held: ${viewerHeld.length} (${pct(viewerHeld.length, mirrorWindows.length)}); ` +
      `holder died at end (converted): ${converted.length} (${pct(converted.length, mirrorWindows.length)})`,
  );
  const viewerHeldNotConverted = mirrorWindows.filter(
    (w) => w.viewerHeld && !w.holderDied,
  ).length;
  const inMatches = new Set(
    mirror
      .filter((m) => m.windows.some((w) => w.viewerHeld && !w.holderDied))
      .map((m) => m.c.matchId),
  ).size;
  console.log(
    `viewer held ≥50% AND holder survived («подарований простір»): ${viewerHeldNotConverted} windows in ${inMatches}/${n} matches (${pct(inMatches, n)})\n`,
  );

  // ---- Table 6: golden captures ------------------------------------------
  console.log("==== Table 6: golden captures at REF (viewer = founder) ====");
  for (const id of GOLDEN_IDS) {
    let c: Covered | undefined;
    try {
      const match = mapStratzMatch(
        JSON.parse(readFileSync(join(GOLDEN_DIR, `${id}.json`), "utf8")),
      );
      const playback = mapStratzPlayback(
        JSON.parse(
          readFileSync(join(GOLDEN_DIR, `${id}.playback.json`), "utf8"),
        ),
      );
      c = prepare(match, playback);
    } catch {
      console.log(`${id}: unreadable fixture`);
      continue;
    }
    if (c === undefined) {
      console.log(`${id}: viewer stream missing`);
      continue;
    }
    const windows = findWindows(c, REF);
    const pressure = findPressureRuns(c, REF_PRESSURE);
    const flag = id === "8879735392" ? "  ← the WK case" : "";
    console.log(
      `${id}: ${windows.length} proximity window(s), ${pressure.length} pressure run(s)${flag}`,
    );
    for (const w of windows) {
      const held = w.heldHeroIds.map((h) => heroName(h)).join("+");
      console.log(
        `  prox ${clock(w.t0)}–${clock(w.t1)} (${w.durationSeconds}s)  peak=${w.peakEnemies}  held=${held || "—"}  ${w.region}  enemyHalf=${(w.enemyHalfShare * 100).toFixed(0)}%  ${w.died ? `DIED @${clock(w.deathT!)}` : "survived"}`,
      );
    }
    for (const r of pressure) {
      const responders = r.responders
        .filter((x) => x.seconds >= 15)
        .map((x) => `${heroName(x.heroId)}(${x.seconds}s)`)
        .join("+");
      console.log(
        `  press ${clock(r.t0)}–${clock(r.t1)} (${r.durationSeconds}s)  ${r.region}  enemySec=${r.enemySeconds}  resp=${responders || "—"}  half=${(r.enemyHalfShare * 100).toFixed(0)}%  selfCs=${r.selfCs}  alliedCs=${r.alliedCs}  otherLanes=${r.alliesInOtherLanes}  ${r.died ? `DIED @${clock(r.deathT!)}` : "survived"}`,
      );
    }
  }
  console.log("");

  // ---- Table 7: corpus candidate rows at REF -----------------------------
  console.log(
    "==== Table 7: corpus candidates at REF (top 3 windows per match) ====",
  );
  for (const { c, windows } of refAll) {
    if (windows.length === 0) continue;
    const top = [...windows]
      .sort((a, b) => b.durationSeconds - a.durationSeconds)
      .slice(0, 3);
    console.log(`${c.matchId} (${windows.length}):`);
    for (const w of top) {
      const held = w.heldHeroIds.map((h) => heroName(h)).join("+");
      console.log(
        `  ${clock(w.t0)}–${clock(w.t1)} (${w.durationSeconds}s)  peak=${w.peakEnemies}  held=${held || "—"}  ${w.region}  enemyHalf=${(w.enemyHalfShare * 100).toFixed(0)}%  ${w.died ? "died" : "survived"}`,
      );
    }
  }

  // ---- Table 7b: pressure-run candidates at pressure REF -----------------
  console.log("\n==== Table 7b: pressure-run candidates at pressure REF ====");
  for (const { c, runs } of pressAll) {
    if (runs.length === 0) continue;
    console.log(`${c.matchId} (${runs.length}):`);
    for (const r of runs) {
      const responders = r.responders
        .filter((x) => x.seconds >= 15)
        .map((x) => `${heroName(x.heroId)}(${x.seconds}s)`)
        .join("+");
      console.log(
        `  ${clock(r.t0)}–${clock(r.t1)} (${r.durationSeconds}s)  ${r.region}  solo=${(r.soloShare * 100).toFixed(0)}%  enemySec=${r.enemySeconds}  resp=${responders || "—"}  half=${(r.enemyHalfShare * 100).toFixed(0)}%  selfCs=${r.selfCs}  alliedCs=${r.alliedCs}  otherLanes=${r.alliesInOtherLanes}  ${r.died ? "died" : "survived"}`,
      );
    }
  }

  reportStageA(covered);
  reportStageAGolden(GOLDEN_IDS);
} finally {
  await db.$client.end();
}
