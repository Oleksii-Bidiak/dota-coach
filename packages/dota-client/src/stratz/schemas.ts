import { z } from "zod";

/**
 * Zod guards for the STRATZ responses — the edge where vendor JSON becomes
 * trusted data. Required fields are the aggregates a report cannot exist
 * without; everything else is nullish and degrades to omission downstream.
 */

export const stratzMatchPlayerSchema = z.object({
  steamAccountId: z.number(),
  heroId: z.number(),
  isRadiant: z.boolean(),
  isVictory: z.boolean(),
  /** e.g. "POSITION_1" .. "POSITION_5"; null when STRATZ couldn't resolve it. */
  position: z.string().nullish(),
  /**
   * The vendor's OBSERVED lane and role — `SAFE_LANE`/`MID_LANE`/`OFF_LANE`
   * and `CORE`/`LIGHT_SUPPORT`/`HARD_SUPPORT`. The query has fetched both
   * since 2026-07-29; they were dropped here, which is why they never reached
   * a detector.
   *
   * They matter because they survive where `position` does not. Measured
   * 2026-08-06: on the founder's corpus `position` fills 82.8% of player-slots
   * and these fill 86.1%, and on the PUBLIC rank-band cohorts the gap is the
   * whole story — `position` fills 1% while these fill 89.5%.
   */
  lane: z.string().nullish(),
  role: z.string().nullish(),
  kills: z.number(),
  deaths: z.number(),
  assists: z.number(),
  goldPerMinute: z.number(),
  experiencePerMinute: z.number(),
  numLastHits: z.number(),
  numDenies: z.number(),
  networth: z.number().nullish(),
  heroDamage: z.number().nullish(),
  towerDamage: z.number().nullish(),
  stats: z
    .object({
      lastHitsPerMinute: z.array(z.number()).nullish(),
      /**
       * `attacker` = killer heroId; null/absent on neutral-tower deaths and
       * pre-0005 cached payloads. `positionX/Y` (SPEC-0077): fetched and cached
       * since SPEC-0022, parsed only now — this schema was silently dropping
       * them; null/absent when the vendor did not resolve a death position.
       */
      deathEvents: z
        .array(
          z.object({
            time: z.number(),
            attacker: z.number().nullish(),
            positionX: z.number().nullish(),
            positionY: z.number().nullish(),
          }),
        )
        .nullish(),
      /**
       * Ward `type`: 0 = observer, 1 = sentry — VERIFIED 2026-07-29 from frozen
       * payloads, see `map.ts` and `pnpm --filter @dotacoach/dota-client
       * verify:wards`. The vendor types it as a plain `Int`, so the schema
       * cannot say this and the check has to.
       */
      wards: z
        .array(z.object({ time: z.number(), type: z.number() }))
        .nullish(),
    })
    .nullish(),
});

export const stratzMatchSchema = z.object({
  id: z.number(),
  didRadiantWin: z.boolean(),
  durationSeconds: z.number(),
  startDateTime: z.number(),
  /** LobbyTypeEnum as a string, e.g. "RANKED"; null on very old matches. */
  lobbyType: z.string().nullish(),
  /** Average rank tier of the lobby (two digits, e.g. 54 = Legend ★4). */
  rank: z.number().nullish(),
  /**
   * Radiant net worth minus dire, one entry per match minute, index = minute.
   * Absent on ~39% of cached matches (`pnpm probe:networth`, 2026-08-11) — it
   * belongs to the payload STRATZ only fills for matches it parsed itself.
   */
  radiantNetworthLeads: z.array(z.number()).nullish(),
  players: z.array(stratzMatchPlayerSchema).min(1),
});

export type StratzMatch = z.infer<typeof stratzMatchSchema>;

export const recentMatchesSchema = z.object({
  player: z
    .object({
      matches: z.array(
        z.object({
          id: z.number(),
          didRadiantWin: z.boolean(),
          durationSeconds: z.number(),
          startDateTime: z.number(),
          rank: z.number().nullish(),
          players: z
            .array(
              z.object({
                heroId: z.number(),
                isVictory: z.boolean(),
                kills: z.number(),
                deaths: z.number(),
                assists: z.number(),
                position: z.string().nullish(),
              }),
            )
            .min(1),
        }),
      ),
    })
    .nullish(),
});

/**
 * One raw history row — a ranked match summary for one player, destined for
 * the player_match_summaries jsonb cache (SPEC-0002). `partyId` is null when
 * the player queued solo (live-verified 2026-07-04).
 */
export const historyMatchSchema = z.object({
  id: z.number(),
  durationSeconds: z.number(),
  startDateTime: z.number(),
  /** Lobby average rank tier (e.g. 54); null on uncalibrated lobbies. */
  rank: z.number().nullish(),
  players: z
    .array(
      z.object({
        heroId: z.number(),
        isVictory: z.boolean(),
        position: z.string().nullish(),
        kills: z.number(),
        deaths: z.number(),
        assists: z.number(),
        goldPerMinute: z.number().nullish(),
        partyId: z.number().nullish(),
      }),
    )
    .min(1),
});

export const playerMatchHistorySchema = z.object({
  player: z
    .object({
      matches: z.array(z.unknown()),
    })
    .nullish(),
});

/**
 * One aggregate row (`HeroPositionTimeDetailType`). `time` is a MINUTE BUCKET
 * index and the metrics on the row are cumulative at that minute, not per-game
 * averages (live-verified 2026-07-28, SPEC-0009). `position` is only populated
 * when the query groups by position.
 *
 * There is still NO per-minute gold/XP upstream (`goldPerMinute` is null, no
 * XPM field exists) — the farm and XP detectors degrade rather than compare
 * against a fabricated number.
 */
export const heroStatsRowSchema = z.object({
  heroId: z.number(),
  position: z.string().nullish(),
  time: z.number().nullish(),
  matchCount: z.number().nullish(),
  cs: z.number().nullish(),
  deaths: z.number().nullish(),
});

/**
 * Both selections are REQUIRED, deliberately: we always ask for both, so a
 * response missing one is unusable, and a pre-SPEC-0009 cached payload (which
 * carried a single `stats` list of per-game averages) must fail loudly here
 * rather than be read as a minute series. Rolling this out therefore includes
 * `DELETE FROM benchmarks;` — see the spec.
 */
export const heroBenchmarkResponseSchema = z.object({
  heroStats: z.object({
    byRole: z.array(heroStatsRowSchema),
    pooled: z.array(heroStatsRowSchema),
  }),
});

/**
 * Immortal ladder response (SPEC-0004 cohort "high-mmr"). Only the account
 * ids are consumed — the ladder position and aggregates on each row are not
 * needed to page a player's history.
 */
export const leaderboardResponseSchema = z.object({
  leaderboard: z
    .object({
      season: z
        .object({
          playerCount: z.number().nullish(),
          players: z
            .array(z.object({ steamAccountId: z.number().nullish() }))
            .nullish(),
        })
        .nullish(),
    })
    .nullish(),
});
