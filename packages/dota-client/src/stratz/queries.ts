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
 * Bracket-filtered per-hero averages (ADR-0005). Live-verified 2026-07-04:
 * STRATZ aggregates benchmarks by bracket PAIR (RankBracketBasicEnum, e.g.
 * LEGEND_ANCIENT) — the closest available granularity to "own bracket".
 * The client maps our per-medal Bracket to its pair. `positionIds` also
 * exists for role-filtered benchmarks — candidate follow-up for ADR-0005.
 */
export const HERO_BENCHMARK_QUERY = /* GraphQL */ `
  query HeroBenchmark(
    $heroIds: [Short!]
    $bracketBasicIds: [RankBracketBasicEnum!]
  ) {
    heroStats {
      stats(heroIds: $heroIds, bracketBasicIds: $bracketBasicIds) {
        heroId
        matchCount
        cs
        kills
        deaths
        assists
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
