import type { ChosenFocus } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryFocusStore } from "../focuses/focusStore";

const STEAM_ID = 111;
const T0 = 1_750_000_000;
const HOUR = 3600;

/** Raw history row as STRATZ returns it (and as cached in jsonb). */
const rawHistoryRow = (
  matchId: number,
  startDateTime: number,
  deaths: number,
) => ({
  id: matchId,
  durationSeconds: 2400,
  startDateTime,
  rank: 54,
  players: [
    {
      heroId: 14,
      isVictory: matchId % 2 === 0,
      position: "POSITION_1",
      kills: 8,
      deaths,
      assists: 10,
      goldPerMinute: 500,
      partyId: null,
    },
  ],
});

/** Deep payload for ONE match — cs@10 sums the first ten per-minute values. */
const rawDeepMatch = (matchId: number, startDateTime: number) => ({
  id: matchId,
  didRadiantWin: false,
  durationSeconds: 2400,
  startDateTime,
  lobbyType: "RANKED",
  rank: 54,
  players: [
    {
      steamAccountId: STEAM_ID,
      heroId: 14,
      isRadiant: true,
      isVictory: false,
      position: "POSITION_1",
      kills: 8,
      deaths: 4,
      assists: 10,
      goldPerMinute: 500,
      experiencePerMinute: 480,
      numLastHits: 180,
      numDenies: 5,
      stats: {
        lastHitsPerMinute: [2, 3, 3, 4, 3, 4, 4, 3, 3, 3],
        deathEvents: [{ time: 300 }],
      },
    },
    {
      steamAccountId: 1002,
      heroId: 20,
      isRadiant: true,
      isVictory: false,
      position: "POSITION_2",
      kills: 4,
      deaths: 6,
      assists: 8,
      goldPerMinute: 400,
      experiencePerMinute: 450,
      numLastHits: 120,
      numDenies: 3,
    },
  ],
});

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

/**
 * Every vendor method throws: the metrics table reads the CACHE and nothing
 * else — no history top-up, no deep fetch (SPEC-0071 §C).
 */
function makeApp(now: () => Date = () => new Date()) {
  const client: DotaClient = {
    fetchRecentRankedMatches: vi.fn(async () => {
      throw new Error("the metrics table must not call a vendor");
    }),
    fetchMatchRaw: vi.fn(async () => {
      throw new Error("the metrics table must not fetch a deep payload");
    }),
    fetchHeroBenchmarkRaw: vi.fn(async () => {
      throw new Error("the metrics table must not fetch a benchmark");
    }),
    fetchPlayerMatchHistoryRaw: vi.fn(async () => {
      throw new Error("the metrics table must not top up history");
    }),
  };
  const cache = createMemoryVendorCache();
  const focuses = createMemoryFocusStore(now);
  const app = buildApp({
    sessions,
    focuses,
    deps: { dotaClient: client, cache },
  });
  return { app, client, cache, focuses };
}

