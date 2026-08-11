# STRATZ query patterns (reference)

Load when actually writing queries. Verify field names with the schema explorer
before relying on them — STRATZ iterates fast and fields change.

## Principles

- One query per use case, scoped to a single `core` return type.
- Always paginate/limit. Never request unbounded lists.
- Prefer IDs + the few stats you render over fat nested objects.

## Field → core type mapping (fill in as you build)

| use case            | STRATZ entry point (live-verified)                                                            | core return type                   | live-verified                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| match overview      | `match(id)`                                                                                   | `Match`                            | **yes** (2026-07-04)                                                                                                            |
| player performance  | `match.players` (+ optional `stats { lastHitsPerMinute, deathEvents { time } }`)              | `PlayerPerformance`                | **yes** (2026-07-04) — all stats fields 10/10 on a parsed match                                                                 |
| player recent games | `player(steamAccountId).matches(request: { take, isParsed: true, lobbyTypeIds: [7] })`        | `MatchSummary[]`                   | **yes** (2026-07-04) — `lobbyTypeIds` is `[Byte]`, **7 = RANKED**; `take ≤100` + `skip` paging verified                         |
| hero benchmarks     | `heroStats.stats(heroIds, bracketBasicIds[, positionIds, groupByPosition, groupByTime])`      | `HeroBenchmark`                    | **yes** (2026-07-04; semantics corrected 2026-07-28 — the row is a **minute bucket**, see below)                                |
| draft / picks-bans  | `match.pickBans`                                                                              | `DraftState`                       | not used yet                                                                                                                    |
| contribution score  | ~~`match.players.imp`~~ **DO NOT SELECT**                                                     | nothing — removed from the product | **removed 2026-08-12** (SPEC-0051, ADR-0019 gate 5): also `match.averageImp`. A test pins both shipped queries against `/imp/i` |
| match history page  | `player.matches(request: { take ≤100, skip, lobbyTypeIds: [7] })` + `rank`, `players.partyId` | `MatchFacts` (SPEC-0002)           | **yes** (2026-07-04) — 100-row probe: roles 98%, gpm/rank/party 100%                                                            |
| death attribution   | `match.players.stats.deathEvents { time, attacker, positionX, positionY, assist }`            | `AttributedDeath` (SPEC-0005 §1)   | **yes** (2026-07-13) — WK case: 9/9 events with non-null `attacker` + positions                                                 |

> Re-verify anytime with `pnpm --filter @dotacoach/dota-client verify:live`
> (≤5 calls; optional `STRATZ_VERIFY_ACCOUNT=<steam32>`). If a query 400s, fix
> the field in `packages/dota-client/src/stratz/queries.ts`, then update this
> table.

## Live findings (2026-07-04)

- **Benchmarks aggregate by bracket PAIR** (`RankBracketBasicEnum`:
  HERALD_GUARDIAN, CRUSADER_ARCHON, LEGEND_ANCIENT, DIVINE_IMMORTAL) — per-medal
  aggregates don't exist upstream. The client maps our `Bracket` to its pair.
- **No per-minute gold/XP in heroStats**: `goldPerMinute` returns null,
  `experiencePerMinute` doesn't exist. Farm/XP benchmark comparisons degrade.
  ⚠️ **The rest of this bullet was wrong** — it read "`xp`/`networth` are
  per-game averages, `time` = avg duration in minutes" and proposed deriving
  `cs/time`. `time` is a **minute bucket index**, not a duration; see the
  2026-07-28 section below for the measured semantics.
- `heroStats.stats` also offers `positionIds` (role-filtered benchmarks —
  ADR-0005 follow-up), `killContributionAverage`, `campsStacked`, `teamKills`
  (future detectors).
- **SPEC-0002 fields verified** on match summaries: `rank` (lobby average — a
  usable medal-at-match-time proxy), `players.partyId` (null when solo),
  `players.{goldPerMinute, position}` (`imp` was verified here too and removed
  2026-08-12, SPEC-0051); `steamAccount.seasonRank` is the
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

## Live findings (2026-07-28) — `MatchPlayerStatsType` introspection (1 call)

`pnpm --filter @dotacoach/dota-client probe:stratz-stats`. **This is the type
nobody had ever enumerated**, and every prior "STRATZ doesn't have X" conclusion
was drawn from `heroStats` — the aggregate side. The two are unrelated.

**`MatchPlayerStatsType` has 37 fields. `MATCH_FOR_REPORT_QUERY` selects 3.**

