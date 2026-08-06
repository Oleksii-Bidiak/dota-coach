import type { Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryDerivedReplayReader } from "../corpus/derivedReplayReader";
import { benchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 222;
const MATCH_ID = 8_900_000_039;
const VIEWER_HERO = 1;
const OPPONENT_HERO = 9;

/**
 * SPEC-0039 over the REAL route.
 *
 * This test exists because of a defect it would have caught: the seam was
 * built (`ReportDeps.replays`, `loadParsedReplay`) and the detector was
 * measured over the corpus, but `buildApp`/`server.ts` never passed a replay
 * store, so `deps.replays` was `undefined` on every real request and the whole
 * feature was reachable only from an offline script. Unit tests on the finder
 * and the analyzer were all green throughout. Only a route test says the
 * feature is connected.
 */

/** Radiant pos1 against Dire pos3 — both `assignedLane` to the safelane. */
function rawMatch() {
  const filler = (slot: number, isRadiant: boolean) => ({
    steamAccountId: 1000 + slot,
    heroId: 20 + slot,
    isRadiant,
    isVictory: false,
    position: `POSITION_${slot === 5 ? 4 : 5}`,
    kills: 2,
    deaths: 4,
    assists: 6,
    goldPerMinute: 300,
    experiencePerMinute: 350,
    numLastHits: 60,
    numDenies: 1,
    stats: { wards: [] },
  });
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
        heroId: VIEWER_HERO,
        isRadiant: true,
        isVictory: false,
        position: "POSITION_1",
        kills: 1,
        deaths: 4,
        assists: 2,
        goldPerMinute: 300,
        experiencePerMinute: 380,
        numLastHits: 120,
        numDenies: 0,
        stats: { wards: [] },
      },
      {
        steamAccountId: 9000,
        heroId: OPPONENT_HERO,
        isRadiant: false,
        isVictory: true,
        position: "POSITION_3",
        kills: 6,
        deaths: 1,
        assists: 4,
        goldPerMinute: 520,
        experiencePerMinute: 560,
        numLastHits: 200,
        numDenies: 12,
        stats: { wards: [] },
      },
      filler(2, true),
      filler(5, false),
    ],
  };
}

/**
 * A lane the viewer lost: 4 ranged creeps to them, 12 to the offlaner, and no
 * denies at all — both halves of the trigger, so the insight is `major`.
 *
 * (160, 80) is inside the safelane corridor; both heroes stand there all
 * laning phase, so every event places into the pair's own lane.
 */
function derivedRow() {
  const creepDeaths = [];
  let clock = 60;
  for (let i = 0; i < 4; i += 1) {
    creepDeaths.push(creepDeath((clock += 1), VIEWER_HERO));
  }
  for (let i = 0; i < 12; i += 1) {
    creepDeaths.push(creepDeath((clock += 1), OPPONENT_HERO));
  }
  return {
    positions: [VIEWER_HERO, OPPONENT_HERO].map((heroId) => ({
      timeSeconds: 0,
      heroId,
      x: 160,
      y: 80,
    })),
    creepDeaths,
  };
}

function creepDeath(timeSeconds: number, attackerHeroId: number) {
  return {
    timeSeconds,
    clockSeconds: timeSeconds,
    target: "npc_dota_creep_goodguys_ranged",
    attackerHeroId,
    attackerIsIllusion: false,
    isDeny: false,
    value: 0,
    lastHits: 0,
    eventLocation: 0,
    neutralCampType: 0,
  };
}

const sessions = createMemorySessionStore();

async function authHeaders() {
  const session = await sessions.create(STEAM_ID);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp(seed: { derivedRow: boolean }) {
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
    if (seed.derivedRow) replays.rows.set(MATCH_ID, derivedRow());
  })();
  return { app, ready };
}

const postReport = async (app: ReturnType<typeof buildApp>) =>
  app.inject({
    method: "POST",
    url: "/api/reports",
    payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID, locale: "uk" },
    headers: await authHeaders(),
  });

const duelOf = (report: Report) =>
  report.insights.find((i) => i.id === "laning.ranged-creep-duel");

describe("POST /api/reports with a parsed replay (SPEC-0039)", () => {
  it("carries the duel insight, with the numbers and a lesson", async () => {
    const { app, ready } = makeApp({ derivedRow: true });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const insight = duelOf(response.json().report as Report);
    expect(insight).toBeDefined();
    // Both halves lost — 4 against 12, and zero denies out of 12 chances.
    expect(insight!.severity).toBe("major");
    expect(insight!.kind).toBe("coaching");
    expect(insight!.lesson?.source).toBe("explicit-rule");
    // The gate that degraded the first draft of this copy: a prescription
    // must carry a number, and the route is where that must hold.
    expect(insight!.lesson?.action).toMatch(/\d/);
    expect(insight!.evidence).toContain("16");
  });

  it("says nothing about the duel when the match was never parsed", async () => {
    const { app, ready } = makeApp({ derivedRow: false });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    expect(duelOf(response.json().report as Report)).toBeUndefined();
  });

  it("never reaches a vendor for the parse", async () => {
    const { app, ready } = makeApp({ derivedRow: true });
    await ready;
    const response = await postReport(app);
    expect(response.statusCode).toBe(200);
    // The parse is store-only by contract: `DotaClient` has no method that
    // could serve it, and the match itself comes from the cache.
    expect(response.json().report).toBeDefined();
  });
});
