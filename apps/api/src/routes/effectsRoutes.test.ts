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
 * Phase 7, 07-06. On `mitigationRoutes.test.ts`'s exact shape — these tests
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
        steamAccountId: 998,
        heroId: 5,
        isRadiant: true,
        isVictory: true,
        position: "POSITION_5",
        kills: 2,
        deaths: 1,
        assists: 10,
        goldPerMinute: 300,
        experiencePerMinute: 350,
        numLastHits: 30,
        numDenies: 2,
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
      {
        steamAccountId: 997,
        heroId: 26,
        isRadiant: false,
        isVictory: false,
        position: "POSITION_1",
        kills: 3,
        deaths: 3,
        assists: 2,
        goldPerMinute: 450,
        experiencePerMinute: 500,
        numLastHits: 150,
        numDenies: 5,
      },
    ],
  };
}

/** Radiant support (5) stuns dire carry (31) — a stun with a declared length. */
function radiantStunAdd(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 500,
    clockSeconds: 500,
    event: "add",
    modifier: "modifier_lich_frost_nova_slow",
    bearerUnit: "npc_dota_hero_lich",
    sourceUnit: "npc_dota_hero_lion",
    bearerHeroId: 31,
    sourceHeroId: 5,
    bearerTeam: 3,
    sourceTeam: 2,
    health: 500,
    stackCount: 0,
    stunDuration: 2,
    ...over,
  };
}

function radiantStunRemove(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 502,
    clockSeconds: 502,
    event: "remove",
    modifier: "modifier_lich_frost_nova_slow",
    bearerUnit: "npc_dota_hero_lich",
    sourceUnit: "npc_dota_hero_lion",
    bearerHeroId: 31,
    sourceHeroId: 5,
    bearerTeam: 3,
    sourceTeam: 2,
    health: 460,
    stackCount: 0,
    modifierElapsedDuration: 1.8,
    ...over,
  };
}

/** Dire offlaner (26) roots the radiant carry (8) — no declared length on the wire. */
function direRootAdd(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 700,
    clockSeconds: 700,
    event: "add",
    modifier: "modifier_bane_fiends_grip",
    bearerUnit: "npc_dota_hero_juggernaut",
    sourceUnit: "npc_dota_hero_bane",
    bearerHeroId: 8,
    sourceHeroId: 26,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 700,
    stackCount: 0,
    rootModifier: true,
    ...over,
  };
}

