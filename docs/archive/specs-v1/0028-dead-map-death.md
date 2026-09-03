> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Dead-map-death detector

- **Status:** implemented 2026-07-31 (approved same day in-chat, wave 9 of
  the tier-3 pivot): trigger = dark map + approach ≥30, severity minor/1 →
  major/≥2
- **Owner:** Oleksii
- **Related:** ADR-0013 (playback bridge; honest-small-n clause), SPEC-0026
  (the `match_playback` rows this reads), SPEC-0027 (types), SPEC-0025
  (observer lifetime + the all-or-nothing ward-data rule), SPEC-0021
  (freeze-frames — the sibling format; last-known-position semantics),
  SPEC-0005 §1 (the death lessons this upgrades),
  `.claude/rules/analysis-quality.md` (the floor; category-3 threshold
  obligations), `docs/SKILL-CATALOG.md` §3 "Positioning / map awareness" (🔴
  tier-3 row this begins to close)

## Problem / why

The floor is 21.2% and the rule says only new mechanism sources may move it.
Deaths already dominate what reports talk about, but for ~90% of them the
report knows THAT the player died, not WHY. This detector takes the one death
class where the "why" is fully contained in data we already store: **the
victim's team had no observer ward alive anywhere, and the killer arrived
from across that unwatched map**. Both halves are facts with timestamps — no
vision simulation, no counterfactual.

It is the first **assertive** tier-3 detector (freeze-frames ask; this one
states), and per ADR-0013 the first reports that carry its "why" open the
optional friends-checkpoint.

## What the probe measured first (2026-07-31, pre-spec)

`deadMapProbe.ts` over the 131 captured founder matches (127 usable, 1292
hero-kill deaths). The founding hypothesis «killed by a hero who moved a lot»
died in calibration: killers' 60-s displacement (p50 32.2 grid units) is
statistically the same as any enemy's at the same moment (p50 28.3) — everyone
converges on fights, so movement magnitude discriminates nothing. What does
discriminate:

- **Map darkness at death**: 65/1292 deaths (5.0%) happen while the victim's
  team has zero observers alive.
- **Killer approach** (killer position 60 s before the kill → victim position
  at the kill): for dark deaths, p50 = 30 grid units — half of them carry a
  "came from across the map" story; the occupied map band is 136 units wide.

## Scope

- In scope: one core detector + its aggregated insight, playback plumbing
  into the report pipeline (zero vendor calls), en/uk detector messages, the
  `report:candidates` playback join with a dead-map column **and the
  freeze-frame-rate line** (the SPEC-0021 leftover that was scheduled for
  this wave), the calibration probe kept as a committed sweep script.
- Out of scope: map-region naming and lane-state semantics (wave 10 —
  rotation attribution owns them), a laning-gank detector (same reason: the
  probe shows killer-approach alone cannot distinguish a rotation from a
  fountain walk-back without region semantics; the dark clause makes the
  claim honest regardless, see Behaviour), any per-player vision claim,
  linking a freeze-frame to the insight (future synergy), high-MMR
  calibration (the etalon cohort has no fresh captures yet).

## Behaviour (the contract)

### Trigger (falsifiable)

A death of the viewing player counts as a **dead-map death** when ALL hold:

1. `deathEvents` names the killer (`killerHeroId` present — never guessed).
2. **`t ≥ 60`** — the approach window lies entirely after the horn. Found
   on the golden set, not theorised: deaths at −0:06 and 0:05 both
   "qualified" without this rule, and before the horn both mechanism
   halves are trivially true for everyone (nobody has observers up in the
   pre-game brawl; every hero is crossing the map from spawn by design).
   Tied to the existing window constant, not a new calibrated number.
3. The victim's team had **no observer alive** at the death time: no
   teammate `wardEvents` entry with `kind: "observer"` and
   `time ≤ t < time + OBSERVER_LIFETIME_SECONDS` (360 — the SPEC-0025
   category-2 game constant, checked on patch 7.36).
4. The killer's **approach ≥ `DEAD_MAP_APPROACH_MIN = 30` grid units**:
   distance from the killer's last-known position at `t − 60` to the
   victim's position at `t` (last-known-position semantics, SPEC-0021).
   Category-3 threshold, measured (with clauses 2–3): fires in 16.5% of
   playback-covered matches (21/127), where 20 would fire in 23.6% and 40
   in 13.4%; 30 ≈ a quarter of the map's occupied width in one minute.

The insight is **one per report**, aggregating up to 3 dead-map deaths
(ascending by time), `kind: "coaching"`:

- **why**: «у момент смерті N:NN у твоєї команди не було жодного живого
  обсервера (останній згас о M:MM / за весь цей час не поставили жодного) —
  підхід [killer] не було звідки побачити»;
- **evidence** per death: time, killer hero, approach distance phrased as a
  map share («~N% мапи за останню хвилину», computed from 136), the
  dark-since timestamp;
- **action**: concrete and tied to the numbers — the ward window that was
  empty, not "ward more" (`BANNED_GENERIC_PHRASES` applies as everywhere).

### Severity

`minor` for one dead-map death, `major` for ≥2 (measured: 4.7% of
playback-covered matches, 6/127 — rare enough to be the "biggest fix" slot
honestly).

### Honesty rules

- The claim is about the **team's ward state** («команда була без
  обсерверів»), never about what the player saw («ти не бачив» is
  forbidden — per-player vision is not in the data; same rule as
  SPEC-0021).
