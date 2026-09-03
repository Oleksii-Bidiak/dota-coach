> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: STRATZ match query v2 + one corpus refetch

- **Status:** implemented 2026-07-29 — deviations and measurements recorded inline
- **Owner:** wave 5 track A, on `develop` — **no worktree may be live during the
  refetch**, and nothing else may spend vendor calls while it runs
- **Related:** ADR-0006 (immutable match cache — the reason this is once-only),
  ADR-0007 (call budget), ADR-0012 + addendum (why this carries most of tier-2),
  SPEC-0004 (the sequential-budgeted-resumable ingest discipline this reuses),
  SPEC-0019/0024/0025 (the detectors waiting on fields), SPEC-0020 (patch-aware
  — blocked on one scalar here), `docs/RUNBOOK.md` §4a

## Problem / why

Adding one field to `MATCH_FOR_REPORT_QUERY` leaves every cached `matches` row
incomplete, and ADR-0006 never re-fetches a finished match. Paying that per
feature means paying it repeatedly. This is the single batch where every wanted
field lands at once and the refetch runs exactly once.

## The inventory is now complete (three introspections)

| Type                    | Fields | We select | When           |
| ----------------------- | ------ | --------- | -------------- |
| `MatchPlayerStatsType`  | 37     | 3         | 2026-07-28     |
| `MatchType` (top level) | 56     | 7         | **2026-07-29** |
| `MatchPlayerType`       | 55     | ~16       | **2026-07-29** |

All schema-verified against the live API, 5 introspection calls in total, zero
match-data calls. The per-player stats inventory lives in
`.claude/skills/stratz-graphql/references/query-patterns.md`; the two new ones
are folded into §B below.

## The rule this spec revises, and why

The earlier draft carried a rule from `.claude/rules/dota-data.md`: **a field
enters the query when a spec consumes it, not because it exists.** That rule
exists to protect quota and to keep dead weight out of the domain layer.

**Quota is not what a wide query costs.** A call fetches a match, not a field.
Selecting 40 fields instead of 4 costs the same number of calls; only the
payload grows. Measured: the current payload is **25 KB/match, ~38 MB across the
1549-match corpus**. Even a fivefold widening lands under 200 MB, which is
nothing for Postgres — while a field left out costs **another full refetch**.

So the line moves, deliberately, from _"is there a consumer?"_ to two questions
that are actually about cost and harm:

1. **Do we know what it weighs?** A bounded list of scalars is free. An
   un-drilled nested object is not — the one that was measured, `playbackData`,
   is **791 KB/match, 32× the entire rest of the payload**, and ~1.2 GB at
   corpus scale.
2. **Is it about someone other than the player?** A wider payload means more
   data about the other nine people in every match, none of whom asked us for
   anything. That is a privacy decision, not a storage one, and no cheapness
   argument overrides it.

**The consumer rule survives where it belongs: in `map.ts`.** ADR-0006 already
separates the raw payload (stored once in jsonb) from the mapping (`mapStratz*`
at the edge). So:

> **Wide fetch, narrow map.** The query takes everything cheap and
> non-personal. `map.ts` maps only what a shipped spec consumes. A future
> detector reads its field from the already-cached raw payload at **zero
> calls**.

This was learned the hard way during planning. Four fields were excluded as "no
consumer" without their cost ever being measured; when drilled, three of the
four turned out cheap, bounded and useful — `laneReport` alone carries per-lane
deny counts the product has never had.

## Scope

- **In:** the widened `MATCH_FOR_REPORT_QUERY`; a probe that must pass before
  the refetch; the corpus refetch; the golden-set top-up; mapping ONLY for
  fields a shipped spec already needs.
- **Out:** new detectors (each is its own spec), `playbackData` at corpus scale,
  any change to how reports are composed, and anything the probe finds empty.

## Behaviour (the contract)

### A. The probe runs first, and may cancel fields

Two questions cannot be answered offline, because the frozen payloads contain
only the fields we already selected:

1. **Do `rank`, `averageRank` and `actualRank` diverge on the same match?**
   Three separate scalars; only the first one's semantics are known.
2. **Are `lane` / `role` / `roleBasic` populated where `position` is not?**
   This one has a number attached: `pnpm report:candidates` skips **192 of 1749
   matches (11%) as `ROLE_UNRESOLVED`**. If the other role fields are populated
   there, that share of the corpus comes back for free.

The probe fetches **10 matches** with the full v2 query — five from the
unresolved pile and five ordinary — and reports, per field, how many carried a
value.

**A field empty on all ten is dropped from the query before the refetch.**
Carrying an always-null field through 1549 calls is the one avoidable waste in
this plan, and ten calls is what it costs to avoid it.

_[implemented as `apps/api/src/scripts/probeMatchQueryV2.ts`, not as an
extension of `probe-stratz-stats.ts`: choosing the sample needs the corpus, and
`packages/dota-client` has no database access by design. `--match <id>` skips
the corpus entirely, which is what let the query be validated while Postgres was
down; `--dry-run` selects and measures at zero calls.]_

### Measured (2026-07-29 — 10 calls, plus offline checks at zero)

**Question 1 is answered: `averageRank` and `actualRank` both go.** `averageRank`
was null on **10 of 10**, and `actualRank` equalled `rank` on **10 of 10**
(34/34, 51/51, 33/33, …). One is empty, the other is a duplicate; neither enters
the query. `streakPrediction` follows them at 9% fill, and it is a prediction
about future games rather than a fact about this one.

**Question 2 is answered NO, and the premise behind it was wrong.** The 192
matches are not missing a role label — they are **unparsed**. Checked offline
against every cached payload, not extrapolated from the sample: **192 of 192
(100%) carry no per-player `stats` at all.** `roleBasic` is indeed populated
where `position` is not (100% fill, returning `CORE`), and it rescues nothing,
because a match with no series and no events has nothing for a detector to read.
Fetching role fields will not return one of those 1549 reports.

This spec had the number "192 come back for free" as a motivation. It was wrong,
and the probe existing is the only reason that was found before 1549 calls were
spent on the strength of it.

**The fill rates split cleanly along the parse line**, which is the same finding
from the other side:

|                                                                                                                       | Parsed matches | Unparsed |
| --------------------------------------------------------------------------------------------------------------------- | -------------- | -------- |
| `leaverStatus`, `level`, `gold`, `goldSpent`, `heroHealing`, `playerSlot`, `neutral0Id`, `gameVersionId`, `roleBasic` | 100%           | **100%** |
| `position`, `lane`, `role`, `award`, `behavior`, `isRandom`, `invisibleSeconds`, `intentionalFeeding`                 | 100%           | 0%       |
| every `stats` series and event list                                                                                   | 100%           | 0%       |
| `pickBans`, `towerDeaths`, `towerStatus`, `laneReport`, lane outcomes, the match series                               | 100%           | 0%       |

**`leaverStatus` surviving on unparsed matches is the good news in this table** —
the data-quality gate works exactly where the data is worst.

**Payload: 77 KB on a parsed match** against the 25 KB baseline — **×3.1**. An
earlier figure of 44 KB in this spec was measured on the probe CANDIDATE, which
carried one lane of laneReport and one inventory slot; the shipped query carries
all six lanes and the full inventory. Corpus, weighting the 192 unparsed matches
at ~17 KB each: **~105 MB** — still well under the 150–250 MB first budgeted,
and the difference between the two numbers is why the probe now sends the
SHIPPED query rather than a copy of it.

### B. The widened query

Everything below is schema-verified. Grouped by what decided it.

**Per-player scalars** — all cheap, all about the player's own match:
`leaverStatus`, `level`, `gold`, `goldSpent`, `heroHealing`, `isRandom`,
`lane`, `role`, `roleBasic`, `award`, `behavior`, `playerSlot`,
`invisibleSeconds`, `intentionalFeeding`, `item0Id`–`item5Id`,
`backpack0Id`–`backpack2Id`, `neutral0Id`.

