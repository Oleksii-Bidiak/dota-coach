import type { Report } from "@dotacoach/core";
import type {
  CoachInsight,
  LlmCoach,
  MatchSummary,
  NarrativeRequest,
} from "@dotacoach/core";
import { DotaClientError, type DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryReportStore } from "../reports/reportStore";
import { buildApp } from "../app";
import {
  benchmarkPayload,
  emptyBenchmarkPayload,
} from "../testing/benchmarkFixtures";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { LlmError } from "../llm/localLlm";

const STEAM_ID = 111;
const MATCH_ID = 7654321001;

const summaries: MatchSummary[] = [
  {
    matchId: MATCH_ID,
    heroId: 1,
    won: false,
    durationSeconds: 2700,
    startDateTime: 1751500000,
    kills: 8,
    deaths: 9,
    assists: 10,
  },
];

/** Raw STRATZ shapes as the vendor returns them (and as cached in jsonb). */
function rawStratzPlayer(overrides: Record<string, unknown> = {}) {
  return {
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
    // Kept after SPEC-0051 stopped selecting it: the cache is append-only and
    // every one of its 2,436 rows still carries this field. The route must
    // keep serving them.
    imp: -18,
    stats: {
      lastHitsPerMinute: [2, 3, 3, 4, 3, 4, 4, 3, 3, 3, 5, 6],
      // Nine events for nine deaths: the detectors count TIMESTAMPS since
      // SPEC-0009, so a payload with `deaths: 9` and three events describes a
      // player who cannot exist — and would be measured as a 3-death game.
      deathEvents: [
        { time: 250 },
        { time: 380 },
        { time: 545 },
        { time: 1200 },
        { time: 1500 },
        { time: 1710 },
        { time: 1900 },
        { time: 2050 },
        { time: 2090 },
      ],
    },
    ...overrides,
  };
}

function rawStratzMatch(overrides: Record<string, unknown> = {}) {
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
    startDateTime: 1751500000,
    lobbyType: "RANKED",
    rank: 54,
    players: [rawStratzPlayer(), ...teammates],
    ...overrides,
  };
}

const rawBenchmark = benchmarkPayload({
  csAt35: 220,
  deathsAt35: 7,
  matchCount: 4000,
});

/** Pair-up (divine) benchmark: visibly fewer deaths so §3 has a direction. */
const rawHigherBenchmark = benchmarkPayload({
  csAt35: 240,
  deathsAt35: 5.1,
  matchCount: 2500,
});

function fakeClient(overrides: Partial<DotaClient> = {}): DotaClient {
  return {
    fetchRecentRankedMatches: vi.fn(async () => summaries),
    fetchMatchRaw: vi.fn(async () => rawStratzMatch()),
    // The report bracket is legend; SPEC-0005 §3 fetches the divine pair too.
    fetchHeroBenchmarkRaw: vi.fn(async (_heroId: number, bracket: string) =>
      bracket === "divine" ? rawHigherBenchmark : rawBenchmark,
    ),
    fetchPlayerMatchHistoryRaw: vi.fn(async () => []),
    ...overrides,
  };
}

function makeApp(client: DotaClient = fakeClient(), llm?: LlmCoach) {
  const cache = createMemoryVendorCache();
  return {
    app: buildApp({ sessions, deps: { dotaClient: client, cache, llm } }),
    client,
    cache,
  };
}

/**
 * Data routes are bearer-gated (SPEC-0001 v1b). Sessions are made through the
 * store now: the public mint endpoint is gone (SPEC-0014), so they come from
 * the Steam callback or from an operator.
 */
const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

