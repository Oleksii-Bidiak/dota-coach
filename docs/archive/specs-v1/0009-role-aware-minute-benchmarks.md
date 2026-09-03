> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0009 — Role-aware minute-bucket benchmarks

- **Status:** implemented (2026-07-28) — §F added during implementation after
  the re-frozen eval set caught a false strength
- **Owner:** founder
- **Related:** ADR-0005 (+ its 2026-07-04 and 2026-07-28 addenda), ADR-0006
  (cache), SPEC-0001 §benchmarks, SPEC-0005 §3, SPEC-0003 (lesson gate),
  `.claude/rules/analysis-quality.md`, BACKLOG P1 (merges the former
  "role-filtered benchmarks" + "honest farm benchmark" items)

## Problem / why

Three defects in one place, all found by the 2026-07-28 probe
(`.claude/skills/stratz-graphql/references/query-patterns.md`):

1. **Two detectors have never fired.** `farmSpeed` and `xpDevelopment` compare
   against `benchmark.metrics.gpm` / `.xpm`, which STRATZ does not provide
   (`goldPerMinute` is null upstream, no XPM field exists). Every report a user
   has ever seen is missing its farm comparison.
2. **The shipped §3 deaths lesson is biased.** The ungrouped `heroStats.stats`
   row is really the `time=35` bucket — deaths counted **only up to minute 35**,
   over the games that lasted that long. `bracketComparison` compares the
   player's **whole-game** death total against it, so a 50-minute game is
   measured against a 35-minute benchmark and the lesson over-reports "you die
   more than your bracket"; a 25-minute game is measured against a longer
   window and under-reports. Both directions are wrong, and this is
   user-facing coaching output.
3. **Benchmarks ignore role.** A pos5 Wraith King is compared against a pool
   that is 59% pos3 and 37% pos1. The gap is not subtle: at minute 35 the same
   hero averages 280 last hits on pos1 and 146 on pos5 — a 2× difference that
   swamps any sampling noise.

The probe also showed the fix is cheap: `heroStats.stats` groups by position
**and** by minute in a single call, and the player side already carries
`stats.lastHitsPerMinute` and `deathEvents.time`. Comparing at the same match
minute is both more honest and less code than the per-minute-rate division this
spec originally proposed.

## Scope

- **In scope:** the benchmark payload (query, mapping, role fallback, cache);
  a `comparisonMinute` rule shared by every benchmark consumer; the farm
  detector rebuilt on CS-at-minute; a real bracket benchmark for the laning
  cs@10 detector; the §3 deaths-lesson bias fix + pool-symmetry guard; the eval
  re-freeze and the corpus measurement that proves the change.
- **Out of scope:** reviving `xpDevelopment` (STRATZ exposes an `xp` bucket, but
  the player side has no XP series — see Non-goals); patch-aware benchmark keys;
  per-medal (rather than per-pair) brackets; any new vendor call at report time.

## Behaviour (the contract)

### §A The benchmark payload

One call per (hero, bracket pair), two aliased selections — aliases are free
(probe: six aliases decremented every rate-limit counter by exactly 1):

```graphql
byRole:  stats(heroIds: $heroIds, bracketBasicIds: $bracketBasicIds,
               positionIds: [POSITION_1, POSITION_2, POSITION_3, POSITION_4, POSITION_5],
               groupByPosition: true, groupByTime: true) { heroId position time matchCount cs deaths }
pooled:  stats(heroIds: $heroIds, bracketBasicIds: $bracketBasicIds,
               groupByTime: true)                        { heroId time matchCount cs deaths }
```

216 rows (5×36 + 36). `groupByPosition` is **required** — `positionIds` alone
returns the blended row. Fields are the minimum the detectors consume: `kills`
and `assists` are dropped (mapped today, read by nothing).

**The pooled series is fetched, never derived.** Summing the position rows looks
safe (Σ matched the ungrouped row exactly in one probe) but a position row can
be **absent from a response with byte-identical arguments** — observed twice,
both low-count rows. Deriving the pool from the parts would silently lose them.

Mapping produces, per (hero, bracket, role):

```ts
interface BenchmarkMinute {
  minute: number; // 0–35, match clock
  matchCount: number; // games still running at this minute — the sample here
  lastHits?: number; // average CUMULATIVE last hits at this minute
  deaths?: number; // average CUMULATIVE deaths at this minute
}

interface HeroBenchmark {
  heroId: number;
  bracket: Bracket;
  role?: Role; // present ⇒ role-filtered; absent ⇒ all roles pooled
  poolSize: number; // matchCount at minute 0 — the honest pool size
  minutes: BenchmarkMinute[]; // ascending, gaps possible
}
```

