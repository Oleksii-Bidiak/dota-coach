import type { LlmCoach, Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemoryVendorCache } from "../cache/vendorCache";

const STEAM_ID = 111;
const T0 = 1_750_000_000;
const HOUR = 3600;

/** The match the first report is about — every later match id is greater. */
const FOCUS_MATCH_ID = 8_000_000_100;

/**
 * Deep payload for one match. `deaths` drives the report's focus target and,
 * once the match is enriched, the follow-through verdict.
 */
function rawDeepMatch(matchId: number, deaths: number, deathTimes: number[]) {
  const self = {
    steamAccountId: STEAM_ID,
    heroId: 1,
    isRadiant: true,
    isVictory: false,
    position: "POSITION_1",
    kills: 8,
    deaths,
    assists: 10,
    goldPerMinute: 412,
    experiencePerMinute: 480,
    numLastHits: 180,
    numDenies: 5,
    imp: -18,
    stats: {
      lastHitsPerMinute: [2, 3, 3, 4, 3, 4, 4, 3, 3, 3],
      deathEvents: deathTimes.map((time) => ({ time })),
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
    id: matchId,
    didRadiantWin: false,
    durationSeconds: 2700,
    startDateTime: T0,
    lobbyType: "RANKED",
    rank: 54,
    players: [self, ...teammates],
  };
}

/** Raw history row as STRATZ returns it (and as cached in jsonb). */
function rawHistoryRow(matchId: number, index: number, deaths: number) {
  return {
    id: matchId,
    durationSeconds: 2400,
    startDateTime: T0 + index * 6 * HOUR,
    rank: 54,
    players: [
      {
        heroId: 1,
        isVictory: index % 2 === 0,
        position: "POSITION_1",
        kills: 8,
        deaths,
        assists: 10,
        goldPerMinute: 500,
        partyId: null,
      },
    ],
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

interface Scenario {
  /** Ranked history the vendor serves, newest first. */
  history: Record<string, unknown>[];
  /** deaths + death times per match id, for the deep payload. */
  deep: Map<number, { deaths: number; deathTimes: number[] }>;
}

/**
 * The focus match (9 deaths, 3 of them before 10:00) plus `after` games played
 * since, each with `deathsAfter` deaths and one early death.
 */
function scenario(after: number, deathsAfter: number[]): Scenario {
  const deep = new Map([
    [FOCUS_MATCH_ID, { deaths: 9, deathTimes: [250, 380, 545, 900, 1200] }],
  ]);
  const history: Record<string, unknown>[] = [
    rawHistoryRow(FOCUS_MATCH_ID, 0, 9),
  ];
  for (let i = 1; i <= after; i += 1) {
    const matchId = FOCUS_MATCH_ID + i;
    const deaths = deathsAfter[i - 1]!;
    history.push(rawHistoryRow(matchId, i, deaths));
    // One death before 10:00, the rest after — a laning-deaths focus of ≤1 holds.
    deep.set(matchId, {
      deaths,
      deathTimes: [420, ...Array.from({ length: deaths - 1 }, () => 1500)],
    });
  }
  return { history: history.reverse(), deep };
}

function makeApp(data: Scenario, llm?: LlmCoach) {
  const client: DotaClient = {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: vi.fn(async (matchId: number) => {
      const entry = data.deep.get(matchId);
      return rawDeepMatch(matchId, entry?.deaths ?? 5, entry?.deathTimes ?? []);
    }),
    fetchHeroBenchmarkRaw: vi.fn(async () => rawBenchmark),
    fetchPlayerMatchHistoryRaw: vi.fn(
      async (_id: number, page: { take: number; skip: number }) =>
        data.history.slice(page.skip, page.skip + page.take),
    ),
  };
  const app = buildApp({
    deps: { dotaClient: client, cache: createMemoryVendorCache(), llm },
  });
  return { app, client };
}

async function authHeaders(
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) {
  const response = await app.inject({
    method: "POST",
    url: "/api/sessions",
    payload: { steamAccountId },
  });
  const { session } = response.json() as { session: { token: string } };
  return { authorization: `Bearer ${session.token}` };
}

const postReport = async (
  app: ReturnType<typeof buildApp>,
  matchId: number,
  body: Record<string, unknown> = {},
) =>
  app.inject({
    method: "POST",
    url: "/api/reports",
    payload: { steamAccountId: STEAM_ID, matchId, ...body },
    headers: await authHeaders(app),
  });

const getProgress = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/progress`,
    headers: await authHeaders(app, steamAccountId),
  });

describe("persisted reports (SPEC-0006)", () => {
  const grounded =
    "You kept playing for the win and your contribution never stopped. " +
    "The biggest observation is the deaths that fed the enemy tempo. " +
    "Next game: die at most once before the 10:00 mark.";

  it("serves the stored report on a repeat request — 0 LLM calls, identical payload", async () => {
    const llm: LlmCoach = { phraseNarrative: vi.fn(async () => grounded) };
    const { app } = makeApp(scenario(0, []), llm);

    const first = await postReport(app, FOCUS_MATCH_ID);
    const second = await postReport(app, FOCUS_MATCH_ID);

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(llm.phraseNarrative).toHaveBeenCalledTimes(1);
    expect(second.json().report).toEqual(first.json().report);
  });

  it("regenerate inserts a NEW row and both stay readable — the newest wins", async () => {
    const narratives = [grounded, grounded.replace("never stopped", "held up")];
    const llm: LlmCoach = {
      phraseNarrative: vi.fn(async () => narratives.shift() ?? grounded),
    };
    const { app } = makeApp(scenario(0, []), llm);

    const first = await postReport(app, FOCUS_MATCH_ID);
    const regenerated = await postReport(app, FOCUS_MATCH_ID, {
      regenerate: true,
    });
    const afterwards = await postReport(app, FOCUS_MATCH_ID);

    expect(llm.phraseNarrative).toHaveBeenCalledTimes(2);
    expect(regenerated.json().report.narrative).not.toBe(
      first.json().report.narrative,
    );
    // The plain request now serves the newest stored row, not a third run.
    expect(afterwards.json().report).toEqual(regenerated.json().report);
  });

  it("keeps reports session-scoped — another account gets 403", async () => {
    const { app } = makeApp(scenario(0, []));
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/progress`,
      headers: await authHeaders(app, STEAM_ID + 1),
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("FORBIDDEN");
  });
});