function direRootRemove(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 704,
    clockSeconds: 704,
    event: "remove",
    modifier: "modifier_bane_fiends_grip",
    bearerUnit: "npc_dota_hero_juggernaut",
    sourceUnit: "npc_dota_hero_bane",
    bearerHeroId: 8,
    sourceHeroId: 26,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 620,
    stackCount: 0,
    modifierElapsedDuration: 4,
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
      throw new Error(`the effects view must never call ${name}`);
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

const getEffects = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/effects`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/effects", () => {
  it("serves control-duration entries for BOTH teams, with the unverified flag on the wire", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [
          radiantStunAdd(),
          radiantStunRemove(),
          direRootAdd(),
          direRootRemove(),
        ],
      },
    });
    await ready;

    const response = await getEffects(app);

    expect(response.statusCode).toBe(200);
    const rawBody = response.body;
    // The flag must reach the wire, unstripped, undefaulted, unrenamed.
    expect(rawBody).toContain('"unverified":true');

    const body = JSON.parse(rawBody);
    expect(body.coverage).toBe("ok");
    expect(body.entries).toHaveLength(2);

    // Both teams are summarised, not only the viewer's own side (radiant).
    const sourceHeroIds = body.entries.map(
      (entry: { sourceHeroId: number }) => entry.sourceHeroId,
    );
    expect(sourceHeroIds).toContain(5); // radiant support applying the stun
    expect(sourceHeroIds).toContain(26); // dire offlaner applying the root

    const stunEntry = body.entries.find(
      (entry: { sourceHeroId: number }) => entry.sourceHeroId === 5,
    );
    expect(stunEntry).toMatchObject({
      sourceHeroId: 5,
      bearerHeroId: 31,
      kind: "stun",
      declaredSeconds: 2,
      actualSeconds: 1.8,
      unverified: true,
    });

    // No delta or difference field of any kind — the reader compares
    // declared vs actual, this service does not.
    expect(rawBody).not.toMatch(/"delta"|"difference"/i);
  });

  it("carries the ability × hero matrix (Phase 7.1, 07.1-01) over the SAME modifiers read, addressed by the STRING form of the bearer hero id", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [
          radiantStunAdd({ modifierAbility: "lion_impale" }),
          radiantStunRemove(),
        ],
      },
    });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).toBe("ok");
    // Lion (5) on Lich (31), cross-team (2 vs 3) — the enemy block.
    expect(body.matrix.rows).toHaveLength(1);
    expect(body.matrix.rows[0].abilityKey).toBe("lion_impale");
    expect(body.matrix.rows[0].cells.enemy["31"]).toMatchObject({ count: 1 });
  });

  it("returns a zero-row, zero-counter matrix — never a missing key — when coverage is not ok", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], creepDeaths: [] },
    });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).toBe("no-modifier-stream");
    expect(body.matrix).toEqual({
      rows: [],
      heroIds: [],
      population: 0,
      unnamed: {
        stream: "unnamedAbility",
        banked: 0,
        bankedAny: 0,
        population: 0,
      },
      illusion: {
        stream: "illusionBearer",
        banked: 0,
        bankedAny: 0,
        population: 0,
      },
      noSource: {
        stream: "noHeroSource",
        banked: 0,
        bankedAny: 0,
        population: 0,
      },
      typedFlag: {
        stream: "typedEffectFlag",
        banked: 0,
        bankedAny: 0,
        population: 0,
      },
    });
  });

  it("carries the three D-06 holes plus the typed-flag pair through serialisation, both halves intact (07.1-03)", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [
          radiantStunAdd(),
          radiantStunRemove(),
          direRootAdd(),
          direRootRemove(),
        ],
      },
    });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).toBe("ok");
    // Neither add above carries a modifierAbility, so both land in the
    // unnamed hole — population 2, unnamed 2/2 — and both carry a typed
    // flag: `stunDuration` on the radiant stun, `rootModifier` on the dire
    // root. Neither is an illusion or missing its source.
    expect(body.matrix.population).toBe(2);
    expect(body.matrix.unnamed).toEqual({
      stream: "unnamedAbility",
      banked: 2,
      bankedAny: 2,
      population: 2,
    });
    expect(body.matrix.illusion).toEqual({
      stream: "illusionBearer",
      banked: 0,
      bankedAny: 0,
      population: 2,
    });
    expect(body.matrix.noSource).toEqual({
      stream: "noHeroSource",
      banked: 0,
      bankedAny: 0,
      population: 2,
    });
    expect(body.matrix.typedFlag).toEqual({
      stream: "typedEffectFlag",
      banked: 2,
      bankedAny: 2,
      population: 2,
    });
  });

  it("keeps «nobody looked» apart from «no effects» — the row predates the modifier stream", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], creepDeaths: [] },
    });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).toBe("no-modifier-stream");
    expect(body.entries).toEqual([]);
  });

  it("answers no-parse when the match has no derived row at all", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    expect((await getEffects(app)).json().coverage).toBe("no-parse");
  });

  it("answers no-match when the match was never cached", async () => {
    const { app, ready } = makeApp({
      derived: {
        positions: [],
        modifiers: [radiantStunAdd(), radiantStunRemove()],
      },
    });
    await ready;

    expect((await getEffects(app)).json().coverage).toBe("no-match");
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
        return {
          positions: [],
          modifiers: [radiantStunAdd(), radiantStunRemove()],
        };
      },
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await getEffects(app);

    expect(response.statusCode).toBe(200);
    expect(response.json().coverage).toBe("ok");
    expect(requestedKeys).toEqual([["modifiers"]]);
  });

  it("refuses another player's account", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [radiantStunAdd(), radiantStunRemove()],
      },
    });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects`,
      headers: await authHeaders(777),
    });

    expect(response.statusCode).toBe(403);
  });

  it("refuses an unauthenticated request", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects`,
    });

    expect(response.statusCode).toBe(401);
  });

  it("returns 400 for a non-numeric matchId", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/abc/effects`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
  });
});

