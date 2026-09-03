> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Space creation — solo-lane pressure runs

- **Status:** implemented 2026-08-01 (approved same day in-chat, wave 11 of
  the tier-3 pivot; probe `spaceProbe.ts`, commit `bdd8c3f`): D1 died runs
  excluded, D2 dwell≥60/enemySec≥45, D3 half-aware copy, D4 mirror
  deferred — all four as recommended. A fifth in-chat decision arrived
  during implementation: the positional strength ranks FIRST among
  strengths (see the trim note in Behaviour).
- **Owner:** Oleksii
- **Related:** SPEC-0029 (map regions + `regionRuns` — the vocabulary this
  detector is built on; `ISOLATION_MIN_DISTANCE`), SPEC-0027 (playback types;
  the `csEvents.attacker`/`npcId` ban this spec partially lifts), SPEC-0021
  (last-known-position + honesty rules), SPEC-0028/SPEC-0029 (the detectors
  that already own the DEATHS a pressure run may end in), ADR-0013 (playback
  bridge), `docs/SKILL-CATALOG.md` §5 «Space creation» (the flagship 🔴 —
  «the metric IMP can't see», the founder's WK case
  `eval/cases/8879735392.md`), `.claude/rules/analysis-quality.md`

## Problem / why

The founder's WK game is the founding grievance of the whole product: a
maximally team-oriented match (split-pushing, tanking, initiating) that
IMP scored +4 ≈ "average". The catalog calls space creation **the
differentiation proof** — the contribution no free dashboard can see. With
captured positions, regions (SPEC-0029) and now-verified `csEvents`, it is
finally measurable: **the player alone occupied a lane after the laning
stage, enemies spent real time in that lane with them, and the team
meanwhile farmed elsewhere** — every number a position/event fact.

This is a STRENGTH source, not a coaching source: it asserts no mistake and
prescribes nothing, so the coaching-rate floor does not move by design
(wave-8 precedent). Its product value: reports finally carry a strength
that bracket stats cannot produce — and since a positive IMP may no longer
satisfy the "at least one strength" requirement, a real positional strength
takes exactly the slot IMP lost.

## What the probe measured first (2026-08-01, pre-spec)

`spaceProbe.ts` over 131 playback-covered founder matches + the 9 golden
captures. Findings that shaped the contract:

- **The proximity candidate is wrong and rejected with numbers.** "≥2
  enemies within 16 units while allies ≥20 away" fires mostly during
  laning (57.7% of windows) — the offlaner "holds two" because that is the
  lane ASSIGNMENT, not a decision — and the WK split-push never fires: the
  answer to a push arrives in the LANE, not within 16 units of the pusher.
  Attention is a region-level phenomenon.
- **The stream pauses while dead — mostly.** Median death→next-sample gap
  is 29 s ending ~62 grid units away (respawn), but 25% of deaths keep
  sampling at the corpse (p25 gap = 1 s). A run must therefore truncate at
  the viewer's death or corpse seconds count as presence.
