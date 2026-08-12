import { BRACKETS, type Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { benchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 111;
const MATCH_ID = 8_900_000_003;

/**
 * SPEC-0054: a match whose lobby carries no average rank used to be REFUSED
 * (`BRACKET_UNRESOLVED`, 422). It now composes a report without its comparison
 * half. The prohibition these tests exist to pin is the one the floor rules
 * never permit: no neighbouring bracket may stand in as a proxy.
 */

/** Ranked, but `rank: null` — the uncalibrated lobby, pos5 with one death. */
function rawUncalibratedMatch() {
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
    stats: { wards: [] },
  }));
  return {
    id: MATCH_ID,
    didRadiantWin: false,
    durationSeconds: 2300,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    // The whole point: a REAL player whose rank is not on record. STRATZ sends
    // null here and `bracketFromRankTier` correctly refuses to guess.
    rank: null,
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
        stats: { deathEvents: [{ time: 700, attacker: 9 }], wards: [] },
      },
      ...teammates,
    ],
  };
}

/**
 * Viewer parked at (100,100); Mirana crosses from (60,180) for the kill —
 * the SPEC-0028 dead-map scenario, shaped exactly as in
 * `reportPlayback.test.ts` so this file tests the BRACKET's absence and
 * nothing else.
 */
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

const sessions = createMemorySessionStore();

async function authHeaders() {
  const session = await sessions.create(STEAM_ID);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp({ playbackRow = false } = {}) {
  const cache = createMemoryVendorCache();
  const playback = createMemoryPlaybackStore([]);
  const client = {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: vi.fn(async () => rawUncalibratedMatch()),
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
    await cache.putMatch(MATCH_ID, rawUncalibratedMatch());
    if (playbackRow) await playback.putPlayback(MATCH_ID, rawPlayback());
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

describe("POST /api/reports for an uncalibrated player (SPEC-0054)", () => {
  it("returns a report instead of refusing the match", async () => {
    const { app, ready } = makeApp();
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;
    expect(report.insights.length).toBeGreaterThan(0);
    // The rank state is absent from the payload rather than guessed at.
    expect(report.bracket).toBeUndefined();
  });

  it("consults NO bracket benchmark — the proxy prohibition", async () => {
    const { app, client, ready } = makeApp();
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    // A calibrated match fetches two (own pair + pair up). Here: none, so
    // there is no table a neighbouring bracket could have been read from.
    expect(client.fetchHeroBenchmarkRaw).not.toHaveBeenCalled();
    const report = response.json().report as Report;
    for (const insight of report.insights) {
      expect(insight.metric).toBeUndefined();
      // Belt and braces: no rendered string names ANY bracket, so a proxy
      // could not reach the reader even through copy.
      const text = `${insight.title} ${insight.evidence} ${insight.lesson?.why ?? ""} ${insight.lesson?.action ?? ""}`;
      for (const bracket of BRACKETS) expect(text).not.toContain(bracket);
    }
  });

  it("still carries the tier-3 mechanism when playback was captured", async () => {
    const { app, client, ready } = makeApp({ playbackRow: true });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;
    // The mechanism that needs no bracket survives losing the comparison half
    // — which is the whole claim of this spec.
    const insight = report.insights.find(
      (i) => i.id === "macro.dead-map-death",
    );
    expect(insight).toBeDefined();
    expect(insight!.kind).toBe("coaching");
    expect(insight!.lesson?.source).toBe("explicit-rule");
    expect(insight!.timestamps).toEqual([700]);
    expect(client.fetchHeroBenchmarkRaw).not.toHaveBeenCalled();
  });
});
