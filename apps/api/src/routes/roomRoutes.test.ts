import type { Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryDerivedReplayReader } from "../corpus/derivedReplayReader";
import { createMemoryReportStore } from "../reports/reportStore";

const CREATOR = 222;
const TEAMMATE = 999;
const STRANGER = 555;
const MATCH_ID = 8_916_184_791;

/**
 * SPEC-0073 acceptance. Two things are load-bearing everywhere below: the
 * guest doors carry NO authorization header at all, and the vendor client
 * throws on every method — a room path that fetched would fail loudly here,
 * which is the «rooms only ever read persisted data» criterion as a test.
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
        steamAccountId: CREATOR,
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
        steamAccountId: TEAMMATE,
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

/**
 * The fight-bearing variant (SPEC-0077): two chained deaths with positions
 * and a lead series, enough for exactly one fight with a measurable swing.
 */
function rawMatchWithFights() {
  const base = rawMatch();
  return {
    ...base,
    radiantNetworthLeads: Array.from(
      { length: 22 },
      (_, minute) => minute * 300,
    ),
    players: [
      {
        ...base.players[0]!,
        deaths: 1,
        stats: {
          deathEvents: [
            { time: 600, attacker: 31, positionX: 100, positionY: 100 },
          ],
        },
      },
      {
        ...base.players[1]!,
        deaths: 1,
        stats: {
          deathEvents: [
            { time: 610, attacker: 8, positionX: 102, positionY: 101 },
          ],
        },
      },
    ],
  };
}

/** A legacy rendered row is served verbatim — the simplest seedable payload. */
function storedReport(steamAccountId: number): Report {
  return {
    matchId: MATCH_ID,
    role: "pos1",
    narrative: `report of ${steamAccountId}`,
    narrativeSource: "template",
    insights: [],
  } as unknown as Report;
}

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

/** Every vendor path throws: rooms must only ever read persisted data. */
function vendorlessClient(): DotaClient {
  const forbidden = (name: string) =>
    vi.fn(async () => {
      throw new Error(`a room path must never call ${name}`);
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
    cachedMatch?: boolean;
    /** Seed this exact payload instead of `rawMatch()` (SPEC-0077 fights pin). */
    cachedRaw?: unknown;
    reportsFor?: number[];
    derived?: unknown;
  } = {},
) {
  const cache = createMemoryVendorCache();
  const replays = createMemoryDerivedReplayReader();
  const reports = createMemoryReportStore();
  const app = buildApp({
    sessions,
    replays,
    reports,
    deps: { dotaClient: vendorlessClient(), cache },
  });
  const ready = (async () => {
    if (seed.cachedRaw !== undefined) {
      await cache.putMatch(MATCH_ID, seed.cachedRaw);
    } else if (seed.cachedMatch === true) {
      await cache.putMatch(MATCH_ID, rawMatch());
    }
    for (const account of seed.reportsFor ?? []) {
      await reports.insert(account, MATCH_ID, storedReport(account));
    }
    if (seed.derived !== undefined) replays.rows.set(MATCH_ID, seed.derived);
  })();
  return { app, ready };
}

async function createRoom(
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = CREATOR,
): Promise<string> {
  const response = await app.inject({
    method: "POST",
    url: "/api/rooms",
    headers: await authHeaders(steamAccountId),
    payload: { matchId: MATCH_ID },
  });
  expect(response.statusCode).toBe(200);
  return (response.json() as { token: string }).token;
}

describe("POST /api/rooms", () => {
  it("requires a session", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const response = await app.inject({
      method: "POST",
      url: "/api/rooms",
      payload: { matchId: MATCH_ID },
    });
    expect(response.statusCode).toBe(401);
  });

  it("refuses a non-participant with 403", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const response = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: await authHeaders(STRANGER),
      payload: { matchId: MATCH_ID },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("NOT_PARTICIPANT");
  });

  it("refuses without a generated report, naming the missing report", async () => {
    const { app, ready } = makeApp({ cachedMatch: true });
    await ready;
    const response = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: await authHeaders(CREATOR),
      payload: { matchId: MATCH_ID },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("REPORT_REQUIRED");
  });

  it("answers 404 for a match that was never cached (never a fetch)", async () => {
    const { app, ready } = makeApp({ reportsFor: [CREATOR] });
    await ready;
    const response = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: await authHeaders(CREATOR),
      payload: { matchId: MATCH_ID },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("MATCH_NOT_FOUND");
  });

  it("creates once and returns the SAME live token on a repeat", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const first = await createRoom(app);
    const second = await createRoom(app);
    expect(second).toBe(first);
  });
});

