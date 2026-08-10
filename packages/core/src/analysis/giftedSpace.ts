import type { MatchPlayback } from "../domain/playback";
import { LANING_END_SECONDS } from "./phases";
import { isLaneRegion, regionAt, regionRuns, type LaneRegion } from "./regions";
import { ISOLATION_MIN_DISTANCE } from "./rotationDeath";
import {
  SPACE_ATTENTION_MIN_ENEMY_SECONDS,
  SPACE_DWELL_MIN_SECONDS,
  SPACE_RESPONDER_MIN_SECONDS,
  SPACE_SOLO_MIN_SHARE,
} from "./spaceCreation";
import { buildTrack, trackDistance, type Track } from "./tracks";

/**
 * «Подарований простір» (SPEC-0034 Stage B) — the mirror of space creation:
 * an ENEMY holds a lane region alone, several of OURS spend real time in it,
 * and nobody converts the numbers advantage.
 *
 * The trigger is the shipped space-creation trigger with the sides swapped,
 * plus three clauses the founder added at the 2026-08-10 sitting after Stage A
 * measured the spec's own version at 51.8% of covered matches — a rate the
 * SPEC-0030 calibration comments call the place a finding stops being a fact.
 * Each added clause has a reason, and the two candidate clauses that did NOT
 * have one (dwell ≥90, our seconds ≥90) were rejected despite cutting the rate
 * further: a threshold with no corpus behind it is a guess wearing a number.
 *
 * Honesty is inherited whole from SPEC-0030/0021: positions are omniscient
 * truth, vision is not in the data. The finding states presence with durations
 * and stops — never intent, never «мали вбити», never a counterfactual. There
 * is no coaching form here and the spec forbids inventing one: saying what the
 * right play WAS needs a fight/objective timeline that does not exist.
 */

/**
 * A holder death to our side inside the window, or within this many seconds
 * after it, is a CONVERSION — we answered and it worked, which needs no
 * lesson. This spec's own number rather than the shipped
 * `SPACE_DEATH_AFTER_RUN_SECONDS` (5); measured beside it on the Stage A run,
 * where the wider grace classifies 58 windows as converted against 50.
 */
export const GIFTED_CONVERSION_GRACE_SECONDS = 15;

/**
 * How many of ours must have attended for the window to be a mirror at all.
 * Category-3 (Stage A, 141 matches complete by the finder rule): without the
 * clause the trigger fires on 59.6% of covered matches and admits windows where
 * ONE of our heroes walked through, which is not a mirror of anything.
 */
export const GIFTED_MIN_ATTENDERS = 2;

/** One of ours who spent real time in the held lane. */
export interface GiftedSpaceAttender {
  heroId: number;
  /** Living seconds inside the held region during the window. */
  seconds: number;
}

export interface GiftedSpaceWindow {
  /** The enemy who held the lane alone. */
  holderHeroId: number;
  region: LaneRegion;
  startSeconds: number;
  endSeconds: number;
  dwellSeconds: number;
  /** Total living viewer-team seconds inside the region during the window. */
  ourSeconds: number;
  /** Ours with ≥ SPACE_RESPONDER_MIN_SECONDS, descending by seconds. */
  attenders: GiftedSpaceAttender[];
  /** The viewer's own seconds there — always > 0, see the trigger. */
  viewerSeconds: number;
}

/** One death with its killer, when the source names one. */
export interface GiftedSpaceDeath {
  timeSeconds: number;
  killerHeroId?: number;
}

/**
 * Death lists for this finder, from a match's players.
 *
 * It exists because the precedence is a RULE and an easy one to get backwards:
 * `deathEvents` FIRST, unlike every other caller in this codebase, because the
 * killer's identity is load-bearing for the conversion cut and `deathTimes`
 * does not carry one. Three call sites needed it on day one (the analyzer, the
 * candidate harness, the probe's cross-check) — and this wave already paid once
 * for letting death semantics exist in two places, when the probe and the
 * finder disagreed by 3 matches on identical rows.
 */
