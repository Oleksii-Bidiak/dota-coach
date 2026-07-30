import type { Bracket, MatchSummary } from "@dotacoach/core";

import { DotaClientError } from "../errors";
import { mapStratzRecentMatches } from "./map";
import {
  HERO_BENCHMARK_QUERY,
  LEADERBOARD_SEASON_QUERY,
  MATCH_FOR_REPORT_QUERY,
  PLAYBACK_QUERY,
  PLAYER_MATCH_HISTORY_QUERY,
  RECENT_RANKED_MATCHES_QUERY,
} from "./queries";
import {
  heroBenchmarkResponseSchema,
  leaderboardResponseSchema,
  playerMatchHistorySchema,
} from "./schemas";

const STRATZ_GRAPHQL_URL = "https://api.stratz.com/graphql";
const MAX_ATTEMPTS = 3;

/**
 * STRATZ aggregates hero benchmarks by bracket pair (RankBracketBasicEnum) —
 * per-medal aggregates don't exist upstream, so e.g. a Legend player is
 * benchmarked against the Legend+Ancient pool (live-verified 2026-07-04).
 */
const BRACKET_TO_BASIC_PAIR: Record<Bracket, string> = {
  herald: "HERALD_GUARDIAN",
  guardian: "HERALD_GUARDIAN",
  crusader: "CRUSADER_ARCHON",
  archon: "CRUSADER_ARCHON",
  legend: "LEGEND_ANCIENT",
  ancient: "LEGEND_ANCIENT",
  divine: "DIVINE_IMMORTAL",
  immortal: "DIVINE_IMMORTAL",
};

/** Vendor access configuration. Keys come from env — never hardcoded. */
export interface DotaClientConfig {
  stratzApiToken: string;
}

/** Injectable I/O seams so the retry/backoff logic is testable without a network. */
export interface StratzTransport {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * What the API layer consumes. Raw fetchers return the vendor payload for the
 * Postgres jsonb cache (ADR-0006); the api maps cached payloads with the
 * `mapStratz*` functions exported next to this client.
 */
export interface DotaClient {
  fetchRecentRankedMatches(
    steamAccountId: number,
    limit?: number,
  ): Promise<MatchSummary[]>;
  /** Raw STRATZ match payload — cache it, then map with `mapStratzMatch`. */
  fetchMatchRaw(matchId: number): Promise<unknown>;
  /**
   * One page of raw ranked-history rows (newest first) — cache each row, then
   * map with `mapStratzMatchFacts`. `take` is capped at 100 by STRATZ.
   */
  fetchPlayerMatchHistoryRaw(
    steamAccountId: number,
    page: { take: number; skip: number },
  ): Promise<unknown[]>;
  /** Raw heroStats payload — cache it, then map with `mapStratzHeroBenchmark`. */
  fetchHeroBenchmarkRaw(heroId: number, bracket: Bracket): Promise<unknown>;
}

/** Valve's four regional Immortal ladders, as STRATZ names them. */
export type LeaderboardDivision = "AMERICAS" | "SE_ASIA" | "EUROPE" | "CHINA";

/**
 * Immortal-ladder access — a SEPARATE port from `DotaClient` on purpose: only
 * the dev-corpus operator tool needs it (SPEC-0004 cohort "high-mmr"), and
 * widening the request-serving client would force every consumer and every
 * test double to carry a method they never call.
 */
export interface LeaderboardSource {
  /**
   * Steam account ids from one regional ladder. Returns ~10 ids per call —
   * the request carries no paging — which is enough, because each id then
   * pages 100 matches at a time.
   */
  fetchLeaderboardPlayerIds(division: LeaderboardDivision): Promise<number[]>;
}

/**
 * Playback capture — a SEPARATE port from `DotaClient` for the same reason as
 * `LeaderboardSource`: only the capture CLI and the eval rescue tool need it
 * (SPEC-0026), and widening the request-serving client would force every
 * consumer and test double to carry a method they never call.
 */
export interface PlaybackSource {
  /**
   * Raw match payload with the five ADR-0013 playback streams — cache it
   * whole. `playbackData` may be null on every player (past the vendor
   * window, or not parsed yet); that is data, not an error — the caller
   * decides what an empty capture means.
   */
  fetchMatchPlaybackRaw(matchId: number): Promise<unknown>;
}

interface GraphQLEnvelope {
  data?: unknown;
  errors?: { message?: string }[];
}

export function createStratzClient(
  config: DotaClientConfig,
  transport: StratzTransport = {},
): DotaClient & LeaderboardSource & PlaybackSource {
  const fetchImpl = transport.fetchImpl ?? fetch;
  const sleep =
    transport.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  async function execute(
    query: string,
    variables: Record<string, unknown>,
  ): Promise<unknown> {
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetchImpl(STRATZ_GRAPHQL_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          // STRATZ requires this exact User-Agent for API access.
          "user-agent": "STRATZ_API",
          authorization: `Bearer ${config.stratzApiToken}`,
        },
        body: JSON.stringify({ query, variables }),
      });

