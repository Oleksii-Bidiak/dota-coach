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
 * SPEC-0046 §D. The route is where SPEC-0039's lesson applies: `deps.replays`
 * was undefined on a live request while every unit test stayed green, so the
 * detector only ever ran in the offline harness. These tests drive the real
 * route through `app.inject`, which is the only thing that proves the seam.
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

function damageEvent(over: Record<string, unknown> = {}) {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    attackerUnit: "npc_dota_hero_juggernaut",
    targetUnit: "npc_dota_hero_lich",
    attackerHeroId: 8,
    targetHeroId: 31,
    attackerTeam: 2,
    targetTeam: 3,
    value: 120,
    health: 400,
    damageType: 1,
    damageCategory: 0,
    networth: 6000,
    lastHits: 100,
    damageSource: "npc_dota_hero_juggernaut",
    targetSource: "npc_dota_hero_lich",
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
      throw new Error(`the damage view must never call ${name}`);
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

const getDamage = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
  query = "",
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/damage${query}`,
    headers: await authHeaders(steamAccountId),
  });

describe("GET /api/players/:id/matches/:matchId/damage", () => {
  it("serves every player of the match, with hero names", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], damage: [damageEvent()] },
    });
    await ready;

    const response = await getDamage(app);

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.coverage).toBe("ok");
    // Both players, not just the requester: the account gates WHO may ask, not
    // WHAT comes back — this is what the replay shows anybody after the game.
    expect(body.heroes).toHaveLength(2);
    expect(body.heroes[0]).toMatchObject({
      heroId: 8,
      heroName: "Juggernaut",
      dealtToHeroes: 120,
    });
    expect(body.heroes[1]).toMatchObject({ heroId: 31, takenFromHeroes: 120 });
    expect(body.events).toBe(1);
  });

  it("keeps «nobody looked» apart from «no damage» — the row predates SPEC-0045", async () => {
    // The distinction the read edge carries from the parser down. A match with
    // zero damage does not exist; a row banked before the stream did is common,
    // and today it is nearly every row.
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], creepDeaths: [] },
    });
    await ready;

    const body = (await getDamage(app)).json();

    expect(body.coverage).toBe("no-damage-stream");
    expect(body.heroes).toEqual([]);
  });

  it("answers no-parse when the match has no derived row at all", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    expect((await getDamage(app)).json().coverage).toBe("no-parse");
  });

  it("answers no-match when the match was never cached", async () => {
    const { app, ready } = makeApp({
      derived: { positions: [], damage: [damageEvent()] },
    });
    await ready;

    expect((await getDamage(app)).json().coverage).toBe("no-match");
  });

  it("credits a summon to its owner with NO ownership edge banked", async () => {
    // The rule reaching the WIRE, which is the only thing a unit test cannot
    // prove: the route has to read the damage stream and put `total` on the
    // response. A previous feature shipped with `deps.replays` undefined on
    // exactly this path and every unit test stayed green.
    //
    // Note what is NOT in this row: no `creepDeaths`, no (name → owner) pair,
    // no second stream at all. Since SPEC-0058 the unit's own entry names its
    // owner in `damageSource`, so the credit needs nothing else on disk — and
    // `damageSource` is spelled out here rather than inherited from the fixture
    // default, because it is the whole point of the test.
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        damage: [
          damageEvent({ value: 120 }),
          damageEvent({
            // A neutral this hero dominated (Helm of the Overlord): it swings
            // under its OWN name while Valve books the damage to its owner.
            attackerUnit: "npc_dota_neutral_alpha_wolf",
            attackerHeroId: undefined,
            damageSource: "npc_dota_hero_juggernaut",
            value: 77,
          }),
        ],
      },
    });
    await ready;

    const body = (await getDamage(app)).json();

    expect(body.heroes[0]).toMatchObject({
      heroId: 8,
      dealtToHeroes: 120,
      fromOwnedUnits: 77,
      total: 197,
    });
    expect(body.unattributed).toEqual([]);
  });

  it("reports damage Valve credits to no hero, under its source name", async () => {
    // The honesty line reaching the wire. A lane creep names ITSELF as the
    // source, which is Valve declining to credit anybody — so the row stays
    // here rather than being folded into the nearest hero, which would be
    // inventing attribution on a page whose purpose is agreeing with the
    // client.
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        damage: [
          damageEvent(),
          damageEvent({
            attackerUnit: "npc_dota_creep_badguys_melee",
            attackerHeroId: undefined,
            damageSource: "npc_dota_creep_badguys_melee",
            value: 77,
          }),
        ],
      },
    });
    await ready;

    const body = (await getDamage(app)).json();

    expect(body.unattributed).toEqual([
      { unit: "npc_dota_creep_badguys_melee", value: 77, events: 1 },
    ]);
  });

  it("requests only the damage stream from the reader — never the composed payload", async () => {
    // Task 1's own truth: the OOM path (`getDerived`'s whole-payload
    // composition, STATE.md 2026-08-29) must never be on this route at all,
    // not just narrowed. A reader whose `getDerived` throws still serves the
    // request correctly, and the recorded key set proves `getStreams` was
    // asked for exactly `["damage"]` — the caller-visible request, before
    // the reader's own internal `positions` addition.
    const cache = createMemoryVendorCache();
    await cache.putMatch(MATCH_ID, rawMatch());
    const requestedKeys: string[][] = [];
    const replays: DerivedReplayReader = {
      getDerived: async () => {
        throw new Error(
          "must not call getDerived — that composes every stream and is the OOM path this plan removes",
        );
      },
      getStreams: async (_matchId, keys) => {
        requestedKeys.push([...keys]);
        return { positions: [], damage: [damageEvent()] };
      },
    };
    const app = buildApp({
      sessions,
      replays,
      deps: { dotaClient: vendorlessClient(), cache },
    });

    const response = await getDamage(app);

    expect(response.statusCode).toBe(200);
    expect(response.json().coverage).toBe("ok");
    expect(requestedKeys).toEqual([["damage"]]);
  });

  it("carries the matrix beside the per-hero rows, keyed by inflictor and caster", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        damage: [
          damageEvent({ inflictor: "juggernaut_blade_dance" }),
          // No inflictor: the plain attack, a ROW and never a hole.
          damageEvent({ value: 30 }),
        ],
      },
    });
    await ready;

    const body = (await getDamage(app)).json();

    expect(body.coverage).toBe("ok");
    expect(body.matrix.heroIds).toEqual([8, 31]);
    expect(body.matrix.population).toBe(2);
    const keys = body.matrix.rows.map(
      (row: { abilityKey: string; sourceHeroId: number }) => [
        row.abilityKey,
        row.sourceHeroId,
      ],
    );
    expect(keys).toEqual([
      ["juggernaut_blade_dance", 8],
      ["PLAIN_ATTACK", 8],
    ]);
    // The inner cell key is a STRING on the wire, which is the whole reason
    // the in-memory shape uses one too.
    expect(body.matrix.rows[0].cells.enemy["31"]).toEqual({
      count: 1,
      magnitude: 120,
    });
  });

  it("narrows the matrix and the per-hero totals together", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        damage: [
          damageEvent({ timeSeconds: 100, value: 10 }),
          damageEvent({ timeSeconds: 900, value: 200 }),
        ],
      },
    });
    await ready;

    const body = (await getDamage(app, STEAM_ID, "?from=0&to=200")).json();

    // One set of events feeds both halves of this response, so the matrix
    // can never disagree with the totals printed above it.
    expect(body.events).toBe(1);
    expect(body.heroes[0].dealtToHeroes).toBe(10);
    expect(body.matrix.population).toBe(1);
    expect(body.matrix.rows[0].totals.enemy).toEqual({
      count: 1,
      magnitude: 10,
    });
  });

  it("is the whole match when neither bound is given", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        damage: [
          damageEvent({ timeSeconds: 100, value: 10 }),
          damageEvent({ timeSeconds: 900, value: 200 }),
        ],
      },
    });
    await ready;

    // The untouched-slider rule at the route: no window means the
    // unwindowed answer, never the match's own bounds dressed up as one.
    const body = (await getDamage(app)).json();

    expect(body.events).toBe(2);
    expect(body.matrix.rows[0].totals.enemy.magnitude).toBe(210);
  });

  it("refuses a malformed window before it reaches the stream", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], damage: [damageEvent()] },
    });
    await ready;

    // The SAME schema `effects` enforces — one pinned band, one slider, so
    // one definition of what it may send.
    expect(
      (await getDamage(app, STEAM_ID, "?from=500&to=100")).statusCode,
    ).toBe(400);
    expect(
      (await getDamage(app, STEAM_ID, "?from=99999999")).statusCode,
    ).toBe(400);
  });

  it("refuses another player's account", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: { positions: [], damage: [damageEvent()] },
    });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/damage`,
      headers: await authHeaders(777),
    });

    expect(response.statusCode).toBe(403);
  });

  it("refuses an unauthenticated request", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;

    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/damage`,
    });

    expect(response.statusCode).toBe(401);
  });
});
