import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { createMemoryEventStore } from "../events/eventStore";

const STEAM_ID = 111;
const MATCH_ID = 8_900_000_002;

/** Viewer with three deaths; a teammate so team-wide anchors always exist. */
function rawMatch(viewerDeathEvents = true) {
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
        deaths: viewerDeathEvents ? 3 : 0,
        assists: 3,
        goldPerMinute: 250,
        experiencePerMinute: 300,
        numLastHits: 20,
        numDenies: 2,
        stats: {
          deathEvents: viewerDeathEvents
            ? [
                { time: 200, attacker: 9 },
                { time: 434, attacker: null },
                { time: 1200, attacker: 9 },
              ]
            : [],
        },
      },
      {
        steamAccountId: 2000,
        heroId: 2,
        isRadiant: true,
        isVictory: false,
        position: "POSITION_1",
        kills: 1,
        deaths: 1,
        assists: 0,
        goldPerMinute: 400,
        experiencePerMinute: 450,
        numLastHits: 100,
        numDenies: 5,
        stats: { deathEvents: [{ time: 600 }] },
      },
    ],
  };
}

/**
 * Ten players; nine carry positions through the whole match, the tenth (an
 * enemy, heroId 10) carries NONE — the missingHeroIds case.
 */
function rawPlayback() {
  return {
    id: MATCH_ID,
    durationSeconds: 2300,
    players: Array.from({ length: 10 }, (_, index) => ({
      steamAccountId:
        index === 0 ? STEAM_ID : index === 1 ? 2000 : (index + 1) * 1000,
      heroId: index === 0 ? 84 : index === 1 ? 2 : index + 1,
      isRadiant: index < 5,
      playbackData: {
        playerUpdatePositionEvents:
          index === 9
            ? []
            : Array.from({ length: 130 }, (_, step) => ({
                time: -60 + step * 10,
                x: 100 + (step % 40),
                y: 120,
              })),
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

function vendorlessClient(): DotaClient {
  const forbidden = (name: string) =>
    vi.fn(async () => {
      throw new Error(`the reconstruction must never call ${name}`);
    });
  return {
    fetchRecentRankedMatches: forbidden("fetchRecentRankedMatches"),
    fetchMatchRaw: forbidden("fetchMatchRaw"),
    fetchHeroBenchmarkRaw: forbidden("fetchHeroBenchmarkRaw"),
    fetchPlayerMatchHistoryRaw: forbidden("fetchPlayerMatchHistoryRaw"),
  } as unknown as DotaClient;
}

function makeApp(
  seed: {
    playbackRow?: boolean;
    cachedMatch?: boolean;
    viewerDeaths?: boolean;
  } = {},
) {
  const cache = createMemoryVendorCache();
  const playback = createMemoryPlaybackStore([]);
  const events = createMemoryEventStore();
  const client = vendorlessClient();
  const app = buildApp({
    sessions,
    playback,
    events,
    deps: { dotaClient: client, cache },
  });
  const ready = (async () => {
    if (seed.playbackRow === true)
      await playback.putPlayback(MATCH_ID, rawPlayback());
    if (seed.cachedMatch === true)
      await cache.putMatch(MATCH_ID, rawMatch(seed.viewerDeaths !== false));
  })();
  return { app, client, events, ready };
}

const getReconstruction = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/reconstruction`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/reconstruction", () => {
  it("serves one reconstruction per viewer death, keyed by clockSeconds", async () => {
    const { app, client, events, ready } = makeApp({
      playbackRow: true,
      cachedMatch: true,
    });
    await ready;

    const response = await getReconstruction(app);
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.coverage).toBe("ok");
    // The SAME assembly composeReport uses — one episode per viewer death.
    expect(
      body.episodes.map((e: { clockSeconds: number }) => e.clockSeconds),
    ).toEqual([200, 434, 1200]);

    const first = body.episodes[0];
    expect(first.windowStartSeconds).toBe(170);
    expect(first.windowEndSeconds).toBe(205);
    expect(first.victimHeroId).toBe(84);
    // Nine tracked, the streamless tenth stated — never silently absent.
    expect(first.tracks).toHaveLength(9);
    expect(first.missingHeroIds).toEqual([10]);
    expect(
      first.tracks.find((t: { isSelf: boolean }) => t.isSelf)?.heroId,
    ).toBe(84);
    expect(first.marks.map((m: { kind: string }) => m.kind)).toContain("death");

    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
    const recorded = await events.all();
    expect(
      recorded.filter((e) => e.type === "reconstruction_viewed"),
    ).toHaveLength(1);
  });

  it("answers ok with an empty list when the viewer never died", async () => {
    const { app, events, ready } = makeApp({
      playbackRow: true,
      cachedMatch: true,
      viewerDeaths: false,
    });
    await ready;

    const body = (await getReconstruction(app)).json();
    expect(body).toEqual({ coverage: "ok", episodes: [] });
    // Coverage is «ok», so the view IS recorded — the contract is «on ok,
    // and only then», not «only when episodes exist».
    const recorded = await events.all();
    expect(
      recorded.filter((e) => e.type === "reconstruction_viewed"),
    ).toHaveLength(1);
  });

  it("answers no-positions when neither position source has the match", async () => {
    const { app, client, ready } = makeApp({ cachedMatch: true });
    await ready;
    const body = (await getReconstruction(app)).json();
    expect(body).toEqual({ coverage: "no-positions", episodes: [] });
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("answers no-match when no report ever cached the match", async () => {
    const { app, ready } = makeApp({ playbackRow: true });
    await ready;
    const body = (await getReconstruction(app)).json();
    expect(body).toEqual({ coverage: "no-match", episodes: [] });
  });

  it("requires a session and rejects another account's token", async () => {
    const { app, ready } = makeApp({ playbackRow: true, cachedMatch: true });
    await ready;

    const anonymous = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/reconstruction`,
    });
    expect(anonymous.statusCode).toBe(401);

    const stranger = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/reconstruction`,
      headers: await authHeaders(999),
    });
    expect(stranger.statusCode).toBe(403);
  });
});
