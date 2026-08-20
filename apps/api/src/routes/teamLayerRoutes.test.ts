import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";

const STEAM_ID = 222;
const MATCH_ID = 8_916_184_791;

/** SPEC-0075 Phase 2: the team layer on the owner's match page — cache-only. */

function rawMatch() {
  return {
    id: MATCH_ID,
    didRadiantWin: true,
    durationSeconds: 2300,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    rank: 54,
    players: [
      {
        steamAccountId: STEAM_ID,
        heroId: 8,
        isRadiant: true,
        isVictory: true,
        position: "POSITION_1",
        kills: 5,
        deaths: 2,
        assists: 3,
        goldPerMinute: 500,
        experiencePerMinute: 600,
        numLastHits: 200,
        numDenies: 10,
      },
      {
        steamAccountId: 999,
        heroId: 31,
        isRadiant: false,
        isVictory: false,
        position: "POSITION_5",
        kills: 1,
        deaths: 5,
        assists: 4,
        goldPerMinute: 250,
        experiencePerMinute: 300,
        numLastHits: 30,
        numDenies: 1,
      },
    ],
  };
}

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

/** Every vendor path throws: the team layer reads the cache, nothing else. */
function vendorlessClient(): DotaClient {
  const forbidden = (name: string) =>
    vi.fn(async () => {
      throw new Error(`the team layer must never call ${name}`);
    });
  return {
    fetchRecentRankedMatches: forbidden("fetchRecentRankedMatches"),
    fetchMatchRaw: forbidden("fetchMatchRaw"),
    fetchHeroBenchmarkRaw: forbidden("fetchHeroBenchmarkRaw"),
    fetchPlayerMatchHistoryRaw: forbidden("fetchPlayerMatchHistoryRaw"),
  } as unknown as DotaClient;
}

function makeApp(seed: { cachedMatch?: boolean } = {}) {
  const cache = createMemoryVendorCache();
  const app = buildApp({
    sessions,
    deps: { dotaClient: vendorlessClient(), cache },
  });
  const ready = (async () => {
    if (seed.cachedMatch === true) await cache.putMatch(MATCH_ID, rawMatch());
  })();
  return { app, ready };
}

const url = (steamAccountId: number = STEAM_ID) =>
  `/api/players/${steamAccountId}/matches/${MATCH_ID}/team-layer`;

describe("GET /api/players/:id/matches/:matchId/team-layer", () => {
  it("requires a session and the OWN account", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const unauthed = await app.inject({ method: "GET", url: url() });
    expect(unauthed.statusCode).toBe(401);

    const other = await app.inject({
      method: "GET",
      url: url(999),
      headers: await authHeaders(STEAM_ID),
    });
    expect(other.statusCode).toBe(403);
  });

  it("serves the viewer-neutral all-ten layer off the cache alone", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: url(),
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.coverage).toBe("ok");
    expect(body.teamLayer.radiantKills).toBe(5);
    expect(body.teamLayer.direKills).toBe(1);
    expect(body.teamLayer.lineup).toHaveLength(2);
    // The layer stays viewer-neutral; the DOOR names the asker's side so the
    // owner's page can sign fight outcomes (SPEC-0077).
    expect(body.viewerIsRadiant).toBe(true);
  });

  it("answers coverage no-match for an uncached match — never a fetch", async () => {
    const { app, ready } = makeApp();
    await ready;

    const response = await app.inject({
      method: "GET",
      url: url(),
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ coverage: "no-match" });
  });
});
