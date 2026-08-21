import { createMemorySessionStore } from "../auth/sessionStore";
import { DELTA_WINDOW, type LlmCoach, type Report } from "@dotacoach/core";
import { DotaClientError, type DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { benchmarkPayload } from "../testing/benchmarkFixtures";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { PROGRESS_HISTORY_GAMES } from "../services/progressService";

const STEAM_ID = 111;
const T0 = 1_750_000_000;
const HOUR = 3600;

/** The match the first report is about — every later match id is greater. */
const FOCUS_MATCH_ID = 8_000_000_100;

/**
 * Deep payload for one match. `deaths` drives the report's focus target and,
 * once the match is enriched, the follow-through verdict.
 */
function rawDeepMatch(
  matchId: number,
  deaths: number,
  deathTimes: number[],
  /** When set, every death is attributed to this enemy hero (SPEC-0005 §1/§4). */
  killerHeroId?: number,
) {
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
      // Neutral cs@10 (60 vs a ~63 bracket average, well inside the -10%..+15%
      // band that fires no finding at all) — 01-06 (D-03/D-08): this fixture's
      // exercising metric was `laningDeaths`, whose focus is gone now that the
      // bare-count target is withdrawn. Keeping `laning.last-hits` silent (not
      // "strength", not "deficit") is what lets `macro.deaths` (a legitimate
      // bracket comparison, unaffected by this change) surface as the tracked
      // focus instead, without inventing a farm strength this fixture never
      // claimed.
      lastHitsPerMinute: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
      deathEvents: deathTimes.map((time) => ({
        time,
        ...(killerHeroId === undefined ? {} : { attacker: killerHeroId }),
      })),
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
  // The enemy draft only matters when deaths are attributed: killer role and
  // lane are read off it (§1 rotation rule, §4 modal killer role).
  const enemies =
    killerHeroId === undefined
      ? []
      : [1, 2, 3, 4, 5].map((slot) => ({
          steamAccountId: 2000 + slot,
          // Slot 2 (mid) is the killer — a cross-lane rotation onto a pos1.
          heroId: slot === 2 ? killerHeroId : 20 + slot,
          isRadiant: false,
          isVictory: true,
          position: `POSITION_${slot}`,
          kills: 7,
          deaths: 4,
          assists: 9,
          goldPerMinute: 450,
          experiencePerMinute: 500,
          numLastHits: 140,
          numDenies: 4,
        }));
  return {
    id: matchId,
    didRadiantWin: false,
    durationSeconds: 2700,
    startDateTime: T0,
    lobbyType: "RANKED",
    rank: 54,
    players: [self, ...teammates, ...enemies],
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

const rawBenchmark = benchmarkPayload({
  csAt35: 220,
  deathsAt35: 7,
  matchCount: 4000,
});

interface Scenario {
  /** Ranked history the vendor serves, newest first. */
  history: Record<string, unknown>[];
  /** deaths + death times per match id, for the deep payload. */
  deep: Map<number, { deaths: number; deathTimes: number[] }>;
  /** When set, deep payloads attribute every death to this enemy hero. */
  killerHeroId?: number;
}

/**
 * The focus match (9 deaths, 3 of them before 10:00) plus `after` games played
 * since, each with `deathsAfter` deaths and one early death.
 *
 * 01-06 (D-03/D-08): `deathTimes` is now fully reconciled with `deaths` (9
 * entries, not 5) — `macro.deaths` (a bracket-relative total-deaths
 * comparison, unaffected by this plan) is what sets the tracked focus below,
 * now that `laning.deaths` no longer offers a bare-count one. The mismatch in
 * the prior 5-entry array happened to disqualify `macro.deaths` from firing
 * at all (`deathsUpToMinute`'s reconciled count never matched `player.deaths`
 * canPraise check), which is exactly why the fixture needs fixing rather than
 * papering over: the fixture's OWN incidental gap, not this plan's target.
 */
function scenario(
  after: number,
  deathsAfter: number[],
  killerHeroId?: number,
): Scenario {
  const deep = new Map([
    [
      FOCUS_MATCH_ID,
      {
        deaths: 9,
        deathTimes: [250, 380, 545, 900, 1200, 1400, 1600, 1800, 2000],
      },
    ],
  ]);
  const history: Record<string, unknown>[] = [
    rawHistoryRow(FOCUS_MATCH_ID, 0, 9),
  ];
  for (let i = 1; i <= after; i += 1) {
    const matchId = FOCUS_MATCH_ID + i;
    const deaths = deathsAfter[i - 1]!;
    history.push(rawHistoryRow(matchId, i, deaths));
    // Total deaths stay <= the bracket's 7-death benchmark, so a `deaths`
    // (macro.deaths) focus of <= 7 holds throughout (01-06, D-03/D-08).
    deep.set(matchId, {
      deaths,
      deathTimes: [420, ...Array.from({ length: deaths - 1 }, () => 1500)],
    });
  }
  return { history: history.reverse(), deep, killerHeroId };
}

function makeApp(data: Scenario, llm?: LlmCoach) {
  const client: DotaClient = {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: vi.fn(async (matchId: number) => {
      const entry = data.deep.get(matchId);
      return rawDeepMatch(
        matchId,
        entry?.deaths ?? 5,
        entry?.deathTimes ?? [],
        data.killerHeroId,
      );
    }),
    fetchHeroBenchmarkRaw: vi.fn(async () => rawBenchmark),
    fetchPlayerMatchHistoryRaw: vi.fn(
      async (_id: number, page: { take: number; skip: number }) =>
        data.history.slice(page.skip, page.skip + page.take),
    ),
  };
  const cache = createMemoryVendorCache();
  const app = buildApp({
    sessions,
    deps: { dotaClient: client, cache, llm },
  });
  return { app, client, cache };
}

/**
 * Sessions are made through the store now: the public mint endpoint is gone
 * (SPEC-0014), so they come from the Steam callback or from an operator.
 */
const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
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
    headers: await authHeaders(),
  });

const getProgress = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/progress`,
    headers: await authHeaders(steamAccountId),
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
      headers: await authHeaders(STEAM_ID + 1),
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("FORBIDDEN");
  });
});

describe("focus follow-through (SPEC-0006)", () => {
  /**
   * The report the pipeline produces for the focus match sets a deaths focus.
   *
   * 01-06 (D-03/D-08): this fixture used to exercise `laning.deaths`'s
   * bare-count `<= 1` focus. That focus is withdrawn (a bare death count
   * cannot separate a deliberate trade from a mistake, and the route that
   * would have told them apart — `trade-outcome` — died on its own
   * pre-registered bar, `docs/DATA-VERDICTS.md` kind rule (v)). With
   * `laning.deaths` no longer offering one, `macro.deaths` — a real
   * bracket-relative comparison over the WHOLE match, untouched by this
   * plan — is what the same fixture now surfaces, and it exercises the same
   * SPEC-0006 follow-through mechanic just as well.
   */
  async function focusedReport(app: ReturnType<typeof buildApp>) {
    const response = await postReport(app, FOCUS_MATCH_ID);
    const report = response.json().report as Report;
    expect(report.focus?.metricId).toBe("deaths");
    return report;
  }

  it("embeds the минулий-фокус block in the NEXT report, judged on the games since", async () => {
    // Six games since, each with 4-6 total deaths → the <= 7 `deaths`
    // (macro.deaths, bracket-relative) focus holds in all six.
    const data = scenario(6, [4, 5, 6, 4, 5, 6]);
    const { app } = makeApp(data);
    await focusedReport(app);

    const next = await postReport(app, FOCUS_MATCH_ID + 6, {});
    const report = next.json().report as Report;

    expect(report.focusProgress).toBeDefined();
    expect(report.focusProgress?.focus.metricId).toBe("deaths");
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

  it("survives on the stored window when the history sync dies (SPEC-0078)", async () => {
    // Before SPEC-0078 a vendor-down sync made loadFocusProgress DROP the
    // block; now the stored window a healthy earlier session left behind
    // carries it. (The first report alone leaves no summaries — its guard
    // returns before any sync — so the window is seeded the SPEC-0002 way.)
    const data = scenario(6, [4, 5, 6, 4, 5, 6]);
    const { app, client, cache } = makeApp(data);
    await cache.putPlayerSummaries(
      STEAM_ID,
      data.history.map((raw) => ({
        matchId: (raw as { id: number }).id,
        raw,
      })),
    );
    await focusedReport(app);

    vi.mocked(client.fetchPlayerMatchHistoryRaw).mockRejectedValue(
      new DotaClientError("VENDOR_ERROR", "STRATZ responded with HTTP 503"),
    );
    const next = await postReport(app, FOCUS_MATCH_ID + 6, {});
    const report = next.json().report as Report;

    expect(report.focusProgress).toBeDefined();
    expect(report.focusProgress?.gamesConsidered).toBe(6);
    expect(report.focusProgress?.verdict).toBe("holding");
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
      headers: await authHeaders(),
    });
    expect(response.json().progress.dataCoverage).toContain(
      "stored ranked games",
    );
  });

  it("pages enough history to fill both delta windows", async () => {
    // What makes the ≥15-game window free: two full windows fit inside the
    // page the progress view already fetches. Raise DELTA_WINDOW past 20 and
    // this fails rather than the deltas quietly never computing.
    expect(PROGRESS_HISTORY_GAMES).toBeGreaterThanOrEqual(DELTA_WINDOW * 2);
  });

  it("computes stat deltas once both windows are full", async () => {
    // Two full windows: the older half at 8 deaths, the newer half at 4.
    const games = DELTA_WINDOW * 2;
    const deaths = [
      ...Array.from({ length: DELTA_WINDOW }, () => 8),
      ...Array.from({ length: DELTA_WINDOW }, () => 4),
    ];
    const { app } = makeApp(scenario(games, deaths));

    const { progress } = (await getProgress(app)).json();
    const deathsDelta = progress.statDeltas.find(
      (d: { metricId: string }) => d.metricId === "deaths",
    );
    expect(deathsDelta).toMatchObject({
      recentMedian: 4,
      priorMedian: 8,
      delta: -4,
      sampleRecent: DELTA_WINDOW,
      samplePrior: DELTA_WINDOW,
    });
  });
});

describe("cross-match death patterns (SPEC-0005 §4)", () => {
  /** Ember Spirit as the enemy mid — every death attributed to it. */
  const EMBER = 106;

  it("stays silent while the payloads are not cached — never fetches for patterns", async () => {
    // No focus exists, so nothing triggers a deep fetch; the cache holds no
    // match payloads and the patterns must simply not appear.
    const { app, client } = makeApp(
      scenario(
        12,
        Array.from({ length: 12 }, () => 5),
        EMBER,
      ),
    );

    const { progress } = (await getProgress(app)).json();
    expect(progress.deathPatterns).toBeUndefined();
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("computes shares over the cached window once payloads carry killers", async () => {
    // Pre-01-06, the tracked focus was `laningDeaths` — a metric that can
    // only be judged from a DEEP payload (it needs death TIMING, absent from
    // the paged history rows), so tracking it deep-fetched every game since
    // as a side effect and death patterns rode along at zero extra cost. The
    // tracked focus is now `deaths` (macro.deaths, 01-06/D-03/D-08), which is
    // computable straight off the paged history row's own `deaths` field —
    // correctly no deep fetch is needed to judge it, so this test populates
    // the cache itself, the way an earlier session's own reports would have.
    const { app, client, cache } = makeApp(
      scenario(
        20,
        Array.from({ length: 20 }, () => 5),
        EMBER,
      ),
    );
    for (let i = 1; i <= 20; i += 1) {
      const matchId = FOCUS_MATCH_ID + i;
      await cache.putMatch(matchId, await client.fetchMatchRaw(matchId));
    }
    await postReport(app, FOCUS_MATCH_ID);

    const { progress } = (await getProgress(app)).json();
    const patterns = progress.deathPatterns;
    expect(patterns).toBeDefined();
    expect(patterns.gamesWithKillerData).toBeGreaterThanOrEqual(10);
    // Every death in the fixture is the enemy mid killing a pos1 cross-lane.
    expect(patterns.modalKillerRole.role).toBe("pos2");
    expect(patterns.rotationShare.count).toBeGreaterThan(0);
    expect(patterns.firstDeathRotationShare.text).toContain("з");
  });

  it("keeps the patterns out when killer identity is missing from payloads", async () => {
    // Same flow, but the cached payloads carry no attacker (pre-2026-07-13
    // cache rows behave exactly like this and are never re-fetched).
    const { app } = makeApp(
      scenario(
        20,
        Array.from({ length: 20 }, () => 5),
      ),
    );
    await postReport(app, FOCUS_MATCH_ID);

    const { progress } = (await getProgress(app)).json();
    expect(progress.deathPatterns).toBeUndefined();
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

describe("SPEC-0017 §F — the chosen goal outranks the report focus", () => {
  it("judges the goal the player chose, through the real app wiring", async () => {
    // Pins the `focuses` line in buildApp's deps (found missing 2026-08-16,
    // SPEC-0071 wave): without it the chosen-focus branch of
    // generateProgressReport was unreachable from a real request and progress
    // silently kept judging the report-derived focus.
    const { app } = makeApp(
      scenario(
        15,
        Array.from({ length: 15 }, () => 5),
      ),
    );
    const headers = await authHeaders();
    const chosen = await app.inject({
      method: "POST",
      url: `/api/players/${STEAM_ID}/focuses`,
      payload: { metricId: "deaths" },
      headers,
    });
    expect(chosen.statusCode).toBe(200);

    // No stored report exists, so "tracking" can only come from the chosen goal.
    const { progress } = (await getProgress(app)).json();
    expect(progress.focusState).toBe("tracking");
    expect(progress.focusProgress.focus.metricId).toBe("deaths");
    // Every history game STARTED before the goal was chosen — none may count.
    expect(progress.focusProgress.gamesConsidered).toBe(0);
    expect(progress.focusProgress.verdict).toBe("insufficient-data");
  });
});

describe("vendor-down progress (SPEC-0078, ADR-0023 stage A2)", () => {
  // Only the history sync fails in these tests — the deep-payload and
  // benchmark doors stay healthy on purpose, isolating the SPEC-0078 path.
  async function seededVendorDownApp() {
    const data = scenario(3, [2, 2, 2]);
    const { app, cache, client } = makeApp(data);
    // The stored window: what a healthy earlier session left behind.
    await cache.putPlayerSummaries(
      STEAM_ID,
      data.history.map((raw) => ({
        matchId: (raw as { id: number }).id,
        raw,
      })),
    );
    return { app, cache, client };
  }

  it("serves the stored window with the stale line when the sync fails", async () => {
    const { app, client } = await seededVendorDownApp();
    vi.mocked(client.fetchPlayerMatchHistoryRaw).mockRejectedValue(
      new DotaClientError("VENDOR_ERROR", "STRATZ responded with HTTP 503"),
    );

    const response = await getProgress(app);
    expect(response.statusCode).toBe(200);
    const { progress } = response.json();
    // The verdicts run over the stored games and SAY the window is stale
    // (the route's default locale is uk).
    expect(progress.historyGames).toBe(4);
    expect(progress.dataCoverage).toContain("синхронізація історії недоступна");
  });

  it("keeps today's vendor error when nothing is stored", async () => {
    const { app, client } = makeApp(scenario(0, []));
    vi.mocked(client.fetchPlayerMatchHistoryRaw).mockRejectedValue(
      new DotaClientError("VENDOR_ERROR", "STRATZ responded with HTTP 503"),
    );

    const response = await getProgress(app);
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe("VENDOR_ERROR");
  });

  it("propagates NOT_FOUND even over a stored window — an answer about the account, not an outage", async () => {
    const { app, client } = await seededVendorDownApp();
    vi.mocked(client.fetchPlayerMatchHistoryRaw).mockRejectedValue(
      new DotaClientError("NOT_FOUND", "STRATZ has no data for this account"),
    );

    const response = await getProgress(app);
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("NOT_FOUND");
  });

  it("a healthy sync carries no stale line", async () => {
    const { app } = makeApp(scenario(3, [2, 2, 2]));
    const { progress } = (await getProgress(app)).json();
    expect(progress.dataCoverage ?? "").not.toContain(
      "синхронізація історії недоступна",
    );
  });
});
