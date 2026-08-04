import { DotaClientError, type DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it } from "vitest";

import { BudgetExhaustedError } from "../budget/callBudget";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryCorpusStore } from "./corpusStore";
import {
  accountCohort,
  ingestAccountCohort,
  type CorpusIngestDeps,
} from "./ingest";
import { MaxCallsReachedError } from "./meteredFetch";

const STEAM_ID = 1_088_267_496;
const PAGE_SIZE = 100;

/** A history row and a match payload the real zod schemas accept. */
const historyRow = (matchId: number): unknown => ({
  id: matchId,
  durationSeconds: 2400,
  startDateTime: 1_700_000_000 + matchId,
  rank: 54,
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
  startDateTime: 1_700_000_000 + matchId,
  lobbyType: "RANKED",
  rank: 54,
  players: [
    {
      steamAccountId: STEAM_ID,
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

interface FakeClient extends DotaClient {
  calls: string[];
  /** True if any two vendor calls were ever in flight at the same time. */
  overlapped: boolean;
}

interface FakeOptions {
  matchIds?: number[];
  /** Throw this instead of returning the payload for these match ids. */
  failing?: Map<number, Error>;
  /** Throw once this many match payloads have been served. */
  stopAfterMatches?: number;
  stopWith?: Error;
  /** Payload for these ids drifts from the schema — must be skipped, not stored. */
  invalid?: Set<number>;
}

function createFakeClient(options: FakeOptions = {}): FakeClient {
  const matchIds = options.matchIds ?? [];
  let inFlight = 0;
  let served = 0;

  /**
   * Real async work between entry and exit — without it the "no overlap" check
   * would pass by construction and prove nothing.
   */
  const inFlightCall = async <T>(label: string, body: () => T): Promise<T> => {
    client.calls.push(label);
    inFlight += 1;
    if (inFlight > 1) client.overlapped = true;
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      return body();
    } finally {
      inFlight -= 1;
    }
  };

  const client: FakeClient = {
    calls: [],
    overlapped: false,

    fetchPlayerMatchHistoryRaw: (_steamAccountId, page) =>
      inFlightCall(`history:${page.skip}`, () =>
        matchIds
          .slice(page.skip, page.skip + page.take)
          .map((matchId) => historyRow(matchId)),
      ),

    fetchMatchRaw: (matchId) =>
      inFlightCall(`match:${matchId}`, () => {
        const failure = options.failing?.get(matchId);
        if (failure !== undefined) throw failure;
        if (
          options.stopAfterMatches !== undefined &&
          served >= options.stopAfterMatches
        ) {
          throw options.stopWith ?? new MaxCallsReachedError(served);
        }
        served += 1;
        return options.invalid?.has(matchId) === true
          ? { id: matchId } // no players/didRadiantWin — the schema rejects it
          : matchPayload(matchId);
      }),

    fetchRecentRankedMatches: () => Promise.reject(new Error("not used")),
    fetchHeroBenchmarkRaw: () => Promise.reject(new Error("not used")),
  };
  return client;
}

function createDeps(client: DotaClient): CorpusIngestDeps & {
  logs: string[];
} {
  const logs: string[] = [];
  return {
    dotaClient: client,
    cache: createMemoryVendorCache(),
    corpus: createMemoryCorpusStore(),
    log: (message) => logs.push(message),
    logs,
  };
}

const matchCalls = (client: FakeClient): string[] =>
  client.calls.filter((call) => call.startsWith("match:"));

describe("ingestAccountCohort", () => {
  it("fetches, validates and labels every uncached match — sequentially", async () => {
    const client = createFakeClient({ matchIds: [3, 2, 1] });
    const deps = createDeps(client);

    const summary = await ingestAccountCohort(deps, {
      steamAccountId: STEAM_ID,
    });

    expect(summary).toMatchObject({
      cohort: accountCohort(STEAM_ID),
      discovered: 3,
      alreadyCached: 0,
      fetched: 3,
      skipped: 0,
    });
    expect(summary.stoppedEarly).toBeUndefined();
    expect(client.overlapped).toBe(false);

    // Every stored match carries a label — the corpus never holds an unlabelled
    // payload (SPEC-0004 provenance).
    expect(await deps.cache.hasMatches([1, 2, 3])).toEqual(new Set([1, 2, 3]));
    expect(await deps.corpus.stats()).toEqual([
      {
        cohort: accountCohort(STEAM_ID),
        matches: 3,
        lastAddedAt: expect.any(Number) as number,
      },
    ]);
  });

  it("re-running a fully cached ingest performs 0 vendor MATCH calls", async () => {
    const client = createFakeClient({ matchIds: [3, 2, 1] });
    const deps = createDeps(client);
    await ingestAccountCohort(deps, { steamAccountId: STEAM_ID });

    const before = client.calls.length;
    const summary = await ingestAccountCohort(deps, {
      steamAccountId: STEAM_ID,
    });

    expect(summary).toMatchObject({ alreadyCached: 3, fetched: 0, skipped: 0 });
    // Only the history page is re-read (new games can exist); no payload is
    // ever re-fetched — matches are immutable (ADR-0006).
    expect(matchCalls(client)).toHaveLength(3);
    expect(client.calls.slice(before)).toEqual(["history:0"]);
  });

  it("re-running stops at the first fully cached page instead of walking the whole history", async () => {
    // SPEC-0038 Stage B0: this loop used to walk every page on every run —
    // 17 for the founder's 1606-match history — re-fetching summaries already
    // in the cache. Measured cost: +23% weekly, +161% daily, which moved
    // MAX_ENTITLED from 70 to 57 or 27. The mutation check for the fix: drop
    // the fully-cached break in `ingestFullHistory` and this test goes red.
    const matchIds = Array.from({ length: 250 }, (_, index) => 1000 - index);
    const client = createFakeClient({ matchIds });
    const deps = createDeps(client);

    await ingestAccountCohort(deps, { steamAccountId: STEAM_ID });
    const firstRunPages = client.calls.filter((call) =>
      call.startsWith("history:"),
    );
    expect(firstRunPages).toEqual(["history:0", "history:100", "history:200"]);

    const before = client.calls.length;
    const summary = await ingestAccountCohort(deps, {
      steamAccountId: STEAM_ID,
    });

    // One page proves there is nothing newer; the rest of the walk bought
    // nothing but vendor calls.
    expect(client.calls.slice(before)).toEqual(["history:0"]);
    // And the return value still covers the WHOLE history, so payload backfill
    // keeps working — that was the one real thing the re-paging bought, and it
    // now costs a DB read instead of two extra vendor calls.
    expect(summary.alreadyCached).toBe(250);
  });

  it("does NOT heal a hole left by a run that died mid-history — that is what full is for", async () => {
    // A KNOWN GAP, pinned rather than hidden. A run that died after page 0
    // leaves exactly the newest page cached, which at page 0 is
    // indistinguishable from a complete history — so the fast path stops and
    // the hole underneath survives. The old brute-force walk healed this by
    // accident, at 17 vendor calls per run forever; the repair is now an
    // explicit operator action rather than a permanent background sweep.
    const matchIds = Array.from({ length: 250 }, (_, index) => 1000 - index);
    const interrupted = createDeps(createFakeClient({ matchIds }));
    await interrupted.cache.putPlayerSummaries(
      STEAM_ID,
      matchIds.slice(0, 100).map((matchId) => ({
        matchId,
        raw: historyRow(matchId),
      })),
    );

    const client = createFakeClient({ matchIds });
    await ingestAccountCohort(
      { ...interrupted, dotaClient: client },
      { steamAccountId: STEAM_ID },
    );
    expect(client.calls.filter((call) => call.startsWith("history:"))).toEqual([
      "history:0",
    ]);

    // The repair path fills it.
    const repair = createFakeClient({ matchIds });
    await ingestAccountCohort(
      { ...interrupted, dotaClient: repair },
      { steamAccountId: STEAM_ID, full: true },
    );
    expect(repair.calls.filter((call) => call.startsWith("history:"))).toEqual([
      "history:0",
      "history:100",
      "history:200",
    ]);
  });

  it("costs at most N + ceil(N/100) calls for N uncached matches", async () => {
    const matchIds = Array.from({ length: 120 }, (_, index) => 1000 - index);
    const client = createFakeClient({ matchIds });
    const deps = createDeps(client);

    const summary = await ingestAccountCohort(deps, {
      steamAccountId: STEAM_ID,
    });

    expect(summary.fetched).toBe(120);
    // 120 payloads + 2 history pages (100 + 20). No discovery overhead beyond
    // the paging: the ids come from the history itself.
    const pages = Math.ceil(matchIds.length / PAGE_SIZE);
    expect(client.calls).toHaveLength(matchIds.length + pages);
  });

  it("skips a payload that fails validation instead of storing it", async () => {
    const client = createFakeClient({
      matchIds: [3, 2, 1],
      invalid: new Set([2]),
    });
    const deps = createDeps(client);

    const summary = await ingestAccountCohort(deps, {
      steamAccountId: STEAM_ID,
    });

    expect(summary).toMatchObject({ fetched: 2, skipped: 1 });
    expect(await deps.cache.getMatch(2)).toBeUndefined();
    expect((await deps.corpus.stats())[0]?.matches).toBe(2);
  });

  it("skips a match the vendor refuses and keeps going", async () => {
    const client = createFakeClient({
      matchIds: [3, 2, 1],
      failing: new Map([
        [2, new DotaClientError("NOT_FOUND", "no such match")],
      ]),
    });
    const deps = createDeps(client);

    const summary = await ingestAccountCohort(deps, {
      steamAccountId: STEAM_ID,
    });

    expect(summary).toMatchObject({ fetched: 2, skipped: 1 });
    expect(await deps.cache.hasMatches([1, 3])).toEqual(new Set([1, 3]));
  });

  it.each([
    ["max-calls", new MaxCallsReachedError(2)],
    ["budget", new BudgetExhaustedError("stratz", 8000)],
  ] as const)(
    "stops cleanly on %s, keeps what it stored, and resumes on the next run",
    async (reason, error) => {
      const client = createFakeClient({
        matchIds: [3, 2, 1],
        stopAfterMatches: 2,
        stopWith: error,
      });
      const deps = createDeps(client);

      const stopped = await ingestAccountCohort(deps, {
        steamAccountId: STEAM_ID,
      });

      expect(stopped.stoppedEarly).toBe(reason);
      expect(stopped.fetched).toBe(2);
      expect(await deps.cache.hasMatches([3, 2])).toEqual(new Set([3, 2]));
      expect(await deps.cache.getMatch(1)).toBeUndefined();

      // The resume run re-fetches nothing and finishes the leftover.
      const resumed = await ingestAccountCohort(
        { ...deps, dotaClient: createFakeClient({ matchIds: [3, 2, 1] }) },
        { steamAccountId: STEAM_ID },
      );
      expect(resumed).toMatchObject({ alreadyCached: 2, fetched: 1 });
      expect((await deps.corpus.stats())[0]?.matches).toBe(3);
    },
  );

  it("labels everything already cached even when the run stops at its ceiling", async () => {
    // Two matches land in the cache first (as a report would leave them).
    const seed = createDeps(createFakeClient({ matchIds: [3, 2, 1] }));
    await seed.cache.putMatch(1, matchPayload(1));
    await seed.cache.putMatch(2, matchPayload(2));

    // The run then dies on its very first fetch — the uncached match 3.
    const client = createFakeClient({
      matchIds: [3, 2, 1],
      stopAfterMatches: 0,
      stopWith: new MaxCallsReachedError(1),
    });
    const summary = await ingestAccountCohort(
      { ...seed, dotaClient: client },
      { steamAccountId: STEAM_ID },
    );

    expect(summary.stoppedEarly).toBe("max-calls");
    expect(summary.fetched).toBe(0);
    // Provenance is a DB row, not a vendor call — a stopped run still leaves no
    // cached match unlabelled.
    expect((await seed.corpus.stats())[0]?.matches).toBe(2);
  });

  it("a real error is not swallowed as a clean stop", async () => {
    const client = createFakeClient({
      matchIds: [1],
      failing: new Map([[1, new TypeError("db exploded")]]),
    });

    await expect(
      ingestAccountCohort(createDeps(client), { steamAccountId: STEAM_ID }),
    ).rejects.toThrow("db exploded");
  });

  it("--dry-run makes 0 vendor calls and reports the plan from the cache", async () => {
    const client = createFakeClient({ matchIds: [3, 2, 1] });
    const deps = createDeps(client);
    await ingestAccountCohort(deps, { steamAccountId: STEAM_ID });

    const fresh = createFakeClient({ matchIds: [3, 2, 1] });
    const summary = await ingestAccountCohort(
      { ...deps, dotaClient: fresh },
      { steamAccountId: STEAM_ID, dryRun: true },
    );

    expect(fresh.calls).toEqual([]);
    expect(summary).toMatchObject({
      discovered: 3,
      alreadyCached: 3,
      fetched: 0,
    });
    expect(deps.logs.some((line) => line.includes("dry run"))).toBe(true);
  });
});
