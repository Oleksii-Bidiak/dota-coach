import type { Match } from "../domain/match";
import {
  assignedLane,
  isRotatorRole,
  ROTATION_CUTOFF_SECONDS,
} from "./lessons/deathAttribution";

/**
 * One kill produced by a rotation (SPEC-0019 §A), relative to the player the
 * report is for.
 *
 * The name is literal on purpose. Death events can only show a rotation that
 * ENDED IN A KILL — a rotation that achieved nothing leaves no trace, and none
 * ever will without a replay parser (ADR-0013). So every count built from this
 * can understate and can never overstate, which is the only direction a number
 * in a coaching product is allowed to be wrong in.
 */
export interface RotationKill {
  timeSeconds: number;
  killerHeroId: number;
  victimHeroId: number;
  /** The rotation landed in the report player's own lane. */
  inPlayerLane: boolean;
  /** The killer is on the report player's team. */
  byPlayerTeam: boolean;
  /** The victim is the report player themselves. */
  victimIsPlayer: boolean;
}

/**
 * Every kill in the match that meets the SPEC-0005 §1 rotation rule, ascending
 * by time (SPEC-0019 §A).
 *
 * The rule is not restated here — `assignedLane` and `isRotatorRole` are
 * imported so that this and death attribution can never disagree about what a
 * rotation is. A kill counts when it happened by 15:00, the killer's role is a
 * rotator role, and the killer's assigned lane differs from the victim's.
 *
 * Returns `undefined`, never `[]`, when ANY of the ten players is missing death
 * events or when the report player's own lane is unresolved. That strictness is
 * the point: the caller states a COUNT, and a payload missing one player would
 * quietly produce a smaller one. An empty array is the honest "no rotation kill
 * happened"; `undefined` is "we cannot say", and the caller must stay silent.
 */
export function rotationKills(
  match: Match,
  steamAccountId: number,
): RotationKill[] | undefined {
  const player = match.players.find((p) => p.steamAccountId === steamAccountId);
  if (player === undefined) return undefined;
  const playerLane = assignedLane(player.role, player.isRadiant);
  if (playerLane === undefined) return undefined;
  if (match.players.some((p) => p.deathEvents === undefined)) return undefined;

  const byHero = new Map(match.players.map((p) => [p.heroId, p]));
  const kills: RotationKill[] = [];

  for (const victim of match.players) {
    const victimLane = assignedLane(victim.role, victim.isRadiant);
    if (victimLane === undefined) continue;

    for (const event of victim.deathEvents ?? []) {
      if (event.timeSeconds > ROTATION_CUTOFF_SECONDS) continue;
      if (event.killerHeroId === undefined) continue;

      const killer = byHero.get(event.killerHeroId);
      if (killer === undefined || !isRotatorRole(killer.role)) continue;
      const killerLane = assignedLane(killer.role, killer.isRadiant);
      if (killerLane === undefined || killerLane === victimLane) continue;

      kills.push({
        timeSeconds: event.timeSeconds,
        killerHeroId: event.killerHeroId,
        victimHeroId: victim.heroId,
        inPlayerLane: victimLane === playerLane,
        byPlayerTeam: killer.isRadiant === player.isRadiant,
        victimIsPlayer: victim.steamAccountId === steamAccountId,
      });
    }
  }

  return kills.sort((a, b) => a.timeSeconds - b.timeSeconds);
}