describe("GET /api/players/:id/matches/:matchId/effects — the roster (07.1-06.2 Task 2)", () => {
  it("carries one roster entry per hero column, with hero ids equal to matrix.heroIds in the same order, on an ok response", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [radiantStunAdd(), radiantStunRemove()],
      },
    });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).toBe("ok");
    expect(
      body.roster.map((entry: { heroId: number }) => entry.heroId),
    ).toEqual(body.matrix.heroIds);
  });

  it("marks exactly one roster entry as the viewer's when the requesting account played in the match", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [radiantStunAdd(), radiantStunRemove()],
      },
    });
    await ready;

    // STEAM_ID (222) is rawMatch()'s first player, hero 8, radiant.
    const body = (await getEffects(app, STEAM_ID)).json();

    const viewerEntries = body.roster.filter(
      (entry: { isViewer: boolean }) => entry.isViewer,
    );
    expect(viewerEntries).toHaveLength(1);
    expect(viewerEntries[0]).toMatchObject({ heroId: 8, isRadiant: true });
  });

  it("marks no roster entry when the requesting account did not play in the match", async () => {
    const OUTSIDE_STEAM_ID = 555;
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [radiantStunAdd(), radiantStunRemove()],
      },
    });
    await ready;

    const body = (await getEffects(app, OUTSIDE_STEAM_ID)).json();

    expect(body.coverage).toBe("ok");
    expect(
      body.roster.filter((entry: { isViewer: boolean }) => entry.isViewer),
    ).toHaveLength(0);
  });

  it("carries an empty roster on a non-ok response", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], creepDeaths: [] },
    });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).toBe("no-modifier-stream");
    expect(body.roster).toEqual([]);
  });
});

describe("GET /api/players/:id/matches/:matchId/effects — the window (07.1-04, D-07, criterion 8)", () => {
  /** A stun at 500-502s (lion_impale) and a root at 1500-1504s (bane_fiends_grip) — far enough apart that a narrow early window excludes the second. */
  function makeAppWithTwoWindowedAbilities() {
    return makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [
          radiantStunAdd({ modifierAbility: "lion_impale" }),
          radiantStunRemove(),
          direRootAdd({
            modifierAbility: "bane_fiends_grip",
            timeSeconds: 1500,
          }),
          direRootRemove({ timeSeconds: 1504, modifierElapsedDuration: 4 }),
        ],
      },
    });
  }

  it("a request with no window parameters produces exactly the response the shipped route produced before this task", async () => {
    const { app, ready } = makeAppWithTwoWindowedAbilities();
    await ready;

    const noQuery = (await getEffects(app)).json();
    const explicitlyNoQueryString = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects`,
      headers: await authHeaders(),
    });

    expect(explicitlyNoQueryString.json()).toEqual(noQuery);
  });

  it("a valid window narrows the matrix — strictly fewer cells for a narrow window than for no window — and the control entries are IDENTICAL in both responses", async () => {
    const { app, ready } = makeAppWithTwoWindowedAbilities();
    await ready;

    const unwindowed = (await getEffects(app)).json();
    const windowed = (
      await app.inject({
        method: "GET",
        url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=0&to=600`,
        headers: await authHeaders(),
      })
    ).json();

    expect(unwindowed.matrix.rows).toHaveLength(2);
    expect(windowed.matrix.rows).toHaveLength(1);
    expect(windowed.matrix.rows[0].abilityKey).toBe("lion_impale");
    // The declared-vs-actual table stays whole-match — «Табло»'s own column
    // is not windowed by any criterion of this phase, and neither is this.
    expect(windowed.entries).toEqual(unwindowed.entries);
  });

  it("returns 400 for a non-numeric window value, through parseOr400's uniform error envelope, no stack trace", async () => {
    const { app, ready } = makeAppWithTwoWindowedAbilities();
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=not-a-number`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error.code).toBe("VALIDATION");
    expect(body).not.toHaveProperty("stack");
    expect(JSON.stringify(body)).not.toContain(".ts:");
  });

  it("returns 400 for an out-of-range window value rather than reaching the finder", async () => {
    const { app, ready } = makeAppWithTwoWindowedAbilities();
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=999999`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
  });

  it("returns 400 for a window whose start is after its end", async () => {
    const { app, ready } = makeAppWithTwoWindowedAbilities();
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=600&to=0`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(400);
  });

  it("still requests only the modifiers stream, exactly once, for a windowed request", async () => {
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
        return {
          positions: [],
          modifiers: [radiantStunAdd(), radiantStunRemove()],
        };
      },
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=0&to=600`,
      headers: await authHeaders(),
    });

    expect(response.statusCode).toBe(200);
    expect(requestedKeys).toEqual([["modifiers"]]);
  });

  it("still refuses another player's account and an unauthenticated request when a window is present", async () => {
    const { app, ready } = makeAppWithTwoWindowedAbilities();
    await ready;

    const foreign = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=0&to=600`,
      headers: await authHeaders(777),
    });
    expect(foreign.statusCode).toBe(403);

    const unauthenticated = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=0&to=600`,
    });
    expect(unauthenticated.statusCode).toBe(401);
  });
});

