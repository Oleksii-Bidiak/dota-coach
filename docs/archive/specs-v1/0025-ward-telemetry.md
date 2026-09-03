> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Ward timing and sentries

- **Status:** implemented 2026-07-29
- **Owner:** wave 3, sole owner of the detector catalog for that wave
- **Related:** SPEC-0024 (the same "read the series we already cache" move),
  ADR-0012 (why this exists instead of an OpenDota integration),
  `.claude/rules/analysis-quality.md` (insight ladder, «урок або мовчання»)

## Problem / why

`stats.wards` carries `{ time, type }` per ward and is cached for every match.
`mapStratzMatch` reduces the whole array to a single integer,
`observerWardsPlaced`, which throws away two things:

- **every timestamp.** Vision is a cadence, not a count, and tier-2 data exists
  precisely to localize in time (analysis-quality rung 2). The report can say "1.2
  observers per 10 minutes" and never say when the map was actually dark.
- **every sentry.** Measured over the founder's 269 support games with ward data:
  **1976 observers against 4787 sentries — 70.8% of his ward events are sentries
  and none of them reach the report.** A support who spends a game placing
  sentries is told, in the only vision sentence the report has, a number that
  describes under a third of their warding.

## The blocker, and how it was closed (2026-07-28/29)

`type: 0 = observer` was an **assumption** marked `VERIFY-LIVE` in
`packages/dota-client/src/stratz/schemas.ts` and `map.ts`, and the shipped
`supportVision` detector already rested on it. Introspection could not settle it:
`MatchPlayerStatsWardEventType` is `{ time, type: Int!, positionX, positionY }`
— a plain `Int`, so the schema has no opinion.

It is now closed **empirically, from frozen data already on disk, at zero vendor
calls**: nine of the twelve golden cases carry `playbackData.purchaseEvents`
(captured 2026-07-28 before the window closed, ADR-0013), which lists every item
each player bought. 90 player-slots, 900 ward events, 951 ward purchases.

| check                                                     | `0 = observer`          | `0 = sentry`  |
| --------------------------------------------------------- | ----------------------- | ------------- |
| ward events exceeding that player's purchases of the item | **13** (1.4%)           | 285           |
| 8 slots that bought only item 42 → what they placed       | **all type 0**          | contradicted  |
| 10 slots that bought only item 43 → what they placed      | **all type 1**          | contradicted  |
| type-0 placements preceded by an item-42 purchase         | **54 of 54**            | 14 of 46 fail |
| totals                                                    | 318 vs 342 · 582 vs 609 | mismatched    |

The residual 13 are consistent with picking up a ward a teammate dropped, which
inflates placements and never purchases.

That still rests on "item 42 is the observer ward", which was recall rather than
a measurement, so it is closed independently too: **observers come from a
team-shared stock (2 charges, ~135 s restock) and sentries do not.** Per team per
match, item-42 purchases sit at 75–104% of `2 + duration/135` in **18 of 18**
team-matches, while item-43 purchases routinely run to twice it. Only the
charge-limited item can track a charge limit that precisely.

**Verdict: the shipped constant is right, `supportVision` was never
mislabelling sentries.** The re-runnable check is
`pnpm --filter @dotacoach/dota-client verify:wards` (0 vendor calls). The
`VERIFY-LIVE` markers become a citation of it.

A second fact fell out of the same measurement and constrains §A below: **teams
already buy observers at ~90% of the theoretical maximum.** A vision hole in this
corpus is almost never "nobody bought wards" — it is when the wards that were
bought went down.

## Scope

- **In:** ward timestamps and sentries reach `PlayerPerformance`; one new
  detector over them; sentries in the existing vision sentence; the encoding
  verification as a committed script; a corpus measurement of the fire rate.
- **Out:** ward POSITIONS (they exist — `positionX/positionY` — but
  `MATCH_FOR_REPORT_QUERY` does not select them, so heatmaps are a SPEC-0022
  item, not this one); dewarding (`wardDestruction`, same reason); any
  prescription about where to ward; a `GameFocus` from the new detector.