**Role selection with a pooled fallback.** The requested role's rows are used
when that pool has `poolSize >= ROLE_MIN_SAMPLE` (**100**); otherwise the pooled
series is used and `role` is left `undefined`. A **missing** role row is treated
identically to an under-threshold one. `role` is therefore a machine-readable
provenance flag, exactly as its existing TSDoc promises.

_[implemented as: the type also carries deprecated `metrics`/`sampleSize` while
the migration runs. They mirror the LAST bucket, which is exactly what the
pre-0009 ungrouped query returned, so a consumer that has not migrated yet keeps
its current values bug-for-bug instead of going silent mid-series. They are
deleted in the final commit of this spec. The response schema requires both
selections, so a pre-0009 cached payload fails loudly rather than being read as
a minute series — `loadBenchmark` degrades that to "no benchmark" + a warning.]_

`ROLE_MIN_SAMPLE` is 100 — the same floor §3 uses, deliberately not stricter.
100 games of the right role beat 9 000 games of the wrong one when the role
effect is 2× and the sampling error at n=100 is a few percent.

Measured pools (probe, 2026-07-28) — on-role pools are thousands, and only the
hero/role pairs nobody plays fall under the floor:

| hero        | pair           | pos1   | pos2 | pos3 | pos4   | pos5   |
| ----------- | -------------- | ------ | ---- | ---- | ------ | ------ |
| Wraith King | LEGEND_ANCIENT | 3495   | 224  | 5491 | **96** | **47** |
| Techies     | LEGEND_ANCIENT | **22** | 563  | 134  | 4127   | 2800   |

### §B The comparison rule (shared by every consumer)

```
comparisonMinute(durationSeconds) = min(35, floor(durationSeconds / 60))
```

- The player's value is measured over the **same** clock window: cumulative last
  hits = `sum(lastHitsPerMinute.slice(0, minute))`, deaths =
  `deathTimes.filter(t => t <= minute * 60).length`.
- The benchmark's value is the bucket at that minute; its `matchCount` is the
  sample printed next to the comparison.
- 35 is a hard cap upstream (36 buckets). Games longer than 35 minutes are
  compared over their first 35 minutes, and the evidence says so by naming the
  timestamp.

**Stated caveat (must appear in the spec, not only in code):** the bucket at
minute T averages the games that _reached_ minute T. A game that ended at 22:00
is therefore compared against the first 22 minutes of games that mostly ran
longer. Both sides measure the same clock window, so no number is fabricated,
but a short game is usually a stomp and its numbers are atypical — hence the
duration guards below.

`lastHitsPerMinute` holds **per-minute increments** — settled offline against the
frozen corpus (118 of 120 players: `sum(series) === numLastHits`), which resolves
the `VERIFY-LIVE` marker in `map.ts`. The existing reconciliation guard stays: if
the series cannot be reconciled with the match total, the value is **omitted**,
never guessed.

### §C Farm detector (replaces `farmSpeed`'s dead GPM comparison)

- Cores only (unchanged). Requires `comparisonMinute >= 15`; shorter games stay
  silent.
- Compares the player's cumulative last hits at `comparisonMinute` against the
  benchmark's `lastHits` at the same minute.
- Severity: `<= -20%` major, `<= -10%` minor, `>= +15%` strength, otherwise
  silent. The strength threshold is deliberately stricter than the deficit one:
  false praise costs more trust than a missed compliment.
- `kind: "observation"` (unchanged — the detector knows _that_, not _why_), id
  `mid.farm`, `metric.unit` `"cs"`. **No focus**: "reach N last hits" is
  duration-dependent and would not be a fair goal. The laning cs@10 focus (§D)
  remains the trackable farm goal.

### §D Laning cs@10 gets a real benchmark

`laningLastHits` today compares `lastHitsAtTen` against hardcoded per-role
thresholds, with a code comment asking for exactly this. New behaviour:

- Benchmark present ⇒ compare against the bucket at **minute 10** of the
  role-matched pool, with the same severity ladder as §C.
- Benchmark absent ⇒ **today's hardcoded thresholds, unchanged.** This keeps the
  change non-regressive; the two paths differ only in their evidence wording, so
  a reader can always tell which one produced the number.
- The existing `csAtTen` focus is unchanged.

### §E §3 higher-bracket deaths lesson — bias fix + pool symmetry

- Compares the player's deaths **by `comparisonMinute`** against both pools'
  `deaths` at that same minute. This removes defect 2 by construction.
- Fires only when **both** pools have `matchCount >= 100` **at that minute**
  (previously a whole-pool `sampleSize`); both samples still appear in the text.
- **Pool-symmetry guard (new, mandatory):** returns nothing unless
  `own.role === higher.role` — both role-filtered, or both pooled. Comparing a
  role-filtered pool against an all-roles pool would put two different
  populations in one sentence.

