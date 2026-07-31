import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";

const STEAM_ID = 111;
const MATCH_ID = 8_900_000_001;

/** Minimal raw match satisfying stratzMatchSchema, with laning deaths. */
function rawMatch() {
  return {
    id: MATCH_ID,
    didRadiantWin: false,
    durationSeconds: 2300,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    rank: 54,
    players: [
      {
        steamAccountId: STEAM_ID,
        heroId: 84, // Ogre Magi
        isRadiant: true,
        isVictory: false,
        position: "POSITION_5",
        kills: 0,
        deaths: 3,
        assists: 3,
        goldPerMinute: 250,
        experiencePerMinute: 300,
        numLastHits: 20,
        numDenies: 2,
        stats: {
          deathEvents: [
            { time: 200, attacker: 9 },
            { time: 434, attacker: null },
            { time: 1200, attacker: 9 },
          ],
        },
      },
    ],
  };
}

/** Ten players with positions that cover every laning frame moment. */
function rawPlayback() {
  return {
    id: MATCH_ID,
    durationSeconds: 2300,
    players: Array.from({ length: 10 }, (_, index) => ({
      steamAccountId: index === 0 ? STEAM_ID : (index + 1) * 1000,
      heroId: index === 0 ? 84 : index + 1,
      isRadiant: index < 5,
      playbackData: {
        playerUpdatePositionEvents: [
          { time: -60, x: 128, y: 128 },
          { time: 150, x: 100, y: 150 },
        ],
        csEvents: [],
        buyBackEvents: [],
        runeEvents: [],
        purchaseEvents: [],
      },
    })),
  };
}

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

/** Every vendor path throws: the route's zero-vendor-calls contract is load-bearing. */
function vendorlessClient(): DotaClient {
  const forbidden = (name: string) =>
    vi.fn(async () => {
      throw new Error(`freeze-frames must never call ${name}`);
    });
  return {
    fetchRecentRankedMatches: forbidden("fetchRecentRankedMatches"),
    fetchMatchRaw: forbidden("fetchMatchRaw"),
    fetchHeroBenchmarkRaw: forbidden("fetchHeroBenchmarkRaw"),
    fetchPlayerMatchHistoryRaw: forbidden("fetchPlayerMatchHistoryRaw"),
  } as unknown as DotaClient;
}

function makeApp(seed: { playbackRow?: boolean; cachedMatch?: boolean } = {}) {
  const cache = createMemoryVendorCache();
  const playback = createMemoryPlaybackStore([]);
  const client = vendorlessClient();
  const app = buildApp({
    sessions,
    playback,
    deps: { dotaClient: client, cache },
  });
  const ready = (async () => {
    if (seed.playbackRow === true)
      await playback.putPlayback(MATCH_ID, rawPlayback());
    if (seed.cachedMatch === true) await cache.putMatch(MATCH_ID, rawMatch());
  })();
  return { app, client, ready };
}

const getFrames = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/freeze-frames`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/freeze-frames", () => {
  it("serves laning frames with hero names on the happy path", async () => {
    const { app, ready } = makeApp({ playbackRow: true, cachedMatch: true });
    await ready;

    const response = await getFrames(app);

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.coverage).toBe("ok");
    // Deaths at 200 and 434 are laning; 1200 is not.
    expect(body.frames).toHaveLength(2);
    const first = body.frames[0];
    expect(first.deathTimeSeconds).toBe(200);
    expect(first.frameTimeSeconds).toBe(195);
    expect(first.victimHeroName).toBe("Ogre Magi");
    expect(first.killerHeroName).toBe("Mirana");
    expect(first.positions).toHaveLength(10);
    expect(first.positions[0].heroName).toBeDefined();
    // The 434 death carried no attacker — never guessed.
    expect(body.frames[1].killerHeroName).toBeUndefined();
  });

  it("answers no-playback without a row — and spends zero vendor calls", async () => {
    const { app, client, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await getFrames(app);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ coverage: "no-playback", frames: [] });
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("answers no-match when playback exists but no report ever cached the match", async () => {
    const { app, client, ready } = makeApp({ playbackRow: true });
    await ready;

    const response = await getFrames(app);

    expect(response.json()).toEqual({ coverage: "no-match", frames: [] });
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("requires a session and rejects another account's token", async () => {
    const { app, ready } = makeApp({ playbackRow: true, cachedMatch: true });
    await ready;

    const anonymous = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/freeze-frames`,
    });
    expect(anonymous.statusCode).toBe(401);

    const stranger = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/freeze-frames`,
      headers: await authHeaders(999),
    });
    expect(stranger.statusCode).toBe(403);
    expect(stranger.json().error.code).toBe("FORBIDDEN");
  });
});
