import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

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
 * Phase 7, 07-06. On `healingRoutes.test.ts`'s exact shape — these tests
 * drive the real route through `app.inject`, proving `deps.replays` reaches
 * a live request rather than staying wired only in the offline harness.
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

function addWindow(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    event: "add",
    modifier: "modifier_lich_frost_armor",
    bearerUnit: "npc_dota_hero_juggernaut",
    sourceUnit: "npc_dota_hero_lich",
    bearerHeroId: 8,
    sourceHeroId: 31,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 500,
    stackCount: 0,
    modifierAbility: "lich_frost_armor",
    ...over,
  };
}

function removeWindow(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 610,
    clockSeconds: 610,
    event: "remove",
    modifier: "modifier_lich_frost_armor",
    bearerUnit: "npc_dota_hero_juggernaut",
    sourceUnit: "npc_dota_hero_lich",
    bearerHeroId: 8,
    sourceHeroId: 31,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 480,
    stackCount: 0,
    modifierElapsedDuration: 10,
    ...over,
  };
}

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

/** Every vendor path throws: the zero-vendor-calls contract is load-bearing. */
function vendorlessClient(): DotaClient {
  const forbidden = (name: string) =>
    vi.fn(async () => {
      throw new Error(`the mitigation view must never call ${name}`);
    });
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

const getMitigation = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/mitigation`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/mitigation", () => {
  it("serves protection windows for the match, with hero names and no amount field", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], modifiers: [addWindow(), removeWindow()] },
    });
    await ready;

    const response = await getMitigation(app);

    expect(response.statusCode).toBe(200);
    const rawBody = response.body;
    const body = JSON.parse(rawBody);
    expect(body.coverage).toBe("ok");
    expect(body.windows).toHaveLength(1);
    expect(body.windows[0]).toMatchObject({
      heroId: 8,
      heroName: "Juggernaut",
      ability: "lich_frost_armor",
      fromSeconds: 600,
      toSeconds: 610,
    });

    // The no-amount shape must survive serialisation — not `amount: null`,
    // not `amount: 0`, no key at all under any of these names.
    expect(rawBody).not.toContain("amount");
    expect(rawBody).not.toContain("prevented");
    expect(rawBody).not.toContain("mitigated");
  });

  it("keeps «nobody looked» apart from «no mitigation» — the row predates the modifier stream", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], creepDeaths: [] },
    });
    await ready;

    const body = (await getMitigation(app)).json();

    expect(body.coverage).toBe("no-modifier-stream");
    expect(body.windows).toEqual([]);
  });

  it("answers no-parse when the match has no derived row at all", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    expect((await getMitigation(app)).json().coverage).toBe("no-parse");
  });

  it("answers no-match when the match was never cached", async () => {
    const { app, ready } = makeApp({
      derived: { positions: [], modifiers: [addWindow(), removeWindow()] },
    });
    await ready;

    expect((await getMitigation(app)).json().coverage).toBe("no-match");
  });

  it("requests only the modifiers stream from the reader — never the composed payload", async () => {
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
        return { positions: [], modifiers: [addWindow(), removeWindow()] };
      },
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await getMitigation(app);

    expect(response.statusCode).toBe(200);
    expect(response.json().coverage).toBe("ok");
    expect(requestedKeys).toEqual([["modifiers"]]);
  });

  it("refuses another player's account", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], modifiers: [addWindow(), removeWindow()] },
    });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/mitigation`,
      headers: await authHeaders(777),
    });

    expect(response.statusCode).toBe(403);
  });

  it("refuses an unauthenticated request", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/mitigation`,
    });

    expect(response.statusCode).toBe(401);
  });

  it("returns 400 for a non-numeric matchId", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/abc/mitigation`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
  });
});
