import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import {
  createMemoryDerivedReplayReader,
  type DerivedReplayReader,
} from "../corpus/derivedReplayReader";

const STEAM_ID = 222;
const MATCH_ID = 8_916_184_791;

/**
 * «Табло» (Phase 7, D-07). Same shape as `damageRoutes.test.ts`: real route
 * through `app.inject`, because that is the only thing that proves
 * `deps.replays` reaches the request (SPEC-0039's own lesson).
 *
 * The players array is written in vendor order (radiant slot 0-4, then dire
 * slot 128-132) — the per-side ordering `matchRecord.ts`'s `sideIndex` pairs
 * against `metadata` sorted ascending by `playerSlot`. This fixture's own
 * order is a choice, not a verified fact about the live vendor — see
 * `sideIndex`'s own doc comment in `packages/core` for why that pairing is
 * an assumption this project cannot independently verify from banked data
 * today.
 */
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
        networth: 15000,
      },
      // Fill radiant to five — «a valid request returns ten rows» (Task 1's
      // own acceptance criterion) needs the full roster, not just the two
      // named players below.
      ...[1, 2, 3, 4].map((heroId) => ({
        steamAccountId: 300 + heroId,
        heroId,
        isRadiant: true,
        isVictory: true,
        position: `POSITION_${heroId}`,
        kills: 0,
        deaths: 0,
        assists: 0,
        goldPerMinute: 0,
        experiencePerMinute: 0,
        numLastHits: 0,
        numDenies: 0,
        networth: 0,
      })),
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
        networth: 4000,
      },
      // Fill dire to five, same reason as above.
      ...[32, 33, 34, 35].map((heroId) => ({
        steamAccountId: 400 + heroId,
        heroId,
        isRadiant: false,
        isVictory: false,
        position: `POSITION_${heroId - 30}`,
        kills: 0,
        deaths: 0,
        assists: 0,
        goldPerMinute: 0,
        experiencePerMinute: 0,
        numLastHits: 0,
        numDenies: 0,
        networth: 0,
      })),
    ],
  };
}

/** Ten players (radiant slot 0-4, dire slot 128-132), for the D-05 guard below. */
function tenPlayerRawMatch() {
  const player = (i: number, isRadiant: boolean) => ({
    steamAccountId: 1000 + i,
    heroId: i + 1,
    isRadiant,
    isVictory: isRadiant,
    position: `POSITION_${(i % 5) + 1}`,
    kills: i,
    deaths: i,
    assists: i,
    goldPerMinute: 400 + i * 10,
    experiencePerMinute: 450 + i * 10,
    numLastHits: 100 + i,
    numDenies: i,
    networth: 10000 + i * 100,
  });
  return {
    id: MATCH_ID,
    didRadiantWin: true,
    durationSeconds: 2300,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    rank: 54,
    players: [
      ...Array.from({ length: 5 }, (_, i) => player(i, true)),
      ...Array.from({ length: 5 }, (_, i) => player(5 + i, false)),
    ],
  };
}

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

/** Every vendor path throws: 0-vendor-calls is load-bearing on this route too. */
function vendorlessClient(): DotaClient {
  const forbidden = (name: string) => async () => {
    throw new Error(`the record view must never call ${name}`);
  };
  return {
    fetchRecentRankedMatches: forbidden("fetchRecentRankedMatches"),
    fetchMatchRaw: forbidden("fetchMatchRaw"),
    fetchHeroBenchmarkRaw: forbidden("fetchHeroBenchmarkRaw"),
    fetchPlayerMatchHistoryRaw: forbidden("fetchPlayerMatchHistoryRaw"),
  } as unknown as DotaClient;
}

function makeApp(seed: { cachedMatch?: boolean; derived?: unknown } = {}) {
  const cache = createMemoryVendorCache();
  const replays = createMemoryDerivedReplayReader();
  const app = buildApp({
    sessions,
    replays,
    deps: { dotaClient: vendorlessClient(), cache },
  });
  const ready = (async () => {
    if (seed.cachedMatch === true) await cache.putMatch(MATCH_ID, rawMatch());
    if (seed.derived !== undefined) replays.rows.set(MATCH_ID, seed.derived);
  })();
  return { app, ready };
}