describe("GET /api/players/:steamAccountId/matches", () => {
  it("returns the recent ranked matches list", async () => {
    const { app } = makeApp();
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches?limit=5`,
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ matches: summaries, source: "live" });
  });

  /** A raw history row exactly as SPEC-0002 caches it in jsonb. */
  function rawHistoryRow(matchId: number, rank: number | null = 54) {
    return {
      id: matchId,
      durationSeconds: 2400,
      startDateTime: 1751400000,
      rank,
      players: [
        {
          heroId: 14,
          isVictory: true,
          position: "POSITION_3",
          kills: 4,
          deaths: 2,
          assists: 11,
          goldPerMinute: 430,
          partyId: null,
        },
      ],
    };
  }

  it("serves the stored window when the vendor fails and rows exist (SPEC-0076)", async () => {
    const { app, cache } = makeApp(
      fakeClient({
        fetchRecentRankedMatches: vi.fn(async () => {
          throw new DotaClientError(
            "VENDOR_ERROR",
            "STRATZ responded with HTTP 503",
          );
        }),
      }),
    );
    await cache.putPlayerSummaries(
      STEAM_ID,
      [101, 102, 103].map((matchId) => ({
        matchId,
        raw: rawHistoryRow(matchId),
      })),
    );
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches?limit=2`,
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.source).toBe("cache");
    // Newest first (ids grow over time), truncated to the requested limit.
    expect(body.matches.map((m: MatchSummary) => m.matchId)).toEqual([
      103, 102,
    ]);
    // Mapped through the vendor edge with the same optional enrichment the
    // live path has: position → role, lobby rank tier → bracket.
    expect(body.matches[0]).toMatchObject({
      heroId: 14,
      won: true,
      kills: 4,
      role: "pos3",
      bracket: "legend",
    });
  });

  it("keeps today's vendor error when the stored window is empty (SPEC-0076)", async () => {
    const { app } = makeApp(
      fakeClient({
        fetchRecentRankedMatches: vi.fn(async () => {
          throw new DotaClientError(
            "VENDOR_ERROR",
            "STRATZ responded with HTTP 503",
          );
        }),
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe("VENDOR_ERROR");
  });

  it("propagates vendor NOT_FOUND even when stored rows exist — it is an answer about the account, not an outage (SPEC-0076)", async () => {
    const { app, cache } = makeApp(
      fakeClient({
        fetchRecentRankedMatches: vi.fn(async () => {
          throw new DotaClientError(
            "NOT_FOUND",
            "STRATZ has no data for this Steam account — check the id, and make sure the Dota profile is public (Expose Public Match Data)",
          );
        }),
      }),
    );
    await cache.putPlayerSummaries(STEAM_ID, [
      { matchId: 101, raw: rawHistoryRow(101) },
    ]);
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("NOT_FOUND");
  });

  it("rejects a malformed steam id with the validation envelope", async () => {
    const { app } = makeApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/players/not-a-number/matches",
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("VALIDATION");
  });

  it("maps vendor NOT_FOUND to a 404 envelope with actionable text", async () => {
    const { app } = makeApp(
      fakeClient({
        fetchRecentRankedMatches: vi.fn(async () => {
          throw new DotaClientError(
            "NOT_FOUND",
            "STRATZ has no data for this Steam account — check the id, and make sure the Dota profile is public (Expose Public Match Data)",
          );
        }),
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.message).toContain("public");
  });

  it("maps vendor rate limiting to 429", async () => {
    const { app } = makeApp(
      fakeClient({
        fetchRecentRankedMatches: vi.fn(async () => {
          throw new DotaClientError("RATE_LIMITED", "try again in a minute");
        }),
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(429);
    expect(response.json().error.code).toBe("RATE_LIMITED");
  });
});

describe("POST /api/reports", () => {
  async function post(
    app: ReturnType<typeof buildApp>,
    body: Record<string, unknown>,
  ) {
    // The session matches the requested account; the FORBIDDEN case has its own test.
    const sessionAccount =
      typeof body["steamAccountId"] === "number"
        ? body["steamAccountId"]
        : STEAM_ID;
    return app.inject({
      method: "POST",
      url: "/api/reports",
      payload: body,
      headers: await authHeaders(sessionAccount),
    });
  }

  it("generates a spec-0001 report for a ranked match", async () => {
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.matchId).toBe(MATCH_ID);
    expect(report.bracket).toBe("legend");
    expect(report.role).toBe("pos1");
    expect(report.insights.length).toBeGreaterThanOrEqual(4);
    expect(report.insights.length).toBeLessThanOrEqual(7);
    // SPEC-0070 killed the fallback strength («похвала має заробити місце»):
    // this fixture earns none, and none is fabricated.
    expect(
      report.insights.some(
        (i: { severity: string }) => i.severity === "strength",
      ),
    ).toBe(false);
    // SPEC-0003: machine-checkable focus referencing a shipped insight,
    // and coaching ⇔ complete lesson (observations carry none).
    expect(report.focus.text.length).toBeGreaterThan(0);
    expect(["<=", ">="]).toContain(report.focus.comparator);
    expect(Number.isFinite(report.focus.target)).toBe(true);
    expect(report.insights.map((i: { id: string }) => i.id)).toContain(
      report.focus.insightId,
    );
    for (const insight of report.insights as {
      kind: string;
      lesson?: { why: string; action: string; source: string };
    }[]) {
      if (insight.kind === "coaching") {
        expect(insight.lesson?.why.length).toBeGreaterThan(0);
        expect(insight.lesson?.action).toMatch(/\d/);
      } else {
        expect(insight.lesson).toBeUndefined();
      }
    }
    // SPEC-0005 §3 through the API: the deaths deficit carries a
    // higher-pair comparison lesson (both mock samples are ≥100).
    const deaths = report.insights.find(
      (i: { id: string }) => i.id === "macro.deaths",
    );
    expect(deaths?.kind).toBe("coaching");
    expect(deaths?.lesson?.source).toBe("bracket-comparison");
  });

  it("attaches the player's story: echoed verbatim, acknowledged, persisted (SPEC-0018)", async () => {
    const { app } = makeApp();
    const story = "Певно, слабший суперник.";
    const first = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: story,
    });
    expect(first.statusCode).toBe(200);
    const { report, stored, storyAttached } = first.json();
    expect(report.playerStory).toBe(story);
    expect(stored).toBe(false);
    expect(storyAttached).toBe(true);
    // The deterministic acknowledgment leads the narrative (D2), quoting
    // the story verbatim — the narrator itself never saw it (D1).
    expect(report.narrative.startsWith("Твоя версія гри:")).toBe(true);
    expect(report.narrative).toContain(story);

    // A re-view WITHOUT a story serves the STORED report — the story it was
    // generated with replays (SPEC-0006 semantics), and `storyAttached`
    // stays absent: nothing was sent, so nothing was dropped.
    const second = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    expect(second.statusCode).toBe(200);
    expect(second.json().report.playerStory).toBe(story);
    expect(second.json().stored).toBe(true);
    expect(second.json().storyAttached).toBeUndefined();
  });

  it("engages the story's claims on the SERVED report (SPEC-0032 E1)", async () => {
    // A unit test proves the classifier; only this proves the wiring, and
    // this repo has been bitten twice by exactly that gap (a rule that
    // degraded silently, and `deps.replays` undefined on the live path).
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      // «слабший суперник» is C7 — a claim no source in a match report can
      // measure, which is the class E1 exists to answer honestly.
      playerStory: "Певно, слабший суперник.",
    });
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    // The TEXT a reader sees, not just the tag — the block is useless as
    // structure nobody renders, which was this wave's own first debt.
    expect(report.storyEngagement.heading).toBe("Що про це кажуть числа");
    expect(report.storyEngagement.claims).toEqual([
      {
        tag: "C7",
        note: "not-measured",
        text: "Цей звіт такого не міряє — жодне його джерело не говорить про це твердження.",
      },
    ]);
  });

  it("answers a C3 claim from the measured count, not the insight list", async () => {
    // The founder call of 2026-08-10 closing AC4: the block states the number
    // rather than pointing at the insight that carries it. This fixture has no
    // playback, so the honest answer is that nothing was judged — the same
    // branch the count comes from, one step over, and the case that proves the
    // count is read from `measuredFacts` rather than from the capped list.
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Проблема була не в ґанках.",
    });
    expect(response.statusCode).toBe(200);
    const claim = response.json().report.storyEngagement.claims[0];
    expect(claim.tag).toBe("C3");
    expect(claim.fact).toBeUndefined();
    expect(claim.note).toBe("not-covered");
    // The sentence names the missing DATA, not the missing capture: the same
    // note is rendered for a captured match whose player stream the vendor
    // nulled (4 of 160 corpus matches), and «no captured playback» would be
    // false for exactly those readers.
    expect(claim.text).toContain("Позиційних даних");
  });

  it("answers a C1 lane claim with a number on the SERVED report (E2)", async () => {
    // Wave E2's wiring pin. The fixture is a pos1 with 32 cs@10 and a bracket
    // benchmark, and no resolvable lane opponent — so the ladder lands on its
    // second rung, which is the one a real report reaches most often.
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Лінія була неграбельна.",
    });
    expect(response.statusCode).toBe(200);
    const claim = response.json().report.storyEngagement.claims[0];
    expect(claim.tag).toBe("C1");
    expect(claim.fact.kind).toBe("lane-cs-vs-bracket");
    expect(claim.fact.mine).toBe(32);
    expect(claim.note).toBeUndefined();
    expect(claim.text).toContain("32");
  });

  it("serves the same C1 answer from the STORED row, in either language", async () => {
    // The scenario that made this wave persist `measuredFacts` at all: a
    // re-view must not answer differently from the first view. Nothing below
    // the route proves that, because only the route takes the stored branch.
    const { app } = makeApp();
    const first = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Лінія була неграбельна.",
    });
    expect(first.json().stored).toBeFalsy();
    const firstClaim = first.json().report.storyEngagement.claims[0];

    const again = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    expect(again.json().stored).toBe(true);
    expect(again.json().report.storyEngagement.claims[0]).toEqual(firstClaim);

    // And the row carries structure, not prose: the other language rebuilds
    // the same fact with different words and no regenerate.
    const inEnglish = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      locale: "en",
    });
    const enClaim = inEnglish.json().report.storyEngagement.claims[0];
    expect(enClaim.fact).toEqual(firstClaim.fact);
    expect(enClaim.text).not.toBe(firstClaim.text);
  });

  it("answers a C6 closeness claim from the net-worth curve (E3)", async () => {
    // Wave E3's wiring pin. The fixture match carries a lead series, so the
    // block states both halves — and C6 links no insight, because no detector
    // reads that curve.
    const { app } = makeApp(
      fakeClient({
        fetchMatchRaw: vi.fn(async () =>
          rawStratzMatch({ radiantNetworthLeads: [0, 400, 900, 300, -2500] }),
        ),
      }),
    );
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Була близька гра — не змогли дотиснути.",
    });
    expect(response.statusCode).toBe(200);
    const claim = response.json().report.storyEngagement.claims[0];
    expect(claim.tag).toBe("C6");
    expect(claim.fact).toEqual({
      kind: "networth-swing",
      peakLead: 900,
      peakLeadMinute: 2,
      finalLead: -2500,
    });
    expect(claim.insightId).toBeUndefined();
    expect(claim.text).toContain("2:00");
  });

  it("says the curve is missing rather than reporting a level game", async () => {
    // The default fixture has no `radiantNetworthLeads` — the ~39% of matches
    // STRATZ never parsed. A zero swing there would be a fabricated «close
    // game», which is the exact shape this seam exists against.
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Була близька гра — не змогли дотиснути.",
    });
    const claim = response.json().report.storyEngagement.claims[0];
    expect(claim.tag).toBe("C6");
    expect(claim.fact).toBeUndefined();
    expect(claim.note).toBe("not-covered");
    expect(claim.text).toContain("нетворту");
  });

  it("never hands the narrator the story OR the block it produced (AC6)", async () => {
    // SPEC-0018 D1 extended to SPEC-0032. The `prompt.test.ts` pin proves the
    // builder ignores `playerStory`; this proves the ORDER that makes the
    // block unreachable too — the narrator is phrased before the block exists,
    // so there is nothing to leak rather than a rule asking it not to.
    let sent: NarrativeRequest | undefined;
    const llm: LlmCoach = {
      phraseNarrative: vi.fn(async (request) => {
        sent = request;
        throw new LlmError("UNAVAILABLE", "degrade to the template");
      }),
    };
    const { app } = makeApp(fakeClient(), llm);
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Лінія була неграбельна.",
    });
    expect(response.statusCode).toBe(200);
    // The block DID render, so this is not a vacuous pass.
    expect(response.json().report.storyEngagement.claims).not.toHaveLength(0);
    expect(sent).toBeDefined();
    expect(sent).not.toHaveProperty("storyEngagement");
    expect(JSON.stringify(sent)).not.toContain("неграбельн");
    expect(JSON.stringify(sent)).not.toContain("Ластхіти на 10:00");
  });

  it("keeps the cap-independent facts off the wire", async () => {
    // `measuredFacts` carries numbers that did NOT survive the 7-insight cap,
    // and the cap is a product decision about what a reader is shown. The
    // story block is computed server-side, so nothing outside needs them.
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Лінія була неграбельна.",
    });
    expect(response.json().report.measuredFacts).toBeUndefined();
    // …and the block that DOES read them still answered.
    expect(response.json().report.storyEngagement.claims[0].fact).toBeDefined();
  });

  it("says why it cannot judge a support's lane, rather than reaching lower", async () => {
    // The founder decision of 2026-08-11: the role gate stops the whole class.
    // This player has laning deaths measured — the ladder's third rung — and
    // the block still declines, because a death count answers «did you die»
    // and the claim is about who won the lane.
    const { app } = makeApp(
      fakeClient({
        fetchMatchRaw: vi.fn(async () =>
          rawStratzMatch({
            players: [
              rawStratzPlayer({ position: "POSITION_5" }),
              ...rawStratzMatch().players.slice(1),
            ],
          }),
        ),
      }),
    );
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Вороги відверто слабше стояли лінію.",
    });
    expect(response.statusCode).toBe(200);
    const claim = response.json().report.storyEngagement.claims[0];
    expect(claim.tag).toBe("C1");
    expect(claim.note).toBe("not-applicable");
    expect(claim.fact).toBeUndefined();
    expect(claim.text).toContain("підтримц");
  });

  it("leaves an unmarked story with no engagement block at all", async () => {
    // The zero-loss guarantee: a story the classifier cannot read degrades to
    // exactly today's behaviour — acknowledgment, and nothing invented.
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Просто невдала гра, буває.",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().report.playerStory).toBe(
      "Просто невдала гра, буває.",
    );
    expect(response.json().report.storyEngagement).toBeUndefined();
  });

  it("drops a late story but says so: stored report wins, storyAttached: false", async () => {
    // The SPEC-0006 direction is unchanged — the stored report is what the
    // user saw, so the late story is still NOT in it. What the 2026-08-03
    // late-story fix added is the signal: the envelope now carries
    // `stored` + `storyAttached: false`, and the web offers `regenerate`.
    const { app } = makeApp();
    const first = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    expect(first.statusCode).toBe(200);

    const late = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Певно, слабший суперник.",
    });
    expect(late.statusCode).toBe(200);
    expect(late.json().report.playerStory).toBeUndefined();
    expect(late.json().stored).toBe(true);
    expect(late.json().storyAttached).toBe(false);

    // The escape hatch: regenerate with the story attaches it to a NEW row.
    const regenerated = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "Певно, слабший суперник.",
      regenerate: true,
    });
    expect(regenerated.statusCode).toBe(200);
    expect(regenerated.json().report.playerStory).toBe(
      "Певно, слабший суперник.",
    );
    expect(regenerated.json().stored).toBe(false);
    expect(regenerated.json().storyAttached).toBe(true);
  });

  it("rejects a story above the cap and collapses a blank one to absent", async () => {
    const { app } = makeApp();
    const over = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "х".repeat(501),
    });
    expect(over.statusCode).toBe(400);

    const blank = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      playerStory: "   ",
    });
    expect(blank.statusCode).toBe(200);
    expect(blank.json().report.playerStory).toBeUndefined();
    expect(blank.json().report.narrative.startsWith("Твоя версія гри:")).toBe(
      false,
    );
  });

  it("defaults new reports to Ukrainian, and a stored row re-renders in the requested locale (SPEC-0007 + SPEC-0031)", async () => {
    const { app } = makeApp();
    const ukResponse = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    const uk = ukResponse.json().report;
    expect(uk.locale).toBe("uk");
    expect(uk.narrative).toContain("Головне спостереження:");

    // SPEC-0031: the stored STRUCTURED row renders in the requested locale
    // — no regeneration, no LLM call, same facts in the other language.
    // (Pre-SPEC-0031 this served the uk row as-is; ADR-0011 removed that
    // edge for new rows.)
    const storedResponse = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      locale: "en",
    });
    const storedEn = storedResponse.json().report;
    expect(storedEn.locale).toBe("en");
    expect(storedEn.narrative).toContain("The biggest observation:");
    expect(storedEn.insights.map((i: { id: string }) => i.id)).toEqual(
      uk.insights.map((i: { id: string }) => i.id),
    );

    // regenerate still exists — it makes a NEW stored row.
    const enResponse = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
      locale: "en",
      regenerate: true,
    });
    const en = enResponse.json().report;
    expect(en.locale).toBe("en");
    expect(en.narrative).toContain("The biggest observation:");
  });

  it("serves a pre-SPEC-0031 legacy rendered row as-is, whatever locale is asked", async () => {
    const reports = createMemoryReportStore();
    const legacy: Report = {
      matchId: MATCH_ID,
      role: "pos1",
      bracket: "legend",
      locale: "uk",
      narrative: "Легасі-наратив.",
      narrativeSource: "template",
      insights: [],
    };
    await reports.insert(STEAM_ID, MATCH_ID, legacy);
    const app = buildApp({
      sessions,
      deps: { dotaClient: fakeClient(), cache: createMemoryVendorCache() },
      reports,
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/reports",
      payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID, locale: "en" },
      headers: await authHeaders(),
    });
    expect(response.statusCode).toBe(200);
    // A legacy row has no refs to render from — it is what the user saw,
    // served verbatim; regenerate remains its path to the other language.
    expect(response.json().report.locale).toBe("uk");
    expect(response.json().report.narrative).toBe("Легасі-наратив.");
  });

  it("fetches the match once and serves the immutable cache afterwards", async () => {
    const { app, client } = makeApp();
    await post(app, { steamAccountId: STEAM_ID, matchId: MATCH_ID });
    await post(app, { steamAccountId: STEAM_ID, matchId: MATCH_ID });
    expect(client.fetchMatchRaw).toHaveBeenCalledTimes(1);
    // Two benchmark fetches per cold report since SPEC-0005 §3 (own pair +
    // one pair up), both served from the cache on the second request.
    expect(client.fetchHeroBenchmarkRaw).toHaveBeenCalledTimes(2);
  });

  it("rejects unranked matches (spec 0001: ranked only)", async () => {
    const { app } = makeApp(
      fakeClient({
        fetchMatchRaw: vi.fn(async () =>
          rawStratzMatch({ lobbyType: "UNRANKED" }),
        ),
      }),
    );
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe("NOT_RANKED");
  });

  it("rejects a report for a player who is not in the match", async () => {
    const { app } = makeApp();
    const response = await post(app, {
      steamAccountId: 999999,
      matchId: MATCH_ID,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe("PLAYER_NOT_IN_MATCH");
  });

  it("still reports when benchmarks are unavailable — degraded, never fabricated", async () => {
    const { app } = makeApp(
      fakeClient({
        fetchHeroBenchmarkRaw: vi.fn(async () => {
          throw new DotaClientError("VENDOR_ERROR", "heroStats shape drifted");
        }),
      }),
    );
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    for (const insight of report.insights) {
      expect(insight.metric).toBeUndefined();
    }
  });

  /** The report player is POSITION_1 (see rawStratzPlayer). */
  function benchmarkWithPos1(deathsAt35: number, matchCount: number) {
    return benchmarkPayload(
      { csAt35: 220, deathsAt35: 7, matchCount: 4000 },
      { roleSeries: { POSITION_1: { csAt35: 260, deathsAt35, matchCount } } },
    );
  }

  async function deathsBenchmarkFor(payload: unknown) {
    const { app } = makeApp(
      fakeClient({
        fetchHeroBenchmarkRaw: vi.fn(
          async (_heroId: number, bracket: string) =>
            bracket === "divine" ? rawHigherBenchmark : payload,
        ),
      }),
    );
    const response = await post(app, {
      steamAccountId: STEAM_ID,
      matchId: MATCH_ID,
    });
    const { report } = response.json();
    return (
      report.insights as { id: string; metric?: { benchmark: number } }[]
    ).find((insight) => insight.id === "macro.deaths")?.metric?.benchmark;
  }

  it("reads the benchmark against the player's own role (SPEC-0009)", async () => {
    // One payload, two populations: pos1 averages 4 deaths by 35:00 while the
    // all-roles pool averages 7. A pos1 player must be measured against pos1.
    expect(await deathsBenchmarkFor(benchmarkWithPos1(4, 900))).toBe(4);
  });

  it("falls back to the pooled series when the role pool is too thin", async () => {
    // 40 games is below ROLE_MIN_SAMPLE — the pooled number is used instead,
    // which is exactly the number this report shipped before SPEC-0009.
    expect(await deathsBenchmarkFor(benchmarkWithPos1(4, 40))).toBe(7);
  });

  it("validates the body at the boundary", async () => {
    const { app } = makeApp();
    const response = await post(app, { steamAccountId: "abc" });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("VALIDATION");
  });
});

