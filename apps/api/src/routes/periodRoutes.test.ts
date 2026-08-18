import type { DotaClient } from "@dotacoach/dota-client";
import { DotaClientError } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { createMemorySessionStore } from "../auth/sessionStore";
import { buildApp, type AppDeps } from "../app";
import {
  BudgetExhaustedError,
  createBudgetedFetch,
  createMemoryCallBudget,
} from "../budget/callBudget";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { emptyBenchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 111;
const HOUR = 3600;
const T0 = 1_750_000_000;

/** Raw history row exactly as STRATZ returns it (and as cached in jsonb). */
function rawHistoryRow(index: number, overrides: Record<string, unknown> = {}) {
  const player = {
    heroId: (index % 3) + 1,
    isVictory: index % 2 === 0,
    position: "POSITION_2",
    kills: 8,
    deaths: 5,
    assists: 10,
    goldPerMinute: 500,
    partyId: null,
    imp: 5,
    ...(overrides["player"] as Record<string, unknown> | undefined),
  };
  return {
    id: 8_000_000_000 + index,
    durationSeconds: 2400,
    startDateTime: T0 + index * 6 * HOUR,
    rank: 54,
    players: [player],
    ...overrides,
    player: undefined,
  };
}

/** 60 games chronologically: strong start (17/20), mixed middle, slump (5/20). */
function contrastedRows(): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < 60; i += 1) {
    const won = i < 20 ? i % 7 !== 3 : i < 40 ? i % 2 === 0 : i % 4 === 0;
    rows.push(
      rawHistoryRow(i, { player: { isVictory: won, deaths: i < 20 ? 3 : 9 } }),
    );
  }
  return rows.reverse(); // vendor returns newest first
}

/** Deep payload for enrichment — the requesting player plus one teammate. */
function rawDeepMatch(matchId: number) {
  const base = {
    isRadiant: true,
    isVictory: true,
    position: "POSITION_2",
    kills: 6,
    deaths: 4,
    assists: 9,
    goldPerMinute: 500,
    experiencePerMinute: 520,
    numLastHits: 200,
    numDenies: 10,
  };
  return {
    id: matchId,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: T0,
    lobbyType: "RANKED",
    rank: 54,
    players: [
      { ...base, steamAccountId: STEAM_ID },
      { ...base, steamAccountId: 999, kills: 9 },
    ],
  };
}

function buildDeps(
  rows: Record<string, unknown>[],
  overrides: Partial<DotaClient> = {},
) {
  const history = vi.fn(
    async (_id: number, page: { take: number; skip: number }) =>
      rows.slice(page.skip, page.skip + page.take),
  );
  const deep = vi.fn(async (matchId: number) => rawDeepMatch(matchId));
  const client: DotaClient = {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: deep,
    fetchHeroBenchmarkRaw: vi.fn(async () => emptyBenchmarkPayload),
    fetchPlayerMatchHistoryRaw: history,
    ...overrides,
  };
  const deps: AppDeps = {
    dotaClient: client,
    cache: createMemoryVendorCache(),
  };
  return { deps, history, deep };
}

/**
 * Data routes are bearer-gated (SPEC-0001 v1b). Sessions come from the store:
 * the public mint endpoint is gone (SPEC-0014).
 */
const sessions = createMemorySessionStore();

const post = async (
  app: ReturnType<typeof buildApp>,
  body: Record<string, unknown>,
) => {
  const session = await sessions.create(
    typeof body["steamAccountId"] === "number"
      ? body["steamAccountId"]
      : STEAM_ID,
  );
  return app.inject({
    method: "POST",
    url: "/api/period-reports",
    payload: body,
    headers: {
      authorization: `Bearer ${session.token}`,
    },
  });
};

