# STRATZ query patterns (reference)

Load when actually writing queries. Verify field names with the schema explorer
before relying on them — STRATZ iterates fast and fields change.

## Principles

- One query per use case, scoped to a single `core` return type.
- Always paginate/limit. Never request unbounded lists.
- Prefer IDs + the few stats you render over fat nested objects.

## Field → core type mapping (fill in as you build)

| use case            | STRATZ entry point (live-verified)                                                            | core return type                  | live-verified                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| match overview      | `match(id)`                                                                                   | `Match`                           | **yes** (2026-07-04)                                                                                    |
| player performance  | `match.players` (+ optional `stats { lastHitsPerMinute, deathEvents { time } }`)              | `PlayerPerformance`               | **yes** (2026-07-04) — all stats fields 10/10 on a parsed match                                         |
| player recent games | `player(steamAccountId).matches(request: { take, isParsed: true, lobbyTypeIds: [7] })`        | `MatchSummary[]`                  | **yes** (2026-07-04) — `lobbyTypeIds` is `[Byte]`, **7 = RANKED**; `take ≤100` + `skip` paging verified |
| hero benchmarks     | `heroStats.stats(heroIds, bracketBasicIds)`                                                   | `HeroBenchmark`                   | **yes** (2026-07-04) — see caveats below                                                                |
| draft / picks-bans  | `match.pickBans`                                                                              | `DraftState`                      | not used yet                                                                                            |
| contribution score  | `match.players.imp`                                                                           | part of `PlayerPerformance` (IMP) | **yes** (2026-07-04)                                                                                    |
| match history page  | `player.matches(request: { take ≤100, skip, lobbyTypeIds: [7] })` + `rank`, `players.partyId` | `MatchFacts` (SPEC-0002)          | **yes** (2026-07-04) — 100-row probe: roles 98%, gpm/rank/party 100%, imp 85%                           |
| death attribution   | `match.players.stats.deathEvents { time, attacker, positionX, positionY, assist }`            | `AttributedDeath` (SPEC-0005 §1)  | **yes** (2026-07-13) — WK case: 9/9 events with non-null `attacker` + positions                         |

> Re-verify anytime with `pnpm --filter @dotacoach/dota-client verify:live`
> (≤5 calls; optional `STRATZ_VERIFY_ACCOUNT=<steam32>`). If a query 400s, fix
> the field in `packages/dota-client/src/stratz/queries.ts`, then update this
> table.

## Live findings (2026-07-04)

- **Benchmarks aggregate by bracket PAIR** (`RankBracketBasicEnum`:
  HERALD_GUARDIAN, CRUSADER_ARCHON, LEGEND_ANCIENT, DIVINE_IMMORTAL) — per-medal
  aggregates don't exist upstream. The client maps our `Bracket` to its pair.
- **No per-minute gold/XP in heroStats**: `goldPerMinute` returns null,
  `experiencePerMinute` doesn't exist (`xp`/`networth` are per-game averages,
  `time` = avg duration in minutes). Farm/XP benchmark comparisons degrade;
  candidate follow-up: derive `cs/time` per-minute benchmarks honestly.
- `heroStats.stats` also offers `positionIds` (role-filtered benchmarks —
  ADR-0005 follow-up), `killContributionAverage`, `campsStacked`, `teamKills`
  (future detectors).
- **SPEC-0002 fields verified** on match summaries: `rank` (lobby average — a
  usable medal-at-match-time proxy), `players.partyId` (null when solo),
  `players.{goldPerMinute, position, imp}`; `steamAccount.seasonRank` is the
  _current_ medal only.
- Probe account with public ranked history: `106863163`. Pro accounts
  (Arteezy/Miracle) surface mostly PRACTICE lobbies — don't use them to verify
  ranked filters.

## Live findings (2026-07-13) — deathEvents probe (SPEC-0005 §1, 3 calls)

- **Killer identity exists:** `MatchPlayerStatsDeathEventType.attacker: Short`
  is the killer's **heroId directly** (cross-checked vs the playerSlot→heroId
  map — no join needed). Nullable in schema (neutral/tower deaths), but 9/9
  populated on the frozen WK case (8879735392, player 1088267496). `assist:
[Short]` (assisting heroIds) and `positionX/positionY` (map grid ~0–255)
  were also 9/9 populated. Other per-death fields: `goldFed`, `xpFed`,
  `timeDead`, `goldLost`, `byAbility`, `byItem`, `isDieBack`, `isBurst`,
  `isEngagedOnDeath`, `isWardWalkThrough`, `isAttemptTpOut`, `hasHealAvailable`,
  `isTracked`.
- **No native rotation/gank flag on the death side.** The killer's own
  `stats.killEvents` (`MatchPlayerStatsKillEventType`) carries `isGank`,
  `isSolo`, `isSmoke`, `isInvisible`, `isTpRecently` — derivable by joining
  `(time, attacker)` → killer's `killEvents` in the same match payload.
  SPEC-0005's approved rotation rule is lane-based and does NOT depend on
  `isGank`; treat `isGank` as a future corroborating signal only.