export function toGiftedSpaceDeaths(
  players: readonly {
    heroId: number;
    deathTimes?: readonly number[];
    deathEvents?: readonly GiftedSpaceDeath[];
  }[],
): { heroId: number; deaths?: readonly GiftedSpaceDeath[] }[] {
  return players.map((p) => {
    const deaths =
      p.deathEvents ?? p.deathTimes?.map((timeSeconds) => ({ timeSeconds }));
    return { heroId: p.heroId, ...(deaths === undefined ? {} : { deaths }) };
  });
}

export interface FindGiftedSpaceWindowsInput {
  playback: MatchPlayback;
  viewer: { steamAccountId: number };
  /**
   * Deaths for the match's players — build it with `toGiftedSpaceDeaths`.
   * `deaths: undefined` means the data is MISSING for that player and the
   * finder returns `[]` — a maybe-dead hero would be counted as attending, or
   * as still holding. Order is not assumed: the truncation takes the EARLIEST
   * in-range death rather than the first in array order.
   */
  playerDeaths: readonly {
    heroId: number;
    deaths?: readonly GiftedSpaceDeath[];
  }[];
}

/**
 * Pure and deterministic. Returns qualifying windows ascending by start time;
 * every data gap silences, nothing is estimated: a lobby without exactly ten
 * players, any player without a position stream, or any player with missing
 * death data ⇒ `[]`.
 *
 * Unlike `findSpaceCreationRuns` this finder reads no `csEvents` at all — the
 * evidence is presence and seconds — so it works unchanged on a positions-only
 * source such as our own parser.
 */
