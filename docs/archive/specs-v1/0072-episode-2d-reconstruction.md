> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0072 — Episode 2D reconstruction (the animated map replaces the freeze-frames)

- **Status:** implemented 2026-08-16 (approved the same day; core `f5d3ca7`,
  api `99f916b`, web/ui `9c4cc56`, removal wave `1f74993`). Deviations
  recorded inline as _[implemented as: …]_
- **Owner:** founder (format decisions) + session (implementation)
- **Related:** ADR-0020 decision 8 (the contract seed: «animated 2D map
  reconstruction of an episode (scrubber, clickable timestamped marks) built
  from banked positions… The CSS freeze-frame maps are declared a design
  defect and are replaced by this layer, not patched»), SPEC-0068 (episode
  facts — the anchors), SPEC-0070 (the episodes region this renders inside),
  SPEC-0021 (freeze-frames — SUPERSEDED by this spec), SPEC-0026/0037 (the
  two position sources), `.claude/rules/fair-play.md` (post-match Green),
  `.claude/rules/frontend.md` (tokens, accessibility)

## Problem / why

The episodes region (SPEC-0070) answers «що робити» in words and numbers,
but the moment itself — where everyone WAS, how the enemies converged, what
the player walked into — is exactly what a player cannot reconstruct from a
sentence. The CSS freeze-frames tried to show it as three static laning
snapshots and the founder's verdict was «я б цим не користувався» — a
static frame 5 s early shows neither the approach nor the collapse. The
banked position streams (~1 sample / 1.5 s, all ten heroes, both sources on
one grid) already contain the approach; this spec plays them back.

Retention principle (STRATEGY header п.5, 2026-08-16) applies directly:
this is the UI form of immediate «що робити» value — the episode verdict
with the trajectory that explains it.

## Founder decisions (2026-08-16, in-session)

| Question       | Decision                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------ |
| Window         | **30 s before the death + 5 s after** — the approach is the point; a format decision, the FRAME_LEAD_SECONDS class |
| Map background | **Schematic, theme tokens only** (river diagonal, bases, landmarks) — no Valve art; design polish later on canvas  |
| Freeze-frames  | **Deleted in this same wave** — «replaced, not patched» (ADR-0020 §8); SPEC-0021 marked superseded                 |

## Scope

- **In:** the reconstruction view type + builder in core (window, per-hero
  tracks, marks); one session-scoped GET endpoint serving every episode's
  reconstruction for a match _[superseded in part by SPEC-0073 (2026-08-18),
  the same way SPEC-0046's damage route was: a match ROOM serves the SAME
  per-owner reconstruction to token-bearing guests with no session, but only
  for a player whose report is ATTACHED — the opt-in covers the report and
  its episodes as one act. The player route keeps its session scope]_; the
  web component (SVG map, scrubber,
  play/pause, clickable marks) inside the SPEC-0070 episode cards; the
  shared position helpers move to `analysis/positions.ts`; full removal of
  the freeze-frames layer (core builder, api route+service, web section,
  client functions, i18n, the `report:candidates` line); the SPEC-0021
  golden capture test re-pointed at the reconstruction builder.
