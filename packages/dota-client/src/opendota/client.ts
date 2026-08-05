import { z } from "zod";

import { DotaClientError } from "../errors";

const OPENDOTA_API = "https://api.opendota.com/api";
const OPENDOTA_PUBLIC_MATCHES_URL = `${OPENDOTA_API}/publicMatches`;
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
 * What OpenDota knows about a finished match's replay (SPEC-0037 §A).
 *
 * Every field is optional because every one of them is genuinely absent
 * sometimes, and absence is DATA here rather than an error: a match whose
 * parse job has not run yet has no salt, and it may well have one in five
 * minutes.
 */
export interface ReplayFacts {
  /**
   * Whether OpenDota's own retriever has banked this match's GC data.
   *
   * `false` does NOT mean Valve has no replay. SPEC-0038 Stage A3 measured
   * 6/6 matches reporting `false` here minting a salt straight from the Game
   * Coordinator — the flag describes this vendor's pipeline, not Valve's
   * data. Read as "OpenDota cannot serve one", never as "there is none".
   */
  hasGcData?: boolean;
  salt?: number;
  cluster?: number;
  /** The download URL OpenDota assembled, when it has one. */
  replayUrl?: string;
}

/**
 * The replay-salt half of OpenDota (SPEC-0037). A separate port from
 * `OpenDotaClient` because it is a separate consumer with a separate risk: the
 * public-match feed is id discovery, while this one is the key to a resource
 * with a hard expiry, and ADR-0012 warned about depending on a free third
 * party for exactly that.
 */
export interface ReplaySource {
  /**
   * Ask OpenDota to parse a match. This is the call that MINTS the salt, and
   * it is asynchronous: the job queues for ~2–5 minutes, so the caller polls
   * `fetchReplayFacts` afterwards rather than expecting an answer here.
   */
  requestMatchParse(matchId: number): Promise<void>;
  /**
   * Passive read — never mints anything. Safe to call on a match we have not
   * requested, which is what makes "do we even need to spend a request?"
   * answerable for one call instead of two.
   */
  fetchReplayFacts(matchId: number): Promise<ReplayFacts>;
}

/**
 * OpenDota REST access. Server-side only, no API key (free tier: 50k/month,
 * 60/minute) — but every call still goes through the app's call budget under
 * its own vendor key, because a free tier is a shared resource.
 */
export interface OpenDotaClient {
  fetchPublicMatches(query: PublicMatchQuery): Promise<PublicMatchRow[]>;
}

/**
 * Only the four fields the acquisition loop reads. Zod strips the rest, which
 * matters more than usual here: `GET /api/matches/{id}` returns the entire
 * match with all ten players, and carrying that shape in our types would make
 * a vendor's whole schema our problem.
 */
const replayFactsSchema = z.object({
  replay_salt: z.number().nullish(),
  cluster: z.number().nullish(),
  replay_url: z.string().nullish(),
  od_data: z.object({ has_gcdata: z.boolean().nullish() }).nullish(),
});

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

/**
 * One OpenDota request with the shared 429 policy. Extracted at the third
 * caller, not the second (`code-quality.md` rule of three): the salt route
 * added two more consumers of exactly this loop, and three hand-copies of a
 * backoff is how one of them ends up quietly not backing off at all.
 */
async function requestOpenDota(
  fetchImpl: typeof fetch,
  sleep: (ms: number) => Promise<void>,
  url: string,
  init?: RequestInit,
): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetchImpl(url, {
      headers: { accept: "application/json" },
      ...init,
    });

    if (response.status !== 429) return response;
    if (attempt >= MAX_ATTEMPTS) {
      throw new DotaClientError(
        "RATE_LIMITED",
        "OpenDota rate limit reached — try again in a minute",
      );
    }
    const retryAfter = Number(response.headers.get("retry-after"));
    await sleep(
      Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 1000 * 2 ** (attempt - 1),
    );
  }
}

export function createOpenDotaClient(
  transport: OpenDotaTransport = {},
): OpenDotaClient & ReplaySource {
  const fetchImpl = transport.fetchImpl ?? fetch;
  const sleep =
    transport.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  return {
    async requestMatchParse(matchId) {
      const response = await requestOpenDota(
        fetchImpl,
        sleep,
        `${OPENDOTA_API}/request/${matchId}`,
        { method: "POST", headers: { accept: "application/json" } },
      );
      if (!response.ok) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          `OpenDota refused a parse request with HTTP ${response.status}`,
        );
      }
      // The job id is deliberately dropped. Polling the job would be a third
      // call per match against a free tier, and the match endpoint answers the
      // only question we actually have — "is there a salt yet?".
    },

    async fetchReplayFacts(matchId) {
      const response = await requestOpenDota(
        fetchImpl,
        sleep,
        `${OPENDOTA_API}/matches/${matchId}`,
      );
      if (!response.ok) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          `OpenDota responded with HTTP ${response.status}`,
        );
      }
      const parsed = replayFactsSchema.safeParse(await response.json());
      if (!parsed.success) {
        throw new DotaClientError(
          "VENDOR_ERROR",
          "OpenDota match payload did not match the expected shape",
          parsed.error.issues[0]?.message,
        );
      }
      // Null and 0 both collapse to undefined: a zero salt is a valid-looking
      // number that would build a URL and 404, so it must never travel as if
      // it were an answer (same rule the GC client applies to its own zero).
      const positive = (
        value: number | null | undefined,
      ): number | undefined =>
        typeof value === "number" && value > 0 ? value : undefined;
      return {
        hasGcData: parsed.data.od_data?.has_gcdata ?? undefined,
        salt: positive(parsed.data.replay_salt),
        cluster: positive(parsed.data.cluster),
        replayUrl: parsed.data.replay_url ?? undefined,
      };
    },

    async fetchPublicMatches(query) {
      const params = new URLSearchParams();
      if (query.minRank !== undefined)
        params.set("min_rank", String(query.minRank));
      if (query.maxRank !== undefined)
        params.set("max_rank", String(query.maxRank));
      if (query.lessThanMatchId !== undefined)
        params.set("less_than_match_id", String(query.lessThanMatchId));
      const url = `${OPENDOTA_PUBLIC_MATCHES_URL}?${params.toString()}`;

      const response = await requestOpenDota(fetchImpl, sleep, url);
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
    },
  };
}
