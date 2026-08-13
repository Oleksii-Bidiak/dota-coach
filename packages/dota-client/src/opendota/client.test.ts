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

describe("createOpenDotaClient — the replay-salt route (SPEC-0037)", () => {
  it("mints through POST /request and drops the job id", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ job: { jobId: 7 } }));
    const client = createOpenDotaClient({ fetchImpl });

    await expect(
      client.requestMatchParse(8_925_566_573),
    ).resolves.toBeUndefined();

    // The mock is argless for lint's sake; the recorded call still carries
    // both the URL and the init — same shape as the feed test above.
    const calls = fetchImpl.mock.calls as unknown as [string, RequestInit][];
    expect(calls[0]?.[0]).toBe(
      "https://api.opendota.com/api/request/8925566573",
    );
    expect(calls[0]?.[1]?.method).toBe("POST");
  });

  it("reads salt, cluster, url and the has_gcdata flag off a match", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        replay_salt: 1_473_825_276,
        cluster: 274,
        replay_url:
          "http://replay274.valve.net/570/8925566573_1473825276.dem.bz2",
        od_data: { has_gcdata: true },
        // The real payload carries the whole match; zod must strip it rather
        // than make a vendor's schema our problem.
        players: [{ account_id: 1 }],
      }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchReplayFacts(
      8_925_566_573,
    );

    expect(facts).toEqual({
      hasGcData: true,
      salt: 1_473_825_276,
      cluster: 274,
      replayUrl: "http://replay274.valve.net/570/8925566573_1473825276.dem.bz2",
    });
  });

  it("treats a zero salt as no salt at all", async () => {
    // A zero would build a URL and 404. It must never travel as an answer.
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ replay_salt: 0, cluster: 0 }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchReplayFacts(1);

    expect(facts.salt).toBeUndefined();
    expect(facts.cluster).toBeUndefined();
  });

  it("reports has_gcdata:false as data, not as a missing field", async () => {
    // The distinction SPEC-0038 turns on: false means OpenDota cannot serve a
    // salt, and undefined means it did not say. The GC fallback keys off the
    // first and must not be triggered by the second.
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ od_data: { has_gcdata: false } }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchReplayFacts(1);

    expect(facts.hasGcData).toBe(false);
  });

  it("retries a 429 on the salt route with the same policy as the feed", async () => {
    const sleep = vi.fn(async () => undefined);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("", { status: 429, headers: { "retry-after": "2" } }),
      )
      .mockResolvedValueOnce(jsonResponse({ replay_salt: 5, cluster: 1 }));

    const facts = await createOpenDotaClient({
      fetchImpl,
      sleep,
    }).fetchReplayFacts(1);

    expect(sleep).toHaveBeenCalledWith(2000);
    expect(facts.salt).toBe(5);
  });

  it("raises a typed error when a parse request is refused", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 500 }));

    await expect(
      createOpenDotaClient({ fetchImpl }).requestMatchParse(1),
    ).rejects.toBeInstanceOf(DotaClientError);
  });
});

describe("createOpenDotaClient — role facts (SPEC-0064 §A)", () => {
  it("maps the four role fields off a parsed payload", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        od_data: { has_parsed: true },
        players: [
          {
            account_id: 1_088_267_496,
            player_slot: 0,
            position_est: 2,
            lane_role: 2,
            lane: 2,
            is_roaming: false,
          },
        ],
      }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchMatchRoleFacts(
      1,
    );

    expect(facts.hasParsed).toBe(true);
    expect(facts.players).toEqual([
      {
        accountId: 1_088_267_496,
        playerSlot: 0,
        positionEst: 2,
        laneRole: 2,
        lane: 2,
        isRoaming: false,
      },
    ]);
  });

  it("parses an UNPARSED payload and reports the role fields as absent", async () => {
    // The whole point of the probe's join: an unparsed match simply has no
    // role keys (they are among the 83 parsed-only player keys), and that is
    // DATA — «the source was silent» is a different finding from «the source
    // disagreed», so this must never be a parse error.
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        od_data: { has_parsed: false },
        players: [{ account_id: 1, player_slot: 0, hero_id: 14 }],
      }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchMatchRoleFacts(
      1,
    );

    expect(facts.hasParsed).toBe(false);
    expect(facts.players[0]?.positionEst).toBeUndefined();
    expect(facts.players[0]?.accountId).toBe(1);
  });

  it("carries an UNEXPECTED position_est through instead of dropping it", async () => {
    // «A name is not a meaning» (SPEC-0064 §A.3): the hypothesis under test is
    // n → posN, so a value outside 1–5 — or one that is not a number at all —
    // is precisely the evidence the probe is spending calls to find. Typing
    // this field `number` would have discarded it silently.
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        od_data: { has_parsed: true },
        players: [{ account_id: 1, position_est: "POSITION_3" }],
      }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchMatchRoleFacts(
      1,
    );

    expect(facts.players[0]?.positionEst).toBe("POSITION_3");
  });

  it("treats an anonymous player (null account_id) as absent, not as zero", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ players: [{ account_id: null, position_est: 1 }] }),
    );

    const facts = await createOpenDotaClient({ fetchImpl }).fetchMatchRoleFacts(
      1,
    );

    expect(facts.players[0]?.accountId).toBeUndefined();
    expect(facts.hasParsed).toBeUndefined();
  });

  it("raises a typed error when the endpoint refuses", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 500 }));

    await expect(
      createOpenDotaClient({ fetchImpl }).fetchMatchRoleFacts(1),
    ).rejects.toBeInstanceOf(DotaClientError);
  });
});