describe("GET /api/players/:id/matches/:matchId/effects — the stream's own bounds (07.1-06.6, founder 2026-09-06)", () => {
  /**
   * A pre-horn modifier and a late one. The founder's correction: «0:00 — це
   * гонг, а гра починається раніше». Measured on 8978267656 the same day, the
   * `modifiers` stream runs from −89.9 s (the pre-horn strategy window, where
   * the starting items are bought) to 2993.6 — so a floor of 0 amputates
   * ninety seconds of real, banked data.
   */
  function makeAppWithPreHornModifier() {
    return makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        modifiers: [
          radiantStunAdd({
            modifierAbility: "lion_impale",
            timeSeconds: -89.9,
          }),
          radiantStunRemove({ timeSeconds: -85.9 }),
          direRootAdd({
            modifierAbility: "bane_fiends_grip",
            timeSeconds: 1500,
          }),
          direRootRemove({ timeSeconds: 1504, modifierElapsedDuration: 4 }),
        ],
      },
    });
  }

  it("reports the earliest and latest event the stream actually holds — a NEGATIVE floor when the match has pre-horn events", async () => {
    const { app, ready } = makeAppWithPreHornModifier();
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.bounds).toEqual({ fromSeconds: -89.9, toSeconds: 1504 });
  });

  it("hands back exactly the window an UNTOUCHED request already uses, so touching the slider and putting it back cannot change the answer", async () => {
    // This is the defect the founder's remark exposed: the client typed in
    // its own `{0, durationSeconds}`, so a windowless request and a
    // full-range windowed request were reading different spans of the same
    // stream. Asking for the reported bounds explicitly must now be
    // indistinguishable from asking for nothing.
    const { app, ready } = makeAppWithPreHornModifier();
    await ready;

    const unwindowed = (await getEffects(app)).json();
    const atReportedBounds = (
      await app.inject({
        method: "GET",
        url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/effects?from=${unwindowed.bounds.fromSeconds}&to=${unwindowed.bounds.toSeconds}`,
        headers: await authHeaders(),
      })
    ).json();

    expect(atReportedBounds.matrix).toEqual(unwindowed.matrix);
  });

  it("omits the bounds entirely when there is no stream to read them from — never a zero pair that would read as a real, empty match", async () => {
    const { app, ready } = makeApp({ cachedMatch: true, derived: undefined });
    await ready;

    const body = (await getEffects(app)).json();

    expect(body.coverage).not.toBe("ok");
    expect(body.bounds).toBeUndefined();
  });
});