Per-minute SERIES, all `[Int]`, indexed by match minute like the one we already
use: `lastHitsPerMinute` ✱ · **`goldPerMinute`** · **`experiencePerMinute`** ·
**`networthPerMinute`** · `deniesPerMinute` · `heroDamagePerMinute` ·
`towerDamagePerMinute` · `heroDamageReceivedPerMinute` · `healPerMinute` ·
`actionsPerMinute` · `impPerMinute` · `tripsFountainPerMinute` · `campStack` ·
`level`.

Event lists: `deathEvents` ✱ · `killEvents` · `assistEvents` · `wards` ✱ ·
**`itemPurchases`** · `itemUsed` · `runes` · `courierKills` ·
`matchPlayerBuffEvent` · **`wardDestruction`** · `allTalks` · `chatWheels`.

Reports: `heroDamageReport` · `towerDamageReport` · `farmDistributionReport` ·
`abilityCastReport` · `actionReport` · **`locationReport`** · `inventoryReport` ·
`spiritBearInventoryReport`.

(✱ = the three we fetch.)

**`MatchPlayerType` (55 fields)** additionally carries, unfetched: `lane`,
`role`/`roleBasic` (distinct from `position`), `award`, `intentionalFeeding`,
`invisibleSeconds`, `goldSpent`, `heroHealing`, item/backpack/neutral slots,
`abilities`, `heroAverage`, and **`playbackData`**.

**`MatchPlayerStatsDeathEventType` has 19 fields; we fetch 2** (`time`,
`attacker`). **`MatchPlayerStatsKillEventType` (14)** is confirmed to carry
`isGank`, `isSolo`, `isSmoke`, `isInvisible`, `isTpRecently` plus
`positionX/Y` — so `isGank` is real, and only ever needed a query change.

### Two consequences worth stating plainly

1. **ADR-0005's addendum is wrong on the player side.** It says "STRATZ
   publishes no XPM field at all … a match payload carries no XP series", and
   `xpDevelopment` was deleted on that basis. `experiencePerMinute: [Int]`
   exists on match player stats. What remains true is the BENCHMARK side:
   `heroStats` has no XP, so an XP-vs-bracket comparison is still not
   expressible — the conclusion survives, the stated reason does not. A
   self-relative or opponent-relative XP finding IS now expressible.
2. **Fields we recorded as sourceless have a source.** Item timings, starting
   buy and TP/smoke discipline (`itemPurchases`), dewarding's kill half
   (`wardDestruction`), camp stacking per player (`campStack`), denies
   (`deniesPerMinute`), APM/casts (`actionsPerMinute`, `abilityCastReport`).
   These were attributed to OpenDota's `purchase_log`/`obs_log` and marked
   blocked when that vendor's parsed layer turned out to be absent (ADR-0012).

**Quota note:** 5 aliased `__type` selections cost 1 HTTP call.

### Rounds 2–3 (same day, 2 calls) — and the finding that reframes the roadmap

```
MatchPlayerStatsWardEventType   { time, type: Int!, positionX, positionY }
MatchPlayerWardDestuctionObjectType { time, gold, experience, isWard }
MatchPlayerItemPurchaseEventType    { time, itemId }
MatchPlayerStatsLocationReportType  { positionX, positionY }   // no time
PlayerUpdatePositionDetailType      { time, x, y }
LastHitDetailType  { time, attacker, npcId, gold, xp, positionX, positionY,
                     isCreep, isNeutral, isAncient, mapLocation, … } (14)
BuyBackDetailType  { time, heroId, deathTimeRemaining, cost }
PlayerRuneDetailType { time, rune, action, gold, positionX, positionY }
```

- **Ward positions exist** — heatmaps are not blocked. But `type` is `Int!`,
  **not an enum**, so introspection did NOT settle the `0 = observer`
  assumption that `supportVision` already ships on.
  **Closed empirically 2026-07-29 (SPEC-0025), 0 vendor calls:** `0 = observer,
1 = sentry`, confirmed. Reproduce with `pnpm --filter @dotacoach/dota-client
verify:wards`, which pairs the frozen `wards` arrays against the item
  purchases in the captured `playbackData` (90 slots, 900 events). The lesson
  for the next unverified constant: the answer came from data **already in the
  repo**, and the second route — item 42 tracking the team-shared observer
  restock ceiling in 18/18 team-matches — was needed because the first still
  rested on remembering which item id is which.
- **`buyBackEvents` exists** (inside `playbackData`), so buyback discipline has
  a source after all — a row recorded as sourceless one commit earlier.

