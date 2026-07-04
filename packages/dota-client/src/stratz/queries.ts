/**
 * Every STRATZ field name we depend on lives in this file — nowhere else.
 *
 * VERIFY-LIVE: written offline against the patterns in
 * `.claude/skills/stratz-graphql/references/query-patterns.md`; not yet run
 * against the live schema. On the first run with a real STRATZ_API_TOKEN, a
 * wrong field 400s the whole query — fix it here, then flip the row in the
 * query-patterns table to "yes". Responses are zod-validated (see schemas.ts),
 * so a shape drift fails loudly instead of corrupting a report.
 */

/** Recent parsed ranked matches for the match-picker list. */
export const RECENT_RANKED_MATCHES_QUERY = /* GraphQL */ `
  query RecentRankedMatches($steamAccountId: Long!, $take: Int!) {
    player(steamAccountId: $steamAccountId) {
      matches(
        request: { take: $take, isParsed: true, lobbyTypeIds: [RANKED] }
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

/** Bracket-filtered per-hero averages (ADR-0005) — the most uncertain shape here. */
export const HERO_BENCHMARK_QUERY = /* GraphQL */ `
  query HeroBenchmark($heroIds: [Short!], $bracketIds: [RankBracket!]) {
    heroStats {
      stats(heroIds: $heroIds, bracketIds: $bracketIds) {
        heroId
        matchCount
        goldPerMinute
        experiencePerMinute
        cs
        kills
        deaths
        assists
      }
    }
  }
`;