const getMetrics = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
  headers?: Record<string, string>,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/metrics`,
    headers: headers ?? (await authHeaders(steamAccountId)),
  });

const goal = (metricId: string): ChosenFocus => ({
  text: `goal ${metricId}`,
  metricId,
  comparator: "<=",
  target: 6,
  chosenAt: "unused — the store stamps its own",
  basis: { games: 15, achievedShare: 0.4 },
});

describe("GET /api/players/:id/metrics", () => {
  it("serves every stored ranked match, newest first, off the cache alone", async () => {
    const { app, client, cache } = makeApp();
    await cache.putPlayerSummaries(STEAM_ID, [
      { matchId: 1001, raw: rawHistoryRow(1001, T0, 3) },
      { matchId: 1002, raw: rawHistoryRow(1002, T0 + 6 * HOUR, 5) },
      { matchId: 1003, raw: rawHistoryRow(1003, T0 + 12 * HOUR, 9) },
    ]);

    const response = await getMetrics(app);
    expect(response.statusCode).toBe(200);
    const { metrics } = response.json();
    expect(metrics.steamAccountId).toBe(STEAM_ID);
    expect(metrics.rows.map((r: { matchId: number }) => r.matchId)).toEqual([
      1003, 1002, 1001,
    ]);

    const newest = metrics.rows[0];
    expect(newest.role).toBe("pos1");
    expect(newest.heroId).toBe(14);
    expect(newest.metrics.deaths).toBe(9);
    expect(newest.metrics.gpm).toBe(500);
    // Summary rows do not carry the deep metrics: the cells are ABSENT, not 0.
    expect("csAtTen" in newest.metrics).toBe(false);
    expect("laningDeaths" in newest.metrics).toBe(false);

    expect(client.fetchPlayerMatchHistoryRaw).not.toHaveBeenCalled();
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("enriches deep metrics ONLY where a payload is already cached", async () => {
    const { app, client, cache } = makeApp();
    await cache.putPlayerSummaries(STEAM_ID, [
      { matchId: 1001, raw: rawHistoryRow(1001, T0, 3) },
      { matchId: 1002, raw: rawHistoryRow(1002, T0 + 6 * HOUR, 5) },
    ]);
    await cache.putMatch(1001, rawDeepMatch(1001, T0));

    const { metrics } = (await getMetrics(app)).json();
    const enriched = metrics.rows.find(
      (r: { matchId: number }) => r.matchId === 1001,
    );
    const summaryOnly = metrics.rows.find(
      (r: { matchId: number }) => r.matchId === 1002,
    );
    // cs@10 = the first ten per-minute last-hit values summed.
    expect(enriched.metrics.csAtTen).toBe(32);
    expect(enriched.metrics.laningDeaths).toBe(1);
    expect("csAtTen" in summaryOnly.metrics).toBe(false);
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("marks each row with the focus that was ACTIVE at match start", async () => {
    let nowMs = 0;
    const { app, cache, focuses } = makeApp(() => new Date(nowMs));
    await cache.putPlayerSummaries(STEAM_ID, [
      { matchId: 1001, raw: rawHistoryRow(1001, T0, 3) },
      { matchId: 1002, raw: rawHistoryRow(1002, T0 + 6 * HOUR, 5) },
      { matchId: 1003, raw: rawHistoryRow(1003, T0 + 12 * HOUR, 9) },
      { matchId: 1004, raw: rawHistoryRow(1004, T0 + 18 * HOUR, 2) },
    ]);
    // Focus A chosen between the 1st and 2nd match; replaced by B between the
    // 3rd and 4th — so the intervals split the history in three.
    nowMs = (T0 + 3 * HOUR) * 1000;
    await focuses.choose(STEAM_ID, goal("deaths"), 1);
    nowMs = (T0 + 15 * HOUR) * 1000;
    await focuses.choose(STEAM_ID, goal("gpm"), 1);

    const { metrics } = (await getMetrics(app)).json();
    const focusOf = (matchId: number) =>
      metrics.rows.find((r: { matchId: number }) => r.matchId === matchId)
        ?.focusActive;
    // Started before any choice — a match already under way when the focus
    // was chosen is NOT marked (the SPEC-0017 §F boundary).
    expect(focusOf(1001)).toBeUndefined();
    expect(focusOf(1002)?.metricId).toBe("deaths");
    expect(focusOf(1003)?.metricId).toBe("deaths");
    expect(focusOf(1004)?.metricId).toBe("gpm");
    // Served as the bare goal: the catalog's bookkeeping stays off the row.
    expect(focusOf(1002)).toEqual({
      text: "goal deaths",
      metricId: "deaths",
      comparator: "<=",
      target: 6,
    });
  });

  it("answers an empty account with empty rows, not an error", async () => {
    const { app } = makeApp();
    const response = await getMetrics(app);
    expect(response.statusCode).toBe(200);
    expect(response.json().metrics.rows).toEqual([]);
  });

  it("requires a session and refuses another account's table", async () => {
    const { app } = makeApp();
    expect(
      (await getMetrics(app, STEAM_ID, { authorization: "" })).statusCode,
    ).toBe(401);
    const response = await app.inject({
      method: "GET",
      url: "/api/players/222/metrics",
      headers: await authHeaders(STEAM_ID),
    });
    expect(response.statusCode).toBe(403);
  });
});
