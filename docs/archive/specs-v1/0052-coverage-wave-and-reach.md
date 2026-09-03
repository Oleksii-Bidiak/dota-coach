> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The coverage wave — a fresh four-band draw, acquisition, and gate 1

- **Status:** **DONE 2026-08-12 — instrument shipped AND the wave ran.**
  200 matches drawn, 176 parsed, 0 expired, 200 STRATZ + 385 OpenDota calls.
  Both §C reports are appended at the end, and **the second corrects the
  first**: with the cluster axis empty, the BEFORE report called reach «a
  REGION»; with 366 clusters on record the answer is sharper and different —
  **reach is binary and its unit is the CLUSTER. 29 hosts served 176 of 176;
  four hosts (`413`, `414`, `415`, `417`) refused 190 of 190; no host sits
  anywhere in between — and region 2 contains BOTH kinds.** Deltas measured at
  three points and byte-identical throughout: the wave bought coverage, not
  rate. Gate 1 does NOT open: «known AND stable» is one wave short.
  Walkthrough queued in `docs/QUIZZES.md` per the 2026-07-30 batching rule.
- **Was:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім, N=50»)
- **Owner:** founder (he runs the CLIs; the session prepares and measures)
- **Related:** ADR-0019 gate 1 (reach as a rate, blocks every other gate),
  SPEC-0004 (public cohorts), SPEC-0037 (acquisition statuses), ADR-0017 /
  SPEC-0040 (benchmarks are a snapshot — re-run after a wave), SPEC-0053
  (consumes the coverage).

## Problem / why

Everything Phase A ships is capped by coverage: the damage/modifier/uses
streams exist on 16 matches of ONE bracket, item benchmarks read a corpus
whose public bands are ~13 days from expiry cliffs, and ADR-0019 gate 1 —
which blocks every retirement decision — needs reach BY CLUSTER measured
over a full wave. One operator evening produces all of it: a fresh public
draw across the four bands, an acquisition pass (run twice — the salt queue
is 2–5 min), and the reach table read off statuses that already exist.

## Scope

- **In scope:** the sizing arithmetic (below, approved by the founder before
  running), the RUNBOOK addendum, a small reach-report addition to the
  acquisition summary (rates by cluster, `unreachable` ≠ `expired` — the
  statuses exist, the per-cluster aggregation is the new code), and the
  post-wave re-runs with deltas stated.
- **Out of scope:** any parser change; any detector; raising the GC cap
  (12/day stands); the founder-account cohort (no cliff, covered weekly).

## Behaviour (the contract)

### §A Sizing — computed here, approved by the founder, not improvised

Recommended **N = 50 per band, 200 matches** total — _[approved as written,
founder 2026-08-11: «N=50»]_. The arithmetic, from measured numbers (re-check
`pg_database_size` before running):

- Transfer: ~56 MB/match × 200 ≈ **11 GB** over the wave (sequential).
- Banked rows: ~2.9 MB/match × 200 ≈ **+580 MB**; DB today 623 MB → ~1.2 GB.
- Disk budget: `DOTACOACH_DATA_BUDGET_GB = 20` shared with `db:backup`
  (keeps 7 gzip dumps); at ~1.2 GB live the dump set stays well inside — the
  enforcement in `dataBudget.ts` is the backstop, not the plan.
- Vendor calls: discovery pages + 2 OpenDota calls/match (request + match)
  ≈ **~450 calls** against `OPENDOTA_DAILY_CALL_BUDGET = 3000` — one day
  absorbs it; the budget module refuses past the cap anyway.
- `.dem` files are deleted after successful parse — transient disk is one
  file (~56 MB compressed) at a time.

The founder may change N at approval; the spec records the final number and
the session recomputes the table above for it.