describe("POST /api/period-reports", () => {
  it("returns a period report with windows, findings and one focus", async () => {
    const { deps } = buildDeps(contrastedRows());
    const app = buildApp({ sessions, deps });

    const response = await post(app, {
      steamAccountId: STEAM_ID,
      historySize: 100,
    });

    expect(response.statusCode).toBe(200);
    const { report } = response.json() as {
      report: {
        best: { winrate: number; games: number };
        worst: { winrate: number };
        findings: { factor: string }[];
        developmentFocus: string;
      };
    };
    expect(report.best.games).toBe(20);
    expect(report.best.winrate).toBeGreaterThan(report.worst.winrate);
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
    expect(report.findings.length).toBeLessThanOrEqual(6);
    expect(report.developmentFocus.length).toBeGreaterThan(0);
  });

  it("costs zero vendor calls on a repeat analysis (SPEC-0002)", async () => {
    const { deps, history, deep } = buildDeps(contrastedRows());
    const app = buildApp({ sessions, deps });

    expect((await post(app, { steamAccountId: STEAM_ID })).statusCode).toBe(
      200,
    );
    const historyCalls = history.mock.calls.length;
    const deepCalls = deep.mock.calls.length;
    expect(historyCalls).toBeGreaterThan(0);

    expect((await post(app, { steamAccountId: STEAM_ID })).statusCode).toBe(
      200,
    );
    expect(history.mock.calls.length).toBe(historyCalls);
    expect(deep.mock.calls.length).toBe(deepCalls);
  });

  it("ingests a long history in ≤ ceil(historySize/100) page calls (SPEC-0002)", async () => {
    // 250 rows: strong first hundred (90%), weak tail (10%). The contrast is
    // this extreme on purpose: at n=200 the shuffled-null p95 is 55–60 pp
    // (measured 2026-08-03), so the old 70%/30% fixture (40 pp gap) would be
    // gated as indistinguishable from the player's own noise.
    const long = Array.from({ length: 250 }, (_, i) =>
      rawHistoryRow(i, {
        player: { isVictory: i < 100 ? i % 10 < 9 : i % 10 < 1 },
      }),
    ).reverse();
    const { deps, history } = buildDeps(long);
    const app = buildApp({ sessions, deps });

    const response = await post(app, {
      steamAccountId: STEAM_ID,
      historySize: 200,
    });
    expect(response.statusCode).toBe(200);
    expect(history.mock.calls.length).toBe(2); // 2 × take:100, no more
  });

  it("re-pages the history when refresh is requested", async () => {
    const { deps, history } = buildDeps(contrastedRows());
    const app = buildApp({ sessions, deps });

    await post(app, { steamAccountId: STEAM_ID });
    const historyCalls = history.mock.calls.length;
    await post(app, { steamAccountId: STEAM_ID, refresh: true });
    expect(history.mock.calls.length).toBeGreaterThan(historyCalls);
  });

  it("answers 422 NO_HISTORY for a thin ranked history", async () => {
    const { deps } = buildDeps(contrastedRows().slice(0, 10));
    const app = buildApp({ sessions, deps });

    const response = await post(app, { steamAccountId: STEAM_ID });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe("NO_HISTORY");
  });

  it("answers 422 WINDOWS_INDISTINGUISHABLE on a steady winrate", async () => {
    const uniform = Array.from({ length: 60 }, (_, i) =>
      rawHistoryRow(i, { player: { isVictory: i % 2 === 0 } }),
    ).reverse();
    const { deps } = buildDeps(uniform);
    const app = buildApp({ sessions, deps });

    const response = await post(app, { steamAccountId: STEAM_ID });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe("WINDOWS_INDISTINGUISHABLE");
  });

  it("still reports when deep enrichment fails (degrades, never fakes)", async () => {
    const { deps } = buildDeps(contrastedRows(), {
      fetchMatchRaw: vi.fn(async () => {
        throw new DotaClientError("NOT_FOUND", "not parsed");
      }),
    });
    const app = buildApp({ sessions, deps });

    const response = await post(app, { steamAccountId: STEAM_ID });
    expect(response.statusCode).toBe(200);
  });

  it("rejects an out-of-range history size with the validation envelope", async () => {
    const { deps } = buildDeps(contrastedRows());
    const app = buildApp({ sessions, deps });

    const response = await post(app, {
      steamAccountId: STEAM_ID,
      historySize: 5000,
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("VALIDATION");
  });

  it("maps an exhausted call budget to 429 QUOTA_BUDGET", async () => {
    const { deps } = buildDeps(contrastedRows(), {
      fetchPlayerMatchHistoryRaw: vi.fn(async () => {
        throw new BudgetExhaustedError("stratz", 8000);
      }),
    });
    const app = buildApp({ sessions, deps });

    const response = await post(app, { steamAccountId: STEAM_ID });
    expect(response.statusCode).toBe(429);
    expect(response.json().error.code).toBe("QUOTA_BUDGET");
  });

  it("answers 503 without vendor configuration", async () => {
    const app = buildApp({ sessions });
    const response = await post(app, { steamAccountId: STEAM_ID });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("NOT_CONFIGURED");
  });
});

describe("vendor call budget", () => {
  it("refuses calls past the daily cap and counts retries too", async () => {
    const budget = createMemoryCallBudget({ stratz: 2 });
    const inner = vi.fn(async () => new Response("{}", { status: 200 }));
    const budgeted = createBudgetedFetch(
      inner as unknown as typeof fetch,
      budget,
      "stratz",
    );

    await budgeted("https://example.test");
    await budgeted("https://example.test");
    await expect(budgeted("https://example.test")).rejects.toBeInstanceOf(
      BudgetExhaustedError,
    );
    expect(inner).toHaveBeenCalledTimes(2);
  });

  it("resets the counter on the next UTC day", async () => {
    let now = Date.UTC(2026, 6, 4, 23, 59);
    const budget = createMemoryCallBudget({ stratz: 1 }, () => now);
    await budget.consume("stratz");
    await expect(budget.consume("stratz")).rejects.toBeInstanceOf(
      BudgetExhaustedError,
    );
    now = Date.UTC(2026, 6, 5, 0, 1);
    await expect(budget.consume("stratz")).resolves.toBeUndefined();
  });
});

describe("vendor-down period report (SPEC-0078, ADR-0023 stage A2)", () => {
  const vendorDown = () =>
    vi.fn(async () => {
      throw new DotaClientError(
        "VENDOR_ERROR",
        "STRATZ responded with HTTP 503",
      );
    });

  it("serves the stored window with the stale line on a failed refresh", async () => {
    const rows = contrastedRows();
    const { deps } = buildDeps(rows, {
      fetchPlayerMatchHistoryRaw: vendorDown(),
    });
    // The stored window a healthy earlier session left behind.
    await deps.cache.putPlayerSummaries(
      STEAM_ID,
      rows.map((raw) => ({ matchId: (raw as { id: number }).id, raw })),
    );
    const app = buildApp({ sessions, deps });

    const response = await post(app, {
      steamAccountId: STEAM_ID,
      refresh: true,
      locale: "uk",
    });
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.dataCoverage).toContain("синхронізація історії недоступна");
    // The analysis itself ran over the stored games, not a stub.
    expect(report.best.winrate).toBeGreaterThan(report.worst.winrate);
  });

  it("keeps today's vendor error on a cold cache — below the sample floor nothing is served", async () => {
    const { deps } = buildDeps([], {
      fetchPlayerMatchHistoryRaw: vendorDown(),
    });
    const app = buildApp({ sessions, deps });

    const response = await post(app, { steamAccountId: STEAM_ID });
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe("VENDOR_ERROR");
  });

  it("a healthy refresh carries no stale line", async () => {
    const { deps } = buildDeps(contrastedRows());
    const app = buildApp({ sessions, deps });

    const response = await post(app, {
      steamAccountId: STEAM_ID,
      refresh: true,
      locale: "uk",
    });
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.dataCoverage ?? "").not.toContain(
      "синхронізація історії недоступна",
    );
  });
});