## Behaviour (the contract)

### A. Vision gap (`macro.vision-gap`)

The longest stretch of the match with **no observer ward alive anywhere on the
map**, for the team the player is on.

**Inputs:** `ctx.teamObserverTimes` (every observer placement by the player's
five, ascending — resolved by the analyzer, the only place that sees the whole
match, the same pattern `laneOpponent` and `teamKills` follow),
`player.wardEvents`, `ctx.durationSeconds`, `ctx.role`.

**How the window is computed.** An observer lasts `360` seconds. Treat the
placements as boundaries, with a virtual placement at `-360` so the stretch
before the team's first ward counts, and the match end as the closing boundary.
For consecutive boundaries `a, b` the dark stretch is `b - (a + 360)`.

Being destroyed early only makes a ward's real life _shorter_, so every window
this computes is a **lower bound** on the darkness. Overlapping wards cannot
lengthen it either, because the window is measured from the last placement in the
run. The number is therefore honest in the one direction that matters: it never
overstates.

**Trigger — all must hold:**

| condition                       | value                                 | why                                                                                                                                                          |
| ------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| role is a support               | `!isCore(ctx.role)`                   | the same guard `supportVision` uses; a pos1's report should not open with the team's warding                                                                 |
| every teammate has ward data    | `ctx.teamObserverTimes !== undefined` | one missing player could hold the placement that closes the gap. Measured: it is all-or-nothing per match (269 complete, 104 entirely absent, **0 partial**) |
| the window is not the final one | see below                             | a stretch bounded by the match ending was ended by the match, not by a choice                                                                                |
| dark ≥ 180 s                    | `MIN_DARK_SECONDS`                    | half an observer cycle with nothing at all: 7.4% of support games with ward data, where 120 s would take 17.1% and two dark minutes is an ordinary game      |

Severity: `major` at ≥ 360 s (a full ward cycle), otherwise `minor`. Never a
strength — "your team had vision" is not a finding.

**Why the final window is dropped, with the number that forced it.** Including
it, 11 of the 20 windows over 240 s in the corpus were the tail: a team that stops
warding at 29:00 in a game that ends at 39:00 gets accused of a four-minute
blackout that the enemy's high-ground push created. (29:00, not 35:00 — the
arithmetic is `next − (previous + 360)`, so a ward at 35:00 is still lit at the
39:00 horn and there is no tail window at all. The same trap as the acceptance
criterion below.) Dropping it also drops real
cases — a team that abandons vision for the last ten minutes and loses — and that
is the trade taken, deliberately, on the "conservative triggers" rule.

**Output:** `kind: "observation"`, always. Knowing the map was dark does not
explain why, and «ward more» is banned filler by name. Evidence carries the dark
window, its length, the placements bracketing it, and the player's own share of
the team's observers — so the player can check every number against their own
replay. No `focus`: `supportVision` already owns the one vision goal, and a
second one about a team-level fact is not a goal one player controls.

`timestamps` are the bracketing placements — real events, not the derived
window edges.

### B. Sentries in the vision sentence (`macro.vision`)

`supportVision` keeps its trigger exactly as shipped — **observers are vision,
sentries are counter-vision, and mixing them into one rate would silently loosen
a live threshold.** Only the evidence changes: it now states both counts.

`4 observer wards and 15 sentries in 38:16 (~1.0 observers per 10 min) as pos5.`

That is a sentence a player recognizes. The old one — `4 observer wards in
38:16` — describes 21% of what they did and reads like broken data.

### Errors / failure modes

Nothing throws. Absent ward data ⇒ both detectors silent, and the data-coverage
note names the gap **for supports only** (for a core, missing ward data costs
their report nothing, and listing it would be noise). **101 of 370 support
games** are in this state — `stats` present, `wards` null — so the note is not a
theoretical branch.

(Reading the raw corpus rows directly gives 373 / 104 instead. Same games: three
support matches never reach a report at all because their bracket is
unresolved, and since the "has ward data" count is 269 either way, all three of
them were ward-less. The 370 / 101 pair is the one to quote — it counts reports,
which is what the note appears in.)

