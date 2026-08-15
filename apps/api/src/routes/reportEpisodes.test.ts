import type { Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryPlaybackStore } from "../corpus/playbackStore";
import { benchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 222;
const MATCH_ID = 8_900_000_003;
const SLARK = 93;

/**
 * SPEC-0070 end to end: the report route serves the episodes block and a
 * knowledge-base verdict — the connectedness proof the spec demands (the
 * SPEC-0039/0043 lesson: only a route test shows the assembly is wired).
 *
 * The scenario fires `episode:slark:outnumbered-brawl` from playback alone:
 * the Slark viewer dies at 11:40 with three enemies standing in his region —
 * presence is the one factor the rule needs, and positions are the one
 * stream a playback row carries.
 */

/** Per-second positions — the cadence the alive test expects. */
function samples(x: number, y: number, until: number) {
  const events = [];
  for (let t = 0; t <= until; t += 1) events.push({ time: t, x, y });
  return events;
}

function rawMatch() {
  const enemy = (slot: number) => ({
    steamAccountId: 9000 + slot,
    heroId: 20 + slot,
    isRadiant: false,
    isVictory: true,
    position: `POSITION_${slot}`,
    kills: 4,
    deaths: 2,
    assists: 4,
    goldPerMinute: 450,
    experiencePerMinute: 480,
    numLastHits: 150,
    numDenies: 5,
    stats: { wards: [] },
  });
  return {
    id: MATCH_ID,
    didRadiantWin: false,
    durationSeconds: 2100,
    startDateTime: 1_753_700_000,
    lobbyType: "RANKED",
    rank: 54,
    players: [
      {
        steamAccountId: STEAM_ID,
        heroId: SLARK,
        isRadiant: true,
        isVictory: false,
        position: "POSITION_1",
        kills: 3,
        deaths: 1,
        assists: 2,
        goldPerMinute: 420,
        experiencePerMinute: 500,
        numLastHits: 160,
        numDenies: 6,
        stats: {
          deathEvents: [{ time: 700, attacker: 21 }],
          wards: [],
        },
      },
      {
        steamAccountId: 1002,
        heroId: 12,
        isRadiant: true,
        isVictory: false,
        position: "POSITION_5",
        kills: 1,
        deaths: 4,
        assists: 6,
        goldPerMinute: 250,
        experiencePerMinute: 280,
        numLastHits: 30,
        numDenies: 1,
        stats: { wards: [] },
      },
      enemy(1),
      enemy(2),
      enemy(3),
    ],
  };
}

/** Everybody alive with fresh samples; the three enemies share the viewer's
 * region at the death instant. */
function rawPlayback() {
  const player = (
    heroId: number,
    isRadiant: boolean,
    steamAccountId: number,
    x: number,
    y: number,
  ) => ({
    steamAccountId,
    heroId,
    isRadiant,
    playbackData: {
      playerUpdatePositionEvents: samples(x, y, 800),
      csEvents: [],
      buyBackEvents: [],
      runeEvents: [],
      purchaseEvents: [],
    },
  });
  return {
    id: MATCH_ID,
    durationSeconds: 2100,
    players: [
      player(SLARK, true, STEAM_ID, 100, 140),
      player(12, true, 1002, 70, 100),
      player(21, false, 9001, 101, 141),
      player(22, false, 9002, 99, 139),
      player(23, false, 9003, 102, 138),
    ],
  };
}

const sessions = createMemorySessionStore();

async function authHeaders() {
  const session = await sessions.create(STEAM_ID);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp(seed: { playbackRow: boolean }) {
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
    await cache.putMatch(MATCH_ID, rawMatch());
    if (seed.playbackRow) await playback.putPlayback(MATCH_ID, rawPlayback());
  })();
  return { app, ready };
}

const postReport = async (
  app: ReturnType<typeof buildApp>,
  locale: "en" | "uk" = "uk",
) =>
  app.inject({
    method: "POST",
    url: "/api/reports",
    payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID, locale },
    headers: await authHeaders(),
  });

describe("POST /api/reports — episodes and verdicts end to end (SPEC-0070)", () => {
  it("serves the episodes block and the knowledge-base verdict", async () => {
    const { app, ready } = makeApp({ playbackRow: true });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;

    expect(report.episodes).toHaveLength(1);
    expect(report.episodes?.[0]?.clockSeconds).toBe(700);
    expect(report.episodes?.[0]?.enemiesSameRegion).toBe(3);
    expect(report.episodes?.[0]?.firedRuleIds).toEqual([
      "episode:slark:outnumbered-brawl",
    ]);
    // Playback-only coverage: the forward factors are honestly absent.
    expect(report.episodes?.[0]?.partial).toBe(true);
    expect(report.episodes?.[0]?.unionDisabledSeconds).toBeUndefined();

    const verdict = report.insights.find(
      (i) => i.id === "episode:slark:outnumbered-brawl",
    );
    expect(verdict).toBeDefined();
    expect(verdict?.kind).toBe("coaching");
    expect(verdict?.lesson?.source).toBe("episode-rule");
    // One matched episode ⇒ minor (the stated composition rule).
    expect(verdict?.severity).toBe("minor");
    // The uk locale rendered the rule's own uk text.
    expect(verdict?.lesson?.why).toContain("Slark створений ловити");
  });

  it("keeps the episodes block on a RE-VIEW — the stored round trip carries it", async () => {
    const { app, ready } = makeApp({ playbackRow: true });
    await ready;

    // First request generates and persists; the second serves the stored
    // structured row (ADR-0006). The block must survive the round trip —
    // review finding: it silently vanished on every re-view before the pin.
    await postReport(app);
    const second = await postReport(app);

    expect(second.statusCode).toBe(200);
    const report = second.json().report as Report;
    expect(report.episodes).toHaveLength(1);
    expect(report.episodes?.[0]?.firedRuleIds).toEqual([
      "episode:slark:outnumbered-brawl",
    ]);
  });

  it("serves the pre-episode report untouched when no positions exist", async () => {
    const { app, ready } = makeApp({ playbackRow: false });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    const report = response.json().report as Report;
    expect(report.episodes).toBeUndefined();
    expect(report.insights.some((i) => i.id.startsWith("episode:"))).toBe(
      false,
    );
  });
});