describe("GET /api/rooms/:token (guest, no session)", () => {
  it("serves the team layer and the creator's attachment to a sessionless guest", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const token = await createRoom(app);

    const response = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}`,
    });
    expect(response.statusCode).toBe(200);
    const view = response.json();
    expect(view.matchId).toBe(MATCH_ID);
    expect(view.teamLayer.didRadiantWin).toBe(true);
    expect(view.teamLayer.durationSeconds).toBe(2300);
    expect(view.teamLayer.radiantKills).toBe(5);
    expect(view.teamLayer.direKills).toBe(1);
    expect(view.teamLayer.lineup).toEqual([
      { heroId: 8, isRadiant: true },
      { heroId: 31, isRadiant: false },
    ]);
    // This payload maps no per-death events — the composer says so instead of
    // silently serving an empty chronology as if nobody died.
    expect(view.teamLayer.deathsCoverage).toBe("none");
    expect(view.attached).toEqual([{ steamAccountId: CREATOR, heroId: 8 }]);
  });

  it("serves the SAME fights through the guest door and the owner's team-layer door (SPEC-0077)", async () => {
    const { app, ready } = makeApp({
      cachedRaw: rawMatchWithFights(),
      reportsFor: [CREATOR],
    });
    await ready;
    const token = await createRoom(app);

    const guest = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}`,
    });
    expect(guest.statusCode).toBe(200);
    const guestFights = guest.json().teamLayer.fights;
    expect(guestFights).toEqual([
      {
        startSeconds: 600,
        endSeconds: 610,
        startIndex: 0,
        endIndex: 1,
        radiantDeaths: 1,
        direDeaths: 1,
        // leads[11] - leads[10] on the seeded series — «≈» is the UI's word.
        networthSwing: 300,
      },
    ]);

    // One composer, two doors: the owner's match page reads byte-identical
    // fights, so no home can drift from the other (the SPEC-0073 pin shape).
    const owner = await app.inject({
      method: "GET",
      url: `/api/players/${CREATOR}/matches/${MATCH_ID}/team-layer`,
      headers: await authHeaders(CREATOR),
    });
    expect(owner.statusCode).toBe(200);
    expect(owner.json().teamLayer.fights).toEqual(guestFights);
  });

  it("404s an unknown token in the error envelope", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const response = await app.inject({
      method: "GET",
      url: "/api/rooms/no-such-token-aaaaaaaaaaaa",
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("NOT_FOUND");
  });

  it("404s a revoked token from the moment of revocation", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const token = await createRoom(app);

    const revoke = await app.inject({
      method: "DELETE",
      url: `/api/rooms/${token}`,
      headers: await authHeaders(CREATOR),
    });
    expect(revoke.statusCode).toBe(200);

    const after = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}`,
    });
    expect(after.statusCode).toBe(404);
  });

  it("only the creator can revoke", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const token = await createRoom(app);
    const response = await app.inject({
      method: "DELETE",
      url: `/api/rooms/${token}`,
      headers: await authHeaders(TEAMMATE),
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("NOT_CREATOR");
  });
});

describe("attach / detach (the T2 opt-in)", () => {
  it("a teammate's report is ABSENT until they attach it, and absent again after detach", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR, TEAMMATE],
    });
    await ready;
    const token = await createRoom(app);

    // Absent before the owner's act — the guest payload does not list them...
    const before = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}`,
    });
    expect(before.json().attached).toEqual([
      { steamAccountId: CREATOR, heroId: 8 },
    ]);
    // ...and their report door 404s exactly like a room that never existed.
    const reportBefore = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}/reports/${TEAMMATE}`,
    });
    expect(reportBefore.statusCode).toBe(404);

    const attach = await app.inject({
      method: "POST",
      url: `/api/rooms/${token}/my-report`,
      headers: await authHeaders(TEAMMATE),
    });
    expect(attach.statusCode).toBe(200);

    const during = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}`,
    });
    expect(during.json().attached).toEqual([
      { steamAccountId: CREATOR, heroId: 8 },
      { steamAccountId: TEAMMATE, heroId: 31 },
    ]);
    const reportDuring = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}/reports/${TEAMMATE}`,
    });
    expect(reportDuring.statusCode).toBe(200);
    expect(reportDuring.json().report.narrative).toBe(`report of ${TEAMMATE}`);

    const detach = await app.inject({
      method: "DELETE",
      url: `/api/rooms/${token}/my-report`,
      headers: await authHeaders(TEAMMATE),
    });
    expect(detach.statusCode).toBe(200);

    const after = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}`,
    });
    expect(after.json().attached).toEqual([
      { steamAccountId: CREATOR, heroId: 8 },
    ]);
    const reportAfter = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}/reports/${TEAMMATE}`,
    });
    expect(reportAfter.statusCode).toBe(404);
  });

  it("attach needs a session (401), participation (403) and a report (409)", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const token = await createRoom(app);

    const noSession = await app.inject({
      method: "POST",
      url: `/api/rooms/${token}/my-report`,
    });
    expect(noSession.statusCode).toBe(401);

    const stranger = await app.inject({
      method: "POST",
      url: `/api/rooms/${token}/my-report`,
      headers: await authHeaders(STRANGER),
    });
    expect(stranger.statusCode).toBe(403);
    expect(stranger.json().error.code).toBe("NOT_PARTICIPANT");

    // A participant, but without a generated report of their own.
    const reportless = await app.inject({
      method: "POST",
      url: `/api/rooms/${token}/my-report`,
      headers: await authHeaders(TEAMMATE),
    });
    expect(reportless.statusCode).toBe(409);
    expect(reportless.json().error.code).toBe("REPORT_REQUIRED");
  });
});

describe("guest data doors", () => {
  it("serves the damage view by token alone — the SPEC-0046 supersession", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
      derived: {
        positions: [],
        damage: [
          {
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
          },
        ],
      },
    });
    await ready;
    const token = await createRoom(app);

    const response = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}/damage`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().coverage).toBe("ok");
  });

  it("serves an attached player's reconstruction by token, honest coverage", async () => {
    const { app, ready } = makeApp({
      cachedMatch: true,
      reportsFor: [CREATOR],
    });
    await ready;
    const token = await createRoom(app);

    const attached = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}/reports/${CREATOR}/reconstruction`,
    });
    expect(attached.statusCode).toBe(200);
    // No positions banked for this match — absence of data, never an error.
    expect(attached.json().coverage).toBe("no-positions");

    const unattached = await app.inject({
      method: "GET",
      url: `/api/rooms/${token}/reports/${TEAMMATE}/reconstruction`,
    });
    expect(unattached.statusCode).toBe(404);
  });
});
