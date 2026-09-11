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
 * Phase 7, 07-06. On `damageRoutes.test.ts`'s exact shape — SPEC-0039's
 * lesson applies here too: these tests drive the real route through
 * `app.inject`, which is the only thing that proves `deps.replays` reaches a
 * live request rather than staying wired only in the offline harness.
 */

const HERO_IDS = [8, 11, 31, 46, 74, 5, 26, 35, 51, 68];

function rawMatch() {
  return {
    id: MATCH_ID,
    didRadiantWin: true,
    durationSeconds: 2300,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    rank: 54,
    players: HERO_IDS.map((heroId, index) => ({
      steamAccountId: index === 0 ? STEAM_ID : 1000 + index,
      heroId,
      isRadiant: index < 5,
      isVictory: index < 5,
      position: `POSITION_${(index % 5) + 1}`,
      kills: 3,
      deaths: 2,
      assists: 4,
      goldPerMinute: 400,
      experiencePerMinute: 450,
      numLastHits: 100,
      numDenies: 5,
    })),
  };
}

function healEvent(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    attackerUnit: "npc_dota_hero_dazzle",
    attackerHeroId: 11,
    attackerTeam: 2,
    targetUnit: "npc_dota_hero_juggernaut",
    targetHeroId: 8,
    targetTeam: 2,
    targetSource: "npc_dota_hero_juggernaut",
    value: 150,
    health: 500,
    lastHits: 50,
    networth: 5000,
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
      throw new Error(`the healing view must never call ${name}`);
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

const getHealing = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
  query = "",
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/healing${query}`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/healing", () => {
  it("serves every player of the match, with hero names", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], heals: [healEvent()] },
    });
    await ready;

    const response = await getHealing(app);

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.coverage).toBe("ok");
    // All ten players, not just the requester — the account gates WHO may
    // ask, not WHAT comes back.
    expect(body.heroes).toHaveLength(10);
    const dazzle = body.heroes.find(
      (hero: { heroId: number }) => hero.heroId === 11,
    );
    expect(dazzle).toMatchObject({ heroId: 11, healingGiven: 150 });
    const jugg = body.heroes.find(
      (hero: { heroId: number }) => hero.heroId === 8,
    );
    expect(jugg).toMatchObject({ heroId: 8, healingReceived: 150 });
    expect(body.events).toBe(1);
  });

  it("keeps «nobody looked» apart from «no healing» — the row predates the heal stream", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], creepDeaths: [] },
    });
    await ready;

    const body = (await getHealing(app)).json();

    expect(body.coverage).toBe("no-healing-stream");
    expect(body.heroes).toEqual([]);
  });

  it("answers no-parse when the match has no derived row at all", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    expect((await getHealing(app)).json().coverage).toBe("no-parse");
  });

  it("answers no-match when the match was never cached", async () => {
    const { app, ready } = makeApp({
      derived: { positions: [], heals: [healEvent()] },
    });
    await ready;

    expect((await getHealing(app)).json().coverage).toBe("no-match");
  });

  it("requests only the heal stream from the reader — never the composed payload", async () => {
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
        return { positions: [], heals: [healEvent()] };
      },
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await getHealing(app);

    expect(response.statusCode).toBe(200);
    expect(response.json().coverage).toBe("ok");
    expect(requestedKeys).toEqual([["heals"]]);
  });

  it("carries the matrix beside the per-hero rows, keyed by inflictor and healer", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        heals: [
          healEvent({ inflictor: "dazzle_shadow_wave" }),
          // No inflictor: regeneration, which is a ROW and not a hole —
          // measured at 100% of the no-inflictor heals that carry a healer.
          healEvent({ value: 7 }),
        ],
      },
    });
    await ready;

    const body = (await getHealing(app)).json();

    expect(body.coverage).toBe("ok");
    expect(body.matrix.population).toBe(2);
    const keys = body.matrix.rows.map(
      (row: { abilityKey: string; sourceHeroId: number }) => [
        row.abilityKey,
        row.sourceHeroId,
      ],
    );
    expect(keys).toEqual([
      ["dazzle_shadow_wave", 11],
      ["PLAIN_HEAL", 11],
    ]);
    // The inner cell key is a STRING on the wire.
    expect(body.matrix.rows[0].cells.ally["8"]).toEqual({
      count: 1,
      magnitude: 150,
    });
  });

  it("narrows the matrix and the per-hero totals together", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        heals: [
          healEvent({ timeSeconds: 100, value: 10 }),
          healEvent({ timeSeconds: 900, value: 200 }),
        ],
      },
    });
    await ready;

    const body = (await getHealing(app, STEAM_ID, "?from=0&to=200")).json();

    // One set of events feeds both halves, so the matrix can never disagree
    // with the totals printed above it.
    expect(body.events).toBe(1);
    expect(body.matrix.population).toBe(1);
    expect(body.matrix.rows[0].totals.ally).toEqual({
      count: 1,
      magnitude: 10,
    });
  });

  it("is the whole match when neither bound is given", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        heals: [
          healEvent({ timeSeconds: 100, value: 10 }),
          healEvent({ timeSeconds: 900, value: 200 }),
        ],
      },
    });
    await ready;

    const body = (await getHealing(app)).json();

    expect(body.events).toBe(2);
    expect(body.matrix.rows[0].totals.ally.magnitude).toBe(210);
  });

  it("refuses a malformed window before it reaches the stream", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], heals: [healEvent()] },
    });
    await ready;

    // The SAME schema the other two routes enforce — one pinned band, one
    // slider, so one definition of what it may send.
    expect(
      (await getHealing(app, STEAM_ID, "?from=500&to=100")).statusCode,
    ).toBe(400);
    expect((await getHealing(app, STEAM_ID, "?from=99999999")).statusCode).toBe(
      400,
    );
  });

  it("refuses another player's account", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], heals: [healEvent()] },
    });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/healing`,
      headers: await authHeaders(777),
    });

    expect(response.statusCode).toBe(403);
  });

  it("refuses an unauthenticated request", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/healing`,
    });

    expect(response.statusCode).toBe(401);
  });

  it("returns 400 for a non-numeric matchId", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/abc/healing`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
  });
});
