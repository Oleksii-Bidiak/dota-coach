import {
  FIGHT_GAP_SECONDS,
  FIGHT_RADIUS_GRID_UNITS,
  fightsForChronology,
  type RoomFight,
} from "./fights";
import type { Match } from "./match";

/**
 * The room's team layer (SPEC-0073): the viewer-neutral facts of one match,
 * composed ONLY from data the `Match` domain type already carries. No new
 * analytics — a gap in the source renders as honest absence, never as a new
 * computation.
 */

export interface RoomLineupEntry {
  heroId: number;
  isRadiant: boolean;
}

/** One death in the all-ten chronology, killer attributed only when the vendor said so. */
export interface RoomDeathEntry {
  timeSeconds: number;
  victimHeroId: number;
  killerHeroId?: number;
  /** Vendor map-grid death position (SPEC-0077); absent when unresolved. */
  positionX?: number;
  positionY?: number;
}

export interface RoomTeamLayer {
  matchId: number;
  didRadiantWin: boolean;
  durationSeconds: number;
  /** Unix seconds of the match start. */
  startDateTime: number;
  /**
   * Kill score per side = the sum of the ten players' kill counts. The
   * in-client counter can differ slightly (a death to towers or neutrals
   * credits no player), so this is named a composition, not the scoreboard.
   */
  radiantKills: number;
  direKills: number;
  /** All ten, in the order the vendor listed them. */
  lineup: RoomLineupEntry[];
  /**
   * Radiant net worth minus dire per minute, straight off
   * `Match.radiantNetworthLeads` — sign-neutral team data by construction.
   * Absent on matches the vendor did not deep-parse (~30% of the founder's
   * cohort); absence means «not measured», never «level».
   */
  radiantNetworthLeads?: number[];
  /** Every death of every player, ascending by match clock. */
  deaths: RoomDeathEntry[];
  /**
   * Deaths grouped into fights (SPEC-0077) — contiguous runs of `deaths`,
   * clustered at the shipped gap/radius. Empty when nothing chained; a
   * chronology without fights renders exactly as before.
   */
  fights: RoomFight[];
  /**
   * Whether `deaths` covers the whole roster. A player who died but whose
   * payload predates per-death events would silently vanish from the
   * chronology — this names that gap instead of hiding it.
   */
  deathsCoverage: "full" | "partial" | "none";
}

/**
 * The viewer-neutral summary of the lead series — what the room's team layer
 * prints. Radiant-signed like the series itself: `peakLead > 0` is the
 * largest Radiant lead of the game, `< 0` the largest Dire one (by absolute
 * size), `finalLead` the last measured minute. The report's own
 * `findNetworthSwing` stays viewer-signed and is deliberately not reused —
 * a team layer has no viewer to sign for.
 */
export interface NeutralNetworthSwing {
  peakLead: number;
  peakLeadMinute: number;
  finalLead: number;
}

export function neutralNetworthSwing(
  leads: readonly number[],
): NeutralNetworthSwing | undefined {
  if (leads.length === 0) return undefined;
  let peakLead = leads[0]!;
  let peakLeadMinute = 0;
  leads.forEach((lead, minute) => {
    if (Math.abs(lead) > Math.abs(peakLead)) {
      peakLead = lead;
      peakLeadMinute = minute;
    }
  });
  return { peakLead, peakLeadMinute, finalLead: leads[leads.length - 1]! };
}

export function composeRoomTeamLayer(match: Match): RoomTeamLayer {
  let radiantKills = 0;
  let direKills = 0;
  const deaths: RoomDeathEntry[] = [];
  let playersMissingDeaths = 0;
  let playersWithDeaths = 0;

  for (const player of match.players) {
    if (player.isRadiant) radiantKills += player.kills;
    else direKills += player.kills;

    if (player.deaths > 0) {
      playersWithDeaths += 1;
      if (player.deathEvents === undefined) playersMissingDeaths += 1;
    }
    for (const death of player.deathEvents ?? []) {
      deaths.push({
        timeSeconds: death.timeSeconds,
        victimHeroId: player.heroId,
        ...(death.killerHeroId !== undefined
          ? { killerHeroId: death.killerHeroId }
          : {}),
        ...(death.positionX !== undefined && death.positionY !== undefined
          ? { positionX: death.positionX, positionY: death.positionY }
          : {}),
      });
    }
  }
  deaths.sort(
    (a, b) => a.timeSeconds - b.timeSeconds || a.victimHeroId - b.victimHeroId,
  );

  const deathsCoverage =
    playersMissingDeaths === 0
      ? "full"
      : playersMissingDeaths === playersWithDeaths
        ? "none"
        : "partial";

  const lineup = match.players.map((player) => ({
    heroId: player.heroId,
    isRadiant: player.isRadiant,
  }));

  return {
    matchId: match.matchId,
    didRadiantWin: match.didRadiantWin,
    durationSeconds: match.durationSeconds,
    startDateTime: match.startDateTime,
    radiantKills,
    direKills,
    lineup,
    ...(match.radiantNetworthLeads !== undefined
      ? { radiantNetworthLeads: match.radiantNetworthLeads }
      : {}),
    deaths,
    fights: fightsForChronology({
      deaths,
      lineup,
      ...(match.radiantNetworthLeads !== undefined
        ? { radiantNetworthLeads: match.radiantNetworthLeads }
        : {}),
      options: {
        gapSeconds: FIGHT_GAP_SECONDS,
        radiusGridUnits: FIGHT_RADIUS_GRID_UNITS,
      },
    }),
    deathsCoverage,
  };
}
