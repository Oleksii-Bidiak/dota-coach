import type { MatchPlayback, PositionSample } from "../domain/playback";
import { MAP_COORD_MAX, MAP_COORD_MIN } from "./freezeFrames";
import { LANING_END_SECONDS } from "./phases";
import {
  isLaneRegion,
  MAP_WIDTH_GRID_UNITS,
  regionAt,
  regionRuns,
  type LaneRegion,
  type MapRegion,
} from "./regions";
import { ISOLATION_MIN_DISTANCE } from "./rotationDeath";

/**
 * Space-creation pressure runs (SPEC-0030): stretches AFTER the laning stage
 * where the viewer alone occupied a lane and living enemies spent real time
 * in that same lane with them, while the team was elsewhere. The first
 * positional STRENGTH source — it asserts no mistake and prescribes nothing
 * (`kind: "observation"`), so the coaching-rate floor does not move by
 * design; its job is the contribution no bracket stat can see (the
 * founder's WK case, SKILL-CATALOG §5).
 *
 * Attention is a region-level phenomenon, not a proximity one — measured:
 * the answer to a push arrives in the LANE, not within 16 units of the
 * pusher, and proximity windows are 57.7% the laning dual-lane (the lane
 * ASSIGNMENT, not a decision). Hence post-laning only, and the lane region
 * as the unit of presence.
 *
 * Honesty (SPEC-0021 rule, verbatim): positions are omniscient truth,
 * vision is not in the data. Every claim is presence with a duration —
 * never intent («злякалися»), never «прийшов відповідати» unless the
 * per-responder `arrived` fact says they entered while the viewer was
 * already holding the lane.
 */

/**
 * Minimum post-laning dwell in the lane region. Category-3 (spaceProbe,
 * 2026-08-01, 131 covered matches, at enemy-seconds ≥45): 60 fires on 38.2%
 * of covered matches, where 45 fires on 47.3% (a wave and a half — «тримав
 * лінію» starts to outrun the fact) and 90 on 19.8%.
 */
export const SPACE_DWELL_MIN_SECONDS = 60;

/**
 * Minimum total living-enemy seconds inside the run's lane region.
 * Category-3 (at dwell ≥60): 45 → 38.2% of covered matches, where 20 →
 * 47.3% (a single walk-through qualifies) and 90 → 16.8%.
 */
export const SPACE_ATTENTION_MIN_ENEMY_SECONDS = 45;

/**
 * The viewer must be solo — nearest LIVING ally ≥ ISOLATION_MIN_DISTANCE —
 * for at least this share of the run's seconds. Category-3: 0.8 → 38.2% of
 * covered matches, where 0.6 → 48.9% (an ally drifting in and out no longer
 * reads as "alone"); a stricter ally distance of 30 → 28.2%.
 */
export const SPACE_SOLO_MIN_SHARE = 0.8;

/**
 * Evidence floor: only enemies with at least this many seconds in the lane
 * are named. Measured: at the shipped trigger 0/68 runs lack such a
 * responder, so the floor names someone in every fired run.
 */
export const SPACE_RESPONDER_MIN_SECONDS = 15;

/**
 * A responder first seen in the lane later than this many seconds after the
 * run began ARRIVED while the viewer was holding it (38.1% of named
 * responders) — the only case the copy may phrase as coming to answer.
 */
export const SPACE_ARRIVAL_GRACE_SECONDS = 10;

/**
 * D3 (SPEC-0030): a run whose enemy-half share reaches this threshold is
 * phrased as pushing IN; below it, as holding one's own lane.
 */
export const SPACE_PUSHING_MIN_ENEMY_HALF_SHARE = 0.5;

/**
 * D1 (SPEC-0030): a viewer death within this many seconds of the run's end
 * makes the run no strength — the death itself already belongs to
 * dead-map/rotation-death. Excluding died runs ships 35.1% of covered
 * matches vs 38.2% including them.
 */
