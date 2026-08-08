import type { Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryDerivedReplayReader } from "../corpus/derivedReplayReader";
import { benchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 223;
const MATCH_ID = 8_900_000_041;
const VIEWER_HERO = 1;

/**
 * SPEC-0041 over the REAL route, and it is not optional.
 *
 * The spec's own acceptance criteria demand this test and name the incident it
 * exists for: SPEC-0039 shipped a seam that `buildApp` never wired, so
 * `deps.replays` was `undefined` on every live request while every unit test
 * stayed green. This codebase has been burned by that once already, and the
 * measurement harness repeated it a third time in the same session — the
 * detector worked on the route while `reportCandidates` could not fire it.
 *
 * Only a route test says the feature is connected.
 */

function player(slot: number, isRadiant: boolean, heroId: number) {
  return {
    steamAccountId: slot === 0 ? STEAM_ID : 1000 + slot,
    heroId,
    isRadiant,
    isVictory: false,
    position: slot === 0 ? "POSITION_1" : "POSITION_5",
    kills: 2,
    deaths: 4,
    assists: 6,
    goldPerMinute: 300,
    experiencePerMinute: 350,
    numLastHits: 60,
    numDenies: 1,
    stats: { wards: [] },
  };
}

function rawMatch() {
  return {
    id: MATCH_ID,
    didRadiantWin: false,
    durationSeconds: 2300,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    gameMode: "ALL_PICK_RANKED",
    rank: 51,
    players: [
      player(0, true, VIEWER_HERO),
      ...[1, 2, 3, 4].map((s) => player(s, true, 20 + s)),
      ...[5, 6, 7, 8, 9].map((s) => player(s, false, 30 + s)),
    ],
  };
}

/** One death to a hero's summon — the class the corpus actually holds. */
function heroDeath() {
  return {
    timeSeconds: 840,
    clockSeconds: 840,
    victimHeroId: VIEWER_HERO,
    killerKind: "summon",
    killerTeam: 3,
    killerUnit: "npc_dota_wraith_king_skeleton_warrior",
    killerHeroId: 42,
  };
}

const positions = [
  { timeSeconds: 0, heroId: VIEWER_HERO, x: 160, y: 80 },
  { timeSeconds: 840, heroId: VIEWER_HERO, x: 160, y: 80 },
];

const sessions = createMemorySessionStore();

async function authHeaders() {
  const session = await sessions.create(STEAM_ID);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp(row: Record<string, unknown> | undefined) {
  const cache = createMemoryVendorCache();
  const replays = createMemoryDerivedReplayReader();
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
    replays,
    deps: { dotaClient: client, cache },
  });
  const ready = (async () => {
    await cache.putMatch(MATCH_ID, rawMatch());
    if (row !== undefined) replays.rows.set(MATCH_ID, row);
  })();
  return { app, ready, client };
}

const postReport = async (app: ReturnType<typeof buildApp>) =>
  app.inject({
    method: "POST",
    url: "/api/reports",
    payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID, locale: "uk" },
    headers: await authHeaders(),
  });

const killerOf = (report: Report) =>
  report.insights.find((i) => i.id === "deaths.non-hero-killer");

describe("POST /api/reports names a non-hero killer (SPEC-0041)", () => {
  it("carries the insight, with the unit and the timestamp", async () => {
    const { app, ready } = makeApp({
      positions,
      creepDeaths: [],
      heroDeaths: [heroDeath()],
    });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const insight = killerOf(response.json().report as Report);
    expect(insight).toBeDefined();
    // An observation by design: knowing THAT a summon killed you is a fact,
    // and «урок або мовчання» refuses a prescription without its mechanism.
    expect(insight!.kind).toBe("observation");
    expect(insight!.evidence).toContain(
      "npc_dota_wraith_king_skeleton_warrior",
    );
    expect(insight!.evidence).toContain("14:00");
    expect(insight!.timestamps).toEqual([840]);
  });

  it("survives a WITHHELD creep stream, which is why the parser emits it first", async () => {
    // The defect this test was written for, found while writing it: the read
    // path bailed out entirely when `creepDeaths` was absent — and that is
    // exactly what a withheld stream looks like. The Go side deliberately
    // emits hero deaths BEFORE it reaches that verdict so they survive it, and
    // the TypeScript side was throwing them away on precisely the matches
    // whose unit ownership was ambiguous.
    const { app, ready } = makeApp({
      positions,
      creepDeathsUnavailable: "npc_dota_lone_druid_bear1",
      heroDeaths: [heroDeath()],
    });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    expect(killerOf(response.json().report as Report)).toBeDefined();
  });

  it("says nothing when the match has no parse at all", async () => {
    const { app, ready } = makeApp(undefined);
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    expect(killerOf(response.json().report as Report)).toBeUndefined();
  });

  it("says nothing when the parse holds no non-hero death", async () => {
    // Absence of the finding must mean "none qualified", never "the stream
    // was never read" — the two are different facts and the row carries both.
    const { app, ready } = makeApp({
      positions,
      creepDeaths: [],
      heroDeaths: [],
    });
    await ready;

    const response = await postReport(app);

    expect(killerOf(response.json().report as Report)).toBeUndefined();
  });

  it("reaches no vendor for the parse — the row is banked, never fetched", async () => {
    const { app, ready, client } = makeApp({
      positions,
      creepDeaths: [],
      heroDeaths: [heroDeath()],
    });
    await ready;

    await postReport(app);

    // Acquisition is an operator CLI and stays one: nothing on a request path
    // may start a parse (pinned structurally by replayAcquisitionBoundary).
    expect(client.fetchPlayerMatchHistoryRaw).not.toHaveBeenCalled();
  });
});