const getRecord = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/record`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/record", () => {
  it("serves every player of the match, with hero names", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await getRecord(app);

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.coverage).toBe("no-parse");
    // Task 1's own acceptance criterion: a valid request returns ten rows.
    expect(body.rows).toHaveLength(10);
    expect(body.rows[0]).toMatchObject({
      heroId: 8,
      heroName: "Juggernaut",
      isRadiant: true,
      steamAccountId: STEAM_ID,
      networth: 15000,
    });
    // Fillers (`rawMatch`'s own comment) sit between the two named players.
    expect(body.rows[5]).toMatchObject({
      heroId: 31,
      heroName: "Lich",
      isRadiant: false,
      networth: 4000,
    });
  });

  it("answers no-match when the match was never cached", async () => {
    const { app, ready } = makeApp();
    await ready;

    const body = (await getRecord(app)).json();

    expect(body.coverage).toBe("no-match");
    expect(body.rows).toEqual([]);
  });

  it(
    "requests exactly the four named streams from the reader — never the composed payload " +
      "(07-05 Task 3 widens this for the economy tab's markers, plus goldLostSteps since the " +
      "founder's own ruling retired that pin, 07-01 Task 3, 2026-09-04)",
    async () => {
      const cache = createMemoryVendorCache();
      await cache.putMatch(MATCH_ID, rawMatch());
      const requestedKeys: string[][] = [];
      const replays: DerivedReplayReader = {
        getDerived: async () => {
          throw new Error(
            "must not call getDerived — that composes every stream and is the OOM path this plan avoids",
          );
        },
        getStreams: async (_matchId, keys) => {
          requestedKeys.push([...keys]);
          return { positions: [], matchMetadataPlayers: [] };
        },
      };
      const app = buildApp({
        sessions,
        replays,
        deps: { dotaClient: vendorlessClient(), cache },
      });

      const response = await getRecord(app);

      expect(response.statusCode).toBe(200);
      expect(requestedKeys).toEqual([
        [
          "matchMetadataPlayers",
          "heroDeaths",
          "itemPurchases",
          "goldLostSteps",
        ],
      ]);
    },
  );

  it("attaches minuteIndex to every death and purchase marker, bucketed by toMinuteIndex — never a raw second for the browser to divide", async () => {
    const cache = createMemoryVendorCache();
    await cache.putMatch(MATCH_ID, tenPlayerRawMatch());
    const replays: DerivedReplayReader = {
      getDerived: async () => {
        throw new Error("must not call getDerived");
      },
      getStreams: async () => ({
        matchMetadataPlayers: [],
        heroDeaths: [
          {
            timeSeconds: 460,
            clockSeconds: 460,
            victimHeroId: 1,
            killerKind: "hero",
            killerTeam: 3,
            killerUnit: "npc_dota_hero_lich",
          },
        ],
        itemPurchases: [
          {
            timeSeconds: 460,
            clockSeconds: 460,
            item: "item_blink",
            buyerHeroId: 1,
          },
        ],
        goldLostSteps: [
          {
            slot: 0,
            heroId: 1,
            timeSeconds: 460,
            clockSeconds: 460,
            from: 2000,
            to: 3200,
          },
        ],
      }),
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await getRecord(app, STEAM_ID);
    const body = response.json();

    expect(body.deaths).toEqual([
      { heroId: 1, clockSeconds: 460, minuteIndex: 7, goldLost: 1200 },
    ]);
    expect(body.purchases).toEqual([
      { heroId: 1, clockSeconds: 460, minuteIndex: 7, item: "item_blink" },
    ]);
  });

  it("renders no death without a paired step as goldLost: 0 or a comparison — absence stays absence", async () => {
    const cache = createMemoryVendorCache();
    await cache.putMatch(MATCH_ID, tenPlayerRawMatch());
    const replays: DerivedReplayReader = {
      getDerived: async () => {
        throw new Error("must not call getDerived");
      },
      getStreams: async () => ({
        matchMetadataPlayers: [],
        heroDeaths: [
          {
            timeSeconds: 100,
            clockSeconds: 100,
            victimHeroId: 1,
            killerKind: "hero",
            killerTeam: 3,
            killerUnit: "npc_dota_hero_lich",
          },
        ],
        itemPurchases: [],
        goldLostSteps: [],
      }),
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await getRecord(app, STEAM_ID);
    const body = response.json();

    expect(body.deaths).toHaveLength(1);
    expect(body.deaths[0]).not.toHaveProperty("goldLost");
    expect(response.payload).not.toContain("average");
    expect(response.payload).not.toContain("comparison");
  });

  it(
    "attaches an itemisation timeline of ten rows with empty purchases when itemPurchases is absent, axis spanning the match duration " +
      "(07-07 Task 2, D-09)",
    async () => {
      const cache = createMemoryVendorCache();
      await cache.putMatch(MATCH_ID, tenPlayerRawMatch());
      const replays: DerivedReplayReader = {
        getDerived: async () => {
          throw new Error("must not call getDerived");
        },
        getStreams: async () => ({ matchMetadataPlayers: [] }),
      };
      const app = buildApp({
        sessions,
        replays,
        deps: { dotaClient: vendorlessClient(), cache },
      });

      const body = (await getRecord(app, STEAM_ID)).json();

      expect(body.itemisation.rows).toHaveLength(10);
      for (const row of body.itemisation.rows) {
        expect(row.purchases).toEqual([]);
      }
      expect(body.itemisation.axis).toEqual({
        fromSeconds: 0,
        toSeconds: 2300,
      });
    },
  );

  it(
    "carries a display name alongside Valve's own item key on every purchase " +
      "(07-07 Task 2) — attached at the service edge, never in core's own output",
    async () => {
      const cache = createMemoryVendorCache();
      await cache.putMatch(MATCH_ID, tenPlayerRawMatch());
      const replays: DerivedReplayReader = {
        getDerived: async () => {
          throw new Error("must not call getDerived");
        },
        getStreams: async () => ({
          matchMetadataPlayers: [],
          itemPurchases: [
            {
              timeSeconds: 460,
              clockSeconds: 460,
              item: "item_blink",
              buyerHeroId: 1,
            },
          ],
        }),
      };
      const app = buildApp({
        sessions,
        replays,
        deps: { dotaClient: vendorlessClient(), cache },
      });

      const body = (await getRecord(app, STEAM_ID)).json();

      const row = body.itemisation.rows.find(
        (r: { heroId: number }) => r.heroId === 1,
      );
      expect(row.purchases).toEqual([
        { item: "item_blink", itemName: "Blink Dagger", clockSeconds: 460 },
      ]);
    },
  );

  it("refuses another player's account", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/record`,
      headers: await authHeaders(777),
    });

    expect(response.statusCode).toBe(403);
  });

  it("refuses an unauthenticated request", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/record`,
    });

    expect(response.statusCode).toBe(401);
  });

  it("rejects a non-numeric matchId with 400", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/abc/record`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
  });

  it(
    "D-05 guard: the floor survives a missing replay stream — coverage " +
      "no-parse still carries all ten rows, each with kills/goldPerMinute/lastHits",
    async () => {
      // D-05: Dota Plus parity is a FLOOR, never cut by a stream's fill rate.
      // This is the assertion that fails if `buildMatchRecord` is ever
      // "simplified" to `none("no-parse")` with an empty row list, which
      // would delete the parity floor on every match whose replay was never
      // parsed — the exact failure D-05 exists to prevent (Phase 7,
      // 07-CONTEXT.md D-05). `getStreams` returning `undefined` here (no
      // `seed.derived`) is the real "never parsed" state, not a stub.
      const cache = createMemoryVendorCache();
      await cache.putMatch(MATCH_ID, tenPlayerRawMatch());
      const replays = createMemoryDerivedReplayReader();
      const app = buildApp({
        sessions,
        replays,
        deps: { dotaClient: vendorlessClient(), cache },
      });

      const response = await getRecord(app, STEAM_ID);
      const body = response.json();

      expect(body.coverage).toBe("no-parse");
      expect(body.rows).toHaveLength(10);
      for (const row of body.rows) {
        expect(row).toHaveProperty("kills");
        expect(row).toHaveProperty("goldPerMinute");
        expect(row).toHaveProperty("lastHits");
      }
    },
  );

  it(
    "D-17 fence: the player's own historical averages never reach the " +
      "response — an object-spread leak would slip past a source-substring " +
      "check, which is what this catches",
    async () => {
      const cache = createMemoryVendorCache();
      await cache.putMatch(MATCH_ID, tenPlayerRawMatch());
      const replays: DerivedReplayReader = {
        getDerived: async () => {
          throw new Error("must not call getDerived");
        },
        getStreams: async () => ({
          matchMetadataPlayers: [
            {
              matchId: MATCH_ID,
              teamNumber: 2,
              playerSlot: 0,
              avgGpmX16: 640,
            },
          ],
        }),
      };
      const app = buildApp({
        sessions,
        replays,
        deps: { dotaClient: vendorlessClient(), cache },
      });

      const response = await getRecord(app, STEAM_ID);

      expect(response.statusCode).toBe(200);
      expect(response.payload).not.toContain("640");
      expect(response.payload).not.toContain("avgGpm");
    },
  );
});