describe("POST /api/reports — LLM narrative (SPEC-0001 v1b)", () => {
  const post = async (app: ReturnType<typeof buildApp>) =>
    app.inject({
      method: "POST",
      url: "/api/reports",
      payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID },
      headers: await authHeaders(),
    });

  it("ships the LLM narrative when the groundedness gate passes", async () => {
    // Observation-phrased on purpose: post-0003 every v1a insight is an
    // observation, so the narrative may state facts but not add advice.
    const grounded =
      "You kept fighting all game and your contribution never stopped. " +
      "The biggest observation is the deaths that fed the enemy tempo before the 10:00 mark. " +
      "Next game: die at most once before the 10:00 mark.";
    const llm: LlmCoach = { phraseNarrative: vi.fn(async () => grounded) };
    const { app } = makeApp(fakeClient(), llm);
    const response = await post(app);
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.narrative).toBe(grounded);
    expect(report.narrativeSource).toBe("llm");
  });

  it("serves a payload that still carries imp, without the headline (SPEC-0051)", async () => {
    // The regression the removal owes: the fixture is the raw vendor shape and
    // still has `imp: -18`, exactly like every cached row. The route must parse
    // it, serve a report, and not produce the retired insight. Asserted on the
    // ROUTE and not in a unit test on purpose — connectedness is the only thing
    // a route test proves.
    const grounded =
      "You kept fighting all game and your contribution never stopped. " +
      "The biggest observation is the deaths that fed the enemy tempo before the 10:00 mark. " +
      "Next game: die at most once before the 10:00 mark.";
    let sent: NarrativeRequest | undefined;
    const llm: LlmCoach = {
      phraseNarrative: vi.fn(async (request) => {
        sent = request;
        return grounded;
      }),
    };
    const { app } = makeApp(fakeClient(), llm);
    const response = await post(app);
    expect(response.statusCode).toBe(200);

    expect(sent?.insights.map((i) => i.id)).not.toContain("macro.imp");
    expect(
      response.json().report.insights.map((i: CoachInsight) => i.id),
    ).not.toContain("macro.imp");
  });

  it("falls back to the template when the LLM adds advice no coaching insight backs (SPEC-0003)", async () => {
    const llm: LlmCoach = {
      phraseNarrative: vi.fn(
        async () =>
          "You kept fighting all game and your contribution never stopped. " +
          "You need to die less in the early game to stabilize your map.",
      ),
    };
    // Keep the report observation-only: the pair-up benchmark (second
    // fetch) is empty, so no §3 coaching insight licenses advice sentences.
    const client = fakeClient({
      fetchHeroBenchmarkRaw: vi
        .fn(async () => rawBenchmark as unknown)
        .mockResolvedValueOnce(rawBenchmark)
        .mockResolvedValue(emptyBenchmarkPayload),
    });
    const { app } = makeApp(client, llm);
    const response = await post(app);
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.narrativeSource).toBe("template");
  });

  it("falls back to the template when the LLM invents a number", async () => {
    const llm: LlmCoach = {
      phraseNarrative: vi.fn(
        async () =>
          "Your GPM of 999 was outstanding this game, a truly dominant economic performance overall.",
      ),
    };
    const { app } = makeApp(fakeClient(), llm);
    const response = await post(app);
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.narrative).not.toContain("999");
    expect(report.narrativeSource).toBe("template");
  });

  it("falls back to the template when the provider fails", async () => {
    const llm: LlmCoach = {
      phraseNarrative: vi.fn(async () => {
        throw new LlmError("UNAVAILABLE", "connection refused");
      }),
    };
    const { app } = makeApp(fakeClient(), llm);
    const response = await post(app);
    expect(response.statusCode).toBe(200);
    const { report } = response.json();
    expect(report.narrativeSource).toBe("template");
    expect(report.narrative.length).toBeGreaterThan(0);
  });
});