**`MatchPlayerType.playbackData` is real, and populated for ordinary ranked
pubs.** Measured on the frozen WK case (8879735392, a 51-minute July match), one
call requesting 5 streams for all 10 players:

```
HTTP 200, 590 223 bytes, 3 129 ms
positions 1616–2083 per player  → one sample per ~1.5 s
cs 132–440 · buyback 0–2 · runes 2–20 · purchases 17–63 per player
```

**Positions over time put this at TIER-3 on the insight ladder**
(`.claude/rules/analysis-quality.md`) — the rung `docs/ARCHITECTURE.md` reserves
for a Go/manta replay parser. It is reachable from a vendor query today, on a
match months old, so the replay-retention clock that would have forced a
standing capture job does not apply: STRATZ parsed it and kept it.

**Cost, measured, before anyone plans a refetch:** 576 KB for ONE match against
28 KB for the payload we cache today (the whole `matches` table is 6.6 MB for
2398 rows, jsonb compressing well). Roughly 20× per match, and 3.1 s per call —
a full-corpus refetch is hours of sequential work, not minutes. Fetch streams
selectively; do not take all 25 because they exist.

**Coverage, measured the same day (39 calls) — `probe:playback-coverage`:**

| population                               | full coverage                    |
| ---------------------------------------- | -------------------------------- |
| corpus, 20 evenly spread oldest → newest | **4/20 (20%)**                   |
| eval golden set (12 cases)               | **9/12 (75%)**                   |
| anything older than ~2026-06             | **0**, one unexplained exception |

**`playbackData` is PERISHABLE.** Every covered match is recent; everything
older than roughly two months is empty. The boundary is not clean — 2026-06-24
covered, 2026-07-01 not, 2026-07-03 covered; two of three public matches from
one day covered. So STRATZ parses most-but-not-all and drops playback after
~2 months. Mechanism undocumented; this measures the shape, not the cause.

Consequences for anyone planning around it: **a corpus backfill is impossible**
(80% is past the window), a **capture-while-fresh job is required**, and the
golden set's 75% coverage **will decay** unless captured now. An earlier note
here said the data "survives replay expiry" on the strength of a single match;
it does not, and the correction is recorded in ADR-0013.

## Live findings (2026-07-28) — positionIds + `time` probe (10 calls: 5 introspection, 5 live)

Ran for BACKLOG P1 items 5/6 (role-filtered + honest farm benchmarks). Two of the
three answers changed the design; one corrects a claim above.

**Schema (introspected).** `heroStats.stats` accepts
`heroIds: [Short], week: Long, bracketBasicIds: [RankBracketBasicEnum],
positionIds: [MatchPlayerPositionType], groupByTime: Boolean,
groupByPosition: Boolean, groupByBracket: Boolean, minTime: Int, maxTime: Int`.
Row type is `HeroPositionTimeDetailType` (69 fields) and **carries `position`**,
so one call can return all five role rows. `MatchPlayerPositionType` =
`POSITION_1..POSITION_5, UNKNOWN, FILTERED, ALL` — the same spelling
`map.ts:roleFromPosition` already parses. Root query type is `DotaQuery`, and
`heroStats` returns `HeroStatsQuery` (no `Type` suffix) — both unguessable, so
introspect rather than guess. `goldPerMinute` **exists** as a field (returns
null at runtime); there is no XPM-like field at all, only aggregate `xp`.

**`time` is a MINUTE BUCKET, not a duration — and the ungrouped row is just the
last bucket.** `groupByTime: true` on WK/LEGEND_ANCIENT returns 36 rows,
`time = 0..35`, with every metric **cumulative at that minute** and `matchCount`
falling as games end:

| time | matchCount | cs     | deaths | kills | networth | level |
| ---- | ---------- | ------ | ------ | ----- | -------- | ----- |
| 0    | 12902      | 0      | 0      | 0     | 136.74   | 0     |
| 10   | 12902      | 38.10  | 1.43   | 1.34  | 3339.87  | 5.77  |
| 20   | 12892      | 116.89 | 2.76   | 2.98  | 8183.01  | 11.61 |
| 30   | 11667      | 207.53 | 4.35   | 5.75  | 14387.39 | 17.58 |
| 35   | 9353       | 249.72 | 5.19   | 7.33  | 17719.78 | 20.43 |