- **In production since 2026-07-13:** `MATCH_FOR_REPORT_QUERY` requests
  `deathEvents { time attacker }` (only the two fields the rotation rule
  needs — quota discipline); shape re-verified the same day via
  `pnpm --filter @dotacoach/dota-client verify:live`
  (`STRATZ_VERIFY_ACCOUNT=106863163`). Matches cached before this date have
  killer-less payloads (ADR-0006: immutable, never re-fetched) — attribution
  degrades to silence on them.

## Bulk corpus ingest (SPEC-0004, cohort "account")

- **No new query.** The dev-corpus ingest reuses `PLAYER_MATCH_HISTORY_QUERY`
  (100/page, one page = one call) for id discovery and `match(id)`
  (`MATCH_FOR_REPORT_QUERY`) for the payload — both live-verified 2026-07-04,
  so no probe was needed.
- **Pacing matters here, not in interactive use.** STRATZ enforces
  per-minute/hour limits on top of the daily quota and we have **not** verified
  them; a bulk run therefore paces itself (~1 call/1.5s) and stops after 1 500
  calls, leaving ≥500 for interactive traffic. If you ever verify the real
  per-minute/hour numbers, record them here and the pacing can be tuned.

## OpenDota id discovery (SPEC-0004, cohorts "public" / "high-mmr")

Probed live 2026-07-27 (6 calls, free tier, no key). `GET
https://api.opendota.com/api/publicMatches` returns 100 rows of
`{match_id, match_seq_num, radiant_win, start_time, duration, lobby_type,
game_mode, avg_rank_tier, num_rank_tier, cluster, radiant_team, dire_team}`.
Payloads still come from STRATZ `match(id)` — OpenDota supplies ids only, so
there stays one client and one mapping path.

- **Always page backwards.** Called bare, the feed returns matches 5–9
  minutes old: 11/100 had `duration: 0` (still running), 8/100 had empty
  team arrays, and only **3/100** were ranked. With
  `?less_than_match_id=<cursor>` the same call returned 0 unfinished and
  51/100 ranked. The cursor is a match id; page by passing the smallest id
  of the previous batch.
- **`min_rank`/`max_rank` work and are exact.** `min_rank=40&max_rank=59`
  returned exactly 50 Archon + 50 Legend rows. Encoding is the usual
  `avg_rank_tier` = medal×10 + stars (10-19 Herald … 70-79 Divine).
- **The feed does NOT expose Immortal.** `min_rank=80` AND `min_rank=85`
  both return 100 rows of `avg_rank_tier: 75` (Divine 5) — the value is
  clamped, not filtered. Divine 5 is the ceiling available here, so an
  Immortal etalon needs a different source (see the leaderboard note below).
- **Usable ids per call** after filtering `lobby_type === 7` (ranked) AND
  `game_mode !== 23` (Turbo) AND `duration > 0`: Crusader band 54, Archon +
  Legend band ~48, Divine band 81, top band 91. Higher brackets waste fewer
  rows — budget the discovery step accordingly.
- `GET /api/proMatches` also works (100 rows: `match_id`, `leagueid`,
  `radiant_name`, …) but returns **tournament** games, not high-MMR pubs —
  a different game (drafts, coordination) and the wrong etalon for a solo
  pub player.

## STRATZ leaderboard → Immortal ids (SPEC-0004, cohort "high-mmr")

Introspected + one live call 2026-07-27. This is the ONLY source of real
Immortal matches: OpenDota clamps at Divine 5, and STRATZ has no
bracket-filtered match feed at the root (`matches(ids:)` is a bulk lookup by
explicit id, nothing searchable).

```graphql
query ImmortalLeaderboard($division: LeaderboardDivision!) {
  leaderboard {
    season(request: { leaderBoardDivision: $division }) {
      playerCount
      players {
        steamAccountId
        rank
        matchCount
      }
    }
  }
}
```

- `LeaderboardDivision`: `AMERICAS | SE_ASIA | EUROPE | CHINA` (Valve's four
  regional Immortal ladders).
- **Live result (EUROPE):** HTTP 200, `playerCount: 7895`, but only **10
  player rows returned**. The request type has no `take`/`skip`, so 10 per
  call is what it gives — enough, since each player's history then pages at
  100 matches/call.
- `players[].rank` is the LADDER POSITION (1, 2, 2, …), not a medal tier.
  `matchCount` is frequently null. The row carries **no match ids**.
- Cost: ~2 calls for the first 100 Immortal ids (1 leaderboard + 1 history
  page), then 1 call per additional 100.
- **Verify per match, don't trust the source:** history rows and match
  payloads carry `rank` = the lobby's average tier (medal×10 + stars), so
  `bracketFromRankTier(rank) === "immortal"` (i.e. `rank >= 80`) filters out
  the games where a top-ladder player was queued with lower-calibrated
  teammates. Nullable on uncalibrated lobbies — treat null as not-Immortal.
- Bonus, unused so far: `PlayerMatchesRequestType` also exposes `rankIds`
  and `bracketIds`, so the filter could move server-side later.

## Notes

- IMP (Individual Match Performance) is a STRATZ metric (−100..+100) describing a
  player's contribution to win probability — useful as a headline number, but
  always pair it with concrete evidence in coach reports.
- Benchmarks must be bracket-aware (compare like with like).
- Keep this table truthful: if a field doesn't exist, fix the row rather than
  guessing.
