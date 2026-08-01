import type { Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { benchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 111;
const MATCH_ID = 8_900_000_002;

/**
 * SPEC-0028 + SPEC-0029: the report pipeline consumes captured playback. The
 * playback path is store-only by contract — `DotaClient` has no playback
 * method the report service could even call, and the one fetch method it
 * does have is proven uncalled (the match comes from the cache).
 */

/** Ranked match: founder pos5 with one post-horn death, killer known. */
function rawMatch() {
  const teammates = [2, 3, 4].map((slot) => ({
    steamAccountId: 1000 + slot,
    heroId: 10 + slot,
    isRadiant: true,
    isVictory: false,
    position: `POSITION_${slot}`,
    kills: 5,
    deaths: 6,
    assists: 8,
    goldPerMinute: 400,
    experiencePerMinute: 450,
    numLastHits: 120,
    numDenies: 3,
    // Present-and-empty ward arrays: the team placed NO observers — data,
    // not absence, so darkness is knowable (SPEC-0025 all-or-nothing).
    stats: { wards: [] },
  }));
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
        heroId: 84,
        isRadiant: true,
        isVictory: false,
        position: "POSITION_5",
        kills: 0,
        deaths: 1,
        assists: 3,
        goldPerMinute: 250,
        experiencePerMinute: 300,
        numLastHits: 20,
        numDenies: 2,
        stats: {
          deathEvents: [{ time: 700, attacker: 9 }],
          wards: [],
        },
      },
      ...teammates,
    ],
  };
}

/** Viewer parked at (100,100); Mirana crosses from (60,180) for the kill. */
function rawPlayback() {
  const still = (
    heroId: number,
    isRadiant: boolean,
    steamAccountId: number,
  ) => ({
    steamAccountId,
    heroId,
    isRadiant,
    playbackData: {
      playerUpdatePositionEvents: [{ time: 0, x: 100, y: 100 }],
      csEvents: [],
      buyBackEvents: [],
      runeEvents: [],
      purchaseEvents: [],
    },
  });
  return {
    id: MATCH_ID,
    durationSeconds: 2300,
    players: [
      still(84, true, STEAM_ID),
      {
        ...still(9, false, 9000),
        playbackData: {
          playerUpdatePositionEvents: [
            { time: 0, x: 60, y: 180 },
            { time: 690, x: 98, y: 102 },
          ],
          csEvents: [],
          buyBackEvents: [],
          runeEvents: [],
          purchaseEvents: [],
        },
      },
    ],
  };
}

/**
 * The SPEC-0029 scenario: an observer is ALIVE at the death (dead-map
 * silent), and Mirana is visible in mid from 10:00 to 11:00, vanishes, and
 * kills the viewer in the bottom lane 40 s later.
 */
function rawRotationMatch() {
  const match = rawMatch();
  // A teammate's observer placed at 500 lives past the 700 kill.
  (match.players[1] as { stats: { wards: unknown[] } }).stats.wards = [
    { time: 500, type: 0 },
  ];
  return match;
}

function rawRotationPlayback() {
  const playback = rawPlayback();
  // Viewer holds the bottom lane…
  playback.players[0]!.playbackData.playerUpdatePositionEvents = [
    { time: 0, x: 170, y: 90 },
  ];
  // …while Mirana dwells in mid (10:00–11:00) and arrives for the kill.
  playback.players[1]!.playbackData.playerUpdatePositionEvents = [
    { time: 600, x: 128, y: 128 },
    { time: 660, x: 128, y: 128 },
    { time: 698, x: 169, y: 91 },
  ];
  return playback;
}

const sessions = createMemorySessionStore();

async function authHeaders() {
  const session = await sessions.create(STEAM_ID);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp(seed: {
  playbackRow: boolean;
  match?: unknown;
  playback?: unknown;
}) {
  const cache = createMemoryVendorCache();
  const playback = createMemoryPlaybackStore([]);
  const client = {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: vi.fn(async () => rawMatch()),
    fetchHeroBenchmarkRaw: vi.fn(async () =>
      benchmarkPayload({ csAt35: 220, deathsAt35: 7, matchCount: 4000 }),
    ),
    fetchPlayerMatchHistoryRaw: vi.fn(async () => []),
  } as unknown as DotaClient;
  const app = buildApp({
    sessions,
    playback,
    deps: { dotaClient: client, cache },
  });
  const ready = (async () => {
    await cache.putMatch(MATCH_ID, seed.match ?? rawMatch());
    if (seed.playbackRow)
      await playback.putPlayback(MATCH_ID, seed.playback ?? rawPlayback());
  })();
  return { app, client, ready };
}

const postReport = async (app: ReturnType<typeof buildApp>) =>
  app.inject({
    method: "POST",
    url: "/api/reports",
    payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID, locale: "uk" },
    headers: await authHeaders(),
  });

describe("POST /api/reports with captured playback (SPEC-0028)", () => {
  it("carries the dead-map-death coaching insight, match served from cache", async () => {
    const { app, client, ready } = makeApp({ playbackRow: true });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;
    const insight = report.insights.find(
      (i) => i.id === "macro.dead-map-death",
    );
    expect(insight).toBeDefined();
    expect(insight!.kind).toBe("coaching");
    expect(insight!.severity).toBe("minor");
    expect(insight!.lesson?.source).toBe("explicit-rule");
    expect(insight!.evidence).toContain("Mirana");
    expect(insight!.timestamps).toEqual([700]);
    // The cache held the match — the playback path added no vendor call.
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("ships the same report without the insight when no row was captured", async () => {
    const { app, ready } = makeApp({ playbackRow: false });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;
    expect(
      report.insights.find((i) => i.id === "macro.dead-map-death"),
    ).toBeUndefined();
  });

  it("carries the rotation-death insight when an observer is alive (SPEC-0029)", async () => {
    const { app, client, ready } = makeApp({
      playbackRow: true,
      match: rawRotationMatch(),
      playback: rawRotationPlayback(),
    });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;
    // The live observer silences dead-map — the rotation mechanism carries.
    expect(
      report.insights.find((i) => i.id === "macro.dead-map-death"),
    ).toBeUndefined();
    const insight = report.insights.find(
      (i) => i.id === "macro.rotation-death",
    );
    expect(insight).toBeDefined();
    expect(insight!.kind).toBe("coaching");
    expect(insight!.severity).toBe("minor");
    expect(insight!.lesson?.source).toBe("explicit-rule");
    expect(insight!.evidence).toContain("Mirana");
    expect(insight!.evidence).toContain("з міда");
    expect(insight!.evidence).toContain("на боті");
    expect(insight!.timestamps).toEqual([700]);
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });
});
