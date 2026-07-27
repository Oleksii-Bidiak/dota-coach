import type { DotaClient, LeaderboardSource } from "@dotacoach/dota-client";
import { describe, expect, it } from "vitest";

import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryCorpusStore } from "./corpusStore";
import {
  HIGH_MMR_COHORT,
  ingestHighMmrCohort,
  type HighMmrIngestDeps,
} from "./highMmrIngest";
import { MaxCallsReachedError } from "./meteredFetch";

/** A history row the real zod schema accepts; `rank` is the lobby average. */
const historyRow = (matchId: number, rank: number | null): unknown => ({
  id: matchId,
  durationSeconds: 2400,
  startDateTime: 1_700_000_000,
  rank,
  players: [
    {
      heroId: 42,
      isVictory: true,
      position: "POSITION_1",
      kills: 5,
      deaths: 3,
      assists: 7,
      goldPerMinute: 500,
    },
  ],
});

const matchPayload = (matchId: number): unknown => ({
  id: matchId,
  didRadiantWin: true,
  durationSeconds: 2400,
  startDateTime: 1_700_000_000,
  lobbyType: "RANKED",
  rank: 80,
  players: [
    {
      steamAccountId: 1,
      heroId: 42,
      isRadiant: true,
      isVictory: true,
      position: "POSITION_1",
      kills: 5,
      deaths: 3,
      assists: 7,
      goldPerMinute: 500,
      experiencePerMinute: 600,
      numLastHits: 200,
      numDenies: 10,
    },
  ],
});

interface Fakes {
  deps: HighMmrIngestDeps;
  matchCalls: number[];
  divisionsRead: string[];
  historyCalls: number[];
  logs: string[];
}

function makeFakes(
  options: {
    /** rank tier per history row, cycled — 80+ is Immortal. */
    ranks?: (number | null)[];
    players?: number[];
    stopAfterMatches?: number;
  } = {},
): Fakes {
  const matchCalls: number[] = [];
  const divisionsRead: string[] = [];
  const historyCalls: number[] = [];
  const logs: string[] = [];
  const ranks = options.ranks ?? [80];
  let nextMatchId = 9_100_000_000;

  const dotaClient = {
    fetchRecentRankedMatches: async () => [],
    fetchHeroBenchmarkRaw: async () => ({}),
    fetchLeaderboardPlayerIds: async (division: string) => {
      divisionsRead.push(division);
      return options.players ?? [111, 222];
    },
    fetchPlayerMatchHistoryRaw: async (steamAccountId: number) => {
      historyCalls.push(steamAccountId);
      return Array.from({ length: 4 }, (_, i) => {
        // `??` would turn a deliberate null (uncalibrated lobby) into 80.
        const rank = ranks[i % ranks.length];
        return historyRow((nextMatchId += 1), rank === undefined ? 80 : rank);
      });
    },
    fetchMatchRaw: async (matchId: number) => {
      if (
        options.stopAfterMatches !== undefined &&
        matchCalls.length >= options.stopAfterMatches
      ) {
        throw new MaxCallsReachedError(1);
      }
      matchCalls.push(matchId);
      return matchPayload(matchId);
    },
  } as unknown as DotaClient & LeaderboardSource;

  return {
    deps: {
      dotaClient,
      cache: createMemoryVendorCache(),
      corpus: createMemoryCorpusStore(),
      log: (message) => logs.push(message),
      warn: (message) => logs.push(message),
    },
    matchCalls,
    divisionsRead,
    historyCalls,
    logs,
  };
}

describe("ingestHighMmrCohort — cohort 'high-mmr' (SPEC-0004)", () => {
  it("collects ladder players' matches and labels them high-mmr", async () => {
    const fakes = makeFakes();
    const summary = await ingestHighMmrCohort(fakes.deps, { count: 4 });

    expect(summary.fetched).toBe(4);
    expect(fakes.divisionsRead[0]).toBe("EUROPE");
    const store = fakes.deps.corpus as ReturnType<
      typeof createMemoryCorpusStore
    >;
    expect((await store.stats()).map((row) => row.cohort)).toEqual([
      HIGH_MMR_COHORT,
    ]);
  });

  it("verifies EVERY match's lobby rank instead of trusting the ladder", async () => {
    // A top-ladder player also queues with lower-calibrated teammates: those
    // lobbies are Divine (75) or unrated (null) and must not enter the etalon.
    const fakes = makeFakes({ ranks: [80, 75, null, 85] });
    const summary = await ingestHighMmrCohort(fakes.deps, { count: 10 });

    // Half of every page qualifies (80 and 85), half is rejected.
    expect(summary.discovered).toBeGreaterThan(0);
    expect(summary.discovered).toBe(summary.fetched);
    expect(fakes.logs.some((line) => line.includes("below Immortal"))).toBe(
      true,
    );
  });

  it("treats an uncalibrated lobby as not-Immortal", async () => {
    const fakes = makeFakes({ ranks: [null] });
    const summary = await ingestHighMmrCohort(fakes.deps, { count: 5 });

    expect(summary.discovered).toBe(0);
    expect(fakes.matchCalls).toEqual([]);
  });

  it("moves to the next region only when it still needs ids", async () => {
    const fakes = makeFakes();
    await ingestHighMmrCohort(fakes.deps, { count: 2 });
    // Two ids come from the first player of the first region.
    expect(fakes.divisionsRead).toEqual(["EUROPE"]);
  });

  it("never re-fetches a cached match but still labels it", async () => {
    const fakes = makeFakes();
    await fakes.deps.cache.putMatch(9_100_000_001, matchPayload(9_100_000_001));

    const summary = await ingestHighMmrCohort(fakes.deps, { count: 3 });
    expect(summary.alreadyCached).toBe(1);
    expect(fakes.matchCalls).not.toContain(9_100_000_001);
  });

  it("stops cleanly at the run's call ceiling", async () => {
    const fakes = makeFakes({ stopAfterMatches: 2 });
    const summary = await ingestHighMmrCohort(fakes.deps, { count: 8 });

    expect(summary.stoppedEarly).toBe("max-calls");
    expect(summary.fetched).toBe(2);
  });

  it("dry run spends nothing", async () => {
    const fakes = makeFakes();
    const summary = await ingestHighMmrCohort(fakes.deps, {
      count: 500,
      dryRun: true,
    });

    expect(fakes.divisionsRead).toEqual([]);
    expect(fakes.matchCalls).toEqual([]);
    expect(summary.fetched).toBe(0);
  });
});
