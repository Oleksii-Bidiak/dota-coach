import type { Match, PlayerPerformance } from "../domain/match";
import {
  type BenchmarkMinute,
  type HeroBenchmark,
  MAX_BENCHMARK_MINUTE,
} from "./benchmark";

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
    // Consistent with lastHitsAtTen (32 at 10:00) and lastHits (180 by the
    // 45:00 end): a bad lane that never fully catches up, so 170 at 35:00 sits
    // below makeBenchmark's 220 — the "farm below the bracket" this fixture
    // has always claimed, now actually comparable (SPEC-0009).
    lastHitsByMinute: Array.from({ length: 46 }, (_, minute) => {
      if (minute <= 10) return Math.round(minute * 3.2);
      if (minute <= 35) return Math.round(32 + (minute - 10) * 5.52);
      return Math.round(170 + (minute - 35));
    }),
    // All nine inside the 35:00 benchmark window, so "9 deaths" means the same
    // thing on both sides of the comparison (SPEC-0009 §B). Before that spec
    // three of these sat after 35:00 and were still weighed against a
    // 35-minute benchmark — the bias the spec removes.
    deathTimes: [250, 380, 545, 1200, 1500, 1710, 1900, 2050, 2090],
    ...overrides,
  };
}

/**
 * A player who died `count` times, all inside the 35:00 benchmark window and
 * keeping the fixture's three laning deaths. Detectors count TIMESTAMPS since
 * SPEC-0009, so a test that overrode only `deaths` would be describing a
 * player who cannot exist — and would silently measure the wrong number.
 */
export function makePlayerWithDeaths(
  count: number,
  overrides: Partial<PlayerPerformance> = {},
): PlayerPerformance {
  const laning = [250, 380, 545].slice(0, count);
  const later = Array.from(
    { length: Math.max(0, count - laning.length) },
    (_, index) => 700 + index * 140,
  );
  return makePlayer({
    deaths: count,
    deathTimes: [...laning, ...later],
    ...overrides,
  });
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

/**
 * A cumulative minute series (SPEC-0009). Growth is LINEAR and the sample is
 * CONSTANT — both unrealistic on purpose, so a test can compute the expected
 * value at any minute by hand: `valueAt35 * minute / 35`.
 */
export function makeBenchmarkMinutes(
  options: {
    lastHitsAt35?: number;
    deathsAt35?: number;
    matchCount?: number;
  } = {},
): BenchmarkMinute[] {
  const lastHitsAt35 = options.lastHitsAt35 ?? 220;
  const deathsAt35 = options.deathsAt35 ?? 7;
  const matchCount = options.matchCount ?? 4000;
  const round = (value: number) => Math.round(value * 100) / 100;
  return Array.from({ length: MAX_BENCHMARK_MINUTE + 1 }, (_, minute) => ({
    minute,
    matchCount,
    lastHits: round((lastHitsAt35 * minute) / MAX_BENCHMARK_MINUTE),
    deaths: round((deathsAt35 * minute) / MAX_BENCHMARK_MINUTE),
  }));
}

export function makeBenchmark(
  overrides: Partial<HeroBenchmark> = {},
): HeroBenchmark {
  const minutes = overrides.minutes ?? makeBenchmarkMinutes();
  return {
    heroId: 1,
    bracket: "legend",
    minutes,
    poolSize: minutes[0]?.matchCount,
    // The `metrics` block is the SPEC-0009 migration shim: it mirrors the last
    // bucket, except for gpm/xpm, which production can never produce and which
    // only the not-yet-migrated farm/XP detectors still read.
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
