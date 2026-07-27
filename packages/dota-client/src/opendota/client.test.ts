import { describe, expect, it, vi } from "vitest";

import { DotaClientError } from "../errors";
import {
  createOpenDotaClient,
  isUsableRankedMatch,
  type PublicMatchRow,
} from "./client";

const row = (overrides: Partial<Record<string, number | null>> = {}) => ({
  match_id: 8_910_000_001,
  avg_rank_tier: 45,
  lobby_type: 7,
  game_mode: 22,
  duration: 2100,
  start_time: 1_785_000_000,
  ...overrides,
});

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("createOpenDotaClient — public match feed", () => {
  it("maps the vendor row shape to camelCase ids", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse([row()]));
    const client = createOpenDotaClient({ fetchImpl });

    const rows = await client.fetchPublicMatches({});
    expect(rows).toEqual([
      {
        matchId: 8_910_000_001,
        avgRankTier: 45,
        lobbyType: 7,
        gameMode: 22,
        durationSeconds: 2100,
        startTimeSeconds: 1_785_000_000,
      },
    ]);
  });

  it("passes the rank band and the backwards cursor as query params", async () => {
    // Typed parameter so the call log is inspectable — an argless mock gives
    // TS an empty tuple and `calls[0][0]` stops type-checking.
    const fetchImpl = vi.fn(async () => jsonResponse([]));
    const client = createOpenDotaClient({ fetchImpl });

    await client.fetchPublicMatches({
      minRank: 40,
      maxRank: 59,
      lessThanMatchId: 8_910_000_000,
    });

    // The mock is argless for lint's sake; the recorded call still carries the URL.
    const calls = fetchImpl.mock.calls as unknown as [string][];
    const url = String(calls[0]?.[0]);
    expect(url).toContain("min_rank=40");
    expect(url).toContain("max_rank=59");
    expect(url).toContain("less_than_match_id=8910000000");
  });

  it("treats an unknown rank tier as 0 so band filters never accept it", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse([row({ avg_rank_tier: null })]),
    );
    const client = createOpenDotaClient({ fetchImpl });

    const rows = await client.fetchPublicMatches({});
    expect(rows[0]?.avgRankTier).toBe(0);
  });

  it("retries a 429 with backoff and succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockResolvedValueOnce(jsonResponse([row()]));
    const sleep = vi.fn(async () => {});
    const client = createOpenDotaClient({ fetchImpl, sleep });

    const rows = await client.fetchPublicMatches({});
    expect(rows).toHaveLength(1);
    expect(sleep).toHaveBeenCalledOnce();
  });

  it("gives up after repeated 429s with a typed error", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 429 }));
    const client = createOpenDotaClient({ fetchImpl, sleep: async () => {} });

    await expect(client.fetchPublicMatches({})).rejects.toThrow(
      DotaClientError,
    );
  });

  it("rejects a drifted payload instead of guessing", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse([{ match_id: "not-a-number" }]),
    );
    const client = createOpenDotaClient({ fetchImpl });

    await expect(client.fetchPublicMatches({})).rejects.toThrow(
      /did not match the expected shape/,
    );
  });

  it("never leaks the vendor status text into the message", async () => {
    const fetchImpl = vi.fn(async () => new Response("boom", { status: 503 }));
    const client = createOpenDotaClient({ fetchImpl });

    await expect(client.fetchPublicMatches({})).rejects.toThrow(
      "OpenDota responded with HTTP 503",
    );
  });
});

describe("isUsableRankedMatch — what deserves a STRATZ call", () => {
  const base: PublicMatchRow = {
    matchId: 1,
    avgRankTier: 45,
    lobbyType: 7,
    gameMode: 22,
    durationSeconds: 2100,
    startTimeSeconds: 1_785_000_000,
  };

  it("accepts a finished ranked non-turbo match", () => {
    expect(isUsableRankedMatch(base)).toBe(true);
  });

  it("rejects unranked lobbies", () => {
    expect(isUsableRankedMatch({ ...base, lobbyType: 0 })).toBe(false);
  });

  it("rejects Turbo even when it is ranked", () => {
    expect(isUsableRankedMatch({ ...base, gameMode: 23 })).toBe(false);
  });

  it("rejects a match still in progress", () => {
    expect(isUsableRankedMatch({ ...base, durationSeconds: 0 })).toBe(false);
  });
});