### Edge cases

- Wards placed pre-horn have negative `time`; they are real vision and stay in
  the series. A team that wards at −50 s simply has no head window, and if that
  ward bounds a later window the evidence prints its clock as `-0:50` — the
  existing `formatMatchClock` convention, pinned by a test so nobody "fixes" it
  into a lie about when the ward went down.
- A team with zero observers all game: one window from 0 to the match end, which
  is the tail, so it is dropped and the detector says nothing. Deliberate — that
  game's story is `supportVision`'s "0 observers", not a 40-minute window.
- `wards: []` (placed none) is data, not absence. Only `null` is absence.

## Acceptance criteria (testable)

- [x] Given team observer placements at 00:20 and 10:00 in a 30-minute game,
      when analyzed as pos5, then `macro.vision-gap` fires with evidence
      containing `6:20`, `10:00` and the length `3:40`. (The spec first wrote
      09:00 here, which is 160 s of darkness and correctly does **not** fire —
      the arithmetic is `next − (previous + 360)`, not `next − previous`.)
- [x] Given the same placements but the player is pos1, then it does **not** fire.
- [x] Given placements spaced 7 minutes apart (dark 60 s), then it does **not**
      fire.
- [x] Given the longest window is the one ending at the match end, and no other
      window reaches 180 s, then it does **not** fire.
- [x] Given one teammate with `wardEvents === undefined`, then it does **not**
      fire, and the coverage note lists ward data for a support.
- [x] Given a team whose first observer goes down at 15:32, then the window is
      the head one and the evidence says the team's first observer was at 15:32.
- [x] Given a support with 2 observers and 15 sentries, then `macro.vision`
      evidence contains both numbers and the severity is unchanged from the
      pre-SPEC-0025 behaviour for the same observer count.
- [x] `verify:wards` reproduces the encoding verdict from frozen data, 0 vendor
      calls, and fails loudly if a future payload contradicts it.
- [x] Both detectors pass `validateReportLessonGate` in **both locales** (added
      to the bilingual sweep in `detectors.test.ts`, which now covers 10
      detectors).
- [x] **Fire rate measured over the corpus before merge** (`pnpm
report:candidates`), reported the way SPEC-0024 reported its own.
- [x] `pnpm eval` — 12/12 hard ok, with the insight-selection effect stated.

### Measured (2026-07-29, `pnpm report:candidates`, 1549 reports, 0 vendor calls)

`macro.vision-gap` fires **20 times: 1.3% of all reports, 7.4% of the 269
support games that have ward data** (370 support games in the corpus, 101 of
them without it). Split: **3 major, 17 minor.** The real pipeline reproduced
the offline projection exactly.

**Zero displacement, counted rather than argued:** none of the 20 reports was at
the 7-insight cap, so the new insight took nobody's slot.

Threshold choice, from the same sweep (tail windows already dropped):

| threshold            | of the 269 support games with ward data |
| -------------------- | --------------------------------------- |
| ≥ 120 s              | 46 (17.1%)                              |
| **≥ 180 s (chosen)** | **20 (7.4%)**                           |
| ≥ 240 s              | 9 (3.3%)                                |
| ≥ 360 s (`major`)    | 3 (1.1%)                                |

Deliberately rarer than SPEC-0024's detectors: this one describes an event, not
a comparison every game affords.

**§B touched three golden-set reports** (the pos5 cases 8890274107, 8901170402,
8901261840), each gaining its sentry count — e.g. `6 обсерверів і 12 сентрі за
30:36 (~2.0 обсерверів на 10 хв)` where it previously said only `6 обсерверів`.

