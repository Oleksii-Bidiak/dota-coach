> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Decision freeze-frames

- **Status:** implemented 2026-07-31 — **superseded by SPEC-0072 on
  2026-08-16** (ADR-0020 §8: the CSS freeze-frame maps were declared a design
  defect and REPLACED by the animated episode reconstruction, not patched).
  The whole layer is deleted: the core builder, the api route, the web
  section, the «frames» match view and the `report:candidates` line. What
  survives, moved: `lastKnownAt` + the measured `MAP_COORD_MIN/MAX` band
  (→ `packages/core/src/analysis/positions.ts` — they are the shared read
  semantics of every position consumer), the golden-capture pin (re-pointed
  at the reconstruction builder), the honesty rule («де вони були», never
  «ти мав бачити» — restated in SPEC-0072), and the timeline's killer
  pairing (now read from the report's own episodes).
  _Original status:_ (approved in-chat 2026-07-30, wave 8 of
  the tier-3 pivot): reveal-only format, ≤3 laning frames at t−5s,
  playback-only availability, 0 vendor calls
- **Owner:** Oleksii
- **Related:** ADR-0004 (findings are computed), ADR-0013 (playback bridge),
  SPEC-0026 (the `match_playback` rows this reads), SPEC-0027 (the types this
  consumes), SPEC-0016 (why NOT its quiz card — see Behaviour), SPEC-0019
  (rotation stems, later), `docs/SKILL-CATALOG.md` proposal 3,
  `.claude/rules/analysis-quality.md` (the floor counts frames separately)

## Problem / why

Only ~10% of reports can say _why_ a death happened. For the rest, the honest
format is not silence and not a guessed prescription — it is the player's own
match, frozen five seconds before their death, asking **«де були вороги?»**
and then showing the truth. The player supplies the judgment; the data
supplies the facts. This is the first user-visible tier-3 feature and the
thing that lets 🔴 catalog rows ship before a replay parser exists.

## Naming

Renamed from "decision quizzes" 2026-07-28: `docs/QUIZZES.md` already means
the implement-spec acceptance log.

## Scope

- In scope: a pure core builder (`buildDeathFreezeFrames`), a read path for
  stored playback, one authenticated GET endpoint (0 vendor calls), a
  schematic minimap component in `packages/ui`, a report-page section with a
  question → reveal interaction, uk/en strings, tests at every layer.
- Out of scope: any scoring or correctness verdict, vision simulation, frames
  for non-laning deaths, report-time playback capture (SPEC-0026 non-goal),
  the freeze-frame-rate line in `report:candidates` (lands with the wave-9
  playback join), persistence of reveal state, rotation stems (SPEC-0019
  integration is a later wave).

## Behaviour (the contract)

### The honesty rule that shapes the format

Playback positions are **omniscient ground truth** — they say where every
hero WAS, never what this player COULD SEE (vision is not in the data). So
the feature may never say "you should have seen X". The format is:
question first, enemies hidden → the player answers in their head → one
button reveals where the enemies actually were. **No scoring, ever** — there
is no machine-checkable right answer without vision data, and a fabricated
verdict is the trust-killer the analysis-quality rule exists to prevent.
This is also why SPEC-0016's `QuizQuestionCard` is NOT reused: correctness
(`correctChoiceId`, the verdict block) is load-bearing in its contract, and
a reveal has none. The new `FreezeFrameMap` is a first concrete component,
not a premature abstraction — the rule of three is about extracting shared
helpers, not about refusing a component its own existence.

### Which moments become frames

- The **viewing player's laning-phase deaths**: `deathTimes` entries with
  `timeSeconds ≤ LANING_END_SECONDS` (600, existing constant), ascending,
  **first 3 at most** — laning deaths are where §1 lessons already live and
  where a rotation approach is visible in a 5-second window.
- Frame moment: `FRAME_LEAD_SECONDS = 5` before the death. A format
  decision, not a calibrated threshold: 5 s shows the approach (a rotating
  enemy is mid-map), not the fight itself. No fire-rate obligation — the
  frame asserts nothing.
- Position at frame time = the player's **last sample at or before** that
  moment (last-known-position semantics — sample gaps mean "stood still",
  measured: median dt 1 s, gaps to 87 s across 141,295 samples). A frame is
  built only when **all ten players** have such a sample; otherwise that
  frame is skipped (honest silence, SPEC-0027's completeness rule).
- The killer (`deathEvents[].killerHeroId`, when present) is flagged on the
  frame so the reveal can highlight who actually took the kill. Absent ⇒ no
  highlight, never guessed.

### Core (`packages/core`)

`buildDeathFreezeFrames(playback: MatchPlayback, viewer: { steamAccountId },
deaths: { deathTimes, deathEvents? }): DeathFreezeFrame[]` — pure,
deterministic, fixture-tested. Types:

- `DeathFreezeFrame { deathTimeSeconds, frameTimeSeconds, victimHeroId,
killerHeroId?, positions: FramePosition[] }`
- `FramePosition { heroId, isRadiant, isSelf, x, y }` with `x`/`y`
  **normalized to 0..1** in Dota orientation (y grows northward; the SVG
  flips it). Normalization constants `MAP_COORD_MIN = 60`,
  `MAP_COORD_MAX = 196` are a measured vendor property (all 9 golden
  captures, 141,295 samples, 2026-07-30 — the occupied band of STRATZ's
  ~0..255 minimap grid), clamped so an outlier can never leave the map.

### API

`GET /api/players/:steamAccountId/matches/:matchId/freeze-frames` —
`requireSession` + `assertOwnAccount` (the focuses.ts route shape). **Zero
vendor calls by contract**: the match comes from the Postgres cache only
(`cache.getMatch`), playback from the new `PlaybackStore.getPlayback`
(store read method + `deps.playback` wiring + the 503 `NOT_CONFIGURED` stub
in the no-deps branch). Response envelope:

```
{ frames: DeathFreezeFrame[] & hero names, coverage: "ok" | "no-playback" |
  "no-match" | "no-deaths" }
```

- `no-playback` — no `match_playback` row (not captured / past window /
  never in corpus). The normal case for every non-corpus player today; the
  UI shows nothing.
- `no-match` — match not in the cache (no report was ever built): frames
  are a report companion, they never trigger a fetch.
- `no-deaths` — playback exists, but no laning deaths (or no `deathTimes`),
  **or** every laning death's frame was skipped because some player lacked
  a position sample at frame time — the honest-silence path collapses into
  the same coverage value, since both mean "nothing to show".
- Positions are enriched with `heroName` (core `heroNames`) server-side so
  the web stays thin.
- A `coverage:"ok"` response records a `freeze_frames_viewed` event
  (`{ matchId, frames }`) — the SPEC-0008 vocabulary grows by one entry so
  `beta:stats` can answer whether the format reaches a player at all.

### Web (`apps/web` + `packages/ui`)

- New `FreezeFrameMap` in `packages/ui`: presentational SVG — schematic
  minimap (square, river diagonal, no Valve assets), dots for
  allies/self/enemies with meaning-named tones, self visually distinct,
  killer highlighted when revealed. All strings and positions are props; no
  fetch, no window/document; accessible: the map carries an `aria-label`,
  every dot a title/label, the reveal state is announced.

  _[amended 2026-08-04, BACKLOG «Freeze-frame map fidelity»: the schematic
  square was an MVP thin slice and read as one («я думав, буде реальна
  карта»). The map now also draws the **seven regions of `regions.ts`** —
  `regionPolygons()` in core returns them normalized in the same space as the
  dots, and `FreezeFrameMap` takes an optional `regions` prop. Still no Valve
  assets: the silhouette is OUR calibrated geometry, so the map shows exactly
  the vocabulary the detectors reason in. The shapes are decorative and
  `aria-hidden` — the accessible contract above is unchanged. `packages/ui`
  gains no dependency on `packages/core`; the geometry arrives as data.
  Region LABELS are deliberately not drawn: their names
  (`i18n/detectors.ts`) are viewer-relative and would need the viewer's side
  threaded into a presentational component.]_

- Report page gains a section (own `aria-label` region) under the report,
  rendered ~~**only when** the query returns `coverage: "ok"` and ≥1 frame~~.
  Per frame: header «M:SS — за N секунд до твоєї смерті», the map with
  enemies hidden, question «Де в цей момент були вороги?», a Button
  («Показати») → enemies + killer appear; reveal is local state, one-way.

  _[amended 2026-08-04: `coverage: "no-deaths"` now renders the section with
  a single `role="status"` note instead of nothing. That player HAS capture
  and has seen frames on other matches, so silence reads as a broken section
  rather than as an absence. Every OTHER non-`ok` coverage keeps the original
  silence. The note is **disjunctive by contract** — «або смертей на лінії не
  було, або на той момент бракує позицій» — because `no-deaths` collapses two
  causes (see §API), and a note that picked one would assert something the
  payload does not say. Splitting the coverage value so the note could be
  specific is a real improvement and is listed under Non-goals.]_

- TanStack Query via the `authedRequest`/`fetchProgress` pattern; loading /
  error / success all exercised in tests through `renderWithProviders`,
  accessible queries only.
- uk/en chrome strings in `i18n.tsx`; every number in user-facing text
  (timestamps) comes from the API payload, not the dictionary.

### Errors / failure modes

Auth: 401 without a session, 403 for another account (existing guards).
Invalid params → 400 envelope via `parseOr400`. Store/db failure → standard
500 envelope, never a vendor leak. Absent data is **not an error** — it is
`coverage` + empty frames and ~~a silent UI~~.

_[amended 2026-08-04: silent for `no-playback` / `no-match`, one `role="status"`
note for `no-deaths`. The API side of this paragraph is unchanged — absent data
is still not an error and still costs zero vendor calls; only the UI's response
to one coverage value moved. See §Web for why that value is the exception.]_

## Acceptance criteria (testable)

- [x] Core: over the golden fixture 8890274107 (Ogre pos5 — laning deaths at
      known times), `buildDeathFreezeFrames` returns ≤3 frames, each with
      exactly 10 positions, all coordinates in [0,1], frame time = death − 5,
      ascending by death time.
      _[implemented as: the golden acceptance test lives in
      `packages/dota-client/src/stratz/freezeFrames.golden.test.ts`, not in
      core — reading the committed fixture needs `node:fs`, which core is
      not allowed to import; the builder under test is still the core one.]_
- [x] Core: a player with no sample at/before frame time ⇒ that frame is
      skipped entirely; frames with data still return.
- [x] Core: `killerHeroId` present only when `deathEvents` carries an
      attacker for that death; never guessed.
- [x] API: 200 with `coverage:"no-playback"` and `frames: []` when no row —
      and the dota-client stub proves **no vendor call** was attempted.
- [x] API: 200 `coverage:"no-match"` when playback exists but the match is
      not cached; `coverage:"ok"` + frames on the happy path (integration
      test seeds the memory stores).
- [x] API: 401 without a token; 403 with another account's token.
- [x] Web: with a mocked api returning 2 frames, the section renders by its
      accessible name; enemies are absent from the map before the reveal
      (not merely hidden — not in the DOM), appear after pressing the
      button; the killer's marker is distinguishable by accessible label.
- [x] Web: `coverage:"no-playback"` renders NO section at all; loading and
      error states exercised (both render nothing — deliberate silence for
      a report companion, pinned in the tests).
- [x] ui: `FreezeFrameMap` renders 10 labelled dots from normalized
      positions; y-axis flip verified (a y=1 position renders at the top).
- [x] `pnpm lint && pnpm test` green; `pnpm eval` untouched (no report
      pipeline change — the report row and narrative are untouched by
      contract).

## Fair-play check

Post-match only, built exclusively from playback captured after the match
ended (SPEC-0026), served to the account that played it. No live data, no
overlay, no in-match surface of any kind. Green.

## Data & dependencies

- Reads: `match_playback.raw` → `mapStratzPlayback` (SPEC-0027);
  `matches` cache → `mapStratzMatch` (death times/events, hero ids).
- New code: `packages/core/src/analysis/freezeFrames.ts` + domain type;
  `PlaybackStore.getPlayback` + postgres impl; `apps/api/src/routes/
freezeFrames.ts` + service; `packages/ui/src/FreezeFrameMap.tsx`;
  web section + api client fn + i18n strings.
- No DB migration (reads existing tables). No new dependencies.

## Non-goals / future

- Scoring, streaks, or any "correct" verdict — requires vision data we do
  not have; revisit only with a replay parser (Phase 4+ of the catalog).
- Mid/late-game deaths, teamfight frames, rotation stems (SPEC-0019) as
  frame captions — later waves, on top of this contract.
- Frames for players outside the captured corpus — arrives with report-time
  capture, deliberately deferred (ADR-0013 clause 2 trigger).
- The freeze-frame-rate line beside the coaching-rate — wave 9, with the
  `report:candidates` playback join.
- Splitting `no-deaths` into "no laning deaths" vs "a frame was skipped for a
  missing position" (added 2026-08-04). It would let the UI note name the
  actual cause instead of disjoining both, but it is an API contract change
  across the route, its tests and this spec — out of scope for a web-only
  wave. Until then the disjunction is the honest wording, not a placeholder.
  _[2026-08-10, founder at the walkthrough: «фраза „АБО бракує позицій“
  заплутує» — the deferral now has a requester and a sharper argument than
  «it would be nicer». The disjunction is honest but it buys that honesty
  with COPY where the type could buy it: the service already knows which
  branch fired (`freezeFrameService.ts:59` empty `deathTimes` vs `:68` no
  frames built, plus the builder's own three exits), and collapsing them is
  our choice, not a limit of the data. Deferred still — but as a known debt
  with a named cost (a confusing line for every player who simply did not die
  in lane), not as a nicety.]_
- Region LABELS on the map (added 2026-08-04). The names live in
  `i18n/detectors.ts` and are viewer-relative («свій ліс»), so drawing them
  means threading the viewer's side into a presentational component. Revisit
  when the format has earned it.
- A real-map underlay. Needs a Valve asset licensing check for commercial use
  before any code; the stylized `regions.ts` route was chosen precisely to
  avoid that gate, and it stays available rather than rejected.
