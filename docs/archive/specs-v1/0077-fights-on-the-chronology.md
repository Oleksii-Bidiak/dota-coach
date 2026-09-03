> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: SPEC-0077 — Fights on the chronology: death clusters with the networth swing

- **Status:** shipped as a WORKING VERSION 2026-08-20 (approved via the
  session plan the same day — the founder's word deferred the vendor exit and
  took this as the next step). The eyeball verdict, verbatim: «нехай буде як
  робочий варіант, хоча зараз щось не так, поки не можу пояснити» — the
  acceptance is real and so is the reservation, so the rendering carries an
  OPEN line: when he names what is off, that naming re-opens this spec's
  rendering section (tracked in BACKLOG head row 8). Quiz block walked the
  same sitting (`docs/QUIZZES.md`).
- **Owner:** founder
- **Related:** SPEC-0075 (Phase-3 queue, the highest-value computation named at
  the wave close), SPEC-0073 (`composeRoomTeamLayer` — the one implementation
  both doors serve), ADR-0014 (threshold obligations), ADR-0020 (episodes stay
  the report's centre — this is a TEAM-layer view, not a new teaching source)

## Problem / why

The founder's live verdict on his first room (2026-08-18): «простий список
вбивств неінформативний». The competitor recon agreed on the mechanism worth
taking: deaths grouped into FIGHTS with the net gold swing — «що це був за
файт і що він коштував» — while our chronology today renders each death as an
isolated moment. The team layer already holds everything needed: the all-ten
deaths chronology (with vendor positions where the payload carries them) and
`radiantNetworthLeads`. Nothing new is fetched; this is composition over
banked data.

## Scope

- In scope: a pure clustering function in `packages/core`; `RoomTeamLayer`
  gains a `fights` view over its existing chronology; both existing homes
  render fights on the `ChronologyAxis` as interval moments (room + own match
  page). A calibration probe (operator CLI, 0 vendor calls) that prints the
  sensitivity table the thresholds must cite. One SPEC-0075-style one-field
  widening: core `DeathEvent` (and `RoomDeathEntry`) gain optional
  `positionX`/`positionY`, mapped from the fields `MATCH_FOR_REPORT_QUERY`
  already fetches and the cache already holds — the mapper drops them today;
  zero new vendor calls by construction.
- Out of scope: any new vendor field or fetch; per-fight coaching lessons
  (episode rules stay the teaching path, ADR-0020); fight detection inside
  the personal report's sections; OpenDota `teamfights[]` as referee (we are
  exiting that vendor, ADR-0023 — the referee is fixtures + the founder's own
  matches).

## Behaviour (the contract)