_[re-measured 2026-08-12, 0 vendor calls, as this section instructs. **Every
row above was wrong, and all of them in the same direction — too small.** N=50
stands; the numbers under it do not:_

| §A said                   | measured 2026-08-12                 | why it moved                                                       |
| ------------------------- | ----------------------------------- | ------------------------------------------------------------------ |
| ~2.9 MB banked rows/match | **3.9 MB** (max 5.5); 532 kB legacy | §A averaged a corpus where 974 of 990 rows predate the new streams |
| 200 matches in the wave   | **~366**                            | the queue already holds 166 in-window retries; the draw adds 200   |
| +580 MB → DB ~1.2 GB      | **+1.4 GB → ~2.2 GB**               | both corrections compounding                                       |
| ~11 GB transfer           | **~20 GB** at 56 MB, ~24 GB at 65   | 366 matches, and 56 MB is the low end of the measured 55–75        |
| ~450 OpenDota calls       | **~750–900**                        | 2/match × 366 plus discovery; STRATZ's ~200 is a separate cap      |

_Every budget still holds — 20 GB disk against ~3 GB live, 3000 OpenDota/day,
8000 STRATZ/day — so nothing here changes the plan. The correction is recorded
because a spec that under-prices a wave by 2.5× would have been quoted later as
if it had measured something._

_Two facts §A never had, and the second is the one that governs the evening:_

- **Expected yield is not 200.** Region 2 refuses this network and is ~23% of a
  public draw, so expect **~155–170 parsed** of the 200 fresh matches. Per-band
  parse coverage landing near 80% is the predicted result, not a failure.
  _[measured: **176 parsed of 200**, better than this range — the refusing share
  of a FRESH draw was 12%, not the 23% the standing corpus carried. And the
  reasoning above is wrong even where the number was close: it is four CDN
  hosts that refuse, not a region — see the §C report.]_
- **Wall clock is unmeasured and the spread is 20×.** RUNBOOK §1c records
  ~130 matches/hour on a good link and ~10 min/match on a bad one — 3 hours
  against days for this wave. «One operator evening» is an assumption, not a
  measurement, so §B now starts with `--max-matches 1` as a timing probe.]_

### §B The operator sequence (RUNBOOK §, added by this spec, in Ukrainian)

1. `pnpm corpus:ingest -- --public --count <N×4>` — the four bands
   (`PUBLIC_BANDS`, `publicIngest.ts:39`) redraw fresh, patch-aligned.
2. `pnpm replay:acquire -- --cohort <band>` per band, **twice** (salt queue).
   Oldest first is already the CLI's order; a stopped run loses only what
   was already dying.
3. `pnpm duel:benchmarks -- --write` — the table is a snapshot and nothing
   forces it (its own doc says re-run after an acquisition wave); same for
   the item-benchmark sibling.
4. `pnpm report:candidates` — coaching-rate / mechanism-rate deltas stated
   in the Done entry (coverage growth is expected to move the covered
   denominators — say by how much, honestly).

### §C Gate 1 — the reach report

Over the wave's acquisition outcomes, print rates **by cluster and by band**:
`parsed / unreachable / expired / lost / failed`, with `unreachable` and
`expired` never merged (the 2026-08-11 status split exists for exactly this).
Output: a table appended to this spec AND quoted in the ADR-0019 gate-1
backlog line. **One wave gives the first rate; «stable» needs the next weekly
wave to repeat it** — the gate-1 wording says known AND stable, so this spec
opens half the gate and says so rather than rounding up.

_[implemented as `pnpm replay:reach`, 2026-08-12, with three departures from
the paragraph above — all recorded rather than taken silently, and none of them
loosening anything:_

1. **A third key: REGION.** ADR-0019 gate 1 asks for "by cluster **and
   region**", and `regionId` is already banked in `matches.raw`, so it joins for
   free — including for matches whose cluster can never be known. It carried the
   BEFORE report's whole answer, and the wave then showed why that was an
   artefact: region is the finest key available when no cluster is on record,
   and a key that is merely the finest available always looks like the answer.
   _[founder decision, 2026-08-12: «Так, кластер + бенд + регіон».]_
2. **The buckets are seven, not five, and they PARTITION.** `lost` and
   `expired` are the same state under two names — `lost` is the planner's count
   of a previously-recorded `expired`, a distinction that exists only when
   looking at one run rather than at the corpus — so shipping both would be two
   columns of one number. What `lost` was reaching for is carried better by an
   **age split on `expired`** (below). Added: `no-salt`, normally the largest
   bucket after a band's first pass and absent from §C entirely; `stale-parse`,
   a derived row failing the planner's completeness predicate; and
   `never-tried`. Without those three the remainder vanishes instead of adding
   up, and the renderer prints a ⚠ if the columns ever stop summing to the
   denominator.
3. **It reads the corpus, not a run.** §Scope called this "a small reach-report
   addition to the acquisition summary". A wave is eight runs and a match
   legitimately appears in two of them (`no-salt` on pass one, `parsed` on pass
   two), so summing run summaries double-counts. The reporter joins the tables
   that own each fact — both keyed by match — which makes deduplication
   structural, and it is re-runnable, so it produced a BEFORE table on the day
   it was written and can produce the wave-2 table gate 1's «stable» needs.
   _[founder decision, 2026-08-12: cluster gets its own tiny table rather than
   a file under `data/`; a JSON ledger would have been invisible to the
   machine-checked data inventory in `accountDeletion.test.ts`, absent from
   `db:backup`, and separate per worktree.]_

_The one thing cluster needed was a place to survive: `clearAttempt` deletes the
attempts row the moment a match parses, so no column on that table could ever
describe a SUCCESS — i.e. exactly the numerator of a reach rate. Hence
`replay_reach_observations` (match_id, cluster, observed_at), written before the
download so a refusal is keyed too._

**The 502 landmine, and why the table splits `expired` by age.** A wrong salt on
a Google cluster also answers 502 (measured 2026-08-11), and a 502 is recorded
terminal and never retried — so each false positive permanently retires a live
replay AND inflates the very rate this table reports. SPEC-0033 measured HTTP
200 at 14 days, so **any `expired` younger than 14 days is by construction not
retention**. The report prints that split and warns on the young ones.]_