**§A fires in none of the twelve golden cases, and that is worth stating rather
than averaging over.** The set has five support cases and none of them contains
a qualifying blackout, so `macro.vision-gap` ships on unit tests plus a corpus
fire rate with no frozen case behind it. Candidates for closing that gap, from
the sweep: `8678912769` (Venomancer pos5, §1 lesson **and** a 3:14 window at
12:47) and `8289468120` (Crystal Maiden pos5, an 11:20 window). Note the
perishability rule — a new case must capture playback at freeze time (ADR-0013).
_[closed 2026-08-03: `8678912769` is frozen as case 13 (from the corpus cache,
0 vendor calls) and §A now has a golden exerciser — the 3:14 window sits 14 s
above `MIN_DARK_SECONDS`, pinning the minor branch and the boundary at once.
The playback half of the perishability note could not apply: the match was
already past the vendor window, so the case is deliberately tier-2-only
(recorded in `eval/cases/README.md` and the case's `.md`).]_

`pnpm eval`: PASS, 12/12 hard ok, three consecutive runs at avg 3.53 / 3.37 /
3.47 against a committed baseline of 3.508.

**A judge signal that looked like a regression and was not.** The first run
flagged two of the three changed support cases as drops (8901170402 4.20→3.00,
8901261840 4.80→3.60), which is exactly the coincidence worth checking rather
than waving away. Two more runs settled it: 8901261840 returned to 4.80, and
untouched cases swung as far in the same runs (8900951296 4.60→3.00→4.70,
8890274107 3.60→4.80→3.20). That is the documented ±1.5/case retest noise, not
this change. The one residual: 8901170402 sat about a point below its
pre-change score in all three runs, and its judge note names the coverage note
and the missing focus — neither of which this spec touched. Recorded as
unexplained rather than attributed.

`eval/results/latest.json` is deliberately **not** re-baselined, the same call
SPEC-0024 made: moving a baseline on a signal this noisy would hide the next
real regression.

Rarer than SPEC-0024's detectors by design: this one describes a specific event,
not a comparison every game affords. The measurement to record at merge is the
one from `report:candidates`, which runs the real pipeline.

## Fair-play check

Post-match only. Both detectors read a finished match out of the Postgres cache
and produce text afterwards. The verification script reads files already in the
repo. No live component, no GSI, no game files, no process access.

## Data & dependencies

- `packages/core/src/domain/match.ts` — new `WardEvent { timeSeconds, kind }`;
  `PlayerPerformance.wardEvents` **replaces** `observerWardsPlaced`. One home for
  the fact, and the vendor's integer never crosses into core.
- `packages/dota-client/src/stratz/map.ts` — map `type` → `kind` at the edge and
  drop the count; `schemas.ts` — the `VERIFY-LIVE` note becomes a citation.
- `packages/core/src/analysis/detectors.ts` — one new detector, `supportVision`
  reads `wardEvents`, `DETECTORS` gains an entry.
- `packages/core/src/analysis/analyze.ts` — `teamObserverTimes` in the context;
  coverage note gains a support-only gap.
- `packages/core/src/i18n/detectors.ts` — interface + `en` + `uk`.
- `packages/core/src/i18n/analyze.ts` — `gapWardEvents`, the coverage note's
  wording for the gap above.
- `packages/dota-client/scripts/verify-ward-encoding.ts` + a `verify:wards`
  script.
- `apps/api/src/scripts/reportCandidates.ts` — a column for the new detector.
- No DB change, no migration, no vendor call, no new dependency, no query change.

## Non-goals / future

- **Ward positions and dewarding.** Both exist in the vendor type and neither is
  selected by our query; they belong to the SPEC-0022 batch, which pays the
  corpus refetch once for everyone.
- **"You should have warded X".** That is a tier-3/4 claim: it needs positions and
  an objective timing rule. Freeze-frames (SPEC-0021) are the honest format for
  it before a parser exists.
- **Observer stock accounting.** `playbackData.purchaseEvents` shows teams buying
  at ~90% of the cap and stockpiling — one golden case bought two wards pre-horn
  and placed its first at 15:32 — which would make "bought and did not place" a
  sharp finding. It stays out: purchases are not in `MATCH_FOR_REPORT_QUERY`, and
  `playbackData` is perishable with ~20% corpus coverage (ADR-0013).
