import type { DeathEvent } from "../domain/match";
import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import { lastKnownAt } from "./freezeFrames";
import { ROTATION_CUTOFF_SECONDS } from "./lessons/deathAttribution";
import {
  isLaneRegion,
  MAP_WIDTH_GRID_UNITS,
  regionAt,
  regionRuns,
  type LaneRegion,
  type MapRegion,
} from "./regions";

/**
 * Rotation deaths (SPEC-0029): the viewing player's deaths where the killer
 * was VISIBLY standing in another lane, left it, and crossed to the kill —
 * every clause a position fact with a timestamp. The second assertive tier-3
 * finding, and the one whose copy is allowed to say «ротація»: here the word
 * is positionally corroborated, not inferred from draft roles.
 *
 * The role-proxy rule (`fromRotation`, SPEC-0005 §1) and this finder answer
 * different questions on different data tiers and may disagree about a given
 * death; neither edits the other. pos1/pos4/pos5 killers qualify here
 * automatically (measured: 26% of rotation kills), which delivers the
 * SPEC-0019 pos4 future-work without forking the role table.
 *
 * Honesty (SPEC-0021 rule, verbatim): positions are omniscient truth, vision
 * is not in the data. The claim is «він був на міді / зник з міда» —
 * minimap-observable facts about the KILLER — never «ти не бачив».
 */

/**
 * Minimum continuous presence in the source lane before departure. Category-3
 * (rotationProbe, 2026-08-01, 127 covered matches): 30 fires on 41.7% of
 * covered matches, where 20 fires on 44.9% (one camp-and-a-half of standing
 * still starts to qualify) and 45 on 34.6% — 30 keeps the "stood there long
 * enough to be seen" claim without demanding a full lane camp.
 */
export const ROTATION_DWELL_MIN_SECONDS = 30;

/**
 * The absence window: how long the killer may be gone from the source lane
 * before the kill. Max 60 (category-3: travel≤45 → 34.6% of covered matches,
 * ≤60 → 41.7%, ≤90 → 44.9% with the walk-back class growing to 15.9% of raw
 * hits). Min 5: a departure at the kill instant (Spectre Reality — travel
 * 2 s) makes «зник з лінії» technically true but leaves the victim no
 * observable window, so the lesson would be dishonest; TP/Charge ganks
 * (travel 10–13 s) stay — they are the most teachable class. Removing the
 * min admits exactly that instant-teleport class (69 → 67 candidates).
 */
export const ROTATION_TRAVEL_MAX_SECONDS = 60;
export const ROTATION_TRAVEL_MIN_SECONDS = 5;

/**
 * Minimum distance from the killer's departure point to the kill spot.
 * Category-3: without it 100 hits, with ≥25 → 69 — the removed ~30% are
 * boundary-flicker «rotations» of a few grid units across a corridor line
 * (20 → 70, 30 → 66, 40 → 57; 25 ≈ the dead-map approach constant's scale).
 */
export const ROTATION_APPROACH_MIN = 25;

/**
 * Maximum killer→victim distance AT the kill. A real rotation ends next to
 * the victim; a global ult does not (Zeus/Spectre kills with travel 2–4 s
 * and a 60+ unit gap at the kill). Category-3: ∞ → 73 hits, ≤15 → 69,
 * ≤10 → 67.
 */
export const ROTATION_KILL_PROXIMITY_MAX = 15;

/**
 * Isolation (SPEC-0029 D3): nearest living ally at least this far at the
 * death moment marks the top decile (p90 of all probed deaths is 18.1 grid
 * units; the field lands on 5/67 measured candidates at ≥20, where 30 keeps
 * 4 and 40 keeps 3 — the p90 is the anchor, the sweep confirms the choice
 * barely moves it). Shipped as an evidence FIELD on rotation deaths — a
 * fact, not a claim; «далеко від союзників» alone carries no mechanism.
 */
export const ISOLATION_MIN_DISTANCE = 20;

export interface RotationDeath {
  timeSeconds: number;
  killerHeroId: number;
  /** The lane the killer demonstrably occupied before the kill. */
  sourceRegion: LaneRegion;
  /** Where the kill landed. */
  killRegion: MapRegion;
  /** When the killer's source-lane presence started/ended (run bounds). */
  dwellFromSeconds: number;
  departedAtSeconds: number;
  /** `timeSeconds - departedAtSeconds` — the observable absence. */
  absenceSeconds: number;
  /**
   * Distance to the nearest ally at the death, as a share of the map's
   * occupied width (0..1). Present only when ALL four allies had a position
   * sample at the death AND the nearest was ≥ ISOLATION_MIN_DISTANCE away.
   */
  nearestAllyMapShare?: number;
}

export interface FindRotationDeathsInput {
  playback: MatchPlayback;
  viewer: { steamAccountId: number };
  /** The viewer's per-death events; deaths without a killer are never counted. */
  deathEvents: readonly DeathEvent[];
  /**
   * Death times already claimed by the dead-map finder (SPEC-0029 D2: the
   * stronger mechanism wins; one death, one lesson).
   */
  excludeTimes?: readonly number[];
}

