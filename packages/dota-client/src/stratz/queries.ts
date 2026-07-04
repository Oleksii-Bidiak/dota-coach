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
          deathEvents {
            time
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