export const SPACE_DEATH_AFTER_RUN_SECONDS = 5;

export interface SpaceCreationResponder {
  heroId: number;
  /** Living seconds this enemy spent inside the run's lane region. */
  seconds: number;
  /** First seen in the lane > SPACE_ARRIVAL_GRACE_SECONDS after the start. */
  arrived: boolean;
}

/**
 * What the four allies farmed during the run — the «поки ти тримав, вони
 * фармили» half of the finding.
 *
 * It is a GROUP and it is optional together, because both numbers depend on
 * the same thing: an ally whose source carries no `csEvents` stream has a farm
 * nobody knows, and a zero there is a fact we made up (the defect measured at
 * 288 runs, `.claude/rules/analysis-quality.md`).
 */
export interface SpaceCreationAlliedFarm {
  /** Allied cs events inside the run. */
  csCount: number;
  /**
   * Summed gold of those events — a LOWER BOUND when `goldIsLowerBound`.
   * `CsEvent.gold` is absent on some real events even in the vendor stream
   * (measured inside these very runs, 2026-08-10: 54 of 2 029 events, 2.7%,
   * touching 51.4% of runs; median understatement ~41 gold per affected run).
   * An absent field is not a zero, so it is excluded from the sum and the
   * copy says «≥» instead of «~» rather than dropping the number entirely.
   */
  gold: number;
  goldIsLowerBound: boolean;
}

export interface SpaceCreationRun {
  region: LaneRegion;
  startSeconds: number;
  endSeconds: number;
  dwellSeconds: number;
  /** Total living-enemy seconds inside the lane region during the run. */
  enemySeconds: number;
  /** Enemies with ≥ SPACE_RESPONDER_MIN_SECONDS, descending by seconds. */
  responders: SpaceCreationResponder[];
  /** Share of the run's seconds the viewer spent on the enemy half (0..1). */
  enemyHalfShare: number;
  /** The viewer's own cs events during the run. */
  selfCsCount: number;
  /** Absent when ANY ally carries no `csEvents` stream — see the type. */
  alliedFarm?: SpaceCreationAlliedFarm;
  /** Allies whose majority region during the run is a lane ≠ this run's. */
  alliesInOtherLanes: number;
}

export interface FindSpaceCreationRunsInput {
  playback: MatchPlayback;
  viewer: { steamAccountId: number };
  /**
   * Death times for the match's players (dead-mask: a dead hero neither
   * attends a lane nor counts as a nearby ally). An entry with
   * `deathTimes: undefined` means the data is MISSING for that player — the
   * finder then returns `[]`; an empty array means deathless, which is data.
   */
  playerDeaths: readonly {
    heroId: number;
    deathTimes?: readonly number[];
  }[];
}

const distance = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.hypot(a.x - b.x, a.y - b.y);

interface Track {
  /** Fill-forward position per match second; undefined before first sample. */
  pos: ({ x: number; y: number } | undefined)[];
  /**
   * Dead-mask: from each death until the player's next position sample —
   * the stream pauses while dead and resumes at respawn for most deaths
   * (median gap 29 s ending ~62 units away), so the next sample IS the
   * return to the map.
   */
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
      const sample = positions[cursor]!;
      last = { x: sample.x, y: sample.y };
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

/** Grid units from the SW corner of the occupied band, clamped. */
const bandUnits = (value: number): number =>
  Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, value)) - MAP_COORD_MIN;

/**
 * Pure and deterministic. Returns qualifying pressure runs ascending by
 * start time; every data gap silences, nothing is estimated: a lobby
 * without exactly ten players, any player without a position stream, or any
 * player with missing death data ⇒ `[]` (attention counting with a missing
 * or maybe-dead enemy would miscount). An empty array otherwise means
 * "judged, none qualified".
 */