      if (response.status === 429) {
        if (attempt >= MAX_ATTEMPTS) {
          throw new DotaClientError(
            "RATE_LIMITED",
            "STRATZ rate limit reached — try again in a minute",
          );
        }
        const retryAfter = Number(response.headers.get("retry-after"));
        const backoffMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : 1000 * 2 ** (attempt - 1);
        await sleep(backoffMs);
        continue;
      }
      if (!response.ok) {
        // GraphQL validation failures arrive as HTTP 400 with an errors body;
        // keep the first message as `detail` (logs / verify:live only) so a
        // wrong field name stays diagnosable — the client-facing message
        // never carries vendor text (rule: api.md).
        let detail: string | undefined;
        try {
          const body = (await response.json()) as GraphQLEnvelope;
          detail = body.errors?.[0]?.message;
        } catch {
          // non-JSON body: no detail to keep
        }
        throw new DotaClientError(
          "VENDOR_ERROR",
          `STRATZ responded with HTTP ${response.status}`,
          detail,
        );
      }

      const envelope = (await response.json()) as GraphQLEnvelope;
      if (envelope.errors !== undefined && envelope.errors.length > 0) {
        // Vendor text stays in `detail` (logs only), never in the message.
        throw new DotaClientError(
          "VENDOR_ERROR",
          "STRATZ rejected the query",
          envelope.errors[0]?.message,
        );
      }
      return envelope.data;
    }
  }

  return {
    async fetchRecentRankedMatches(steamAccountId, limit = 10) {
      const data = await execute(RECENT_RANKED_MATCHES_QUERY, {
        steamAccountId,
        take: limit,
      });
      return mapStratzRecentMatches(data);
    },

    async fetchMatchRaw(matchId) {
      const data = await execute(MATCH_FOR_REPORT_QUERY, { matchId });
      const match = (data as Record<string, unknown> | null | undefined)?.[
        "match"
      ];
      if (match == null) {
        throw new DotaClientError(
          "NOT_FOUND",
          `STRATZ has no match ${matchId} — it may not be parsed yet; try again in a few minutes`,
        );
      }
      return match;
    },

    async fetchMatchPlaybackRaw(matchId) {
      const data = await execute(PLAYBACK_QUERY, { matchId });
      const match = (data as Record<string, unknown> | null | undefined)?.[
        "match"
      ];
      if (match == null) {
        // Distinct from an empty capture: the vendor does not know the match
        // at all, which for a corpus-sourced id is abnormal and worth a skip
        // count, not a silent "empty".
        throw new DotaClientError(
          "NOT_FOUND",
          `STRATZ has no match ${matchId} — nothing to capture`,
        );
      }
      return match;
    },

    async fetchPlayerMatchHistoryRaw(steamAccountId, page) {
      const data = await execute(PLAYER_MATCH_HISTORY_QUERY, {
        steamAccountId,
        take: page.take,
        skip: page.skip,
      });
      const parsed = playerMatchHistorySchema.safeParse(data);
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "STRATZ match-history response has an unexpected shape",
        );
      }
      if (parsed.data.player == null) {
        throw new DotaClientError(
          "NOT_FOUND",
          "STRATZ has no data for this Steam account — check the id, and make sure the Dota profile is public (Expose Public Match Data)",
        );
      }
      return parsed.data.player.matches;
    },

    async fetchLeaderboardPlayerIds(division) {
      const data = await execute(LEADERBOARD_SEASON_QUERY, { division });
      const parsed = leaderboardResponseSchema.safeParse(data);
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "STRATZ leaderboard response has an unexpected shape",
        );
      }
      const players = parsed.data.leaderboard?.season?.players ?? [];
      return players
        .map((player) => player.steamAccountId)
        .filter((id): id is number => typeof id === "number");
    },

    async fetchHeroBenchmarkRaw(heroId, bracket) {
      const data = await execute(HERO_BENCHMARK_QUERY, {
        heroIds: [heroId],
        bracketBasicIds: [BRACKET_TO_BASIC_PAIR[bracket]],
      });
      // Fail fast before an unusable payload lands in the benchmarks cache.
      if (!heroBenchmarkResponseSchema.safeParse(data).success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "STRATZ heroStats response has an unexpected shape",
        );
      }
      return data;
    },
  };
}