describe("focus follow-through (SPEC-0006)", () => {
  /** The report the pipeline produces for the focus match sets a laning focus. */
  async function focusedReport(app: ReturnType<typeof buildApp>) {
    const response = await postReport(app, FOCUS_MATCH_ID);
    const report = response.json().report as Report;
    expect(report.focus?.metricId).toBe("laningDeaths");
    return report;
  }

  it("embeds the минулий-фокус block in the NEXT report, judged on the games since", async () => {
    // Six games since, each with exactly one death before 10:00 → the ≤1
    // laning-deaths focus holds in all six.
    const data = scenario(6, [4, 5, 6, 4, 5, 6]);
    const { app } = makeApp(data);
    await focusedReport(app);

    const next = await postReport(app, FOCUS_MATCH_ID + 6, {});
    const report = next.json().report as Report;

    expect(report.focusProgress).toBeDefined();
    expect(report.focusProgress?.focus.metricId).toBe("laningDeaths");
    expect(report.focusProgress?.gamesConsidered).toBe(6);
    expect(report.focusProgress?.gamesHit).toBe(6);
    expect(report.focusProgress?.verdict).toBe("holding");
    // The report itself still only talks about THIS match.
    expect(report.matchId).toBe(FOCUS_MATCH_ID + 6);
  });

  it("stays silent on the first report — nothing to follow through on yet", async () => {
    const { app } = makeApp(scenario(0, []));
    const report = (await postReport(app, FOCUS_MATCH_ID)).json()
      .report as Report;
    expect(report.focusProgress).toBeUndefined();
  });
});

describe("GET /api/players/:steamAccountId/progress", () => {
  it("answers no-focus before any report carries one", async () => {
    const { app, client } = makeApp(scenario(3, [4, 5, 6]));
    const response = await getProgress(app);

    expect(response.statusCode).toBe(200);
    const { progress } = response.json();
    expect(progress.focusState).toBe("no-focus");
    expect(progress.focusProgress).toBeUndefined();
    // No focus to judge ⇒ no deep fetches, only the history top-up.
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("tracks the stored focus and reports the sample it is judged on", async () => {
    const { app } = makeApp(scenario(6, [4, 5, 6, 4, 5, 6]));
    await postReport(app, FOCUS_MATCH_ID);

    const { progress } = (await getProgress(app)).json();
    expect(progress.focusState).toBe("tracking");
    expect(progress.focusProgress.gamesConsidered).toBe(6);
    expect(progress.focusProgress.verdict).toBe("holding");
  });

  it("says how short the history is instead of faking a trend", async () => {
    const { app } = makeApp(scenario(3, [4, 5, 6]));
    const { progress } = (await getProgress(app)).json();
    expect(progress.statDeltas).toEqual([]);
    // The server default is Ukrainian (SPEC-0007) — pin the product behavior.
    expect(progress.dataCoverage).toContain("збережених ранкед-ігор");
  });

  it("serves the progress texts in English when the query asks for it (SPEC-0007)", async () => {
    const { app } = makeApp(scenario(3, [4, 5, 6]));
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/progress?locale=en`,
      headers: await authHeaders(app),
    });
    expect(response.json().progress.dataCoverage).toContain(
      "stored ranked games",
    );
  });

  it("computes stat deltas once both windows are full", async () => {
    // 21 games: the 10 oldest at 8 deaths, the 10 newest at 4.
    const deaths = [
      ...Array.from({ length: 10 }, () => 8),
      ...Array.from({ length: 10 }, () => 4),
    ];
    const { app } = makeApp(scenario(20, deaths));

    const { progress } = (await getProgress(app)).json();
    const deathsDelta = progress.statDeltas.find(
      (d: { metricId: string }) => d.metricId === "deaths",
    );
    expect(deathsDelta).toMatchObject({
      recentMedian: 4,
      priorMedian: 8,
      delta: -4,
      sampleRecent: 10,
      samplePrior: 10,
    });
  });
});

describe("SPEC-0007 — cross-locale focus follow-through", () => {
  it("renders the follow-through in the language of the report that set the focus", async () => {
    const { app } = makeApp(scenario(6, [4, 5, 6, 4, 5, 6]));
    // The focus-setting report is explicitly English...
    await postReport(app, FOCUS_MATCH_ID, { locale: "en" });

    // ...while the progress view is requested with the uk default.
    const { progress } = (await getProgress(app)).json();
    expect(progress.focusState).toBe("tracking");
    // The quoted focus.text is English, so the whole block stays English —
    // prose must never wrap an English quote in Ukrainian (or vice versa).
    expect(progress.focusProgress.locale).toBe("en");
    expect(progress.focusProgress.focus.text).toMatch(/[a-z]/);
  });
});
