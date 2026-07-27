/**
 * Every STRATZ field name we depend on lives in this file — nowhere else.
 *
 * LIVE-VERIFIED 2026-07-04 via `pnpm --filter @dotacoach/dota-client
 * verify:live` (re-run it after any change here; findings live in
 * `.claude/skills/stratz-graphql/references/query-patterns.md`). Responses are
 * zod-validated (see schemas.ts), so a shape drift fails loudly instead of
 * corrupting a report.
 */

/** Recent parsed ranked matches for the match-picker list. */
export const RECENT_RANKED_MATCHES_QUERY = /* GraphQL */ `
  query RecentRankedMatches($steamAccountId: Long!, $take: Int!) {
    player(steamAccountId: $steamAccountId) {
      matches(
        # lobbyTypeIds is [Byte], not an enum; 7 = ranked (live-verified 2026-07-04)
        request: { take: $take, isParsed: true, lobbyTypeIds: [7] }
      ) {
        id
        didRadiantWin
        durationSeconds
        startDateTime
        players(steamAccountId: $steamAccountId) {
          heroId
          isVictory
          kills
          deaths
          assists
        }
      }
    }
  }
`;

/** One match with the per-player numbers the analyzer consumes. */
export const MATCH_FOR_REPORT_QUERY = /* GraphQL */ `
  query MatchForReport($matchId: Long!) {
    match(id: $matchId) {
      id
      didRadiantWin
      durationSeconds
      startDateTime
      lobbyType
      rank
      players {
        steamAccountId
        heroId
        isRadiant
        isVictory
        position
        kills
        deaths
        assists
        goldPerMinute
        experiencePerMinute
        numLastHits
        numDenies
        networth
        heroDamage
        towerDamage
        imp
        stats {
          lastHitsPerMinute
          # attacker = killer heroId, nullable (live-verified 2026-07-13,
          # query-patterns.md) — feeds death attribution (SPEC-0005 §1).
          deathEvents {
            time
            attacker
          }
          wards {
            time
            type
          }
        }
      }
    }
  }
`;

/**
 * One page of ranked match history for period analysis (SPEC-0002).
 * Live-verified 2026-07-04: take ≤100 + skip paging, rank (lobby average),
 * partyId (null = solo), gpm/imp/position on summary players. No isParsed
 * filter — aggregate fields exist on unparsed matches too, and history
 * completeness matters more than stats depth here.
 */
export const PLAYER_MATCH_HISTORY_QUERY = /* GraphQL */ `
  query PlayerMatchHistory($steamAccountId: Long!, $take: Int!, $skip: Int!) {
    player(steamAccountId: $steamAccountId) {
      matches(request: { take: $take, skip: $skip, lobbyTypeIds: [7] }) {
        id
        durationSeconds
        startDateTime
        rank
        players(steamAccountId: $steamAccountId) {
          heroId
          isVictory
          position
          kills
          deaths
          assists
          goldPerMinute
          partyId
          imp
        }
      }
    }
  }
`;

/**
 * Bracket-filtered per-hero averages (ADR-0005, SPEC-0009). Live-verified
 * 2026-07-04 / re-probed 2026-07-28 — see `query-patterns.md`:
 *
 * - STRATZ aggregates by bracket PAIR (`RankBracketBasicEnum`), the closest
 *   available granularity to "own bracket"; the client maps our per-medal
 *   `Bracket` to its pair.
 * - A row is a MINUTE BUCKET: every metric is cumulative at `time` (0–35), and
 *   an ungrouped call silently returns only the last bucket. Hence
 *   `groupByTime` — the series is what makes a same-minute comparison possible.
 * - `groupByPosition` is REQUIRED for role rows; `positionIds` alone returns
 *   the blended row.
 * - The pooled series is its own selection and is never summed from the
 *   position rows: a position row can be missing from a response with
 *   identical arguments (observed twice, both low-count rows).
 * - Two aliases cost ONE call — aliases do not multiply the rate limit.
 *
 * Only the fields the detectors consume are requested (quota discipline):
 * `kills`/`assists` were mapped before this spec and read by nothing.
 */
export const HERO_BENCHMARK_QUERY = /* GraphQL */ `
  query HeroBenchmark(
    $heroIds: [Short!]
    $bracketBasicIds: [RankBracketBasicEnum!]
  ) {
    heroStats {
      byRole: stats(
        heroIds: $heroIds
        bracketBasicIds: $bracketBasicIds
        positionIds: [
          POSITION_1
          POSITION_2
          POSITION_3
          POSITION_4
          POSITION_5
        ]
        groupByPosition: true
        groupByTime: true
      ) {
        heroId
        position
        time
        matchCount
        cs
        deaths
      }
      pooled: stats(
        heroIds: $heroIds
        bracketBasicIds: $bracketBasicIds
        groupByTime: true
      ) {
        heroId
        time
        matchCount
        cs
        deaths
      }
    }
  }
`;

/**
 * Immortal ladder players for the dev-corpus etalon cohort (SPEC-0004 §c).
 * Live-verified 2026-07-27: returns `playerCount` for the whole division but
 * only ~10 player rows per call (the request type has no take/skip) — enough,
 * since each player's history then pages at 100 matches per call. This is the
 * only Immortal source available: OpenDota's public feed clamps at Divine 5,
 * and STRATZ has no bracket-filtered match feed.
 */
export const LEADERBOARD_SEASON_QUERY = /* GraphQL */ `
  query ImmortalLeaderboard($division: LeaderboardDivision!) {
    leaderboard {
      season(request: { leaderBoardDivision: $division }) {
        playerCount
        players {
          steamAccountId
        }
      }
    }
  }
`;
