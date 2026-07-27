import { z } from "zod";

import { DotaClientError } from "../errors";

const OPENDOTA_PUBLIC_MATCHES_URL =
  "https://api.opendota.com/api/publicMatches";
const MAX_ATTEMPTS = 3;

/** `lobby_type` of a ranked match (live-verified 2026-07-27). */
const RANKED_LOBBY_TYPE = 7;
/** `game_mode` of Turbo — excluded: our detectors' thresholds assume normal pacing. */
const TURBO_GAME_MODE = 23;

/**
 * One row of OpenDota's public-match feed — id discovery only (SPEC-0004
 * cohorts "public"/"high-mmr"). The match PAYLOAD still comes from STRATZ, so
 * the app keeps one vendor mapping path; these fields exist purely to choose
 * which ids are worth spending a STRATZ call on.
 */
export interface PublicMatchRow {
  matchId: number;
  /** medal×10 + stars: 10-19 Herald … 70-79 Divine. Immortal is NOT exposed. */
  avgRankTier: number;
  lobbyType: number;
  gameMode: number;
  durationSeconds: number;
  /** Unix seconds. Used to skip matches STRATZ has not parsed yet. */
  startTimeSeconds: number;
}

export interface PublicMatchQuery {
  /** Inclusive `avg_rank_tier` floor, e.g. 40 for Archon. */
  minRank?: number;
  /** Inclusive `avg_rank_tier` ceiling, e.g. 59 for Legend. */
  maxRank?: number;
  /**
   * Page backwards from this match id. REQUIRED in practice: called without
   * it the feed returns matches minutes old, most of them unfinished or
   * unranked (live-verified 2026-07-27).
   */
  lessThanMatchId?: number;
}

const publicMatchRowSchema = z.object({
  match_id: z.number(),
  avg_rank_tier: z.number().nullable(),
  lobby_type: z.number(),
  game_mode: z.number(),
  duration: z.number(),
  start_time: z.number(),
});

/**
 * OpenDota REST access. Server-side only, no API key (free tier: 50k/month,
 * 60/minute) — but every call still goes through the app's call budget under
 * its own vendor key, because a free tier is a shared resource.
 */
export interface OpenDotaClient {
  fetchPublicMatches(query: PublicMatchQuery): Promise<PublicMatchRow[]>;
}

export interface OpenDotaTransport {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * A match worth fetching a payload for: ranked, not Turbo, and actually
 * finished. Exported because the ingest reports how many rows it discarded —
 * a silent filter would hide that a rank band is mostly unusable.
 */
export function isUsableRankedMatch(row: PublicMatchRow): boolean {
  return (
    row.lobbyType === RANKED_LOBBY_TYPE &&
    row.gameMode !== TURBO_GAME_MODE &&
    row.durationSeconds > 0
  );
}

export function createOpenDotaClient(
  transport: OpenDotaTransport = {},
): OpenDotaClient {
  const fetchImpl = transport.fetchImpl ?? fetch;
  const sleep =
    transport.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  return {
    async fetchPublicMatches(query) {
      const params = new URLSearchParams();
      if (query.minRank !== undefined)
        params.set("min_rank", String(query.minRank));
      if (query.maxRank !== undefined)
        params.set("max_rank", String(query.maxRank));
      if (query.lessThanMatchId !== undefined)
        params.set("less_than_match_id", String(query.lessThanMatchId));
      const url = `${OPENDOTA_PUBLIC_MATCHES_URL}?${params.toString()}`;

      for (let attempt = 1; ; attempt += 1) {
        const response = await fetchImpl(url, {
          headers: { accept: "application/json" },
        });

        if (response.status === 429) {
          if (attempt >= MAX_ATTEMPTS) {
            throw new DotaClientError(
              "RATE_LIMITED",
              "OpenDota rate limit reached — try again in a minute",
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
          throw new DotaClientError(
            "VENDOR_ERROR",
            `OpenDota responded with HTTP ${response.status}`,
          );
        }

        const body: unknown = await response.json();
        const parsed = z.array(publicMatchRowSchema).safeParse(body);
        if (!parsed.success) {
          throw new DotaClientError(
            "VENDOR_ERROR",
            "OpenDota public-match feed did not match the expected shape",
            parsed.error.issues[0]?.message,
          );
        }
        return parsed.data.map((row) => ({
          matchId: row.match_id,
          // A null tier means "unknown" — treated as rank 0 so band filters
          // never accidentally accept it.
          avgRankTier: row.avg_rank_tier ?? 0,
          lobbyType: row.lobby_type,
          gameMode: row.game_mode,
          durationSeconds: row.duration,
          startTimeSeconds: row.start_time,
        }));
      }
    },
  };
}
