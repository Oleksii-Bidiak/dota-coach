> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Rotation-death detector + map regions

- **Status:** implemented 2026-08-01 (approved same day in-chat, wave 10 of
  the tier-3 pivot; probe `rotationProbe.ts`, commit `0a1aba7`): D1 window
  ≤900, D2 dead-map wins, D3 isolation as evidence field, D4 retrofit
  in-wave — all four as recommended
- **Owner:** Oleksii
- **Related:** SPEC-0028 (dead-map — the sibling detector whose non-goals this
  closes: region naming, the «ротація» word, the laning-gank confound),
  SPEC-0019 (role-proxy rotation facts — the stems), SPEC-0005 §1
  (`fromRotation`, `assignedLane` — the role rule that stays untouched),
  SPEC-0027 (playback types), SPEC-0021 (last-known-position semantics,
  honesty rules), ADR-0013 (playback bridge; honest-small-n clause),
  `.claude/rules/analysis-quality.md` (threshold categories; the floor),
  `docs/SKILL-CATALOG.md` §3 rows 85/86/91

## Problem / why

Deaths to rotations are the single biggest teachable death class in the
corpus (§1's role-proxy pattern fires on 30% of games as an _observation_),
but the product may not say «ротація» — the role rule infers it from draft
positions, never from where anyone stood. Captured playback contains the
actual positions. This wave gives the map a region vocabulary, and ships the
detector that uses it: **you died to a hero who was visibly standing in
another lane, left it, and crossed to you** — every clause a measured
position fact with a timestamp. It is the second assertive tier-3 detector
and a new mechanism source, the only admissible way to raise the
coaching-rate floor.

## What the probe measured first (2026-08-01, pre-spec)

`rotationProbe.ts` over 127 playback-covered founder matches (1276 hero-kill
deaths). Findings that shaped the contract:

- **Lanes do not hug the map edges.** Laning hotspots sit at the NW/SE
  corner bends, inset 20–40 grid units (heatmaps in the probe output). Edge
  corridors of width 16 catch 3–15% of side laners.
- **Aggregate agreement is not the validation metric** — it is monotone in
  corridor width. The metric that matters is the longest own-lane run a
  laner can form (flicker at region boundaries shreds runs that agreement
  cannot see). Short excursions must be merged (12 s tolerance: median run
  174 s → 311 s).
- Three false-positive classes, each needing its own clause: **boundary
  flicker** (a 4-second «rotation» across a corridor line), **global ults**
  (Zeus/Spectre kill without moving), **instant teleports** (Spectre
  Reality: departure at the kill instant — no observable window).
- The founding SPEC-0028 confound is real and measurable: fountain
  walk-backs/respawns are 10.3% of raw source-run hits at travel≤60 — the
  base regions remove them.

## Scope

- In scope: the region module in core (7 regions + `regionAt`), the
  `macro.rotation-death` detector (finder + insight + en/uk messages), the
  dead-map retrofit (`fromRegion` + region name in its evidence line), the
  isolation-death definition + evidence field, `report:candidates` rot
  column + summary line, golden pinning over the 9 captures, the probe kept
  as the committed sweep harness.
- Out of scope: mapping the vendor `lane`/`roleBasic` fields (a second lane
  source; the role table in `deathAttribution.ts` stays the only
  draft-derived lane truth); any change to `fromRotation`, `rotationKills`,
  or `assignedLane` (the role proxy and the positional measurement coexist
  deliberately — one definition each, different files, different tiers); a
  river region (transit — nothing in the copy needs its name); a standalone
  isolation detector (measured compound rates are single-digit: 5/67); the
  high-MMR etalon (no fresh captures).

## Behaviour (the contract)

### Map regions (`packages/core/src/analysis/regions.ts`)

```ts
type MapRegion = "top" | "mid" | "bottom"        // literals = assignedLane's
  | "radiant_jungle" | "dire_jungle" | "radiant_base" | "dire_base";
regionAt(x: number, y: number): MapRegion        // total; clamps into the band
```

On the occupied band (`MAP_COORD_MIN..MAX`, 60..196; `u/v` from the SW
corner, y north): corner triangles `u+v ≤ 40` / `≥ 2W−40` are the bases; the
main-diagonal band `|u−v| ≤ 18` is mid; edge corridors of width 28 (NW side
→ top, SE side → bottom); the remaining interior splits into the two jungles
by the river axis (`u+v` vs `W` — both of a side's jungle pockets lie on its
side of the river). _[implemented as: `regions.ts` also becomes the one home
of `MAP_WIDTH_GRID_UNITS` (dead-map's private copy removed) and of
`regionRuns` + `FLICKER_MERGE_SECONDS` — the canonical region-presence
reader, same one-home rule as `lastKnownAt`.]_ The _layout_ (corner bases, diagonal mid, edge lanes) is a
category-2 map fact — verified against this corpus's heatmaps (patches
7.36–7.39 era captures); the _widths_ are category-3, calibrated: at 28/18,
core minute-2..8 agreement with `assignedLane` is 92.9% and the median
longest own-lane run is 311 s, where 24/14 gives 85.5%/224 s (side-lane
dwells too fragile) and 32/22 gives 95.2% but over-covers — mid-game
(12..20 min) samples read 85.1% «lane» vs 75.1% at 28/18. Region runs merge
excursions shorter than 12 s bounded by the same region
(`FLICKER_MERGE_SECONDS`, category-3: unmerged median run 174 s, 8 s →
294 s, 12 s → 311 s, 16 s → 321 s).

### Trigger (falsifiable)

A death of the viewing player is a **rotation death** when ALL hold
(positions read only via `lastKnownAt`; every gap ⇒ that death is silently
skipped):

1. `deathEvents` names the killer; `60 ≤ t ≤` **the approved window**
   (founder decision D1 below).
2. **Source run**: walking the killer's region runs backward from `t`, the
   latest run that is a _lane_ region ≠ the kill's region, with dwell
   ≥ `ROTATION_DWELL_MIN_SECONDS = 30` and ≥2 samples. Dwell 20 fires on
   44.9% of covered matches, 30 on 41.7%, 45 on 34.6% — 30 keeps the
   «stood there long enough to be seen» claim while not demanding a full
   camp.
3. **Absence window**: `5 ≤ t − T0 ≤ 60` where `T0` ends the source run.
   Max 60: travel 30 → 28.3%, 45 → 34.6%, 60 → 41.7%, 90 → 44.9% (and the
   walk-back class grows with it: 15.9% of hits at 90). Min 5 (category-3,
   removes exactly the instant-teleport class, 69 → 67): a departure at the
   kill instant gives the victim no observable window, so the lesson would
   be dishonest. TP/Charge ganks (travel 10–13 s) stay — they are the most
   teachable class.
4. **Base clause**: no killer sample in the killer's OWN base region within
   `[T0, t]` — removes fountain walk-backs and respawns (10.3% of raw hits
   at travel≤60), the SPEC-0028 confound.
5. **Approach** ≥ `25` grid units (departure point → victim at `t`):
   without it 100 hits, with it 69 — the removed ~30% are boundary-flicker
   «rotations» of a few units. (20 → 70, 30 → 66, 40 → 57.)
6. **Kill proximity** ≤ `15` grid units (killer → victim at `t`): a real
   rotation ends next to the victim; global ults do not (∞ → 73, 15 → 69,
   10 → 67).
7. `t` is not claimed by dead-map (founder decision D2).

Measured at the reference trigger (window ≤900): **67 deaths in 52/127
covered matches (40.9%), ≥2 in 13 (10.2%)**. Laning-only window ≤600:
24.4% / ~2%.

### The insight

One per report, `id: "macro.rotation-death"`, phase `macro`,
`kind: "coaching"`, `lesson.source: "explicit-rule"`, listing up to 3
rotation deaths ascending (`ROTATION_DEATH_MAX_LISTED`). Severity: `minor`
for 1, `major` for ≥2 (10.2% of covered matches — rare enough for the
biggest-fix slot).

- **evidence** per death: time, killer, source region by name, dwell start,
  absence seconds, kill region by name — «12:55: Pudge зник з міда (стояв
  там з 11:20) і за 17 с вбив тебе на боті»; plus the isolation field when
  present (D3): «; найближчий союзник — за ~N% мапи». _[implemented as:
  jungle/base names render RELATIVE to the viewing player («твої джунглі» /
  «ворожі джунглі», «твоя/ворожа база») — absolute Radiant/Dire tells the
  player nothing about whose territory it was; the catalog inflects regions
  with private per-locale case helpers (genitive «з міда» vs locative «на
  боті») instead of one `regionName` formatter.]_
- **why**: the mechanism — the killer was _visible_ in a named lane for
  ≥30 s and _absent_ from it for a stated number of seconds before the
  kill; the disappearance is the observable trigger.
- **action**: the enemy-missing rule with the numbers threaded as
  parameters (the wardLifetime precedent — no constant restated in prose),
  e.g. «герой, що стояв на лінії 30+ с, зник з неї — наступні 60 с відступ
  під свою вежу, доки він не з'явиться». Must contain a digit; must dodge
  `BANNED_GENERIC_PHRASES` / `OBSERVATION_ADVICE_BLACKLIST` («дивись на
  карту», «грай обережніше» are banned — the rule is phrased as a concrete
  reaction to a concrete signal).
- **«Ротація» is unlocked in THIS detector's copy only** — it is now a
  positionally corroborated claim. The two stale «ротація waits for wave
  10» comments (`deadMapDeath.ts`, `i18n/detectors.ts`) are updated.

### Honesty rules

- Positions are omniscient truth; vision is not in the data. The claim is
  «він був на міді / зник з міда» (minimap-observable facts about the
  KILLER), never «ти не бачив» / «ти мав помітити» (SPEC-0021 rule,
  verbatim).
- The source region is always a _lane_ — a jungle-dwelling killer forms no
  source run and the detector stays silent (jungle presence is not
  minimap-observable the way a laning hero is).
- The role-proxy `fromRotation` (SPEC-0005 §1) and this detector answer
  different questions on different tiers and may disagree; neither edits
  the other. pos1/pos4/pos5 killers qualify here automatically (measured:
  26% of rotation kills — the SPEC-0019 pos4 future-work, delivered
  positionally without forking the role table).

### Isolation deaths (definition + evidence field)

An **isolation death**: nearest living ally ≥ `ISOLATION_MIN_DISTANCE = 20`
grid units at the death moment (p90 of all deaths is 18.1; 20 marks the top
decile), computable only when all four allies have a position sample at `t`
(all-or-nothing, as SPEC-0025's ward rule). Wave 10 ships it as the
`nearestAllyDistance` evidence enrichment on rotation-death lines — a fact,
not a claim; «far from allies» alone carries no mechanism. _[implemented as:
the field is `nearestAllyMapShare` — a 0..1 share of the map's occupied
width, matching `approachMapShare`'s precedent in `deadMapDeath.ts`, not a
raw grid-unit distance.]_ Compound-trigger
detector (isolation+dark 2–4 deaths, isolation+rotation 5/67): measured,
recorded, deferred.

### Dead-map retrofit (D4)

`DeadMapDeath` gains `fromRegion?: MapRegion` (one `regionAt` call on the
already-computed killer position at t−60); `deadMapDeathLine` names it:
«прийшов з міда — ~34% мапи за останню хвилину». No trigger change; the
golden `EXPECTED` pins only `{t, killer}`, so pinning is unaffected.
Dead-map's own copy still never says «ротація» (its mechanism is the dark
map, not the departure). _[implemented as: `fromRegion` is REQUIRED, not
optional — `regionAt` is total and every qualifying death has the t−60
position by construction, so an optional field would only invite dead
fallback branches.]_

### Redundancy & precedence

- A death qualifying for both detectors goes to **dead-map** (the stronger
  mechanism); measured cost: 3/67 candidates. Implemented as
  `excludeTimes` passed to the rotation finder.
- `dropRedundantRotationFinding` extends: `macro.rotations` (observation,
  context-class) is also dropped when `macro.rotation-death` fired and
  every in-lane enemy rotation kill was the player's own death.
- `laning.deaths` coexists (different lesson: repeat-killer/matchup vs
  map-trigger); measured co-fire 35/52 matches — recorded, accepted.

### Pipeline & availability

- `analyzeMatch` computes `ctx.rotationDeaths` only when playback is
  present: `deadMapDeaths` first, then
  `findRotationDeaths({ …, excludeTimes })`. No playback ⇒ `undefined` ⇒
  silent ⇒ **report byte-identical to today; `pnpm eval` green unchanged**
  (the harness passes no playback). _[amended 2026-08-11: the finder ALSO
  returns `undefined` with playback present, when the viewer's own position
  stream is null — the vendor nulls a whole player past its window. It
  returned `[]` until SPEC-0032 wave E3 turned an empty result into the stated
  count «rotation deaths: 0». 0 corpus slots today, and the guard stays
  because that population is not fixed.]_
- Zero vendor calls: playback comes from `match_playback` via the already
  wired store; the match from the cache.
- `report:candidates`: `rot` column + summary line between dead-map and
  freeze-frames, playback-covered denominator.

### Errors / failure modes

None user-visible beyond silence (the SPEC-0028 pattern). Store/db failures
follow the existing report-path envelopes.

## Founder decisions (to approve before implementation)

- **D1 — window**: ≤900 s (`ROTATION_CUTOFF_SECONDS` reused; fires 40.9%)
  vs laning-only ≤600 (24.4%). Recommended: ≤900 — mid-game rotations are
  the same observable mechanism, and 900 is already the one rotation window
  the product uses.
- **D2 — both-qualify precedence**: dead-map wins (recommended; costs 3/67)
  vs both fire on the same death.
- **D3 — isolation**: evidence field at ≥20 (recommended) vs defer
  entirely.
- **D4 — dead-map region retrofit**: in wave 10 (recommended) vs deferred.

## Acceptance criteria (testable)

- [x] `regions.test.ts`: every region reachable, precedence order (base >
      mid > lanes > jungle), corner ties, clamping; the calibration
      comment states the chosen AND rejected widths with their measured
      numbers.
- [x] `rotationDeath.test.ts`: fire; no-fire per clause (killer unknown;
      t < 60; t > window; dwell 29; travel 61; travel 4; source = kill
      region; base touched; approach 24; proximity 16; killer/victim
      sample missing; excluded time); flicker-merge keeps a run alive
      across a <12 s excursion; isolation field only when all four allies
      have samples. _[implemented as: the flicker-merge and short-dwell
      cases use the exact sweep values (dwell 25, travel 100, travel 3);
      the merge test lives in `regions.test.ts` beside the reader it
      exercises.]_
- [x] Detector: 1 death → minor, ≥2 → major, ≤3 listed ascending; lesson
      complete (why + action-with-digit + explicit-rule); uk/en pass the
      bilingual banned-phrase sweep. _[implemented as: the sweep covers
      OBSERVATION_ADVICE_BLACKLIST and BANNED_GENERIC_PHRASES over
      title+evidence+lesson in both locales — coaching prose is narrator
      input.]_
- [x] Golden validation in dota-client: fire/no-fire pinned for ALL nine
      captures (probe says 5 fire: 8842816425, 8865035960 ×2, 8879735392,
      8890274107 ×2, 8901261840 ×2; 4 stay silent: 8898385147, 8900814909,
      8900951296, 8901170402) — values recomputed by the shipped finder at
      the approved window, not copied from the probe. _[implemented as: the
      shipped finder reproduced the probe's verdicts exactly, including the
      `{t, killer, from}` projections, on the first run — finder ≡ probe.]_
- [x] `composeReport` without playback byte-identical; `pnpm eval` PASS
      with no case drift (12/12 hard ok, judge signal 3.69 — within the
      measured ±1.5/case noise of wave 9's 3.73).
- [x] API integration test: seeded playback row ⇒ report carries
      `macro.rotation-death`; `fetchMatchRaw` uncalled. _[implemented as:
      the fixture keeps an observer ALIVE at the death, so the same test
      also pins the D2 boundary — dead-map silent, rotation carries.]_
- [x] `report:candidates` prints the rot-death line over the
      playback-covered denominator; the coaching-rate delta vs 22.0%
      (350/1591) is stated in the wave's Done entry. Measured 2026-08-01
      (two identical runs): coaching-rate 22.0% → **23.4% (372/1591)**;
      rot-death on 48 — 36.6% of the 131 playback-covered reports;
      dead-map unchanged at 16.0%, freeze-frames unchanged at 77.9%, §1
      unchanged at 10.0%.
- [x] `pnpm lint && pnpm test` green.

## Fair-play check

Post-match only: cached match + playback captured after the match ended
(SPEC-0026). No live data, no overlay, no in-match surface. Green.

## Data & dependencies

- Reads: `match_playback.raw` → `mapStratzPlayback` (positions);
  cached match → `deathEvents` (killer, verified 2026-07-13).
- New code: `packages/core/src/analysis/regions.ts`,
  `packages/core/src/analysis/rotationDeath.ts`, detector + i18n additions,
  dead-map `fromRegion`, `report:candidates` column,
  `packages/dota-client/src/stratz/rotationDeath.golden.test.ts`.
- No DB migration. No new dependencies. No vendor-query change.

## Non-goals / future

- Region names in freeze-frame captions (rotation-stem captions,
  SPEC-0021's deferred wave).
- A compound isolation detector (isolation+dark / isolation+rotation) —
  rates recorded above; revisit when weekly captures grow the population.
- Mapping vendor `lane`/`laneReport`/`*LaneOutcome` (cached, unmapped —
  would be a second lane source; needs its own deliberate spec).
- Rotations that produced no kill — now _visible_ in positions (SPEC-0019's
  «invisible without a replay parser» line is obsolete for covered
  matches) but a no-kill rotation has no anchor event in the report;
  needs its own format.
- River region; regional sub-names («біля Рошана», «на руні»).
- **Assist-blind rotation deaths (founder candidate, sitting 2026-08-03):**
  the detector keys on `deathEvents.attacker`, so a gank where the rotator
  stunned and the laner finished (or the assist never registered — e.g.
  offlaners splitting) is missed. His proposal, recorded as v1: widen to
  «any enemy near the kill with a fresh absence from their own lane» —
  purely positional (needs no assist log; per-death assist lists are
  unverified in our cache and would need their own probe first). Obligation
  before implementing: a probe stating how many deaths the widening adds,
  with the observable-window honesty clauses (approach/proximity/absence)
  re-applied to the second enemy.