- A fountain walk-back also satisfies clause 3 — and the claim stays true:
  the killer did cross an unwatched map. The insight never says «ротація»
  (that word waits for wave-10 region semantics), it says «прийшов
  здалеку/з іншої частини мапи». _[implemented as: SPEC-0029's retrofit
  (2026-08-01) replaced the example — the line now names `fromRegion`
  directly, e.g. «прийшов з міда»; «ротація» itself still never appears in
  dead-map's own copy.]_

### Silence (every gap is silence, never a guess)

- No `match_playback` row → detector silent (like SPEC-0021, the normal
  case for every non-corpus player today).
- Any teammate missing `wardEvents` → silent for the whole match
  (SPEC-0025's all-or-nothing rule: darkness is unknowable).
- Killer or victim without a position sample at the needed times → that
  death is not counted.
- No `deathEvents` / no killer on a death → not counted.

### Pipeline & availability

- `composeReport` gains optional `playback?: MatchPlayback`. Absent →
  detector silent, output byte-identical to today. **The eval harness passes
  no playback, so `pnpm eval` must stay green unchanged.**
- The API report path reads playback from `PlaybackStore.getPlayback`
  (already wired for SPEC-0021) — cache-only, zero vendor calls, absence is
  not an error.
- `report:candidates` joins `match_playback`, passes playback into
  `composeReport`, adds a dead-map column, and prints two new summary lines:
  the detector's fire rate over playback-covered reports, and
  `freeze-frames: N/P of playback-covered reports carry ≥1 frame` — a
  separate line, never merged into the coaching-rate (founder decision
  2026-07-30).

### Errors / failure modes

None user-visible beyond silence: the detector adds an insight or does not.
Store/db failures follow the existing report-path envelopes.

## Acceptance criteria (testable)

- [x] Core fixture tests: fire (dark + approach ≥30 + killer known), no-fire
      for each clause broken (observer alive; approach 29; killer unknown;
      teammate without wardEvents; missing positions), missing-playback
      silence.
- [x] Aggregation: 3 qualifying deaths → one insight listing 3, severity
      major; 1 death → minor.
- [x] Golden validation: over the 9 committed playback captures, the
      detector's fire/no-fire per case is pinned in a dota-client golden
      test (same pattern as SPEC-0021 — core stays node:fs-free).
      _[implemented as: exactly one capture fires — 8865035960, two
      late-game deaths in one dark stretch; the −0:06/0:05 golden cases
      motivated trigger clause 2 and are pinned as no-fire.]_
- [x] `composeReport` without `playback` is byte-identical to before;
      `pnpm eval` green with no case drift (PASS, 12/12 hard ok).
- [x] API integration test: report for a match with a seeded playback row
      carries the insight; the vendorless-client stub proves zero vendor
      calls on the playback path.
      _[implemented as: the match is served from the seeded cache and
      `fetchMatchRaw` is asserted uncalled; `DotaClient` has no playback
      method the report service could call at all — the type system carries
      half the proof.]_
- [x] `report:candidates` prints the dead-map fire rate and the
      freeze-frame-rate line; the coaching-rate delta is stated in the
      wave's Done entry. Measured 2026-07-31: coaching-rate 21.2% → 22.0%
      (350/1591); dead-map on 16.0% of 131 playback-covered reports;
      freeze-frames on 77.9% of them.
- [x] en/uk messages pass the bilingual gates; no banned generic phrases.
- [x] `pnpm lint && pnpm test` green.

## Fair-play check

Post-match only: built exclusively from playback captured after the match
ended (SPEC-0026) and the cached match. No live data, no overlay, no
in-match surface. Green.

## Data & dependencies

- Reads: `match_playback.raw` → `mapStratzPlayback`; cached match →
  `deathEvents` (killer heroId — verified 2026-07-13), `wardEvents`
  (encoding verified 2026-07-29).
- New code: `packages/core/src/analysis/deadMapDeath.ts` (+ detector
  registration + i18n messages), playback param through
  `composeReport`/report route, `report:candidates` join,
  `apps/api/src/scripts/deadMapProbe.ts` stays as the calibration sweep.
- No DB migration. No new dependencies.

## Non-goals / future

- Region names («з міда», «з джунглів») and the rotation word — wave 10.
  _[arrived: SPEC-0029 (2026-08-01) — the evidence line now names
  `fromRegion`, «ротація» lives in the new detector's copy only.]_
- A laning-gank detector without the dark clause — needs region semantics
  to beat the fountain-walk confound. _[arrived: SPEC-0029's rotation-death
  detector — its base clause is what beats the confound (measured: 10.3% of
  raw hits at travel≤60 were walk-backs/respawns).]_
- Attaching the SPEC-0021 freeze-frame of the same death to the insight.
- Bracket calibration against the high-MMR etalon — after a fresh
  `corpus:ingest --high-mmr` + capture.
- Expected floor impact is bounded by capture coverage: 127/1591 corpus
  reports have playback today, so the corpus-wide coaching-rate moves
  little; the honest number to watch is the fire rate over
  playback-covered reports (16.5% measured), which is what every NEW
  weekly-captured match gets. _[Reconciled 2026-08-02: coverage is now
  131/1591 and the re-measured fire rate is 16.0% (SPEC-0030's probe run);
  the ship-time figures above are kept as the record.]_
