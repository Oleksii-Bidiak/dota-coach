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
        # SPEC-0075: bracket + position on the same call — two cheap fields,
        # no extra quota; the picker's sub-line reads them.
        rank
        players(steamAccountId: $steamAccountId) {
          heroId
          isVictory
          kills
          deaths
          assists
          position
        }
      }
    }
  }
`;

/**
 * One match, v2 (SPEC-0022). Widened once, deliberately, because a call fetches
 * a MATCH and not a field: selecting forty fields costs the same quota as four,
 * while a field left out costs a full re-fetch of every cached row.
 *
 * So this takes everything that is cheap and about the game, and `map.ts` still
 * maps only what a shipped spec consumes. An unmapped field sitting in the raw
 * jsonb cache is not dead code — an unmapped field in `packages/core` would be.
 *
 * Measured on ten real matches before shipping: 44 KB/match against the 25 KB
 * this replaced, and every field below carried data on a parsed match.
 * `averageRank` (null 10/10), `actualRank` (identical to `rank` 10/10) and
 * `streakPrediction` (9%) were dropped by that probe.
 *
 * NOT here, and not by oversight: `chatEvents` and `spectators` are other
 * people's data with no coaching use, and `playbackData` is 791 KB/match and
 * perishable (ADR-0013). See SPEC-0022 for each exclusion's reason.
 */
export const MATCH_FOR_REPORT_QUERY = /* GraphQL */ `
  query MatchForReport($matchId: Long!) {
    match(id: $matchId) {
      id
      didRadiantWin
      durationSeconds
      startDateTime
      endDateTime
      lobbyType
      gameMode
      rank
      bracket
      regionId
      numHumanPlayers
      firstBloodTime
      analysisOutcome
      # The patch this match was played on. SPEC-0020 (patch-aware CONTENT)
      # cannot exist without it. The benchmark half of that spec is withdrawn —
      # heroStats.stats takes no patch argument, see ADR-0014 — so this scalar
      # dates our own written material, not anyone's aggregate.
      gameVersionId
      towerStatusRadiant
      towerStatusDire
      barracksStatusRadiant
      barracksStatusDire
      topLaneOutcome
      midLaneOutcome
      bottomLaneOutcome
      radiantNetworthLeads
      radiantExperienceLeads
      radiantKills
      direKills
      # Draft order, ~24 rows of scalars. The one thing here that opens a stage
      # of the game the product has never touched.
      pickBans {
        isPick
        heroId
        order
        bannedHeroId
        isRadiant
        playerIndex
        wasBannedSuccessfully
        isCaptain
        baseWinRate
        adjustedWinRate
      }
      # When each tower fell and to whom, ≤22 rows. The bitmasks above are
      # end-state only and can never express either.
      towerDeaths {
        time
        npcId
        isRadiant
        attacker
      }
      towerStatus {
        towers {
          npcId
          hp
        }
      }
      # Per-lane creep kills and DENIES by creep type — the product has lane
      # last-hits and no denies at all. 30 scalars, fixed.
      laneReport {
        radiant {
          midLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
          offLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
          safeLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
        }
        dire {
          midLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
          offLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
          safeLane {
            meleeCount
            rangeCount
            siegeCount
            denyCount
            neutralCount
          }
        }
      }
      players {
        steamAccountId
        heroId
        isRadiant
        isVictory
        position
        # Distinct fields from position, schema-confirmed 2026-07-29.
        # roleBasic is the only one of the three that survives an unparsed
        # match (100% fill) — a coarse CORE/support label.
        lane
        role
        roleBasic
        # Survives an unparsed match too. A game somebody abandoned is a 4v5,
        # and every detector currently judges it as a normal one.
        leaverStatus
        kills
        deaths
        assists
        goldPerMinute
        experiencePerMinute
        numLastHits
        numDenies
        networth
        heroDamage
        heroHealing
        towerDamage
        level
        gold
        goldSpent
        isRandom
        award
        behavior
        playerSlot
        invisibleSeconds
        intentionalFeeding
        item0Id
        item1Id
        item2Id
        item3Id
        item4Id
        item5Id
        backpack0Id
        backpack1Id
        backpack2Id
        neutral0Id
        stats {
          lastHitsPerMinute
          deniesPerMinute
          goldPerMinute
          networthPerMinute
          experiencePerMinute
          actionsPerMinute
          campStack
          # attacker = killer heroId, nullable (live-verified 2026-07-13,
          # query-patterns.md) — feeds death attribution (SPEC-0005 §1).
          deathEvents {
            time
            attacker
            assist
            positionX
            positionY
          }
          # 14 fields, not the four SPEC-0022 first assumed. positionX/Y on a
          # kill is tier-3 information arriving without a replay parser.
          killEvents {
            time
            target
            byAbility
            byItem
            gold
            xp
            positionX
            positionY
            assist
            isSolo
            isGank
            isInvisible
            isSmoke
            isTpRecently
          }
          itemPurchases {
            time
            itemId
          }
          wards {
            time
            type
          }
          # No isRadiant on this type — the vendor's own spelling carries a
          # typo (WardDestuction) and the first draft guessed the shape wrong.
          wardDestruction {
            time
            gold
            experience
            isWard
          }
        }
      }
    }
  }
`;

/**
 * The perishable tier-3 slice of one match (ADR-0013, SPEC-0026). Moved here
 * verbatim from `eval/capturePlayback.ts` so the capture CLI and the eval
 * rescue tool cannot fork the stream selection — changing it is a contract
 * change to ADR-0013 clause 3 and SPEC-0026 together.
 *
 * The streams, and why these and not the other twenty:
 * `playerUpdatePositionEvents` is the point — positions over time are what
 * makes this tier-3, and nothing else we hold carries them. `csEvents` is kept
 * because its per-kill `positionX/Y` + `mapLocation` + `isNeutral/isAncient`
 * describe farm ROUTING, which the durable `stats.lastHitsPerMinute` series
 * cannot — it only says how many, never where. `buyBackEvents` and
 * `runeEvents` are tiny and have no durable equivalent we have verified.
 * `purchaseEvents` overlaps the durable `stats.itemPurchases` and is kept only
 * because it costs almost nothing next to positions. The ~20 remaining
 * streams are unintrospected and deliberately not requested; the honest cost:
 * if a later detector needs one, past matches cannot supply it retroactively.
 */
export const PLAYBACK_QUERY = /* GraphQL */ `
  query CapturePlayback($matchId: Long!) {
    match(id: $matchId) {
      id
      durationSeconds
      players {
        steamAccountId
        heroId
        isRadiant
        playbackData {
          playerUpdatePositionEvents {
            time
            x
            y
          }
          csEvents {
            time
            attacker
            npcId
            gold
            xp
            positionX
            positionY
            isCreep
            isNeutral
            isAncient
            mapLocation
          }
          buyBackEvents {
            time
            heroId
            deathTimeRemaining
            cost
          }
          runeEvents {
            time
            rune
            action
            gold
            positionX
            positionY
          }
          purchaseEvents {
            time
            itemId
          }
        }
      }
    }
  }
`;

/**
 * One page of ranked match history for period analysis (SPEC-0002).
 * Live-verified 2026-07-04: take ≤100 + skip paging, rank (lobby average),
 * partyId (null = solo), gpm/position on summary players. No isParsed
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