- A **fight** is a maximal chain of deaths where each next death is within
  `FIGHT_GAP_SECONDS` of the previous one, and — when BOTH deaths carry
  positions — within `FIGHT_RADIUS` grid units of the cluster's running
  centroid. A death without a position joins by time alone (the honest
  degradation; the payload's position coverage is printed by the probe).
  Chains of one death stay plain moments — a fight needs ≥2.
  _[implemented as: the radius check applies when the candidate carries a
  position AND the chain already has a positioned member (the centroid
  exists); a rejected death CLOSES the open chain and seeds the next — the
  literal maximal-chain reading, which also guarantees fights are contiguous
  runs of the sorted chronology, so `RoomFight` carries `[startIndex,
endIndex]` instead of duplicated entries. Position coverage measured
  100.0% (168,222/168,222), so the time-alone path is a rarity, not a
  mode.]_
- Both constants are ADR-0014 **category 3** and ship with the probe's
  numbers in their comment: the sensitivity table (fights/match and share of
  deaths grouped, at each candidate value) over the banked corpus, and the
  rejected neighbours. Pre-registered candidates: gap 15/20/30 s, radius
  20/30/40 grid units. No bar to «pass» — this is presentation, not a claim —
  but the chosen value must sit on a plateau, not a cliff, and the founder
  eyeballs the rendering on ≥3 of his own matches before ship.
- Each fight carries: `startSeconds`/`endSeconds` (first/last death), the
  deaths themselves (existing chronology rows), per-side death counts, and
  `networthSwing` — the radiant-signed change of `radiantNetworthLeads`
  between the minute bucket at fight start and the bucket after fight end,
  restated for the viewer's side the way the layer already mirrors. Minute
  buckets are coarser than a fight; the UI names the number «≈» and the
  provenance is the honest cost of durable data. Leads absent (~39% of cached
  matches) → the fight renders without a swing line, never with a guess.
  _[implemented as: the after-bucket is `floor(end/60)+1` clamped to the last
  measured minute; a fight whose clamped window cannot span forward (the
  final minute) gets NO swing. And the ~39% draft figure measured out
  differently: every one of the 1,979 death-bearing cached matches carries
  leads — the no-leads share belongs to the 1,191 cached payloads with no
  `deathEvents` at all, which produce no chronology and no fights either
  way.]_
- Rendering (both homes, one component): a fight is ONE interval moment on
  the axis — stacked clocks (start/end), title
  «N×N смертей · свінг ≈±X» (exact uk wording at the founder's review), the
  member deaths listed in `detail` (hero → killed-by, portraits as today).
  Tone encodes OUTCOME, not team (SPEC-0075 rule): `positive` when the swing
  favours the viewer's side beyond `SWING_NOISE_FLOOR` (category 3, same
  probe), `attention` when against, `neutral` between or when leads are
  absent. Deaths outside any fight render exactly as today.
  _[implemented as: one shared builder (`apps/web/src/components/
teamChronology.tsx`) serves both homes. The fights-only match-page strip
  was the first, conservative reading and was RETURNED as quiz Q2; the
  founder REPLAYED it at the 2026-08-20 walkthrough («переграємо — повна
  хронологія і там»), so both homes now render the identical
  `TeamChronology` block — full chronology, fights folded in, mirrored
  around the viewer's side. Counts read viewer-first when the viewer's side
  is known, radiant-first otherwise; with no viewer to sign for, the swing
  names the side the game's own way («свінг ≈+X (Radiant)») and the tone
  stays neutral. The team-layer door names the asker's side
  (`viewerIsRadiant`) — the layer itself stays viewer-neutral by
  construction. His Q3 answer flags the tone channel as ILLEGIBLE without a
  conclusion line («для глядача це просто різні кольори») — that repair is
  the UI/UX track's named item ⑤, and it absorbs the still-open choice of
  toning by swing vs by death counts (quiz Q1).]_
- Errors / failure modes: no deaths, no chronology → no fights (layer
  unchanged); `deathsCoverage: "partial" | "none"` propagates as today — a
  fights view over partial deaths says so via the existing coverage line.

## Acceptance criteria (testable)

- [x] Core: fixture tests for chain formation (gap join, radius reject,
      position-less join, singleton stays out), swing sign for both sides,
      absent-leads fight without swing. 100% of new core logic unit-tested.
      (`fights.test.ts` — 7 cases — plus the layer-level case in
      `roomTeamLayer.test.ts`.)
- [x] Probe: `pnpm probe:fights -- --sweep` prints the pre-registered
      sensitivity table over the banked corpus; the shipped constants'
      comments quote it (fire rate at chosen and rejected values).
- [x] Both homes render the same fights (one composer, two doors — pinned the
      SPEC-0073 way); room guest door needs no session, unchanged.
      (`roomRoutes.test.ts`: byte-identical fights through the guest door and
      the owner's team-layer door.)
- [x] Web: an interval fight moment shows stacked clocks, member deaths in
      detail, and tone by outcome; a match with zero fights renders the
      chronology exactly as before (pinned). (`RoomPage.test.tsx` +
      `MatchTeamHeader.test.tsx` for clocks, member deaths and the
      zero-fights pin; tone is asserted at the module level in
      `teamChronology.test.ts` — colour classes are not an accessible
      query.)
- [x] Floor delta ZERO by construction (no analysis touch) — held:
      `packages/core/src/analysis` untouched by the wave (domain/ only), so
      the standing re-measure rule does not trigger.

## Fair-play check

Post-match composition over already-banked finished-match data. No live
surface, no new data class. Green.

## Data & dependencies

- `RoomTeamLayer` chronology rows + `radiantNetworthLeads` (already in the
  payload); vendor death positions where present (`positionX/Y` — fetched and
  cached since SPEC-0022, dropped by the mapper today; the widening above
  surfaces them; coverage printed by the probe, never assumed).
- `DATA-VERDICTS`: no listed corpse touched; `radiantNetworthLeads` is the
  series SPEC-0073 already serves.

## Verification protocol

Presentation, not a teaching source — no lesson is emitted and no
counterfactual claimed, so the KB protocol does not apply. What IS
pre-registered: the sensitivity sweep above (candidates named before the
probe runs) and the plateau rule for choosing constants; the probe's table
lands in the spec at close.

**The sweep ran 2026-08-20** (`pnpm probe:fights -- --sweep`, 0 vendor
calls): 3,170 cached matches, 1,979 with death events (the rest carry no
`deathEvents` and can hold no chronology), leads on 100.0% of those, death
positions 168,222/168,222 (100.0%). The swing-noise-floor candidates
500/1000/2000 were pre-registered in the probe before its first run.

| gap | radius | fights/match | deaths grouped | swing measured |  >500 | >1000 | >2000 |
| --: | -----: | -----------: | -------------: | -------------: | ----: | ----: | ----: |
|  15 |     20 |        18.41 |          68.2% |         100.0% | 69.7% | 48.7% | 26.4% |
|  15 |     30 |        18.56 |          71.1% |         100.0% | 69.8% | 48.8% | 26.6% |
|  15 |     40 |        18.66 |          72.1% |         100.0% | 69.8% | 48.9% | 26.7% |
|  20 |     20 |        18.42 |          70.8% |         100.0% | 69.7% | 48.7% | 26.5% |
|  20 |     30 |        18.42 |          74.5% |         100.0% | 69.9% | 48.8% | 26.9% |
|  20 |     40 |        18.48 |          75.8% |         100.0% | 69.9% | 49.0% | 27.0% |
|  30 |     20 |        18.41 |          73.6% |         100.0% | 69.6% | 48.6% | 26.7% |
|  30 |     30 |        18.12 |          78.1% |         100.0% | 69.7% | 48.8% | 27.3% |
|  30 |     40 |        18.02 |          80.0% |         100.0% | 69.8% | 49.1% | 27.7% |

The whole grid is a PLATEAU — fights/match spans 18.02–18.66 and no cell
sits on a cliff — so the centre ships: **gap 20 s / radius 30** (74.5% of
deaths grouped; corners 68.2% and 80.0% quoted as the rejected
neighbours). **`SWING_NOISE_FLOOR` = 1000**: tones 48.8% of fights, where
500 would tone 69.9% (nearly everything — minute buckets carry ten
players' farm drift, so a floor that low colours drift, not fights) and
2000 only 26.9%.

## Non-goals / future

- Per-fight lessons (would be a new teaching source → its own spec with the
  full protocol).
- Sub-minute swing precision (needs per-second gold, a replay-parser stream —
  H1 of the audit roadmap).
- The remaining SPEC-0075 Phase-3 queue stays queued: source×target шкода
  cube, inflictor class table, focus streak, «що є в матчі» column, stepped
  loading.