describe("bearer-token sessions (SPEC-0001 v1b, SPEC-0014)", () => {
  it("has no public way to mint a session any more", async () => {
    // The whole point of SPEC-0014: typing an account id is not a way in.
    // Not 401 — the route does not exist at all.
    const { app } = makeApp();
    const response = await app.inject({
      method: "POST",
      url: "/api/sessions",
      payload: { steamAccountId: STEAM_ID },
    });
    expect(response.statusCode).toBe(404);
  });

  it("answers 401 UNAUTHORIZED without a token", async () => {
    const { app } = makeApp();
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("UNAUTHORIZED");
  });

  it("answers 401 UNAUTHORIZED for an unknown token", async () => {
    const { app } = makeApp();
    const response = await app.inject({
      method: "POST",
      url: "/api/reports",
      payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID },
      headers: { authorization: "Bearer not-a-real-token" },
    });
    expect(response.statusCode).toBe(401);
  });

  it("answers 403 FORBIDDEN when querying another account", async () => {
    const { app } = makeApp();
    const response = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
      headers: await authHeaders(STEAM_ID + 1),
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("FORBIDDEN");
  });
});

describe("without vendor configuration", () => {
  it("data routes answer 503 NOT_CONFIGURED instead of pretending", async () => {
    const app = buildApp();
    const list = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches`,
    });
    const report = await app.inject({
      method: "POST",
      url: "/api/reports",
      payload: { steamAccountId: STEAM_ID, matchId: MATCH_ID },
    });
    // The stub list must track the live routes: the SPEC-0072 rename left
    // the reconstruction path answering a bare 404 here until docs-sync
    // caught it — a not-configured deploy owes the informative envelope.
    const reconstruction = await app.inject({
      method: "GET",
      url: `/api/players/${STEAM_ID}/matches/${MATCH_ID}/reconstruction`,
    });
    expect(list.statusCode).toBe(503);
    expect(report.statusCode).toBe(503);
    expect(reconstruction.statusCode).toBe(503);
    expect(list.json().error.code).toBe("NOT_CONFIGURED");
    expect(reconstruction.json().error.code).toBe("NOT_CONFIGURED");
  });
});