- **`csEvents` semantics are settled** (255,537 events): `attacker` is the
  owner's heroId in 100.0% of events; the event position sits at the owner
  (≤10 units in 99.7%); `gold` present on 95.5%. The stream IS "the owner's
  own creep kills, where they stood". `mapLocation` independently
  corroborates the SPEC-0029 geometry (MID_LANE→mid 100.0%, SAFE/OFF lanes
  →the correct side 90–100%). `npcId` (small creep-type ints) stays
  unverified and stays banned. _[amended 2026-08-04: SPEC-0035 probed it —
  0 classes verified over 283,009 corpus events, so the ban stays, now as a
  probed ban. See that spec's report.]_ _[amended 2026-08-05, SPEC-0037 §F: the ban is LIFTED for decoded ids. The replay's combat log names the unit that died, so identity is read off Valve's own file instead of inferred from an id's statistics — which is why this spec's gate could not settle it. Consume through `csEventClass(npcId)` in `packages/core`, never the raw int: it decodes the ids the join agreed on and returns `undefined` for the rest, so the ban above still governs everything outside that table.]_
- **Responders are mostly already there.** Only 38.1% of named responders
  first appear >10 s after the run begins — so the copy must say «провів
  там же N с», never «прийшов відповідати», unless the per-responder
  arrival fact says so.
- Rates at the reference trigger (dwell≥60 s, enemy-seconds≥45, solo≥80%,
  ally-distance≥20): **68 runs in 50/131 covered matches (38.2%)**; median
  dwell 84 s; ≥2 named responders in 54.4%; allied cs during a run median
  27 (~990 gold); median 3 of 4 allies majority-in-OTHER-lanes; 9/68 runs
  end in the viewer's death; survived-only: 59 runs in 46/131 (35.1%).
- Golden captures: 4/9 fire (WK case ×2 — Ursa held on bottom at 100%
  enemy half, Pudge+Shadow Shaman held on top at minute 29 — exactly the
  founder's account; plus Night Stalker 112 s and Phantom Lancer 75 s in
  two other captures).
- The mirror («подарований простір» — one enemy holding ≥2 of our team,
  nobody killed) exists in 16.8% of covered matches — measured, deferred.
  _[NO LONGER DEFERRED: SPEC-0034 Stage B SHIPPED it 2026-08-10 as
  `macro.gifted-space`, an observation-kind CONTEXT insight, on a tightened
  trigger — 34 of 141 matches (24.1%). The 16.8% beside it is the rejected
  proximity model, not a smaller measurement of the same thing.]_
  _[SUPERSEDED 2026-08-10 by SPEC-0034 §Probe report — Stage A. This 16.8% is
  the PROXIMITY model's number, and this spec is the document that rejected
  that model; re-measured on the region model the mirror is **41.8–51.8%**.
  Do not quote 16.8% as the mirror's rate anywhere. (The other two 16.8%s in
  this file — the enemy-seconds sweep and D2's rejected 60/90 combo — are
  unrelated coincidences and stand.)]_

## Scope

- In scope: the pressure-run finder in core, the `macro.space-creation`
  strength insight (en/uk), the partial `csEvents` ban lift (attacker
  verified ⇒ allied/self cs counts usable as evidence), golden pinning over
  the 9 captures, `report:candidates` column + summary line, the probe kept
  as the committed sweep harness.
- Out of scope: any coaching/prescriptive use (no mechanism exists for
  "create more space" that survives «урок або мовчання»); the mirror
  detector; laning-phase attention (that is the lane assignment); tower/
  objective corroboration (no time-series exists); `csEvents.npcId`
  consumption; high-MMR calibration (etalon has no fresh captures).

## Behaviour (the contract)

### Finder: `findSpaceCreationRuns` (core, pure)

Inputs: `playback` (MatchPlayback), `viewer` {steamAccountId}, per-player
death times for ALL ten players (dead-mask + truncation), the viewer's
`isRadiant`. Output: `SpaceCreationRun[] | undefined` ascending by start time;
an empty array = judged, none qualified. Every data gap silences a run, never
estimates: a player with no position stream ⇒ return `undefined` (the all-ten
rule — attention counting with a missing enemy track would undercount);
missing death data for any player ⇒ return `undefined` (a dead enemy would
count as attending); likewise a lobby that is not exactly ten players and a
viewer with no `csEvents`.

_[amended 2026-08-11: those five cases returned `[]` until SPEC-0032 wave E3,
where an empty result became the SENTENCE «you never held a lane alone» rather
than a detector's silence. `undefined` = could not judge, `[]` = judged and
nothing qualified; measured 4 of 160 covered matches in the first case. A
detector reads both as silence, so its fire rate is unchanged.]_

A qualifying run, every clause a measured fact:

1. The viewer's `regionRuns` (SPEC-0029, 12 s flicker merge) run in a
   **lane** region, clipped to `t ≥ LANING_END_SECONDS` (post-laning only —
   during laning, lane presence is the assignment, not a decision), and
   truncated at the viewer's first death inside it (25% of deaths keep
   sampling at the corpse). _[implemented as: under D1 the truncation is
   unreachable — a run with an interior death is excluded whole, which is
   outcome-identical; the truncated portion would only ever feed the
   D1-include alternative.]_
2. Dwell ≥ `SPACE_DWELL_MIN_SECONDS` (60; category-3: 45 → 47.3% of
   covered matches, 60 → 38.2%, 90 → 19.8%).
