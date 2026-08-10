import { ITEM_BENCHMARKS, type Report } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { createMemoryDerivedReplayReader } from "../corpus/derivedReplayReader";
import { benchmarkPayload } from "../testing/benchmarkFixtures";

const STEAM_ID = 333;
const MATCH_ID = 8_900_000_043;
const VIEWER_HERO = 1;
const TEAMMATE_HERO = 22;

/**
 * SPEC-0043 over the REAL route — the reportLaneDuel.test.ts lesson applied
 * to the purchase stream: nothing below the route proves a feature is
 * connected, and this test is pinned to fail if `loadParsedReplay` (or any
 * layer above it) drops `itemPurchases`.
 *
 * The derived row here deliberately carries NO creep stream: before the
 * shared `readParsedReplay` rule, a purchases-only row was dropped entirely
 * by the harness-style narrowing, so this fixture also pins the SPEC-0043 §D
 * absence rule end to end.
 *
 * The standing's numbers are asserted against the LIVE `ITEM_BENCHMARKS`
 * cell rather than literals, so a table regeneration moves the assertions
 * with it — and if a regeneration ever drops the Legend+Ancient core cell,
 * this test failing is the correct signal that the detector's reach changed.
 */

/** rank 54 → Legend → pair "legend", whose core cell is admitted. */
function rawMatch() {
  const filler = (slot: number, isRadiant: boolean) => ({
    steamAccountId: 1000 + slot,
    heroId: 40 + slot,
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
        heroId: TEAMMATE_HERO,
        isRadiant: true,
        isVictory: false,
        position: "POSITION_2",
        kills: 6,
        deaths: 1,
        assists: 4,
        goldPerMinute: 520,
        experiencePerMinute: 560,
        numLastHits: 200,
        numDenies: 12,
        stats: { wards: [] },
      },
      filler(3, false),
      filler(5, false),
    ],
  };
}

/**
 * A purchases-only derived row: the teammate buys TPs, the viewer shops but
 * never a TP. `viewerTp` adds one viewer TP purchase — the silence case.
 */
function derivedRow(seed: { viewerTp: boolean }) {
  const itemPurchases = [
    {
      timeSeconds: 300,
      clockSeconds: 210,
      item: "item_tango",
      buyerHeroId: VIEWER_HERO,
    },
    {
      timeSeconds: 500,
      clockSeconds: 410,
      item: "item_tpscroll",
      buyerHeroId: TEAMMATE_HERO,
    },
    {
      timeSeconds: 900,
      clockSeconds: 810,
      item: "item_tpscroll",
      buyerHeroId: TEAMMATE_HERO,
    },
    ...(seed.viewerTp
      ? [
          {
            timeSeconds: 700,
            clockSeconds: 610,
            item: "item_tpscroll",
            buyerHeroId: VIEWER_HERO,
          },
        ]
      : []),
  ];
  return {
    positions: [VIEWER_HERO, TEAMMATE_HERO].map((heroId) => ({
      timeSeconds: 0,
      heroId,
      x: 160,
      y: 80,
    })),
    itemPurchases,
  };
}

const sessions = createMemorySessionStore();

async function authHeaders() {
  const session = await sessions.create(STEAM_ID);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp(seed: { derivedRow: boolean; viewerTp?: boolean }) {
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
    if (seed.derivedRow) {
      replays.rows.set(
        MATCH_ID,
        derivedRow({ viewerTp: seed.viewerTp === true }),
      );
    }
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

const tpZeroOf = (report: Report) =>
  report.insights.find((i) => i.id === "items.tp-discipline");

describe("POST /api/reports with a purchase stream (SPEC-0043)", () => {
  /**
   * WITHDRAWN 2026-08-10 (`TP_ZERO_WITHDRAWN`) — this case used to assert the
   * observation and its live-cell numbers. It now asserts the opposite, on the
   * SAME fixture: a slot that would fire (Legend core, 38-minute game, no TP
   * purchase, an admitted cell in the live table) produces no insight.
   *
   * Kept rather than deleted so re-enabling is one flag and one flipped
   * expectation, with the firing fixture already built.
   *
   * **What this withdrawal costs, stated because nothing else records it:** the
   * route no longer proves that `itemPurchases` survives the trip to the
   * composer — the very thing SPEC-0039's lesson said only a route test can do.
   * What still holds is the §D absence rule below it (a purchases-only derived
   * row, carrying NO creep stream, must not be dropped), which is why the
   * status assertion stays. When the finding returns, so does its numbers pin.
   */
  it("stays silent while the finding is withdrawn, on a fixture that would otherwise fire", async () => {
    const { app, ready } = makeApp({ derivedRow: true });
    await ready;

    const response = await postReport(app);

    // The report still builds on a purchases-only row — the §D absence rule.
    expect(response.statusCode).toBe(200);
    expect(tpZeroOf(response.json().report as Report)).toBeUndefined();
    // The fixture's cell is still admitted in the live table, so this case
    // fails for the RIGHT reason if someone drops the flag without re-pinning.
    expect(ITEM_BENCHMARKS.get("legend")?.tpZero.core).toBeDefined();
  });

  it("stays silent when the viewer bought a TP", async () => {
    const { app, ready } = makeApp({ derivedRow: true, viewerTp: true });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    expect(tpZeroOf(response.json().report as Report)).toBeUndefined();
  });

  it("stays silent when the match was never parsed", async () => {
    const { app, ready } = makeApp({ derivedRow: false });
    await ready;

    const response = await postReport(app);

    expect(response.statusCode).toBe(200);
    expect(tpZeroOf(response.json().report as Report)).toBeUndefined();
  });
});