- **Out:** any new banked data or migration (read-only over
  `match_playback` / `match_replay_derived` / the match cache); vision/fog
  rendering of any kind (positions are omniscient truth — the SPEC-0021
  honesty rule carries over: we may ask «де вони були», never «ти мав
  бачити»); non-death episodes (the class widens with SPEC-0068's);
  camera/zoom; export to video; the design-canvas polish pass.

## Behaviour (the contract)

### A. The reconstruction (core, `packages/core/src/analysis/episodeReconstruction.ts`)

For ONE episode (a death at `timeSeconds`), the window is
`[timeSeconds − RECONSTRUCTION_LEAD_SECONDS, timeSeconds + RECONSTRUCTION_TAIL_SECONDS]`
with `RECONSTRUCTION_LEAD_SECONDS = 30`, `RECONSTRUCTION_TAIL_SECONDS = 5` —
format decisions (founder 2026-08-16), the SPEC-0021 `FRAME_LEAD_SECONDS`
category: the view asserts nothing, so they carry no fire-rate obligation.
The window clamps at the match start; a pre-horn death renders whatever
exists.

**Tracks.** One per player WITH a position stream: `{ heroId, isRadiant,
isSelf, samples: [{ timeSeconds, x, y }] }`, coordinates normalized 0..1 on
the measured STRATZ band (`MAP_COORD_MIN/MAX` — moved, unchanged), Dota
orientation (y north; the renderer flips). The first sample is the
`lastKnownAt(windowStart)` position so every dot exists from the first
frame; samples beyond the window are excluded. **A player with no stream
yields NO track and their heroId lands in `missingHeroIds`** — the UI must
state the absence («позицій немає: …»), because a map that silently renders
7 of 10 heroes claims the other three were absent, which is the
overstatement the presence factor exists to refuse (SPEC-0068).

**Marks** — the clickable timestamped events of ADR-0020 §8, v1 set:
`death` (always) and `burst-start` (when the episode carries the damage
factor — SPEC-0066 §B.2's measured burst). Each mark carries
`timeSeconds` + `clockSeconds`; labels render client-side from core i18n.
The mark vocabulary is a closed union; widening it is a spec change.

**Dot lifetime.** A dot holds its last-known position (the measured
semantics: gaps mean the hero stood still) and FADES once its track has no
further sample within `SAMPLE_HOLD_SECONDS = 4` (≈ 2.5 median gaps) —
communicating «семплів більше немає», claiming nothing about why. The
victim is the exception the data answers: at `timeSeconds` the victim's dot
becomes an explicit death marker.

The builder is pure: `(playback-shaped positions, episode anchors) →
EpisodeReconstruction[]`, one per episode, keyed by `clockSeconds` — the
join key the report's episode cards already carry (SPEC-0070).

### B. Serving (`GET /api/players/:steamAccountId/matches/:matchId/reconstruction`)

- Session-scoped (`assertOwnAccount`), zod params, the uniform envelope.
- **Zero vendor calls by contract.** Reads the match cache and the two
  position sources exactly as `composeReport` already assembles them — one
  assembly, shared, per the connectedness lesson (SPEC-0039/0043): the
  episodes it reconstructs are computed by the SAME `episodesForMatch` call
  the report used, so a card and its reconstruction can never disagree
  about which deaths exist.
- Response: `{ coverage: "ok" | "no-positions" | "no-match", episodes:
EpisodeReconstruction[] }` — the freeze-frames coverage pattern, absence
  is an answer, never an error. All of the viewer's episodes are served in
  one response (~10 tracks × ~24 samples × ≤N deaths — small); the client
  joins them to cards by `clockSeconds`.
- A `reconstruction_viewed` event is recorded on `coverage: "ok"` — the
  funnel slot `freeze_frames_viewed` occupied, continued under the new
  name (old events stay in the append-only log untouched).

_[implemented as, three notes on §B: the rare «positions exist but NO death
anchor anywhere» also answers `no-positions` — the closed coverage union
names the dominant cause, the comment in `reconstructionService.ts` names
the fold; `coverage: "ok"` with an empty list (the player never died) DOES
record the view — the contract is «on ok, and only then», not «only when
episodes exist»; and the composeReport-parity criterion is honored
STRUCTURALLY (one `episodesForMatch` function serves both callers) with the
route test asserting the set against the fixture's own deaths — a literal
two-call diff was not written, and a second honest caveat came out of
review Q1's hole: a STORED report's episodes are frozen at generation time
while the reconstruction recomputes from the current bank, so «cannot
disagree» is exact for a fresh report and a re-computable claim for a
stored one (an unmatched card degrades to «Відтворення недоступне», never
to a wrong map).]_

### C. Web (inside the SPEC-0070 episodes region)

- Each episode card gains «відтворити епізод» — the reconstruction is
  collapsed by default and fetched once per match on first expand (four
  maps animating unprompted is noise, and TanStack Query dedupes the
  fetch).
- **The map**: SVG, square, schematic background drawn ENTIRELY from theme
  tokens — the river diagonal, the two base corners, hairline
  lane/landmark hints. No Valve art, no raster. Dots: ally tone vs enemy
  tone from the palette (a caller never picks hex — `packages/ui` maps
  meaning to colour), the viewer's dot visually distinct, each dot
  carrying its hero name as the accessible title. The death marker and the
  mark pins are part of the same SVG.
- **The scrubber**: an `<input type="range">` over the window (keyboard
  operable, labelled with the current match clock via `formatMatchClock`),
  a play/pause `Button` (rAF-driven, linear interpolation between samples
  — presentation smoothing of a ~1.5 s cadence, claims nothing finer), and
  the marks as buttons that jump the scrubber to their time. Animation
  state is local; no global store.
- `missingHeroIds` renders as a visible line, not a tooltip.
- The component lives in `apps/web` (it drives `window.requestAnimationFrame`
  — web-only per core-portability; the MATH lives in core).

_[implemented as, two notes on §C: playback runs at 1× — real time — as the
conservative default; a coach mostly scrubs, and speed controls wait for
someone to want them. And the map component is `ReconstructionMap` in
`packages/ui`, a GENERALIZATION of the design-system `FreezeFrameMap` it
replaces (same halves/river/regions/tones, plus the two states a moving view
needs: `faded` and `dead`) — reuse was practically mandated, because colour
lives in `packages/ui` and a web component may not pick fills. The
`toSvgPoint` flip and `MapRegionShape` moved with it; the queued
design-canvas decision about `FreezeFrameMap`'s divergence is closed as
moot.]_

### D. The freeze-frames removal (SPEC-0021 superseded)

Deleted in this wave: `FreezeFramesSection` + tests (web),
`fetchFreezeFrames` + its response types (web `api.ts`), the
`/freeze-frames` route + `freezeFrameService` + tests (api), the
`buildDeathFreezeFrames` builder + frame types + tests (core), the
freeze-frames i18n strings in both trees, and the `freeze-frames:` line in
`report:candidates`. Kept and MOVED to
`packages/core/src/analysis/positions.ts`: `lastKnownAt`,
`MAP_COORD_MIN/MAX` and the normalization — they are the shared read
semantics of every tier-3 position consumer (`deadMapDeath`,
`laneCreepDuel`, the api extraction helpers), and consumers re-point in the
same commit. The `dota-client` golden-capture test re-points at the
reconstruction builder so the coordinate-band pin over real captures
survives the deletion. SPEC-0021's status line gains «superseded by
SPEC-0072»; the design-track BACKLOG row about `FreezeFrameMap` is closed
as moot (the component's subject no longer exists).

_[implemented as, three finds the removal surfaced:_

1. _«Хронологія» (SPEC-0061) was a hidden CONSUMER — it fetched the frames
   to pair a death second with a killer. The pairing moved to the report's
   OWN episodes (`ReportEpisode.killer` at the same clock): one fetch
   fewer, the same DEATH_INSIGHT_IDS honesty guard, and the pairing now
   reaches parse-covered matches the playback-only source never did.
   SPEC-0061 carries the inline amendment._
2. _The «frames» MATCH VIEW died with the section — `MATCH_VIEW_IDS` is
   three entries again, and an old `#/match/<id>/frames` bookmark resolves
   to the report through the existing unknown-view rule._
3. _`packages/dota-client` had NO `testTimeout` config, and the golden
   reconstruction test (honest runtime ~5 s over a real multi-MB capture)
   flaked under turbo's parallel packages exactly the way the closed
   SPEC-0070 filler predicted — the same 30 s sizing now covers this
   package too.]_

### Errors / edge cases

- No session → 401; other account → 403; unknown match for this account →
  `coverage: "no-match"`, 200.
- Match with neither playback nor parse → `"no-positions"`; the episode
  cards render exactly as SPEC-0070 does today (no reconstruction offer).
- Episodes computable but a hero without a stream → tracks for the rest +
  `missingHeroIds` (stated on screen).
- A death in the first 30 s → the window clamps to the match start.
- The player never died → the report's episodes array is empty (SPEC-0070)
  and there is nothing to reconstruct — the endpoint returns
  `coverage: "ok"` with an empty list.
- Scrubber precision: displayed positions move only between banked samples
  (interpolated); no timestamp finer than the window bounds is ever shown
  as a claim.

## Acceptance criteria (testable)

- [x] The builder emits one reconstruction per episode, keyed by
      `clockSeconds`, window `[t−30, t+5]` clamped at 0.
- [x] Every track's first sample sits at the window start via `lastKnownAt`;
      samples outside the window never appear.
- [x] A player without a position stream produces no track and appears in
      `missingHeroIds`; ten streams → ten tracks and an empty list.
- [x] Marks: `death` always; `burst-start` present iff the episode carries
      the damage factor; both carry consistent `timeSeconds`/`clockSeconds`.
- [x] Coordinates are normalized on the measured band and clamped 0..1 —
      the golden-capture test passes re-pointed at the builder.
- [x] The endpoint: 401/403 auth; `"no-match"` / `"no-positions"` /
      `"ok"`+empty answered as data; zero vendor calls (throwing-mock
      test); the served episode set matches `composeReport`'s for the same
      match (shared assembly, asserted through the route).
- [x] `reconstruction_viewed` recorded on ok — and only then.
- [x] Web: the reconstruction is collapsed by default and fetched on first
      expand; the scrubber is keyboard-operable and announces the match
      clock; clicking a mark moves the scrubber to its time; play/pause
      works (rAF mocked in the test); `missingHeroIds` renders visibly.
- [x] No literal palette classes; dots take meaning-tones; both locales
      render; accessible queries only in tests.
- [x] The freeze-frames layer is GONE: no route, no section, no builder, no
      i18n keys, no `report:candidates` line — and `lastKnownAt`'s three
      existing consumers compile and stay green from
      `analysis/positions.ts`.
- [x] SPEC-0021 status marked superseded by this spec in the same commit.
- [x] No migration; both GDPR manifests untouched.

## Fair-play check

Green. Post-match playback of banked positions from finished matches —
data any player can obtain from the replay itself (the founder's test,
fair-play.md 2026-08-11). No live surface, no GSI consumer, no game
process, no fog/vision inference of any kind: positions are shown as
omniscient replay truth, and the product still never says «ти мав бачити».
Zero vendor calls.

## Data & dependencies

- Reads: `match_playback` / `match_replay_derived` (PositionSample, one
  grid — a consumer cannot tell the source apart), the cached match row for
  roster/teams, `match`-anchored episodes via `episodesForMatch` (the
  SPEC-0070 assembly). No field this spec touches is a DATA-VERDICTS
  corpse; `MAP_COORD_MIN/MAX` (measured 2026-07-30 over 141,295 samples)
  is reused unchanged.
- New in core: `analysis/positions.ts` (moved helpers),
  `analysis/episodeReconstruction.ts` (+ i18n for mark labels/clock lines
  where numbers are carried).
- New in api: the reconstruction route + service + tests.
- New in web: the component + api client function + chrome i18n.
- Deleted: the SPEC-0021 surface (listed in §D).
- DB: nothing.

## Verification protocol

N/A — no new insight source, detector, or data-derived claim: the layer
renders banked positions the episodes were already computed from, and its
two constants are format decisions of the documented SPEC-0021 class
(named, founder-decided, no fire-rate obligation). The honesty obligations
it does carry (absence stated, no vision claims, no sub-sample precision)
are acceptance criteria above, each pinned by a test.

## Non-goals / future

- The design-canvas polish pass on the schematic map (queued to the design
  track; the founder's eye owns the visual language).
- Non-death episode classes; multiple simultaneous playback; camera paths.
- Ward/vision overlays of any kind — a separate fair-play conversation if
  ever proposed, and post-match-only by construction if so.
- Real game video — declined permanently in ADR-0020.
