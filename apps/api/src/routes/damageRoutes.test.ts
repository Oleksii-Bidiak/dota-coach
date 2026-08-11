import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryDerivedReplayReader } from "../corpus/derivedReplayReader";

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
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/matches/${MATCH_ID}/damage`,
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

  it("credits a summon to its owner over the banked ownership edge", async () => {
    // The join reaching the WIRE, which is the only thing a unit test cannot
    // prove: the same stored row carries the (name → owner) pair in
    // `creepDeaths`, and the route has to read both streams and put `total` on
    // the response. A previous feature shipped with `deps.replays` undefined on
    // exactly this path and every unit test stayed green.
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        creepDeaths: [
          {
            timeSeconds: 300,
            clockSeconds: 300,
            target: "npc_dota_creep_badguys_melee",
            attackerHeroId: 8,
            attackerIsIllusion: false,
            isDeny: false,
            value: 40,
            lastHits: 12,
            eventLocation: 0,
            neutralCampType: 0,
            attackerUnit: "npc_dota_shadow_shaman_ward_1",
          },
        ],
        damage: [
          damageEvent({ value: 120 }),
          damageEvent({
            attackerUnit: "npc_dota_shadow_shaman_ward_1",
            attackerHeroId: undefined,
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

  it("reports damage by units that resolve to no owner, under their own names", async () => {
    // The honesty line reaching the wire. This row banks no ownership pair for
    // the ward, so it must stay here rather than be credited to the nearest
    // hero — «we could not establish an owner» is a different statement from
    // «it belongs to nobody», and both beat a guess.
    const { app, ready } = makeApp({
      cachedMatch: true,
      derived: {
        positions: [],
        damage: [
          damageEvent(),
          damageEvent({
            attackerUnit: "npc_dota_shadow_shaman_ward_1",
            attackerHeroId: undefined,
            value: 77,
          }),
        ],
      },
    });
    await ready;

    const body = (await getDamage(app)).json();

    expect(body.unattributed).toEqual([
      { unit: "npc_dota_shadow_shaman_ward_1", value: 77, events: 1 },
    ]);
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