const distance = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The latest qualifying lane dwell before the kill, or undefined. */
function sourceRunBefore(
  killer: PlayerPlayback,
  killRegion: MapRegion,
  killerBase: MapRegion,
  timeSeconds: number,
):
  { region: LaneRegion; startSeconds: number; endSeconds: number } | undefined {
  const runs = regionRuns(killer.positions ?? [], timeSeconds);
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const run = runs[i]!;
    const travel = timeSeconds - run.endSeconds;
    if (travel > ROTATION_TRAVEL_MAX_SECONDS) return undefined;
    if (!isLaneRegion(run.region) || run.region === killRegion) continue;
    const dwell = run.endSeconds - run.startSeconds;
    if (dwell < ROTATION_DWELL_MIN_SECONDS || run.sampleCount < 2) continue;
    if (travel < ROTATION_TRAVEL_MIN_SECONDS) return undefined;
    // The base clause: a killer who touched their own base after departing
    // walked back from a shop trip or respawned — not a rotation (10.3% of
    // raw source-run hits at travel≤60; the SPEC-0028 confound).
    const touchedBase = runs
      .slice(i + 1)
      .some((later) => later.region === killerBase);
    if (touchedBase) return undefined;
    return {
      region: run.region,
      startSeconds: run.startSeconds,
      endSeconds: run.endSeconds,
    };
  }
  return undefined;
}

/**
 * Pure and deterministic. Returns the qualifying rotation deaths ascending by
 * time; every data gap silences that death, nothing is ever estimated. Unlike
 * the dead-map finder there is no `undefined` case — no ward data is needed,
 * so an empty array always means "judged, none qualified".
 */
export function findRotationDeaths(
  input: FindRotationDeathsInput,
): RotationDeath[] | undefined {
  const { playback, viewer, deathEvents, excludeTimes } = input;
  const self = playback.players.find(
    (p) => p.steamAccountId === viewer.steamAccountId,
  );
  // `undefined` = this match could not be judged; `[]` = it was judged and no
  // death qualified. One `[]` for both was harmless while only a detector read
  // it, and became a lie when SPEC-0032's C3 started stating the count: a
  // player whose own stream is null (`mapStratzPlayback` nulls a whole player
  // past the vendor window) would be told «rotation deaths: 0» about a match
  // nobody looked at.
  if (self?.positions === undefined) return undefined;
  const byHero = new Map(playback.players.map((p) => [p.heroId, p]));
  const excluded = new Set(excludeTimes ?? []);
  const allies = playback.players.filter(
    (p) => p.isRadiant === self.isRadiant && p.heroId !== self.heroId,
  );

  const found: RotationDeath[] = [];
  for (const death of deathEvents) {
    if (death.killerHeroId === undefined) continue;
    const t = death.timeSeconds;
    // The same after-the-horn floor as SPEC-0028: before 1:00 every hero is
    // crossing the map from spawn by design.
    if (t < 60 || t > ROTATION_CUTOFF_SECONDS) continue;
    if (excluded.has(t)) continue;

    const killer = byHero.get(death.killerHeroId);
    if (killer?.positions === undefined) continue;
    const victimAt = lastKnownAt(self.positions, t);
    const killerAt = lastKnownAt(killer.positions, t);
    if (victimAt === undefined || killerAt === undefined) continue;
    if (distance(killerAt, victimAt) > ROTATION_KILL_PROXIMITY_MAX) continue;

    const killRegion = regionAt(victimAt.x, victimAt.y);
    const killerBase: MapRegion = killer.isRadiant
      ? "radiant_base"
      : "dire_base";
    const source = sourceRunBefore(killer, killRegion, killerBase, t);
    if (source === undefined) continue;

    const departure = lastKnownAt(killer.positions, source.endSeconds);
    if (departure === undefined) continue;
    if (distance(departure, victimAt) < ROTATION_APPROACH_MIN) continue;

    const allyPositions = allies.map(
      (ally) => ally.positions && lastKnownAt(ally.positions, t),
    );
    const nearestAlly = allyPositions.every((p) => p !== undefined)
      ? Math.min(...allyPositions.map((p) => distance(p, victimAt)))
      : undefined;

    found.push({
      timeSeconds: t,
      killerHeroId: death.killerHeroId,
      sourceRegion: source.region,
      killRegion,
      dwellFromSeconds: source.startSeconds,
      departedAtSeconds: source.endSeconds,
      absenceSeconds: t - source.endSeconds,
      ...(nearestAlly !== undefined && nearestAlly >= ISOLATION_MIN_DISTANCE
        ? { nearestAllyMapShare: nearestAlly / MAP_WIDTH_GRID_UNITS }
        : {}),
    });
  }
  return found;
}
