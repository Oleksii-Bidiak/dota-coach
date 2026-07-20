import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryEventStore } from "../events/eventStore";

/**
 * SPEC-0008: server-side event logging. The SPA's actions map 1:1 onto API
 * calls, so every event is asserted straight through the HTTP surface.
 */

const STEAM_ID = 111;
const MATCH_ID = 7654321001;
const T0 = 1_750_000_000;
const HOUR = 3600;

function rawStratzMatch() {
  const self = {
    steamAccountId: STEAM_ID,
    heroId: 1,
    isRadiant: true,
    isVictory: false,
    position: "POSITION_1",
    kills: 8,
    deaths: 9,
    assists: 10,
    goldPerMinute: 412,
    experiencePerMinute: 480,
    numLastHits: 180,
    numDenies: 5,
    imp: -18,
    stats: {
      lastHitsPerMinute: [2, 3, 3, 4, 3, 4, 4, 3, 3, 3, 5, 6],
      deathEvents: [{ time: 250 }, { time: 380 }, { time: 545 }],
    },
  };
  const teammates = [2, 3, 4, 5].map((slot) => ({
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
  }));
  return {
    id: MATCH_ID,
    didRadiantWin: false,
    durationSeconds: 2700,
    startDateTime: T0,
    lobbyType: "RANKED",
    rank: 54,
    players: [self, ...teammates],
  };
}

const rawBenchmark = {
  heroStats: {
    stats: [
      {
        heroId: 1,
        matchCount: 4000,
        goldPerMinute: 520,
        experiencePerMinute: 560,
        cs: 220,
        kills: 9,
        deaths: 7,
        assists: 12,
      },
    ],
  },
};

/** 60-game contrasted history so the period analysis has real windows. */
function contrastedHistory(): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < 60; i += 1) {
    rows.push({
      id: 8_000_000_000 + i,
      durationSeconds: 2400,
      startDateTime: T0 + i * 6 * HOUR,
      rank: 54,
      players: [
        {
          heroId: (i % 3) + 1,
          isVictory: i < 20 ? i % 7 !== 3 : i % 4 === 0,
          position: "POSITION_2",
          kills: 8,
          deaths: i < 20 ? 3 : 9,
          assists: 10,
          goldPerMinute: 500,
          partyId: null,
          imp: 5,
        },
      ],
    });
  }
  return rows.reverse();
}

function fakeClient(history: Record<string, unknown>[] = []): DotaClient {
  return {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: vi.fn(async () => rawStratzMatch()),
    fetchHeroBenchmarkRaw: vi.fn(async () => rawBenchmark),
    fetchPlayerMatchHistoryRaw: vi.fn(
      async (_id: number, page: { take: number; skip: number }) =>
        history.slice(page.skip, page.skip + page.take),
    ),
  };
}

function makeApp(history: Record<string, unknown>[] = []) {
  const events = createMemoryEventStore();
  const app = buildApp({
    deps: { dotaClient: fakeClient(history), cache: createMemoryVendorCache() },
    events,
  });
  return { app, events };
}

async function authHeaders(app: ReturnType<typeof buildApp>) {
  const response = await app.inject({
    method: "POST",
    url: "/api/sessions",
    payload: { steamAccountId: STEAM_ID },
  });
  const { session } = response.json() as { session: { token: string } };
  return { authorization: `Bearer ${session.token}` };
}

describe("event logging (SPEC-0008)", () => {
  it("records session_created on POST /api/sessions", async () => {
    const { app, events } = makeApp();
    await authHeaders(app);
    expect(events.rows).toEqual([
      expect.objectContaining({
        steamAccountId: STEAM_ID,
        type: "session_created",
        payload: {},
      }),
    ]);
  });

  it("records report_generated with stored=false, then stored=true on the re-view", async () => {
    const { app, events } = makeApp();
    const headers = await authHeaders(app);
    const post = () =>
      app.inject({
        method: "POST",
        url: "/api/reports",
        payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID },
        headers,
      });

    const first = await post();
    expect(first.statusCode).toBe(200);
    const { report } = first.json() as {
      report: { locale?: string; focus?: unknown; narrativeSource: string };
    };

    expect((await post()).statusCode).toBe(200);

    const reportEvents = events.rows.filter(
      (row) => row.type === "report_generated",
    );
    expect(reportEvents.map((row) => row.payload)).toEqual([
      {
        matchId: MATCH_ID,
        stored: false,
        locale: report.locale ?? "en",
        hasFocus: report.focus !== undefined,
        narrativeSource: report.narrativeSource,
      },
      expect.objectContaining({ matchId: MATCH_ID, stored: true }),
    ]);
  });

  it("still answers 200 when the event insert fails (fire-and-forget)", async () => {
    const app = buildApp({
      deps: { dotaClient: fakeClient(), cache: createMemoryVendorCache() },
      events: {
        record: () => Promise.reject(new Error("events table missing")),
      },
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/reports",
      payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID },
      headers: await authHeaders(app),
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveProperty("report");
  });

  it("records progress_viewed on the progress route", async () => {
    const { app, events } = makeApp();
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/progress`,
      headers: await authHeaders(app),
    });
    expect(response.statusCode).toBe(200);
    expect(
      events.rows.filter((row) => row.type === "progress_viewed"),
    ).toHaveLength(1);
  });

  it("records period_report_generated on a successful period analysis", async () => {
    const { app, events } = makeApp(contrastedHistory());
    const response = await app.inject({
      method: "POST",
      url: "/api/period-reports",
      payload: { steamAccountId: STEAM_ID },
      headers: await authHeaders(app),
    });
    expect(response.statusCode).toBe(200);
    expect(
      events.rows.filter((row) => row.type === "period_report_generated"),
    ).toHaveLength(1);
  });
});

describe("POST /api/feedback (SPEC-0008)", () => {
  it("stores trimmed feedback with the default locale and answers 201", async () => {
    // No vendor deps on purpose: feedback must work even without a token.
    const events = createMemoryEventStore();
    const app = buildApp({ events });
    const response = await app.inject({
      method: "POST",
      url: "/api/feedback",
      payload: { text: "  дуже добре  " },
      headers: await authHeaders(app),
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ ok: true });
    expect(
      events.rows.filter((row) => row.type === "feedback_submitted"),
    ).toEqual([
      expect.objectContaining({
        steamAccountId: STEAM_ID,
        payload: { text: "дуже добре", locale: "uk" },
      }),
    ]);
  });

  it("rejects whitespace-only and oversized text with the validation envelope", async () => {
    const { app } = makeApp();
    const headers = await authHeaders(app);
    const post = (text: string) =>
      app.inject({
        method: "POST",
        url: "/api/feedback",
        payload: { text },
        headers,
      });

    expect((await post("   ")).statusCode).toBe(400);
    expect((await post("   ")).json().error.code).toBe("VALIDATION");
    expect((await post("x".repeat(2001))).statusCode).toBe(400);
  });

  it("requires a session", async () => {
    const { app } = makeApp();
    const response = await app.inject({
      method: "POST",
      url: "/api/feedback",
      payload: { text: "hello" },
    });
    expect(response.statusCode).toBe(401);
  });

  it("surfaces a failed insert as 500 — the client must keep the text", async () => {
    const app = buildApp({
      events: { record: () => Promise.reject(new Error("insert failed")) },
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/feedback",
      payload: { text: "загубиш — дізнаюсь" },
      headers: await authHeaders(app),
    });
    expect(response.statusCode).toBe(500);
    expect(response.json().error.code).toBe("INTERNAL");
  });
});