**`leaverStatus` is the one that fixes something already broken.** A match where
somebody abandoned is a 4v5, and every existing detector judges the player's
deaths, farm and participation in it as though it were a normal game. That is a
wrong answer we ship today, silently — and the probe found it is one of the few
fields that survives on an unparsed match, so the gate works where it is needed
most.

`lane`/`role`/`roleBasic` stay in the query although they did **not** rescue the
192 (see Measured). `roleBasic` at 100% fill is a coarse core/support label
available where `position` is absent, which is the same distinction `isCore`
already draws — cheap to carry, and a consumer may appear.

**Per-player stats**, from the 2026-07-28 inventory: `killEvents`,
`itemPurchases`, `goldPerMinute`, `networthPerMinute`, `experiencePerMinute`,
`deniesPerMinute`, `campStack`, `wardDestruction`, `actionsPerMinute`,
`deathEvents.{assist,positionX,positionY}`.

Two of those had their sub-fields **guessed** in the first draft of the probe,
and STRATZ rejected the query. The real shapes, introspected:

- `killEvents` → `MatchPlayerStatsKillEventType`, **14 fields**, not the four
  this spec assumed: `time, target, byAbility, byItem, gold, xp, positionX,
positionY, assist, isSolo, isGank, isInvisible, isSmoke, isTpRecently`.
  `positionX/Y` on a kill is tier-3 information arriving without a parser.