### §F Windowing must not launder a bad game (added 2026-07-28 after eval)

Found by the re-frozen eval set, not by design: scoping the player's deaths to
`comparisonMinute` also scopes what the report can SEE. Case 8900814909 (pos1
Legend, 45-minute loss) came out as **«Ти віддав ворогу дуже мало — 2 смерті до
35:00 проти ~4»**, a strength, while the player actually died 6 times and lost
the game on high ground without buyback. Every number was true; the insight was
false.

Two rules, and they are deliberately asymmetric:

- **A deficit may be windowed; praise may not.** 10 deaths by 35:00 is already
  10 whatever came later, so a deficit stands. A low count is a claim about the
  game that later minutes can refute, so `severity: "strength"` requires the
  window to contain every death (`deathsUpToMinute === player.deaths`).
- **Evidence names the whole-game total whenever it differs** from the windowed
  count: `9 смертей до 35:00 … (11 за всю гру)`. The player checks the report
  against a scoreboard that shows the total — a windowed number alone reads as
  a broken tool, which the analysis-quality rule calls a bug outright.

This applies to deaths only. A high last-hit count at 35:00 cannot be refuted by
what happens at 40:00, so §C keeps its window with no extra guard.

### Evidence wording (both locales)

Every benchmark sentence names the timestamp, marks the aggregate with `~`,
names the pool precisely, and carries `n` without a thousands separator (the
groundedness gate traces number tokens):

- uk, role-filtered: `246 ластхітів на 35:00 проти ~233 у пулі Legend+Ancient pos3 на цьому герої (n=5506, +6%).`
- uk, pooled fallback: `… у пулі Legend+Ancient на цьому герої (усі ролі, n=9353, +6%).`
- en, role-filtered: `246 last hits at 35:00 vs ~233 for the Legend+Ancient pos3 pool on this hero (n=5506, +6%).`

**Banned phrasing:** "the average player has 233 last hits" / «середній гравець
має 233 ластхіти». The number describes a pool at a timestamp, not a person.
`у пулі` / `for the pool` and the explicit `на 35:00` / `at 35:00` are the
load-bearing words. `cs@10`, GPM, hero and medal names stay English in both
locales (SPEC-0007).

### Errors / edge cases

| case                                           | behaviour                                                                                                                                                                  |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| benchmark call fails                           | report still generates, comparisons omitted, data-coverage note names the gap (unchanged from SPEC-0001)                                                                   |
| role pool under the floor, or its row missing  | pooled series, `role` undefined, evidence says «усі ролі»                                                                                                                  |
| bucket at `comparisonMinute` missing           | that comparison is omitted; other insights unaffected                                                                                                                      |
| `lastHitsPerMinute` absent or irreconcilable   | farm + cs@10 comparisons omitted, never estimated                                                                                                                          |
| game shorter than 15:00 (farm) / 10:00 (cs@10) | detector silent                                                                                                                                                            |
| pre-change cached benchmark rows               | shape no longer parses as a minute series ⇒ **`DELETE FROM benchmarks;` is a required rollout step** (pure cache, 7-day TTL would otherwise serve stale shapes for a week) |
| cross-bracket / cross-hero benchmark           | still rejected by `analyzeMatch` (`BENCHMARK_MISMATCH`), unchanged                                                                                                         |

## Acceptance criteria (testable)

- [x] Given a role whose pool is ≥100 games, when a benchmark is mapped, then
      `role` is set and the minutes come from that position's rows only.
      _(`map.test.ts`)_
- [x] Given a role pool under 100 games **or a missing position row**, when a
      benchmark is mapped, then the pooled series is used and `role` is
      `undefined`. _(`map.test.ts`, two cases)_
- [x] Given a response whose position rows do not sum to the pooled row, the
      mapped pooled series equals the `pooled` alias — not the sum.
      _(`map.test.ts`)_
- [x] Given a 50-minute game, when the report is composed, then the farm and §3
      comparisons both use minute 35 and the evidence names `35:00`.
      _(`detectors.test.ts`, `bracketComparison.test.ts`)_