3. Solo: nearest **living** ally ≥ `ISOLATION_MIN_DISTANCE` (20, reused
   from SPEC-0029) for ≥ `SPACE_SOLO_MIN_SHARE` (0.8; 0.6 → 48.9% of
   matches — no longer "alone"; iso 30 → 28.2%) of the run's seconds.
4. Attention: total **living**-enemy seconds inside the run's lane region
   ≥ `SPACE_ATTENTION_MIN_ENEMY_SECONDS` (45; category-3: 20 → 47.3%,
   45 → 38.2%, 90 → 16.8%). Liveness via the dead-mask: dead from a death
   time until the player's next position sample.
5. D1 (approved): runs ending in the viewer's death (death within 5 s of
   the truncated end) are EXCLUDED — a died run is no strength, and the
   death itself already belongs to dead-map/rotation-death. Shipped rate:
   59 runs in 46/131 covered matches (35.1%). _[implemented as: the finder
   fires on 45/131 (34.4%) — the probe's 46 included matches it judged on
   optimistic data (missing per-player death data read as "always alive",
   a missing enemy stream as "enemy absent"); the shipped all-ten rule
   silences the 4 covered matches with missing death data, 127 are clean.]_

Evidence carried per run: lane region, start/end seconds, dwell, per-enemy
seconds-in-lane for responders ≥ `SPACE_RESPONDER_MIN_SECONDS` (15) with
an `arrived` flag (first seen >10 s after start), enemy-half share of the
viewer's seconds, the viewer's own cs count, allied cs count + summed
gold, count of allies whose majority region is a DIFFERENT lane.

_[amended 2026-08-10, founder decision (the fabricated-zero queue item,
branch (b)): the allied numbers are ONE optional group, `alliedFarm`, and
both absences are facts rather than zeros._

- _the group is **omitted** when any ally's source carries no `csEvents`
  stream — a farm nobody measured is not a farm of zero, and the run still
  ships its spatial half (the alternative, silencing the whole run, was
  rejected as paying more than the defect costs);_
- _`gold` **excludes** events whose `gold` field is absent and flags
  `goldIsLowerBound`; the copy then reads «≥» and rounds DOWN. Measured in
  the runs themselves (`spaceProbe`, 2026-08-10, 72 runs on 145 covered
  matches): 0 runs miss an ally stream on today's vendor source, 54 of
  2 029 counted events (2.7%) carry no gold, touching 37 of 72 runs
  (51.4%), median understatement ~41 gold against a rounding step of 100.
  Dropping the number on any hole was rejected on exactly those numbers —
  it would delete the clause from half the runs to repair an error the
  rounding already hides._
- _a lower bound below one rounding step drops the gold half only («≥0»
  states nothing) and keeps the creep count.]_

### Insight: `macro.space-creation`

- `kind: "observation"`, `severity: "strength"`, phase `macro` — counted
  OUTSIDE the coaching-rate (never merged; wave-8 rule).
- Fires when ≥1 qualifying run exists; lists the top
  `SPACE_CREATION_MAX_LISTED` (2) runs by enemy-seconds; timestamps = run
  starts.
- _[implemented as (founder decision 2026-08-01, in-chat): `spaceCreation`
  is FIRST in `DETECTORS` — order only matters when the 2-strength budget
  trims, and the positional strength must survive the cut before any bench
  strength (a stat Dotabuff shows for free never outranks the contribution
  only positions can see). Measured before the reorder: 8 of 131 covered
  reports had the run trimmed by earlier bench strengths (37 shown of 45
  found); after: all 45 reach the report — 34.4% of covered.]_
- Copy carries: the clock range, the lane (viewer-relative SPEC-0029
  helpers), who spent how long there («Pudge провів там же 40 с» — or
  «прийшов і провів», only when `arrived`), what the team did meanwhile
  (allied cs + gold **when known**, allies-in-other-lanes count), and the
  viewer's own cs.
  Honesty rules inherited verbatim: positions are omniscient, vision is
  not in the data — never «вони злякалися», never intent, only presence
  and numbers. No banned generic phrases; bilingual blacklist sweep in
  tests.
- D3 (approved): the copy DISTINGUISHES pushing-in (enemy-half share
  ≥50% — «пушив … на ворожій половині») from holding one's own lane
  («сам тримав свою лінію»).