export function findGiftedSpaceWindows(
  input: FindGiftedSpaceWindowsInput,
): GiftedSpaceWindow[] {
  const { playback, viewer, playerDeaths } = input;
  if (playback.players.length !== 10) return [];
  const self = playback.players.find(
    (p) => p.steamAccountId === viewer.steamAccountId,
  );
  if (self === undefined) return [];

  const deathsByHero = new Map<number, readonly GiftedSpaceDeath[]>();
  for (const entry of playerDeaths) {
    if (entry.deaths !== undefined)
      deathsByHero.set(entry.heroId, entry.deaths);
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
        (deathsByHero.get(player.heroId) ?? []).map((d) => d.timeSeconds),
        duration,
      ),
    );
  }
  const ours = playback.players.filter((p) => p.isRadiant === self.isRadiant);
  const theirs = playback.players.filter((p) => p.isRadiant !== self.isRadiant);
  const ourHeroIds = new Set(ours.map((p) => p.heroId));

  const found: GiftedSpaceWindow[] = [];
  for (const holder of theirs) {
    const holderTrack = tracks.get(holder.heroId)!;
    const holderMates = theirs.filter((p) => p.heroId !== holder.heroId);
    const holderDeaths = deathsByHero.get(holder.heroId) ?? [];

    for (const run of regionRuns(holder.positions ?? [], duration)) {
      if (!isLaneRegion(run.region)) continue;
      const startSeconds = Math.max(run.startSeconds, LANING_END_SECONDS);
      const rawEnd = Math.min(run.endSeconds, duration);
      // The holder stops holding the moment they die, and `regionRuns` has no
      // time-continuity check while the position stream pauses during death —
      // so a holder who dies mid-lane and respawns into the SAME lane would
      // otherwise yield one window across the gap, counting our presence
      // against an enemy who was not on the map.
      //
      // The EARLIEST in-range death, not the first in array order: every
      // current caller passes an ascending list, but a finder that silently
      // depends on its input being sorted is a trap for the next one.
      const endSeconds = holderDeaths.reduce(
        (earliest, d) =>
          d.timeSeconds >= startSeconds && d.timeSeconds < earliest
            ? d.timeSeconds
            : earliest,
        rawEnd,
      );
      const dwellSeconds = endSeconds - startSeconds;
      if (dwellSeconds < SPACE_DWELL_MIN_SECONDS) continue;

      let soloSeconds = 0;
      let ourSeconds = 0;
      const secondsByHero = new Map<number, number>();
      for (let t = startSeconds; t <= endSeconds; t += 1) {
        const at = holderTrack.pos[t];
        if (at !== undefined && holderTrack.dead[t] !== true) {
          let nearestMate = Infinity;
          for (const mate of holderMates) {
            const track = tracks.get(mate.heroId)!;
            const p = track.pos[t];
            if (p === undefined || track.dead[t] === true) continue;
            nearestMate = Math.min(nearestMate, trackDistance(at, p));
          }
          if (nearestMate >= ISOLATION_MIN_DISTANCE) soloSeconds += 1;
        }
        for (const oneOfOurs of ours) {
          const track = tracks.get(oneOfOurs.heroId)!;
          const p = track.pos[t];
          if (p === undefined || track.dead[t] === true) continue;
          if (regionAt(p.x, p.y) !== run.region) continue;
          ourSeconds += 1;
          secondsByHero.set(
            oneOfOurs.heroId,
            (secondsByHero.get(oneOfOurs.heroId) ?? 0) + 1,
          );
        }
      }
      const totalSeconds = endSeconds - startSeconds + 1;
      if (soloSeconds / totalSeconds < SPACE_SOLO_MIN_SHARE) continue;
      if (ourSeconds < SPACE_ATTENTION_MIN_ENEMY_SECONDS) continue;

      const attenders = [...secondsByHero.entries()]
        .filter(([, seconds]) => seconds >= SPACE_RESPONDER_MIN_SECONDS)
        .map(([heroId, seconds]) => ({ heroId, seconds }))
        .sort((a, b) => b.seconds - a.seconds);
      if (attenders.length < GIFTED_MIN_ATTENDERS) continue;

      // A finding about an episode the player was not in is a different product
      // from the strength it mirrors (founder, 2026-08-10). This is a category
      // — there or not — rather than a calibrated threshold, so it costs the
      // patch-resilience budget nothing.
      const viewerSeconds = secondsByHero.get(self.heroId) ?? 0;
      if (viewerSeconds === 0) continue;

      // The conversion cut: we answered and it worked, which needs no lesson.
      // An UNATTRIBUTED holder death is not a conversion — closed as moot at
      // the 2026-08-10 sitting rather than decided, because 0 of 59 in-window
      // holder deaths on the corpus lack a killer.
      const converted = holderDeaths.some(
        (d) =>
          d.killerHeroId !== undefined &&
          ourHeroIds.has(d.killerHeroId) &&
          d.timeSeconds >= startSeconds &&
          d.timeSeconds <= endSeconds + GIFTED_CONVERSION_GRACE_SECONDS,
      );
      if (converted) continue;

      // The dead-mask rule, widened from the viewer to everyone PRESENT at the
      // same sitting: a window somebody died inside is a fight, and this
      // finding is about a fight that did NOT happen.
      //
      // «Present» means any second in the region, NOT the ≥15 s naming floor —
      // and the difference is measured rather than argued: reading it as the
      // named attenders only makes the finder fire on 37 of 141 corpus matches
      // where the decision was taken on 34. The founder chose the rung against
      // the probe's numbers, so the probe's semantics is the contract.
      const someonePresentDied = [...secondsByHero.keys()].some((heroId) =>
        (deathsByHero.get(heroId) ?? []).some(
          (d) => d.timeSeconds >= startSeconds && d.timeSeconds <= endSeconds,
        ),
      );
      if (someonePresentDied) continue;

      found.push({
        holderHeroId: holder.heroId,
        region: run.region,
        startSeconds,
        endSeconds,
        dwellSeconds,
        ourSeconds,
        attenders,
        viewerSeconds,
      });
    }
  }
  return found.sort((a, b) => a.startSeconds - b.startSeconds);
}
