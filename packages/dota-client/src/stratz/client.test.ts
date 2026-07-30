import { describe, expect, it, vi } from "vitest";

import { DotaClientError } from "../errors";
import { createStratzClient } from "./client";

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), { status, headers });
}

const recentMatchesData = {
  data: {
    player: {
      matches: [
        {
          id: 1,
          didRadiantWin: true,
          durationSeconds: 2000,
          startDateTime: 1751400000,
          players: [
            { heroId: 14, isVictory: true, kills: 5, deaths: 2, assists: 9 },
          ],
        },
      ],
    },
  },
};

function makeClient(
  fetchImpl: typeof fetch,
  sleep = vi.fn<(ms: number) => Promise<void>>(async () => {}),
) {
  return {
    client: createStratzClient(
      { stratzApiToken: "test-token" },
      { fetchImpl, sleep },
    ),
    sleep,
  };
}

describe("createStratzClient — transport", () => {
  it("sends the bearer token and the STRATZ_API user-agent", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(recentMatchesData));
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await client.fetchRecentRankedMatches(111, 5);

    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const headers = init.headers as Record<string, string>;
    expect(headers["authorization"]).toBe("Bearer test-token");
    expect(headers["user-agent"]).toBe("STRATZ_API");
    expect(JSON.parse(init.body as string).variables).toEqual({
      steamAccountId: 111,
      take: 5,
    });
  });

  it("backs off exponentially on 429 and then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(jsonResponse(recentMatchesData));
    const { client, sleep } = makeClient(fetchImpl as unknown as typeof fetch);

    const matches = await client.fetchRecentRankedMatches(111);

    expect(matches).toHaveLength(1);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 2000]);
  });

  it("honours Retry-After when the vendor sends one", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 429, { "retry-after": "5" }))
      .mockResolvedValueOnce(jsonResponse(recentMatchesData));
    const { client, sleep } = makeClient(fetchImpl as unknown as typeof fetch);

    await client.fetchRecentRankedMatches(111);

    expect(sleep).toHaveBeenCalledWith(5000);
  });

  it("gives up with RATE_LIMITED after repeated 429s", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, 429));
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await expect(client.fetchRecentRankedMatches(111)).rejects.toMatchObject({
      name: "DotaClientError",
      code: "RATE_LIMITED",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("maps HTTP failures and GraphQL errors to VENDOR_ERROR", async () => {
    const http500 = vi.fn(async () => jsonResponse({}, 500));
    const { client: failing } = makeClient(http500 as unknown as typeof fetch);
    await expect(failing.fetchMatchRaw(42)).rejects.toMatchObject({
      code: "VENDOR_ERROR",
    });

    const gqlError = vi.fn(async () =>
      jsonResponse({ errors: [{ message: "Cannot query field nope" }] }),
    );
    const { client: rejected } = makeClient(
      gqlError as unknown as typeof fetch,
    );
    await expect(rejected.fetchMatchRaw(42)).rejects.toThrowError(
      /rejected the query/,
    );
  });
});

describe("createStratzClient — entities", () => {
  it("returns the raw match payload for caching", async () => {
    const match = { id: 42, players: [] };
    const fetchImpl = vi.fn(async () => jsonResponse({ data: { match } }));
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await expect(client.fetchMatchRaw(42)).resolves.toEqual(match);
  });

  it("treats a null match as NOT_FOUND with retry guidance", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: { match: null } }),
    );
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await expect(client.fetchMatchRaw(42)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("returns the raw playback payload and sends the five ADR-0013 streams", async () => {
    const match = { id: 42, players: [{ playbackData: null }] };
    const fetchImpl = vi.fn(async () => jsonResponse({ data: { match } }));
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    // An all-null playbackData is data, not an error — the capture decides.
    await expect(client.fetchMatchPlaybackRaw(42)).resolves.toEqual(match);

    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const query = JSON.parse(init.body as string).query as string;
    for (const stream of [
      "playerUpdatePositionEvents",
      "csEvents",
      "buyBackEvents",
      "runeEvents",
      "purchaseEvents",
    ]) {
      expect(query).toContain(stream);
    }
  });

  it("treats a null playback match as NOT_FOUND", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: { match: null } }),
    );
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await expect(client.fetchMatchPlaybackRaw(42)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("refuses to hand over an unusable heroStats payload", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: { heroStats: { stats: "garbage" } } }),
    );
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await expect(
      client.fetchHeroBenchmarkRaw(1, "legend"),
    ).rejects.toMatchObject({ code: "VENDOR_ERROR" });
  });

  it("pages match history with take/skip and returns the raw rows", async () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: { player: { matches: rows } } }),
    );
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    const page = await client.fetchPlayerMatchHistoryRaw(111, {
      take: 100,
      skip: 200,
    });

    expect(page).toEqual(rows);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(JSON.parse(init.body as string).variables).toEqual({
      steamAccountId: 111,
      take: 100,
      skip: 200,
    });
  });

  it("treats a null player in history as NOT_FOUND", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: { player: null } }),
    );
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await expect(
      client.fetchPlayerMatchHistoryRaw(111, { take: 100, skip: 0 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("maps the bracket to its STRATZ bracket pair (live-verified)", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ data: { heroStats: { byRole: [], pooled: [] } } }),
    );
    const { client } = makeClient(fetchImpl as unknown as typeof fetch);

    await client.fetchHeroBenchmarkRaw(1, "legend");

    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(init.body as string) as {
      query: string;
      variables: unknown;
    };
    // STRATZ aggregates benchmarks per bracket pair, not per medal. The role
    // dimension rides inside the document, so the variables — and therefore the
    // cache key — are untouched by SPEC-0009.
    expect(body.variables).toEqual({
      heroIds: [1],
      bracketBasicIds: ["LEGEND_ANCIENT"],
    });
    // groupByPosition is required: positionIds alone returns the blended row.
    expect(body.query).toContain("groupByPosition: true");
    expect(body.query).toContain("groupByTime: true");
    // The pooled series is its own selection, never summed from the parts.
    expect(body.query).toContain("pooled: stats(");
  });
});

it("DotaClientError carries the typed code", () => {
  const error = new DotaClientError("NOT_FOUND", "nope");
  expect(error.code).toBe("NOT_FOUND");
  expect(error).toBeInstanceOf(Error);
});