The **ungrouped call — today's production shape — returned exactly the `time=35`
row** (n=9353, cs=249.72, deaths=5.19, kills=7.33, identical). So every metric we
cache today means _"average by minute 35, over the games that lasted ≥35 min"_,
not _"average per game"_. 35 is a hard cap (36 buckets). `minTime`/`maxTime`
select a bucket rather than averaging a window (`minTime:10, maxTime:20` returned
the single `time=20` row).

Two consequences, both real:

- `cs/time` (the follow-up proposed above in 2026-07-04) would have divided a
  minute-35 cumulative CS by the constant 35 — **not** an honest per-minute rate.
  Dead idea; the bucket series itself is the better instrument, and the player
  side already carries `stats.lastHitsPerMinute` + `deathEvents.time`, so a
  same-minute comparison costs **zero** extra vendor calls.
- **`HeroBenchmark.metrics.deaths` is biased low** for the shipped §3 lesson: it
  stops counting at minute 35 while the player's own total deaths are counted over
  the whole game. A 50-minute game is compared against a 35-minute benchmark.
  `sampleSize` is likewise the minute-35 survivor count (9353), not the pool (12902).

**Role filtering works** — `positionIds: [...]` **plus `groupByPosition: true`**
(the flag is required; `positionIds` alone returned the blended row). Measured
`matchCount` per position, one call, four aliases:

| hero             | bracket pair    | pos1   | pos2 | pos3 | pos4   | pos5   | Σ    |
| ---------------- | --------------- | ------ | ---- | ---- | ------ | ------ | ---- |
| Wraith King (42) | LEGEND_ANCIENT  | 3495   | 224  | 5491 | **96** | **47** | 9353 |
| Wraith King (42) | HERALD_GUARDIAN | 1655   | 203  | 4093 | 280    | 140    | 6371 |
| Techies (105)    | LEGEND_ANCIENT  | **22** | 563  | 134  | 4127   | 2800   | 7646 |
| Techies (105)    | HERALD_GUARDIAN | 104    | 509  | 186  | 2704   | 2364   | 5867 |

On-role pools are thousands; the pools that fall under a 100-match floor (bold)
are exactly the hero/role pairs nobody plays. A role→pooled fallback therefore
degrades only where the hero is off-role. Σ of the five rows equals the ungrouped
row exactly, so the positions partition the same pool.

**`groupByPosition` and `groupByTime` compose** — asking for both returned the
full 180 rows (5 positions × 36 minutes) in one call. There is no row cap.

⚠️ **But a position row can be silently ABSENT.** With byte-identical arguments,
one response carried only four positions (WK `POSITION_4`, n=96, missing) while
three others carried all five; a two-hero selection in the same request dropped
Techies `POSITION_1` (n=22) too. Both omissions were low-count rows, though WK
`POSITION_5` (n=47) survived them, so the exact rule is unknown. Two consequences
for any consumer, and the second one is the trap:

1. A missing role row must be handled exactly like an under-threshold one —
   fall back to the pooled aggregate, never to "no benchmark".
2. **Never derive the pooled aggregate by summing the position rows.** It looks
   safe (Σ matched the ungrouped row exactly in the first probe) and silently
   loses whatever the response dropped. Request the pooled series as its own
   aliased selection instead — aliases are free (below).

**Aliases are free; the real limits are higher than we assumed.** A single HTTP
call carrying six aliased `stats(...)` selections decremented every counter by
exactly **1** (`x-ratelimit-remaining-day` 14994 → 14993). Live headers:

```
x-ratelimit-limit-day=15000  -hour=1500  -minute=150  -second=8
```

So the real daily allowance is **15 000**, not the 10 000 assumed in
`packages/dota-client/scripts/verify-live.ts:13`, and the per-minute/hour limits
SPEC-0004's pacing was guessing at are now measured (its ~40 calls/min pacing
sits well under the real 150/min). Our own `STRATZ_DAILY_CALL_BUDGET` default of
8 000 (`env.ts:31`) stays deliberately conservative — this measurement is a
reason to trust the cap, not to raise it.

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

- IMP (Individual Match Performance) is a STRATZ metric (−100..+100) describing
  a player's contribution to win probability. **It left the product on
  2026-08-12 (SPEC-0051, ADR-0019 gate 5) — do not select `match.players.imp`
  or `match.averageImp` in any query.** The rules had already barred it from
  being the message, the evidence or a strength, which left us paying a vendor
  dependency for a number nothing could use. `queries.test.ts` fails if either
  shipped query text contains the token.
- Benchmarks must be bracket-aware (compare like with like).
- Keep this table truthful: if a field doesn't exist, fix the row rather than
  guessing.