## Acceptance criteria (testable)

- [x] The reach aggregation has a unit test over synthetic outcomes (three
      clusters, mixed statuses — rates per cluster, statuses kept apart).
      _[`replayReach.test.ts`, 12 cases. Beyond the criterion: the buckets are
      asserted to partition the population, and a zero is asserted to render
      differently from an empty denominator.]_
- [x] The wave ran at the approved N; the §C table is appended to this spec
      with denominators, and per-band parse coverage is stated.
      _[N=50 × 4 as approved. BOTH reports are appended — the pre-wave control
      (which reproduced the two numbers ADR-0019 quotes) and the post-wave
      report, which corrects the control's own headline. Per-band coverage
      stated: 83.9 / 82.9 / 79.4 / 77.7%.]_
- [x] Benchmarks re-built (`--write`) and `report:candidates` deltas stated
      in the Done entry — ~~including the tier-3-covered denominator change~~.
      _[**the struck clause was untickable as written and is replaced.**
      `reportCandidates.ts` resolves the viewer with
      `players.find(p => p.steamAccountId === account)` and hardcodes
      `account:${account}`, so it can only read ONE account cohort; §B.1 and
      §B.2 add public matches only, so `candidates.length`, `hasPlayback`,
      `hasParse` and `tier3Covered` cannot move. There is no denominator change
      to state, and claiming one would have been the flattering half of a
      number this repo has twice written rules against.
      **Replaced by a controlled three-run measurement** (founder decision,
      2026-08-12): (a) before the wave; (b) after acquisition but BEFORE
      `--write` — must be byte-identical to (a); (c) after `--write`. The delta
      is (c)−(a), and (b) is what licenses attributing it to the regenerated
      tables rather than to something nobody planned. The only honest channel
      is `DUEL_BENCHMARKS` and `ITEM_BENCHMARKS`, which are cohort-blind
      aggregates keyed by the match's own bracket.]_
- [x] RUNBOOK carries the sequence in Ukrainian with the sizing table.
      _[§1c «Хвиля покриття», plus the reach-reading section and the heap
      workaround the wave turned out to need.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green.

## Fair-play check

Green. Public finished matches, official salts, post-match parsing — the
established acquisition pipeline at a planned size.

## Data & dependencies

`publicIngest.ts` (bands), `replayAcquire.ts` (statuses + summary; the
per-cluster aggregation lands here or beside it), `duelBenchmarks.ts` /
`itemBenchmarks.ts` (re-run), `docs/RUNBOOK.md`. Vendor calls per §A, all
through the budget module, sequential.

## Non-goals / future

- The second weekly wave that turns «known» into «stable» — the standing
  weekly routine covers it; gate 1's line closes then, citing both tables.
- Immortal etalon growth (STRATZ ladder route unchanged, not this wave).

---

## §C control — the corpus BEFORE the wave (measured 2026-08-12, `pnpm replay:reach`, 0 vendor calls)

House convention (SPEC-0049 §B.1): the instrument reproduces a known number
before it is trusted with a new one. It reproduces **both** numbers ADR-0019
gate 1 quotes — `152 of 152` for the founder's account, and `45 of 261`
unreachable in `public:CRUSADER_ARCHON` — from an independent join, having been
written without either in front of it.

The whole in-window corpus, 1189 matches across five cohorts:

| band                     |    n |       parsed | unreachable |      failed |
| ------------------------ | ---: | -----------: | ----------: | ----------: |
| `public:CRUSADER_ARCHON` |  261 |  216 (82.8%) |  45 (17.2%) |           0 |
| `public:DIVINE`          |  261 |  204 (78.2%) |           0 |  57 (21.8%) |
| `public:HERALD_GUARDIAN` |  260 |  214 (82.3%) |           0 |  46 (17.7%) |
| `public:LEGEND_ANCIENT`  |  255 |  192 (75.3%) |           0 |  63 (24.7%) |
| `account:1088267496`     |  152 | 152 (100.0%) |           0 |           0 |
| **ALL**                  | 1189 |  978 (82.3%) |   45 (3.8%) | 166 (14.0%) |

`expired`, `stale-parse`, `no-salt` and `never-tried` are **0 on every row** and
are omitted here; the tool prints them.

### The finding: reach is not a rate, it is a region

Keyed the way gate 1 asks, the 82.3% dissolves into two populations that have
nothing to do with each other:

| region                        |   n |       parsed | unreachable |      failed |
| ----------------------------- | --: | -----------: | ----------: | ----------: |
| 8                             | 309 | 309 (100.0%) |           0 |           0 |
| 5                             | 282 | 282 (100.0%) |           0 |           0 |
| **2**                         | 243 |   32 (13.2%) |  45 (18.5%) | 166 (68.3%) |
| 3                             | 198 | 198 (100.0%) |           0 |           0 |
| 9                             |  67 |  67 (100.0%) |           0 |           0 |
| 15                            |  45 |  45 (100.0%) |           0 |           0 |
| 19 · 10 · 1 · 7 · 14 · 0 · 38 |  45 |  45 (100.0%) |           0 |           0 |

**946 of 946 matches outside region 2 are parsed — twelve regions, no
exceptions, not one failure.** Every acquisition problem this project has is one
region. "Reach is 82.3%" is therefore a true sentence that describes nothing:
the number is a function of how much region 2 a sample happens to contain, which
is a property of the DRAW, not of our reach.

### A defect the keying exposed: 159 refusals are still queued as retries

`unreachable` was added 2026-08-11 to stop paying a weekly vendor call for a
refusal that never changes. It fixed the classifier and **never re-classified
the rows already recorded**, which is visible in their own `detail` text:

| status        |   n | recorded detail                        |
| ------------- | --: | -------------------------------------- |
| `failed`      | 144 | `replay CDN responded with HTTP 403 …` |
| `failed`      |  15 | `replay CDN responded with HTTP 418 …` |
| `failed`      |  54 | `fetch failed` / `UND_ERR_CONNECT…`    |
| `unreachable` |  45 | 403 / 418, recorded after the split    |

**159 matches carry the exact refusal that is now terminal, under the one status
that retries forever.** Every one is region 2. They are the whole of the 166-row
"retry" queue the wave would otherwise walk, at 1–2 OpenDota calls each, to hear
the identical answer — and they would land in the wave's `failed` bucket and
misprice its reach rate.

**Not fixed here.** Re-classifying acquisition state changes what the pipeline
retries, which is a behaviour change and the founder's call, not a reporting
one. Recorded so the decision is made deliberately: the cost of leaving it is
~159 wasted calls per wave and a `failed` column that means two different things.

### What this control does NOT do

It opens no gate. Cluster is **0% known** — the observation table was created
today, so the cluster axis fills during the wave and is empty here. Gate 1 asks
for a rate that is «known AND stable»; this is not even the first wave, it is
the state the wave starts from. Its job is to make the AFTER table comparable
and to prove the instrument reproduces what is already known.

---

## §C report — the wave, and what the cluster axis said (2026-08-12, `pnpm replay:reach`, 0 vendor calls)

**Read this before the BEFORE section above: it corrects it.** That report,
written when the cluster column was empty, called reach «a REGION». With the
cluster axis populated by this wave, that framing is wrong — and wrong in a way
that would have cost us matches.

### What the wave did

|                          |      before |            after |
| ------------------------ | ----------: | ---------------: |
| in-window matches        |        1189 |         **1389** |
| parsed                   | 978 (82.3%) | **1154 (83.1%)** |
| unreachable              |   45 (3.8%) |  **234 (16.8%)** |
| `failed` (retryable)     | 166 (14.0%) |     **1 (0.1%)** |
| expired — permanent loss |           0 |            **0** |
| cluster on record        |           0 |  **366 (26.3%)** |

Per band, parse coverage after: `CRUSADER_ARCHON` 261/311 (83.9%),
`HERALD_GUARDIAN` 257/310 (82.9%), `DIVINE` 247/311 (79.4%),
`LEGEND_ANCIENT` 237/305 (77.7%), `account:1088267496` 152/152 (100.0%).

**176 of the 200 freshly drawn matches parsed (88%)** — better than the ~155–170
§A predicted, because the fresh draw carried 12% refusing-cluster matches rather
than the 23% region-2 share of the standing corpus. Cost: **200 STRATZ + 385
OpenDota calls** (§A predicted ~750–900; almost nothing needed a second salt
pass), ~15 s per match, 0 expired.

### The finding: reach is binary, and its unit is the CLUSTER

Of the 366 matches whose CDN host is now on record:

|                                       | clusters | matches |           parsed |
| ------------------------------------- | -------: | ------: | ---------------: |
| serving                               |       29 |     176 | **176 (100.0%)** |
| refusing — `413`, `414`, `415`, `417` |        4 |     190 |     **0 (0.0%)** |

**No cluster is partially reachable.** Not one of the 33 observed hosts sits
anywhere between 0% and 100%.

And the region framing breaks on its own evidence — region 2 holds both kinds:

```
region 2 → 121:4/4  122:3/3  123:7/7  410:6/6  412:2/2 | 413:0/96  414:0/17  415:0/21  417:0/56
```

Five clusters inside region 2 served **22 of 22**. A rule phrased as «skip
region 2» would throw those away and would still be describing the wrong thing:
the four refusing hosts are the fact, and they happen to live in region 2 rather
than being caused by it. Every other region is 100% parsed on every cluster.

This is why the BEFORE report's headline needed the wave to be corrected rather
than confirmed: with no cluster data, region 2 was the finest key available, and
a key that is merely the finest available will always look like the answer.

### What did NOT move: the deltas, measured three times

The controlled measurement the acceptance criterion was rewritten to (a: before;
b: after acquisition, before `--write`; c: after `--write`) came back **byte
identical at all three points**:

- coaching-rate **389/1621 (24.0%)**, mechanism **223/1621 (13.8%)**, covered
  **93/183 (50.8%)** — unchanged from (a) to (c). **Delta ZERO, measured rather
  than argued.**
- (b) proving identical to (a) is what licenses the attribution: acquisition
  alone moved nothing, so nothing was hiding in the corpus growth.
- (c) proving identical to (b) says the regenerated tables moved nothing either,
  and the duel table shows why: rebuilt on **1164 matches and 5968 duels**
  against SPEC-0040's 471 and 2280, it produced the **same thresholds to the
  digit** — `gap p10 −7, p25 −4, p50 0` in all four bracket pairs, fire rate
  19.8% against 19.9%. The table was already converged at a quarter of the
  sample, and the flatness SPEC-0040 reported was not a small-sample artefact.
- `item:benchmarks` admits 3 cells: Legend+Ancient core (18.9% zero-share),
  Divine+Immortal core (16.2%), Divine+Immortal support (24.3% — inside the 25%
  cap by 0.7 points, so it is the cell to watch next wave).

So the wave bought **coverage, not rate** — which is what §B.4's honest
attribution predicted, and the honest thing to put in the Done entry.

### Two operational findings the wave produced

1. **`duel:benchmarks` ran out of memory on the corpus it exists to read.**
   Default Node heap (~4 GB) is now too small: it loads every derived row, and
   those rows are 3.9 MB each since the new streams. It completes under
   `NODE_OPTIONS=--max-old-space-size=12288`. Recorded in the RUNBOOK as the
   workaround it is — the real fix is streaming the rows, which is a change to
   a script this spec is not scoped to rewrite.
2. **«Run each band twice» did nothing this wave.** Not one match ended
   `no-salt`: OpenDota minted every salt on first ask. The rule stays (the queue
   is 2–5 minutes when it is busy), but the second pass is a contingency, not a
   cost to budget for.

### What this report does NOT do

It does not open gate 1. The wording is «known AND stable», and this is one
wave: the rate is now **known**, on a cluster axis with 366 observations, and
nothing here says it will read the same next week. The second wave is what
closes it, and it will be cheap — the refusing hosts are terminal now, so the
queue it walks is only what the next draw adds.

It also does not propose retiring anything. Whether four permanently refusing
hosts justify a different acquisition route (another network, a VPN — the
founder's call, already noted in the RUNBOOK) is a decision this table informs
and does not make.