### Report pipeline

- `analyze.ts` computes runs only when playback is present; absent
  playback ⇒ the detector is silent (no data-coverage note change).
- `report:candidates` gains a `space` column and a summary line with the
  playback-covered denominator, between the rot-death and freeze-frames
  lines.
- Eval stays byte-identical: eval cases pass no playback into the
  analyzer today and continue not to.

## Founder decisions (D1–D4, approved 2026-08-01 — all as recommended)

- **D1 — died runs: EXCLUDED.** A run that ends with your death is not a
  strength; the death itself belongs to dead-map/rotation-death. 35.1% of
  covered matches (the include-alternative measured 38.2%).
- **D2 — trigger combo: dwell≥60 / enemySec≥45** (38.2%; rejected:
  stricter 60/90 → 16.8%, looser 45/45 → 47.3%).
- **D3 — copy split: half-aware** (пушив на ворожій половині / сам тримав
  свою лінію, threshold ≥50% of run seconds).
- **D4 — mirror: DEFERRED, and no longer deferred as of 2026-08-10** —
  SPEC-0034 Stage B shipped it as `macro.gifted-space`, an observation-kind
  context insight on a tightened trigger (34 of 141 matches, 24.1%). _(The
  original decision, kept:)_ «Подарований простір» (16.8% of matches)
  needs its own no-kill honesty work and has no coaching mechanism yet.
  _[the rate is superseded — 41.8–51.8% on the region model, SPEC-0034
  Stage A, 2026-08-10.]_

## Acceptance criteria (testable)

- [x] `findSpaceCreationRuns` fixture tests: fire; each clause's silence
      (short dwell, low enemy-seconds, not solo, laning-only run, missing
      any player's positions, missing death data, death truncation, D1);
      responder `arrived` flag; allied cs/gold sums.
- [x] Golden pinning across all 9 captures with values from the shipped
      finder matching the probe's Table 6 (4/9 fire; WK case = 2 runs) —
      passed on the first run, finder ≡ probe.
- [x] Detector tests: strength insight in both locales, timestamps = run
      starts, bilingual banned-phrase sweep, «at least one strength»
      satisfied by this insight in a report otherwise strength-less
      (`analyze.test.ts`: the fallback strength is suppressed).
- [x] `pnpm report:candidates` twice: identical rates; coaching-rate
      unchanged at 23.4% (372/1591 — this wave adds no coaching source);
      space line 45 — 34.4% of the 131 playback-covered reports; dead-map
      16.0%, rot-death 36.6%, freeze-frames 77.9% all unchanged.
- [x] `pnpm eval` — PASS, 12/12 hard ok, judge signal 3.57 (within the
      measured ±1.5/case noise of wave 10's 3.69).
- [x] `pnpm lint && pnpm test` green (547 core tests, workspace green).

## Fair-play check

Post-match only: reads cached playback of finished matches. No live GSI,
no memory reads, no automation, no game-file mods. Nothing here can grant
an in-match edge — the data does not exist until the match is over.

## Data & dependencies

- STRATZ playback (SPEC-0026/0027): positions all ten, `csEvents` (time,
  gold, owner semantics verified by this wave's probe).
- Match payload: per-player `deathEvents`/`deathTimes` (all ten).
- Core: `regionRuns`/`regionAt`/`isLaneRegion` (SPEC-0029),
  `LANING_END_SECONDS`, `ISOLATION_MIN_DISTANCE`, `lastKnownAt`.
- No DB changes, no query changes, no migration, 0 vendor calls.

## Non-goals / future

- The mirror («подарований простір») — SHIPPED 2026-08-10 by SPEC-0034
  Stage B as `macro.gifted-space`. _(Original line:)_ rates measured (16.8%), deferred
  per D4. _[re-measured 41.8–51.8% on the region model this spec mandates —
  SPEC-0034 Stage A, 2026-08-10.]_
- A coaching form of space creation — requires a mechanism (why THIS push
  was wrong/right) that only a fight/objective timeline could give.
- Tower damage / objective linkage; rune & smoke context.
- `csEvents.npcId` consumption — probed by SPEC-0035 (2026-08-04): the gate
  verified 0 classes, so the ban stays and this remains out of scope here
  regardless.
