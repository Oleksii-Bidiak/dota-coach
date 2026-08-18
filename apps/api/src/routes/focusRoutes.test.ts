import { DotaClientError, type DotaClient } from "@dotacoach/dota-client";
import { describe, expect, it, vi } from "vitest";

import { buildApp } from "../app";
import { createMemorySessionStore } from "../auth/sessionStore";
import { createMemoryVendorCache } from "../cache/vendorCache";
import { benchmarkPayload } from "../testing/benchmarkFixtures";
import { createMemoryFocusStore } from "../focuses/focusStore";

const STEAM_ID = 111;
const T0 = 1_750_000_000;
const HOUR = 3600;
const FIRST_MATCH_ID = 8_100_000_000;

/**
 * `deaths.length` ranked games, newest last. Only the summary row matters here
 * — `deaths` and `gpm` live on it, which is exactly why they are the metrics a
 * catalog can offer without a single deep fetch.
 */
const historyRows = (deaths: number[], position = "POSITION_1") =>
  deaths
    .map((value, index) => ({
      id: FIRST_MATCH_ID + index,
      durationSeconds: 2400,
      startDateTime: T0 + index * 6 * HOUR,
      rank: 54,
      players: [
        {
          heroId: 1,
          isVictory: index % 2 === 0,
          position,
          kills: 8,
          deaths: value,
          assists: 10,
          goldPerMinute: 500,
          partyId: null,
        },
      ],
    }))
    .reverse();

const sessions = createMemorySessionStore();

async function authHeaders(steamAccountId: number = STEAM_ID) {
  const session = await sessions.create(steamAccountId);
  return { authorization: `Bearer ${session.token}` };
}

function makeApp(history: Record<string, unknown>[]) {
  const client: DotaClient = {
    fetchRecentRankedMatches: vi.fn(async () => []),
    fetchMatchRaw: vi.fn(async () => {
      throw new Error("the focus catalog must not fetch a deep payload");
    }),
    fetchHeroBenchmarkRaw: vi.fn(async () =>
      benchmarkPayload({ csAt35: 220, deathsAt35: 7, matchCount: 4000 }),
    ),
    fetchPlayerMatchHistoryRaw: vi.fn(
      async (_id: number, page: { take: number; skip: number }) =>
        history.slice(page.skip, page.skip + page.take),
    ),
  };
  const focuses = createMemoryFocusStore();
  const cache = createMemoryVendorCache();
  const app = buildApp({
    sessions,
    focuses,
    deps: { dotaClient: client, cache },
  });
  return { app, client, focuses, cache };
}

const getCatalog = async (
  app: ReturnType<typeof buildApp>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "GET",
    url: `/api/players/${steamAccountId}/focuses`,
    headers: await authHeaders(steamAccountId),
  });

const choose = async (
  app: ReturnType<typeof buildApp>,
  payload: Record<string, unknown>,
  steamAccountId: number = STEAM_ID,
) =>
  app.inject({
    method: "POST",
    url: `/api/players/${steamAccountId}/focuses`,
    payload,
    headers: await authHeaders(steamAccountId),
  });

/** Fifteen games, deaths 1..15 — the 40% target lands on 6 (see catalog.test). */
const FIFTEEN = Array.from({ length: 15 }, (_, i) => i + 1);

/**
 * The selectable entries across groups (SPEC-0071 §A) — the same list the
 * pre-groups payload called `offers`, which is what these SPEC-0017 pins are
 * about.
 */
const selectableOffers = (catalog: {
  groups: { entries: { offer?: { metricId: string } }[] }[];
}) =>
  catalog.groups
    .flatMap((group) => group.entries)
    .filter((entry) => entry.offer !== undefined)
    .map((entry) => entry.offer!);