- `wardDestruction` → `MatchPlayerWardDestuctionObjectType` (the vendor's typo),
  `time, gold, experience, isWard` — there is **no** `isRadiant`, which is what
  the rejection was about.
- `itemPurchases` → `MatchPlayerItemPurchaseEventType`, `time, itemId`.

**Match-level scalars and cheap series**: `gameVersionId`, `endDateTime`,
`firstBloodTime`, `gameMode`, `regionId`, `numHumanPlayers`, `bracket`,
`analysisOutcome`, `towerStatusRadiant/Dire`,
`barracksStatusRadiant/Dire`, `bottomLaneOutcome`, `midLaneOutcome`,
`topLaneOutcome`, `radiantNetworthLeads`, `radiantExperienceLeads`,
`radiantKills`, `direKills`.

**Dropped by the probe:** `averageRank` (null 10/10), `actualRank` (identical to
`rank` 10/10), `streakPrediction` (9% fill, and a forecast rather than a fact
about this match).

_[2026-08-12, SPEC-0051: `averageImp` left this list too — not on fill rate but
on the ADR-0019 gate-5 decision to drop IMP. It was fetched into the raw jsonb
cache and never mapped, which is exactly the "fetched and then discarded"
dependency that decision exists to end. `probeMatchQueryV2.ts` still names it in
`MATCH_FIELDS`, the same way it still names the three fields above — that list
is what the probe REPORTS on, not what the query selects.]_

**`gameVersionId` is the one that unblocks another spec.** The product has no
patch dimension at all today; SPEC-0020 cannot exist without it, and the
curriculum's content-invalidation problem — raised by the founder at the
SPEC-0016 walkthrough — reduces to this scalar. _[amended 2026-07-29: SPEC-0020
was "patch-aware benchmarks and content" when this was written. The benchmark
half is withdrawn (ADR-0014) — `HeroStatsQuery.stats` has no patch argument, so
a patch-scoped aggregate is not askable. `gameVersionId` unblocks the content
half, which is the half that needed it: knowing which patch a match was played
on is exactly what dates our own written material.]_

**Bounded nested objects, drilled and priced:**

| Field                                 | Shape                                                                                                                                  | Bound             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `pickBans`                            | scalars: `isPick, heroId, order, bannedHeroId, isRadiant, playerIndex, wasBannedSuccessfully, isCaptain, baseWinRate, adjustedWinRate` | ~24 rows          |
| `towerDeaths`                         | `time, npcId, isRadiant, attacker`                                                                                                     | ≤22 rows          |
| `towerStatus { towers { npcId hp } }` | final HP per tower                                                                                                                     | ~22 rows          |
| `laneReport`                          | `radiant`/`dire` → `midLane`/`offLane`/`safeLane` → `{ meleeCount, rangeCount, siegeCount, denyCount, neutralCount }`                  | 30 scalars, fixed |

`laneReport` is the quiet win: the product has lane last-hits and **no denies at
all**, and this gives denies per lane per side. `towerDeaths` gives timestamped
objective attribution — the bitmasks are end-state only and can never express
when a tower fell or to whom.

**Excluded — and the reason is never "no consumer":**

| Field                           | Why not                                                                                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `chatEvents`                    | The other nine players' chat. Personal data with no consumer, and a communications log has no place in a post-match coach.                                                                 |
| `spectators`                    | Third parties who did not play the match.                                                                                                                                                  |
| `playbackData` (both levels)    | 791 KB/match, ~1.2 GB at corpus scale, and PERISHABLE (~2 months, ~20% coverage) — most of the corpus can no longer serve it at any price. Capturing it is a different project (ADR-0013). |
| `heroAverage`                   | A per-player self-join to the 69-field benchmark row type.                                                                                                                                 |
| `steamAccount`, `hero`, `match` | Profiles, localisation, and a circular back-reference.                                                                                                                                     |
| `outposts`                      | A separate feature (outpost control), not a cost question — it is cheap. Excluding it costs a future refetch, and that price is accepted here consciously rather than by default.          |

### C. Mapping policy

`map.ts` gains mappings ONLY for fields a shipped spec consumes. At the time of
writing that is `leaverStatus` (the data-quality gate) and `gameVersionId`
(SPEC-0020). Everything else lands in the raw jsonb and waits for its spec,
which will then cost zero calls.

The rule this makes explicit: **an unmapped field in the cache is not dead code
— an unmapped field in `packages/core` is.**

### D. The refetch

SPEC-0004's discipline, unchanged: sequential, budgeted, resumable, one call per
match, never burst-parallel. Measured STRATZ limits: 15 000/day, 1 500/hour,
150/minute, 8/second; our own cap is a deliberately conservative 8 000/day.

**The corpus is 2398 matches, not the 1549 this spec kept saying.** 1549 is the
founder's cohort; the cache also holds the four public bracket cohorts and the
high-MMR etalon (SPEC-0004 cohorts b+c). All of them are refetched, and that is
a choice rather than an oversight: fire rates for a new detector are measured
across brackets, so a corpus half on v1 would report 0% for a field the older
half simply cannot carry — a wrong number that looks like a finding.

At 1500 ms pacing and a 1500-call per-run ceiling that is **two runs, ~60
minutes total**, comfortably inside one day's headroom.

Rows are **replaced, not appended**. ADR-0006's "fetched once" becomes "fetched
twice, ever", and that ADR gets an addendum saying so rather than being quietly
contradicted.

### Operational reality, first run (2026-07-29)

**908 of 2398 refetched, then STRATZ began answering 503/504 to everything** —
including a single interactive call, so it was not the bulk loop being singled
out. We were inside every documented limit at the time: 1122 calls that day
against our own 8 000 cap and the vendor’s 15 000, paced at 40/min against a
measured 150/min ceiling.

What that says about the vendor cannot be settled from here — an outage and a
soft throttle look identical from the client. What it says about the SCRIPT is
the part that matters: it stopped after three consecutive non-JSON answers,
spent 3 calls doing so, and lost nothing. Re-running resumes from the data.

**Five runs, five clean stops, 1713 of 2398 done (71.4%).** The vendor degraded
as the day went on rather than recovering: ~900 matches in the first run, 545 in
the third, 248 in the fourth, 12 in the fifth. Today's spend, ~1953 calls,
stayed far inside the 8 000 cap — the cap was never the binding constraint.

**Slowing down did not help, and the spec says so rather than quietly dropping
the idea.** The 503/504 pattern suggested each v2 call now costs the vendor
three times what a v1 call did, so the pace went from 1500 ms to 3500 ms. That
run managed 248 matches against the 545 the faster one had. Not a refutation —
the vendor's own state moves underneath any comparison — but no support either,
and the hypothesis stays unconfirmed instead of being written up as a finding.

**What actually worked was resumability, and only that.** Not the pace, not the
batch size. Five vendor collapses cost 12 wasted calls in total, because the
run resumes from the data rather than from a cursor.

**The measurement the refetch had to survive, taken twice as the RUNBOOK
requires:** `report:candidates` over the mixed corpus (71% v2, 29% v1) returns
**exactly** the pre-refetch counts, both times — §1 111, §3 210, farm 163, cs@10
538, flatline 407, lane cs 329, rotations 434, vision gap 20, observation-only
1058, skipped 200. That identity is the whole promise of "wide fetch, narrow
map" holding: the payload tripled, the mapper reads a mixed corpus without
noticing, and no report moved.

### The refetch DID change reports, and that is the finding

The spec predicted identity: no detector reads a new field, so nothing may
move. On the mixed corpus that held exactly. **On the completed corpus it did
not**, and the same numbers came back twice, so it is real:

|                              | Before | After    |
| ---------------------------- | ------ | -------- |
| `ROLE_UNRESOLVED`            | 192    | **191**  |
| §1 death-attribution lessons | 111    | **114**  |
| §3 comparison lessons        | 210    | **211**  |
| farm                         | 163    | **164**  |
| `macro.rotations`            | 434    | **448**  |
| observation-only             | 1058   | **1056** |

Two causes, both about the VENDOR's data rather than our code:

1. **41 rows were cached on 2026-07-12 — the day before `attacker` entered the
   query.** They carried death events with no killer identity, ADR-0006 never
   re-fetched them, and every death-attribution feature has been silently blind
   on them ever since. `progressService.ts` documents the gap; nobody could
   close it without exactly this refetch. That is where +3 §1 lessons and +14
   rotations came from.
2. **One match STRATZ had not parsed when we first cached it is parsed now.**

**This qualifies ADR-0006 in a way worth stating plainly: a finished match is
immutable, but the VENDOR'S DATA ABOUT IT IS NOT.** It gains a parse; it gains
fields we did not ask for last time. "Fetch once and never again" is a quota
policy that was silently doing duty as a correctness assumption, and the
difference has been costing us 41 matches' worth of death attribution.

The golden-set merge is the other half of the same evidence, from the opposite
direction: **12 cases, 0 conflicts** — nothing that existed changed value. Data
appears; it does not mutate.

**A defect of mine the same check surfaced:** `replaceMatch` updated `raw` and
not `fetched_at`, so 2398 rows carried a 2026-07-29 payload while claiming they
were fetched between 07-12 and 07-28. Fixed for any future run. The existing
rows still carry the wrong dates — nothing reads `matches.fetched_at` today
(only `benchmarks` has a staleness window), so it is cosmetic, but a feature
that ever does must not trust those rows.

**Two bugs the first runs found, both mine, both the same shape** — a rule
written in one place and not applied in the next:

1. The refetch wrote through `putMatch`, which is `onConflictDoNothing`
   (ADR-0006). 200 calls reported success and changed nothing. The script now
   verifies the FIRST row reads back with the marker and aborts otherwise, so
   that class of bug costs one call.
2. `response.json()` threw on the vendor's HTML error page and killed the run
   at ~900. The defensive parse it needed already existed in the probe.

### E. The golden set — additive, not a re-freeze

`eval/cases/README.md` says **"Never delete or re-fetch"** the 12 frozen
payloads, because comparability across runs depends on them. This spec does
**not** amend that rule, because it does not need to. The README already set the
precedent when playback was captured: _"Adding this file is not re-fetching, and
the rule above is untouched — nothing frozen was replaced."_

So the v2 payload is fetched per case and **merged into the existing file,
adding keys only**. Every pre-existing key must be byte-identical to what is
frozen; **if any differs, the merge aborts and names the case and the key** — a
finished match is immutable, so a difference is a signal about the vendor, not
something to overwrite.

This also protects what a naive re-freeze would have destroyed: three of the
twelve cases are permanently past the playback window, and replacing their
payloads would have swapped rich frozen data for thinner fresh data.

## Acceptance criteria (testable)

- [x] The probe runs on 10 matches, reports per-field fill rates, spends ≤10
      calls and writes no cache rows.
- [x] A field empty across all ten probe matches is absent from the shipped
      query, and this spec records which were dropped — `averageRank`,
      `actualRank`, `streakPrediction`.
- [x] The probe answers both §A questions with numbers. The second answer is
      NO, and it retired the premise behind the question.
- [x] `chatEvents`, `spectators` and `playbackData` appear nowhere in the query.
- [x] `mapStratzMatch` maps **nothing** new. Neither `leaverStatus` nor
      `gameVersionId` has a shipped consumer yet — the data-quality gate and
      SPEC-0020 are both their own specs — so mapping them here would have been
      exactly the dead code this spec's own rule bans. Both wait in the raw
      cache, reachable later at zero calls.
- [x] The refetch is resumable: killed halfway and restarted, it spends no calls
      on matches already carrying a v2 payload. The marker is `gameVersionId`
      in the row itself — chosen because it survives an unparsed match, so the
      resume logic cannot loop on rows it can never mark.
- [x] The refetch respects `STRATZ_DAILY_CALL_BUDGET` and stops rather than
      exceeding it.
- [x] The golden-set merge adds keys and changes none; a differing pre-existing
      key aborts it, naming case and key. 12 merged, 0 conflicts, +60 paths per
      case.
- [x] `pnpm eval` after the merge produces the same 12 reports as before it — no
      detector reads a new field yet, so nothing moved. PASS, 0 hard fails.
- [x] `pnpm report:candidates` reports the same detector counts as before,
      **twice in a row** (RUNBOOK §4: one run is not a measurement) — but they are
      NOT the same as before, and the delta is the finding. See below.
- [x] The `ROLE_UNRESOLVED` count is re-measured and recorded: it does not
      improve, and cannot — 192 of 192 are unparsed, not unlabelled.

## Fair-play check

Green. Post-match data about finished games, fetched server-side into a cache.
No GSI, no live path, no game files, no automation. The one field excluded
partly on fair-play grounds is `chatEvents`: a communications log has no
coaching use that survives the question "would this help someone in a live
match?".

## Data & dependencies

- STRATZ `MATCH_FOR_REPORT_QUERY` only. No new vendor, no OpenDota (ADR-0012).
- `matches.raw` rows are rewritten in place; **no migration** — the column is
  already `jsonb`.
- Storage: from ~38 MB to **~164 MB** across all 2398 cached matches (~105 MB
  for the founder cohort alone) — measured on the shipped query, 77 KB per
  parsed match against a 25 KB baseline (×3.1). The 150–250 MB first budgeted
  for assumed a fivefold widening.

## Cost

20 calls for the probe (it was run twice — once on the candidate query, once on
the shipped one), **2398** for the refetch, 12 for the golden set. About 2 430
against our own 8 000/day cap and the vendor's 15 000 — one day, two runs, and
the last refetch this corpus should ever need.

## Non-goals / future

- **Detectors.** Every field here is inert until a spec consumes it. That is the
  point of the split, not a shortcoming of it.
- **`playbackData` at scale.** Perishable and 32× everything else; it needs its
  own spec and a capture-at-freeze-time discipline, not a batch refetch.
- **`outposts`, `chatEvents`, `spectators`.** Named above with reasons. Each
  would cost a further refetch, and that is the honest price of leaving them.