export function findSpaceCreationRuns(
  input: FindSpaceCreationRunsInput,
): SpaceCreationRun[] {
  const { playback, viewer, playerDeaths } = input;
  if (playback.players.length !== 10) return [];
  const self = playback.players.find(
    (p) => p.steamAccountId === viewer.steamAccountId,
  );
  if (self?.positions === undefined) return [];
  // A source with no CS stream cannot answer this finding, and saying nothing
  // is the only honest alternative to inventing a zero.
  //
  // The trap, disarmed rather than discovered later (2026-08-08): every number
  // this detector reports about farm — `selfCsCount`, and the allied farm —
  // used to come through `?? []`, so a playback WITHOUT `csEvents` produced a
  // confident "your allies farmed 0 gold while you made space" instead of
  // silence. Measured over the corpus at the time: 288 such runs, every one of
  // them a fabricated zero, which `.claude/rules/analysis-quality.md` forbids
  // outright.
  //
  // It is not reachable today — `analyze.ts` feeds this the VENDOR playback,
  // where `mapStratzPlayback` always sets `csEvents` (`[]` at worst), while our
  // parser's rows arrive on the separate `parsedReplay` field. That separation
  // is a wiring decision, and SPEC-0039 deliberately left the source-precedence
  // question open. Whoever answers it should find this guard already here
  // rather than find the zeros in a report.
  //
  // `undefined` and `[]` mean different things and that is the whole mechanism:
  // absent = this source does not carry CS, empty = it does and there was none.
  //
  // This guard covers the VIEWER only. The mixed case — a viewer WITH the
  // stream beside an ally without it — is handled per run by `alliedFarm`,
  // which is omitted rather than zeroed (founder decision 2026-08-10, the (b)
  // branch of the fabricated-zero queue item).
  if (self.csEvents === undefined) return [];

  const deathsByHero = new Map<number, readonly number[]>();
  for (const entry of playerDeaths) {
    if (entry.deathTimes !== undefined) {
      deathsByHero.set(entry.heroId, entry.deathTimes);
    }
  }
  for (const player of playback.players) {
    if (player.positions === undefined) return [];
    if (!deathsByHero.has(player.heroId)) return [];
  }

  const duration = playback.durationSeconds;
  const tracks = new Map<number, Track>();
  for (const player of playback.players) {
    tracks.set(
      player.heroId,
      buildTrack(
        player.positions ?? [],
        deathsByHero.get(player.heroId) ?? [],
        duration,
      ),
    );
  }
  const selfTrack = tracks.get(self.heroId)!;
  const selfDeaths = deathsByHero.get(self.heroId) ?? [];
  const allies = playback.players.filter(
    (p) => p.isRadiant === self.isRadiant && p.heroId !== self.heroId,
  );
  const enemies = playback.players.filter(
    (p) => p.isRadiant !== self.isRadiant,
  );

  const found: SpaceCreationRun[] = [];
  for (const run of regionRuns(self.positions, duration)) {
    if (!isLaneRegion(run.region)) continue;
    // Post-laning only: during laning, lane presence is the assignment.
    const startSeconds = Math.max(run.startSeconds, LANING_END_SECONDS);
    const endSeconds = Math.min(run.endSeconds, duration);
    const dwellSeconds = endSeconds - startSeconds;
    if (dwellSeconds < SPACE_DWELL_MIN_SECONDS) continue;
    // D1: a run the viewer died in (or within the grace after) is excluded
    // whole. This also makes the death-truncation clause unreachable — the
    // truncated portion would only ever feed the D1-include alternative.
    if (
      selfDeaths.some(
        (d) =>
          d >= startSeconds && d <= endSeconds + SPACE_DEATH_AFTER_RUN_SECONDS,
      )
    ) {
      continue;
    }

    let soloSeconds = 0;
    let enemySeconds = 0;
    let enemyHalfSeconds = 0;
    const responderSeconds = new Map<number, number>();
    const responderFirstSeen = new Map<number, number>();
    for (let t = startSeconds; t <= endSeconds; t += 1) {
      const at = selfTrack.pos[t];
      if (at !== undefined) {
        let nearestAlly = Infinity;
        for (const ally of allies) {
          const track = tracks.get(ally.heroId)!;
          const p = track.pos[t];
          if (p === undefined || track.dead[t] === true) continue;
          nearestAlly = Math.min(nearestAlly, distance(at, p));
        }
        if (nearestAlly >= ISOLATION_MIN_DISTANCE) soloSeconds += 1;
        const onDireHalf =
          bandUnits(at.x) + bandUnits(at.y) > MAP_WIDTH_GRID_UNITS;
        if (onDireHalf === self.isRadiant) enemyHalfSeconds += 1;
      }
      for (const enemy of enemies) {
        const track = tracks.get(enemy.heroId)!;
        const p = track.pos[t];
        if (p === undefined || track.dead[t] === true) continue;
        if (regionAt(p.x, p.y) !== run.region) continue;
        enemySeconds += 1;
        responderSeconds.set(
          enemy.heroId,
          (responderSeconds.get(enemy.heroId) ?? 0) + 1,
        );
        if (!responderFirstSeen.has(enemy.heroId)) {
          responderFirstSeen.set(enemy.heroId, t);
        }
      }
    }
    const totalSeconds = endSeconds - startSeconds + 1;
    if (soloSeconds / totalSeconds < SPACE_SOLO_MIN_SHARE) continue;
    if (enemySeconds < SPACE_ATTENTION_MIN_ENEMY_SECONDS) continue;

    const inRun = (timeSeconds: number): boolean =>
      timeSeconds >= startSeconds && timeSeconds <= endSeconds;
    const selfCsCount = (self.csEvents ?? []).filter((e) =>
      inRun(e.timeSeconds),
    ).length;
    let alliedCsCount = 0;
    let alliedCsGold = 0;
    let goldIsLowerBound = false;
    let everyAllyStreamPresent = true;
    let alliesInOtherLanes = 0;
    for (const ally of allies) {
      if (ally.csEvents === undefined) everyAllyStreamPresent = false;
      for (const event of ally.csEvents ?? []) {
        if (!inRun(event.timeSeconds)) continue;
        alliedCsCount += 1;
        // An omitted `gold` is excluded rather than added as 0 — that is what
        // turns the sum into an honest lower bound instead of a wrong total.
        if (event.gold === undefined) goldIsLowerBound = true;
        else alliedCsGold += event.gold;
      }
      const track = tracks.get(ally.heroId)!;
      const regionSeconds = new Map<MapRegion, number>();
      for (let t = startSeconds; t <= endSeconds; t += 1) {
        const p = track.pos[t];
        if (p === undefined || track.dead[t] === true) continue;
        const region = regionAt(p.x, p.y);
        regionSeconds.set(region, (regionSeconds.get(region) ?? 0) + 1);
      }
      const top = [...regionSeconds.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top !== undefined && isLaneRegion(top[0]) && top[0] !== run.region) {
        alliesInOtherLanes += 1;
      }
    }

    found.push({
      region: run.region,
      startSeconds,
      endSeconds,
      dwellSeconds,
      enemySeconds,
      responders: [...responderSeconds.entries()]
        .filter(([, seconds]) => seconds >= SPACE_RESPONDER_MIN_SECONDS)
        .map(([heroId, seconds]) => ({
          heroId,
          seconds,
          arrived:
            (responderFirstSeen.get(heroId) ?? startSeconds) >
            startSeconds + SPACE_ARRIVAL_GRACE_SECONDS,
        }))
        .sort((a, b) => b.seconds - a.seconds),
      enemyHalfShare: enemyHalfSeconds / totalSeconds,
      selfCsCount,
      ...(everyAllyStreamPresent
        ? {
            alliedFarm: {
              csCount: alliedCsCount,
              gold: alliedCsGold,
              goldIsLowerBound,
            },
          }
        : {}),
      alliesInOtherLanes,
    });
  }
  return found;
}
