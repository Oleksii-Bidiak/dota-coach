# Spec: SPEC-0077 — Fights on the chronology: death clusters with the networth swing

- **Status:** draft (awaiting founder approval)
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
- Rendering (both homes, one component): a fight is ONE interval moment on
  the axis — stacked clocks (start/end), title
  «N×N смертей · свінг ≈±X» (exact uk wording at the founder's review), the
  member deaths listed in `detail` (hero → killed-by, portraits as today).
  Tone encodes OUTCOME, not team (SPEC-0075 rule): `positive` when the swing
  favours the viewer's side beyond `SWING_NOISE_FLOOR` (category 3, same
  probe), `attention` when against, `neutral` between or when leads are
  absent. Deaths outside any fight render exactly as today.
- Errors / failure modes: no deaths, no chronology → no fights (layer
  unchanged); `deathsCoverage: "partial" | "none"` propagates as today — a
  fights view over partial deaths says so via the existing coverage line.

## Acceptance criteria (testable)

- [ ] Core: fixture tests for chain formation (gap join, radius reject,
      position-less join, singleton stays out), swing sign for both sides,
      absent-leads fight without swing. 100% of new core logic unit-tested.
- [ ] Probe: `pnpm probe:fights -- --sweep` prints the pre-registered
      sensitivity table over the banked corpus; the shipped constants'
      comments quote it (fire rate at chosen and rejected values).
- [ ] Both homes render the same fights (one composer, two doors — pinned the
      SPEC-0073 way); room guest door needs no session, unchanged.
- [ ] Web: an interval fight moment shows stacked clocks, member deaths in
      detail, and tone by outcome; a match with zero fights renders the
      chronology exactly as before (pinned).
- [ ] Floor delta ZERO by construction (no analysis touch) — measured anyway
      at close per the standing rule if `packages/core/src/analysis` is
      touched (it must not be).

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

## Non-goals / future

- Per-fight lessons (would be a new teaching source → its own spec with the
  full protocol).
- Sub-minute swing precision (needs per-second gold, a replay-parser stream —
  H1 of the audit roadmap).
- The remaining SPEC-0075 Phase-3 queue stays queued: source×target шкода
  cube, inflictor class table, focus streak, «що є в матчі» column, stepped
  loading.
