import type { Match, PlayerPerformance } from "../domain/match";
import type { HeroBenchmark } from "./benchmark";

/**
 * Test fixtures shared by the analysis unit tests. A "rough game": pos1 with a
 * lost lane (3 laning deaths, low cs@10) and farm below the legend average.
 */

export const TARGET_STEAM_ID = 111;

export function makePlayer(
  overrides: Partial<PlayerPerformance> = {},
): PlayerPerformance {
  return {
    steamAccountId: TARGET_STEAM_ID,
    heroId: 1,
    isRadiant: true,
    won: false,
    role: "pos1",
    kills: 8,
    deaths: 9,
    assists: 10,
    goldPerMinute: 412,
    experiencePerMinute: 480,
    lastHits: 180,
    denies: 5,
    imp: -18,
    lastHitsAtTen: 32,
    deathTimes: [250, 380, 545, 1200, 1710, 2050, 2300, 2500, 2650],
    ...overrides,
  };
}

function teammate(slot: number, isRadiant: boolean): PlayerPerformance {
  return {
    steamAccountId: 1000 + slot,
    heroId: 10 + slot,
    isRadiant,
    won: isRadiant,
    kills: 5,
    deaths: 6,
    assists: 8,
    goldPerMinute: 400,
    experiencePerMinute: 450,
    lastHits: 120,
    denies: 3,
  };
}

export function makeMatch(target: PlayerPerformance = makePlayer()): Match {
  const allies = [1, 2, 3, 4].map((slot) => teammate(slot, target.isRadiant));
  const enemies = [5, 6, 7, 8, 9].map((slot) =>
    teammate(slot, !target.isRadiant),
  );
  return {
    matchId: 7654321001,
    didRadiantWin: target.isRadiant ? target.won : !target.won,
    durationSeconds: 2700,
    startDateTime: 1751500000,
    bracket: "legend",
    players: [target, ...allies, ...enemies],
  };
}

export function makeBenchmark(
  overrides: Partial<HeroBenchmark> = {},
): HeroBenchmark {
  return {
    heroId: 1,
    bracket: "legend",
    metrics: {
      gpm: 520,
      xpm: 560,
      deaths: 7,
      lastHits: 220,
      kills: 9,
      assists: 12,
    },
    sampleSize: 4000,
    ...overrides,
  };
}
