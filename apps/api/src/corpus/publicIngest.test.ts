import {
  DotaClientError,
  type DotaClient,
  type OpenDotaClient,
  type PublicMatchRow,
} from "@dotacoach/dota-client";
import { describe, expect, it } from "vitest";

import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryCorpusStore } from "./corpusStore";
import { MaxCallsReachedError } from "./meteredFetch";
import {
  ingestPublicCohort,
  PUBLIC_BANDS,
  type PublicIngestDeps,
} from "./publicIngest";

const matchPayload = (matchId: number): unknown => ({
  id: matchId,
  didRadiantWin: true,
  durationSeconds: 2400,
  startDateTime: 1_700_000_000,
  lobbyType: "RANKED",
  rank: 54,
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

const NOW = 1_785_000_000;
/** Newest id the fake feed serves; bands page back from an entry point below it. */
const NEWEST_ID = 8_999_999_999;
/** The shared entry point: newest − INITIAL_ID_BACKOFF (200 000). */
const ENTRY_POINT = NEWEST_ID - 200_000;
/** First id the FIRST band (Herald, minRank 10) discovers, band offset included. */
const FIRST_DISCOVERED_ID = ENTRY_POINT - 1 - 10 * 1_000_000;
/** Old enough to have been parsed by STRATZ (the freshness filter wants >3h). */
const usableRow = (matchId: number, tier: number): PublicMatchRow => ({
  matchId,
  avgRankTier: tier,
  lobbyType: 7,
  gameMode: 22,
  durationSeconds: 2400,
  startTimeSeconds: NOW - 24 * 3600,
});

interface Fakes {
  deps: PublicIngestDeps;
  matchCalls: number[];
  discoveryQueries: { minRank?: number; lessThanMatchId?: number }[];
  logs: string[];
}

function makeFakes(
  options: {
    /** Extra unusable rows mixed into every discovery page. */
    noise?: PublicMatchRow[];
    stopAfterMatches?: number;
    stopWith?: Error;
    failing?: Set<number>;
  } = {},
): Fakes {
  const matchCalls: number[] = [];
  const discoveryQueries: Fakes["discoveryQueries"] = [];
  const logs: string[] = [];

  const openDota: OpenDotaClient = {
    fetchPublicMatches: async (query) => {
      discoveryQueries.push({
        minRank: query.minRank,
        lessThanMatchId: query.lessThanMatchId,
      });
      // Ids descend from the cursor, so a page is a pure function of its
      // query — the entry-point probes don't shift what the bands then see.
      const base = query.lessThanMatchId ?? NEWEST_ID + 1;
      const tier = query.minRank ?? 10;
      // Offset per band so bands never hand back the same ids (the real feed
      // returns disjoint matches per rank window).
      const bandOffset = query.minRank === undefined ? 0 : tier * 1_000_000;
      const rows = Array.from({ length: 10 }, (_, i) =>
        usableRow(base - 1 - i - bandOffset, tier),
      );
      return [...rows, ...(options.noise ?? [])];
    },
  };

  const dotaClient = {
    fetchRecentRankedMatches: async () => [],
    fetchPlayerMatchHistoryRaw: async () => [],
    fetchHeroBenchmarkRaw: async () => ({}),
    fetchMatchRaw: async (matchId: number) => {
      if (
        options.stopAfterMatches !== undefined &&
        matchCalls.length >= options.stopAfterMatches
      ) {
        throw options.stopWith ?? new MaxCallsReachedError(1);
      }
      matchCalls.push(matchId);
      if (options.failing?.has(matchId) === true) {
        throw new DotaClientError("NOT_FOUND", "match not found");
      }
      return matchPayload(matchId);
    },
  } as unknown as DotaClient;

  return {
    deps: {
      dotaClient,
      openDota,
      cache: createMemoryVendorCache(),
      corpus: createMemoryCorpusStore(),
      log: (message) => logs.push(message),
      warn: (message) => logs.push(message),
    },
    matchCalls,
    discoveryQueries,
    logs,
  };
}

describe("ingestPublicCohort — cohort 'public' (SPEC-0004)", () => {
  it("spreads the count across every bracket band", async () => {
    const fakes = makeFakes();
    const summary = await ingestPublicCohort(fakes.deps, {
      count: 8,
      nowSeconds: NOW,
    });

    // 4 bands × 2 each — a one-bracket corpus would bias every tuned threshold.
    expect(summary.fetched).toBe(8);
    // Band-less queries are the shared entry-point probes, not band reads.
    const bands = new Set(
      fakes.discoveryQueries
        .map((q) => q.minRank)
        .filter((rank) => rank !== undefined),
    );
    expect(bands).toEqual(new Set(PUBLIC_BANDS.map((b) => b.minRank)));
  });

  it("labels each match with its bracket pair", async () => {
    const fakes = makeFakes();
    await ingestPublicCohort(fakes.deps, { count: 4, nowSeconds: NOW });

    const store = fakes.deps.corpus as ReturnType<
      typeof createMemoryCorpusStore
    >;
    const cohorts = (await store.stats()).map((row) => row.cohort);
    expect(cohorts).toContain("public:LEGEND_ANCIENT");
    expect(cohorts).toContain("public:CRUSADER_ARCHON");
  });

  it("starts every band at the parsed entry point and pages backwards", async () => {
    const fakes = makeFakes();
    // 30 per band forces several discovery pages (10 usable rows per page).
    await ingestPublicCohort(fakes.deps, { count: 120, nowSeconds: NOW });

    const legendPages = fakes.discoveryQueries.filter((q) => q.minRank === 50);
    expect(legendPages.length).toBeGreaterThan(1);
    // Page 1 already carries the shared entry point — starting at "now" is
    // what made the first live run collect nothing but unparsed matches.
    expect(legendPages[0]?.lessThanMatchId).toBe(ENTRY_POINT);
    expect(legendPages[1]?.lessThanMatchId).toBeLessThan(
      legendPages[0]!.lessThanMatchId!,
    );
  });

  it("discards unranked, Turbo and unfinished rows before spending a STRATZ call", async () => {
    const noise: PublicMatchRow[] = [
      { ...usableRow(1, 50), lobbyType: 0 }, // unranked
      { ...usableRow(2, 50), gameMode: 23 }, // turbo
      { ...usableRow(3, 50), durationSeconds: 0 }, // still running
    ];
    const fakes = makeFakes({ noise });
    await ingestPublicCohort(fakes.deps, { count: 4, nowSeconds: NOW });

    expect(fakes.matchCalls).not.toContain(1);
    expect(fakes.matchCalls).not.toContain(2);
    expect(fakes.matchCalls).not.toContain(3);
    expect(fakes.logs.some((line) => line.includes("discarded"))).toBe(true);
  });

  it("never spends a STRATZ call on a match too fresh to be parsed", async () => {
    // The first live run burned 3 of 20 calls on NOT_FOUND: OpenDota lists a
    // match the moment it ends, STRATZ needs time to parse it.
    const fresh: PublicMatchRow[] = [
      { ...usableRow(777, 50), startTimeSeconds: NOW - 60 },
      { ...usableRow(778, 50), startTimeSeconds: NOW - 2 * 3600 },
    ];
    const fakes = makeFakes({ noise: fresh });
    await ingestPublicCohort(fakes.deps, { count: 4, nowSeconds: NOW });

    expect(fakes.matchCalls).not.toContain(777);
    expect(fakes.matchCalls).not.toContain(778);
    expect(fakes.logs.some((line) => line.includes("younger than 3h"))).toBe(
      true,
    );
  });

  it("never re-fetches a cached match but still labels it", async () => {
    const fakes = makeFakes();
    await fakes.deps.cache.putMatch(
      FIRST_DISCOVERED_ID,
      matchPayload(FIRST_DISCOVERED_ID),
    );
    const before = fakes.matchCalls.length;

    const summary = await ingestPublicCohort(fakes.deps, {
      count: 4,
      nowSeconds: NOW,
    });
    // Ids descend from the entry point, so this is the first one discovered.
    expect(summary.alreadyCached).toBe(1);
    expect(fakes.matchCalls).not.toContain(FIRST_DISCOVERED_ID);
    expect(fakes.matchCalls.length).toBe(before + 3);
  });

  it("skips a refused payload and keeps going", async () => {
    const fakes = makeFakes({ failing: new Set([FIRST_DISCOVERED_ID]) });
    const summary = await ingestPublicCohort(fakes.deps, {
      count: 4,
      nowSeconds: NOW,
    });

    expect(summary.skipped).toBe(1);
    expect(summary.fetched).toBe(3);
  });

  it("stops cleanly at the run's call ceiling", async () => {
    const fakes = makeFakes({ stopAfterMatches: 2 });
    const summary = await ingestPublicCohort(fakes.deps, {
      count: 8,
      nowSeconds: NOW,
    });

    expect(summary.stoppedEarly).toBe("max-calls");
    expect(summary.fetched).toBe(2);
  });

  it("stops cleanly when OpenDota's shared rate limit is hit", async () => {
    // Expected on a free tier, not a bug: whatever was stored stays stored.
    const fakes = makeFakes();
    fakes.deps.openDota = {
      fetchPublicMatches: async () => {
        throw new DotaClientError(
          "RATE_LIMITED",
          "OpenDota rate limit reached",
        );
      },
    };

    const summary = await ingestPublicCohort(fakes.deps, {
      count: 4,
      nowSeconds: NOW,
    });
    expect(summary.stoppedEarly).toBe("rate-limit");
    expect(fakes.logs.some((line) => line.includes("re-run to continue"))).toBe(
      true,
    );
  });

  it("dry run spends nothing", async () => {
    const fakes = makeFakes();
    const summary = await ingestPublicCohort(fakes.deps, {
      count: 100,
      dryRun: true,
      nowSeconds: NOW,
    });

    expect(fakes.matchCalls).toEqual([]);
    expect(fakes.discoveryQueries).toEqual([]);
    expect(summary.fetched).toBe(0);
  });
});

describe("cohort labels never over-promise", () => {
  it("files the top public band as DIVINE, not as an Immortal etalon", async () => {
    // OpenDota clamps at Divine 5, so the top band is Divine — cohort (c)
    // uses the STRATZ ladder instead (highMmrIngest.ts).
    const fakes = makeFakes();
    await ingestPublicCohort(fakes.deps, { count: 4, nowSeconds: NOW });

    const store = fakes.deps.corpus as ReturnType<
      typeof createMemoryCorpusStore
    >;
    const cohorts = (await store.stats()).map((row) => row.cohort);
    expect(cohorts).toContain("public:DIVINE");
    expect(cohorts.some((c) => c.includes("high-mmr"))).toBe(false);
    expect(cohorts.some((c) => c.includes("IMMORTAL"))).toBe(false);
  });
});