describe("GET /api/players/:id/focuses", () => {
  it("offers goals for the role the player actually played", async () => {
    const { app, client } = makeApp(historyRows(FIFTEEN));
    const response = await getCatalog(app);

    expect(response.statusCode).toBe(200);
    const { catalog } = response.json();
    expect(catalog.role).toBe("pos1");
    expect(selectableOffers(catalog).map((o) => o.metricId)).toEqual([
      "deaths",
      "laningDeaths",
      "csAtTen",
      "gpm",
    ]);
    // A catalog that spends a deep fetch per metric would be a tax on browsing.
    expect(client.fetchMatchRaw).not.toHaveBeenCalled();
  });

  it("serves the catalog off the stored window when the vendor is down (SPEC-0078)", async () => {
    const rows = historyRows(FIFTEEN);
    const { app, client, cache } = makeApp(rows);
    await cache.putPlayerSummaries(
      STEAM_ID,
      rows.map((raw) => ({ matchId: (raw as { id: number }).id, raw })),
    );
    vi.mocked(client.fetchPlayerMatchHistoryRaw).mockRejectedValue(
      new DotaClientError("VENDOR_ERROR", "STRATZ responded with HTTP 503"),
    );

    const response = await getCatalog(app);
    expect(response.statusCode).toBe(200);
    const { catalog } = response.json();
    // The stored window speaks for itself: the same role resolution and the
    // honest game count, no vendor required.
    expect(catalog.role).toBe("pos1");
    expect(catalog.historyGames).toBe(15);
  });

  it("offers a support participation instead of farm", async () => {
    const { app } = makeApp(historyRows(FIFTEEN, "POSITION_5"));
    const { catalog } = (await getCatalog(app)).json();
    const ids = selectableOffers(catalog).map((o) => o.metricId);
    expect(ids).toContain("killParticipation");
    expect(ids).not.toContain("csAtTen");
  });

  it("carries a target and its sample size, or says why it has none", async () => {
    const { app } = makeApp(historyRows(FIFTEEN));
    const { catalog } = (await getCatalog(app)).json();
    const offers = selectableOffers(catalog) as {
      metricId: string;
      goal?: { target: number; basis: { games: number }; text: string };
      unavailable?: { reason: string };
    }[];
    const deaths = offers.find((o) => o.metricId === "deaths");
    expect(deaths?.goal?.target).toBe(6);
    expect(deaths?.goal?.basis.games).toBe(15);
    expect(deaths?.goal?.text).toContain("15");

    // laningDeaths needs the deep payload nothing fetched, so it stays honest.
    const laning = offers.find((o) => o.metricId === "laningDeaths");
    expect(laning?.goal).toBeUndefined();
    expect(laning?.unavailable?.reason).toBe("not-enough-games");
  });

  it("renders all groups browse-only when no recent game resolved a role", async () => {
    // SPEC-0071 §A: no longer an empty screen — the player learns what
    // exists, and nothing is offered that cannot be judged.
    const { app } = makeApp(historyRows(FIFTEEN, "POSITION_NONE"));
    const { catalog } = (await getCatalog(app)).json();
    expect(catalog.role).toBeUndefined();
    expect(catalog.groups).toHaveLength(6);
    expect(selectableOffers(catalog)).toEqual([]);
  });

  it("refuses another player's catalog", async () => {
    const { app } = makeApp(historyRows(FIFTEEN));
    const response = await app.inject({
      method: "GET",
      url: "/api/players/222/focuses",
      headers: await authHeaders(STEAM_ID),
    });
    expect(response.statusCode).toBe(403);
  });
});

describe("POST /api/players/:id/focuses", () => {
  it("stores the goal and returns it as active", async () => {
    const { app } = makeApp(historyRows(FIFTEEN));
    const response = await choose(app, { metricId: "deaths" });

    expect(response.statusCode).toBe(200);
    const { active } = response.json();
    expect(active).toHaveLength(1);
    expect(active[0].metricId).toBe("deaths");
    expect(active[0].target).toBe(6);
    expect(Date.parse(active[0].chosenAt)).not.toBeNaN();
  });

  it("IGNORES a target supplied by the client", async () => {
    // A goal whose number came from the caller is a goal nobody measured.
    const { app } = makeApp(historyRows(FIFTEEN));
    const { active } = (
      await choose(app, { metricId: "deaths", target: 1, comparator: ">=" })
    ).json();
    expect(active[0].target).toBe(6);
    expect(active[0].comparator).toBe("<=");
  });

  it("replaces the previous goal at the limit of one, keeping the row", async () => {
    const { app, focuses } = makeApp(historyRows(FIFTEEN));
    await choose(app, { metricId: "deaths" });
    const { active, replaced } = (
      await choose(app, { metricId: "gpm" })
    ).json();

    expect(active).toHaveLength(1);
    expect(active[0].metricId).toBe("gpm");
    // The response says what it retired — at a limit of one, choosing a goal
    // silently drops the previous one otherwise.
    expect(replaced.map((g: { metricId: string }) => g.metricId)).toEqual([
      "deaths",
    ]);
    // The retired goal is history the progress block may still be judging
    // games against, so it is stamped, never deleted.
    expect(await focuses.listActive(STEAM_ID)).toHaveLength(1);
  });

  it("refuses a metric the role is not offered", async () => {
    const { app } = makeApp(historyRows(FIFTEEN, "POSITION_5"));
    const response = await choose(app, { metricId: "csAtTen" });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("FOCUS_NOT_AVAILABLE");
  });

  it("accepts a metric whose FIRST group appearance is browse-only", async () => {
    // For a pos2 player, `gpm` shows up in pos1's group (browse-only) before
    // their own — the service must find the entry CARRYING the offer, not the
    // first name match (SPEC-0071 §A).
    const { app } = makeApp(historyRows(FIFTEEN, "POSITION_2"));
    const response = await choose(app, { metricId: "gpm" });
    expect(response.statusCode).toBe(200);
    expect(response.json().active[0].metricId).toBe("gpm");
  });

  it("refuses a metric whose window is too thin", async () => {
    const { app } = makeApp(historyRows([4, 5, 6]));
    const response = await choose(app, { metricId: "deaths" });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("FOCUS_NOT_AVAILABLE");
  });

  it("rejects a body with no metric", async () => {
    const { app } = makeApp(historyRows(FIFTEEN));
    expect((await choose(app, {})).statusCode).toBe(400);
  });

  it("refuses to set another player's focus", async () => {
    const { app } = makeApp(historyRows(FIFTEEN));
    const response = await app.inject({
      method: "POST",
      url: "/api/players/222/focuses",
      payload: { metricId: "deaths" },
      headers: await authHeaders(STEAM_ID),
    });
    expect(response.statusCode).toBe(403);
  });
});
