import type { DeathEvent } from "../domain/match";
import type { MatchPlayback } from "../domain/playback";
import { OBSERVER_LIFETIME_SECONDS } from "./detectors";
import { lastKnownAt } from "./freezeFrames";
import { MAP_WIDTH_GRID_UNITS, regionAt, type MapRegion } from "./regions";

/**
 * Dead-map deaths (SPEC-0028): the viewing player's deaths where BOTH halves
 * of the mechanism are in the data — the team had no observer alive anywhere,
 * and the named killer arrived from across that unwatched map. The first
 * assertive tier-3 finding: it states, where freeze-frames (SPEC-0021) ask.
 *
 * The claim is about the TEAM's ward state, never about what the player saw —
 * per-player vision is not in the data (same honesty rule as SPEC-0021), so
 * «ти не бачив» is forbidden phrasing. Since SPEC-0029 the evidence names the
 * region the killer came from — but «ротація» stays out of THIS detector's
 * copy: its mechanism is the dark map, not the departure.
 */

/** How far back the killer's approach is measured from the kill. */
export const DEAD_MAP_APPROACH_WINDOW_SECONDS = 60;

/**
 * Minimum killer approach (killer at t−60 → victim at t), in minimap grid
 * units — ≈ a quarter of the occupied map width (136 units). Calibrated, not
 * guessed: with the dark clause and the after-the-horn rule it fires in
 * 16.5% of the playback-covered corpus matches (21/127, 2026-07-31 probe),
 * where 20 would fire in 23.6% (and read as "the killer was simply nearby")
 * and 40 in 13.4% (dropping honest cross-map arrivals).
 */
export const DEAD_MAP_APPROACH_MIN = 30;

export interface DeadMapDeath {
  timeSeconds: number;
  killerHeroId: number;
  /** Grid units from the killer's position 60 s earlier to the kill spot. */
  approachDistance: number;
  /** The same distance as a share of the map's occupied width, 0..1. */
  approachMapShare: number;
  /** Where the killer stood 60 s before the kill (SPEC-0029 D4 retrofit). */
  fromRegion: MapRegion;
  /**
   * When the team's last observer expired before this death; absent when the
   * team had not placed a single observer by then — a different (and worse)
   * fact than "the last one ran out".
   */
  darkSinceSeconds?: number;
}

export interface FindDeadMapDeathsInput {
  playback: MatchPlayback;
  viewer: { steamAccountId: number };
  /** The viewer's per-death events; deaths without a killer are never counted. */
  deathEvents: readonly DeathEvent[];
  /**
   * Every observer placement by the viewer's team, ascending — or `undefined`
   * when any teammate lacks ward data (SPEC-0025's all-or-nothing rule:
   * darkness is then unknowable and the whole finder stays silent).
   */
  teamObserverTimes: readonly number[] | undefined;
}

/**
 * Pure and deterministic. Returns `undefined` when darkness is unknowable
 * (missing ward data), else the qualifying deaths ascending by time — every
 * data gap silences that death, nothing is ever estimated:
 *
 * - killer not named in `deathEvents` → not counted;
 * - killer absent from playback, or killer/victim without a position sample
 *   at the needed times → not counted;
 * - an observer alive at the death → not a dead-map death;
 * - approach below `DEAD_MAP_APPROACH_MIN` → not counted (the killer was
 *   simply nearby; nearby is not the mechanism).
 */
export function findDeadMapDeaths(
  input: FindDeadMapDeathsInput,
): DeadMapDeath[] | undefined {
  const { playback, viewer, deathEvents, teamObserverTimes } = input;
  if (teamObserverTimes === undefined) return undefined;

  const self = playback.players.find(
    (p) => p.steamAccountId === viewer.steamAccountId,
  );
  if (self?.positions === undefined) return [];
  const byHero = new Map(playback.players.map((p) => [p.heroId, p]));

  const found: DeadMapDeath[] = [];
  for (const death of deathEvents) {
    if (death.killerHeroId === undefined) continue;
    const t = death.timeSeconds;
    // The approach window must lie entirely after the horn. Before it, both
    // halves of the mechanism are trivially true for everyone — nobody has
    // observers up during the pre-game brawl and every hero is crossing the
    // map from spawn by design — so an early kill is not this defect. Found
    // on the golden set: deaths at −0:06 and 0:05 both "qualified" before
    // this rule. Tied to the window constant, not a new calibrated number.
    if (t < DEAD_MAP_APPROACH_WINDOW_SECONDS) continue;

    const lastPlacedBefore = teamObserverTimes.filter((w) => w <= t).at(-1);
    const observerAlive =
      lastPlacedBefore !== undefined &&
      lastPlacedBefore + OBSERVER_LIFETIME_SECONDS > t;
    if (observerAlive) continue;

    const killer = byHero.get(death.killerHeroId);
    if (killer?.positions === undefined) continue;
    const killerBefore = lastKnownAt(
      killer.positions,
      t - DEAD_MAP_APPROACH_WINDOW_SECONDS,
    );
    const victimAtDeath = lastKnownAt(self.positions, t);
    if (killerBefore === undefined || victimAtDeath === undefined) continue;

    const approachDistance = Math.hypot(
      killerBefore.x - victimAtDeath.x,
      killerBefore.y - victimAtDeath.y,
    );
    if (approachDistance < DEAD_MAP_APPROACH_MIN) continue;

    found.push({
      timeSeconds: t,
      killerHeroId: death.killerHeroId,
      approachDistance,
      approachMapShare: approachDistance / MAP_WIDTH_GRID_UNITS,
      fromRegion: regionAt(killerBefore.x, killerBefore.y),
      ...(lastPlacedBefore === undefined
        ? {}
        : { darkSinceSeconds: lastPlacedBefore + OBSERVER_LIFETIME_SECONDS }),
    });
  }
  return found;
}