- [x] Given a 22-minute game, both use minute 22. _(`benchmark.test.ts`,
      `bracketComparison.test.ts` "reads every number at the minute it was
      asked for"; live on frozen case 8890274107, a 24-minute game)_
- [x] Given a 12-minute game, the farm detector is silent and cs@10 still fires.
      _(`detectors.test.ts`)_
- [x] Given a benchmark whose bucket at the comparison minute has
      `matchCount < 100`, the §3 lesson does not fire.
      _(`bracketComparison.test.ts`)_
- [x] Given an own-pool that is role-filtered and a higher pool that is not, the
      §3 lesson does not fire (pool symmetry).
      _(`bracketComparison.test.ts`; all 12 frozen cases verified symmetric)_
- [x] Given no benchmark, `laningLastHits` behaves exactly as it does today.
      _(`detectors.test.ts` pins the hardcoded-threshold path)_
- [x] `pnpm eval` is green on hard checks + expect blocks after the re-freeze —
      **12/12, 2026-07-28**. Judge signal 3.51 (was 3.84); not comparable
      across the re-freeze boundary, and the drop exceeds the ~0.2 noise band
      on the average, so it is watched rather than dismissed.
- [x] **Corpus evidence (the real acceptance gate):** `pnpm report:candidates`
      over the 1549-match corpus. Farm insight **0% → 29.6%** (459 reports:
      221 major, 127 minor, 111 strength). cs@10 31.9% → 34.7%. §1 unchanged
      at 7.2%, as it must be — it takes no benchmark input.
      §3 **0% → 13.6%** (210). The "must not fall" clause needs its honest
      reading: production's rate was 0% only because SPEC-0009 invalidates
      every cached row, so the real question is role-aware vs pooled on the
      SAME filled cache — **210 vs 215**. Five lessons is what pool symmetry
      costs, and the same A/B shows farm 459 vs 515 and cs@10 538 vs 602:
      fewer insights across the board, because a role-matched pool stops
      judging a pos5's farm against a role-blended average.
- [x] One test proves an LLM rephrasing of the new farm sentence still passes
      the groundedness gate, and that a percentage nobody computed is rejected.
      _(`groundedness.test.ts`)_

### Not covered by any of the above (found by eval, worth naming)

Every §3 comparison in the 12 frozen cases now sits on a gap of **0.15–0.30
deaths** between adjacent bracket pairs (largest: 5.78 vs 5.48). The direction
guard only silences an exact tie at printed 0.1 precision, so §3 fires on
differences that are statistically nothing. Role filtering made this visible
rather than causing it. Open question for a follow-up: whether "what better
players do" is a claim these numbers can carry at all on the deaths metric.

## Fair-play check

Post-match only. This changes how a finished match is compared against public
bracket aggregates; nothing runs during a live match, no game memory is read, no
input is automated, no game file is touched. The benchmark data is the same
public STRATZ aggregate any player can read on the website.

## Data & dependencies

- **STRATZ:** `heroStats.stats(heroIds, bracketBasicIds, positionIds,
groupByPosition, groupByTime) { heroId position time matchCount cs deaths }`
  — schema and semantics live-verified 2026-07-28 (10 calls), recorded in
  `query-patterns.md`. Enum `MatchPlayerPositionType`; row type
  `HeroPositionTimeDetailType`.
- **Player side:** already fetched — `stats.lastHitsPerMinute` and
  `stats.deathEvents.time` in `MATCH_FOR_REPORT_QUERY`. **No new vendor call at
  report time**: still exactly two benchmark fetches per cold report (own pair,
  then pair-up, sequential).
- **Core:** `HeroBenchmark` reshaped (`minutes`, `poolSize`, `role`);
  `compareToBenchmark` unchanged; `farmSpeed`, `laningLastHits`,
  `bracketComparison` rewritten; detector message catalogs in both locales.
- **DB:** `benchmarks` table unchanged — PK stays `(hero_id, bracket)` because
  the role dimension lives inside the cached payload. No migration. One-time
  `DELETE FROM benchmarks;` on rollout.
- **Eval:** 24 frozen benchmark fixtures re-frozen (2 calls × 12 cases);
  `eval/cases/README.md` gains the rule that match payloads are immutable while
  bracket aggregates are re-fetched when the query shape changes.

## Non-goals / future

- ~~`xpDevelopment` stays silent and stays in the code.~~ **Superseded during
  implementation (founder call, 2026-07-28): deleted instead.** Keeping it meant
  keeping the whole deprecated `metrics` shim alive for a single reader that
  could never fire — STRATZ publishes no XPM field at all and the player side
  has no XP series — which is the dead code `.claude/rules/code-quality.md`
  bans. With it gone, `HeroBenchmark` is exactly the minute series. If OpenDota's
  `xp_t` (BACKLOG P2) ever lands, the detector gets written against real data
  rather than resurrected.
  _Not added: a permanent "XP per minute unavailable" line in the data-coverage
  note. That note lists per-match gaps; a limitation that holds for every match
  ever would put the same clause in every report — banal filler by the
  analysis-quality rule. The limitation lives in ADR-0005's addendum instead._
- Whole-pool (non-survivor) averages: STRATZ offers no "average per game"
  aggregate, only the cumulative-at-minute series. Not worth building our own.
- Per-medal brackets, patch-aware keys, `networth`/`level` buckets, and moving
  the §3 sample floor off 100 — all deferred until the corpus says they matter.
- Tracking a farm focus across games: needs a duration-independent goal; cs@10
  already provides one.
