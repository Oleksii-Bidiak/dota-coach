# Spec: The UI wave — the design language lands

- **Status:** approved (founder, 2026-08-18, live: «затверджую» on the
  five decisions + the three-phase plan; terminology correction recorded —
  see §Glossary)
- **Owner:** founder + session 2026-08-18
- **Related:** Design project `2bda625e` (canonical `.dc.html` screens —
  `Match`, `Entry and Matches`, `Progress and Focus`, `Subscription`,
  archive `study-Report-Directions` §1c and `sketch-Overview`), SPEC-0059
  (token layer), SPEC-0060 (surfaces), SPEC-0061 (match views), SPEC-0062
  (transcribed components), SPEC-0071 (progress surface v2), SPEC-0072
  (reconstruction), SPEC-0073 (room — the team chronology's second home),
  PRODUCT.md §P2 (founder direction 2026-08-18: командний розбір усіх
  десятьох у кожному розборі), `docs/WORKFLOW.md` §«Claude Design →
  packages/ui», BACKLOG head row 8 (the founder's dictated defect list).

## Problem / why

The founder opened his first room (2026-08-18) and dictated the defect
list live: the app carries the canonical screens' SKELETONS but not their
DESIGN LANGUAGE — the chronology view exists without the axis system that
makes it readable; three surfaces never took their canonical layouts; the
room's team chronology shipped as a plain «time — victim — killer» list he
called uninformative; and the competitor survey he ordered confirms the
patterns that make such lists informative are well-known and post-match
(fair-play Green). His words: «після такого і виникають питання, чому
робота над додатком ведеться, а прогрес стоїть на місці».

The frame (founder direction, 2026-08-18, PRODUCT §P2): the team розбір
analyses ALL TEN players and belongs in EVERY match view — the room is the
showcase of the service to guests.

## Glossary (founder correction, 2026-08-18)

User-facing text writes **«шкода»**, never «урон». The canonical mockups
predate this and still say «урон» (`Розгортка урону по тобі`, `Тип
урону`); the mockup dictates FORM, the app's glossary dictates WORDS. The
codebase is already clean — this rule keeps ports from re-importing the
word from the mockups.

## The five decisions (approved live, 2026-08-18)

1. **Signed-out states**: the mockups draw a Steam-ID `Input`, but ID
   minting was removed by SPEC-0014. Port the TONE and HIERARCHY of those
   states; the control is «Увійти через Steam» (`STEAM_LOGIN_URL`).
2. **Features the mockups dropped stay**: the match date, the SPEC-0018
   story textarea, and `AccountPanel`/`PrivacyNote` survive every port,
   restyled into the design language — a port must never lose a shipped
   feature.
3. **Progress**: the mockup is NARROWER than the implementation. The
   mockup becomes the TOP of the surface (focus hero + history); the
   shipped blocks (focus catalog, metrics table, period section, feedback)
   stay below it, restyled — nothing is thrown away.
4. **Timeline gaps are DRAWN** (unlabelled hairline stubs), superseding the
   one-sentence gap note — the canon wins over the earlier code decision.
5. **Шкода overview**: port the canonical «Розгортка» ракурс (hero rows →
   source rows) now; the richer sketch (the source×target «по кому» cube)
   waits for its own Phase-3 analysis spec.

## Scope

- **In scope (three phases):**
  - **Phase 1 — pure PORT, zero data changes.** (a) The chronology AXIS as
    a shared `packages/ui` component: 1px rail, square tone markers (7px
    supporting / 9px headline), tone-coloured clock gutter, two-level
    typography (serif headline moments vs grotesk supporting), interval
    moments (two clocks, two dots on one rail segment), drawn gap stubs,
    selected-row state, >30 s gap dividers, and TEAM-MIRRORED geometry for
    team chronologies (our side left, enemy right — the competitor
    lesson). Mounted in TWO places: the match «Хронологія» view and the
    room's team chronology (replacing the plain list, with hero
    portraits). (b) «Вхід і матчі»: canonical header block (kicker + verdict
    H1 + Steam-window paragraph), two StatCells (Steam ID, matches in
    window), rows become real links (`<a href={matchHref(...)}>`), Shell
    `context` line. (c) «Прогрес і фокус»: the focus HERO block
    (kicker + `verdict-xl` goal on tinted bg) + Shell `context`/`chips`.
  - **Phase 2 — one-field API/type widenings.** `role` + `bracket` on
    `MatchSummary` (off the cached row); `isRadiant` + `isSelf` on the
    шкода view's hero rows; the match page header composed from the SAME
    `composeRoomTeamLayer` the room uses (the «у всіх розборах» direction
    made real: one team layer, two homes); the chronology pivot's
    three-way comparison (ти / опонент по лінії / брекет) — the lane
    opponent already exists at `measuredFacts.laneCs`, it needs a
    deliberate, NARROW outward path (one number, not the measuredFacts
    door reopened); `insightId` widened onto `FocusProgress.focus`;
    per-row Ціль/Результат in the metrics table derived client-side from
    `focusActive`.
  - **Phase 3 — honest computations, EACH BEHIND ITS OWN SPEC** (this spec
    only names them; none ships under it): fight clustering + per-fight
    gold swing; the source×target шкода cube; the inflictor→class table
    (РУКА/СКІЛИ/ЮНІТИ/ПРЕДМЕТИ); the focus streak + last-fact cells; the
    «Що є в матчі» availability column; the stepped loading protocol.
- **Out of scope:** everything Phase 3 (named above, deferred to per-item
  specs with their §Verification protocols); the coach thread («Спитати
  коуча "чому"» stays a `proposal` chip); the «Ефекти» view (SPEC-0045
  modifier stream — future, as SPEC-0073 already records); any change to
  what the analysis engine SAYS (this wave restyles presentation; the one
  wording change — the `laning.deaths` retitle — already shipped
  separately as `db9e67e`).

## Behaviour (the contract)

### The axis component (`packages/ui`)

- Input: an ordered list of MOMENTS — `{ clockSeconds, endClockSeconds?,
tone: positive|negative|attention|neutral, level: headline|supporting,
title, detail?, side?: ours|theirs|neutral }` — plus optional GAP
  markers. Presentational only (core-portability: no fetching, no state
  beyond selection).
- A headline moment renders serif with the 9px marker; a supporting one
  grotesk with 7px. The clock gutter's COLOUR is the tone's ink; the rail
  segment's colour is the tone's line. An interval moment renders two
  stacked clocks and two dots on one rail segment.
- A >30 s silence between adjacent moments renders the drawn gap stub
  (aria-hidden hairline, no label) — decision 4.
- With team-mirroring on, `side: ours` aligns left / `theirs` right;
  colour still means SEVERITY, never team (the design system's rule) —
  the team is carried by geometry and the 3px side mark only.
- Selection: exactly the four canonical property changes (row bg → raised,
  clock → tone ink, rail → hairline-hi, title → text-hi); every row
  keyboard-reachable, `aria-selected` carried by the row.

### The match «Хронологія» view

- Same moments as today (`momentsOf` — the report's insights laid out in
  time), rendered through the axis; `severity: major` maps to `headline`.
- The 10:00 pivot renders the three-cell comparison strip (ТИ / ОПОНЕНТ /
  БРЕКЕТ) when the lane-opponent number is present; absent ⇒ the strip
  renders two cells, honestly — never a fabricated third.
- The detail panel keeps its SPEC-0072 behaviour (kind-split: death vs
  stat) — restyled, not rethought.

### The room team chronology

- The same axis component over the all-ten `deaths` of the team layer:
  team-mirrored (creator's side = «ours»), hero portraits + names in the
  row, killer named when the vendor named one, gap dividers, the
  `deathsCoverage` sentence unchanged. The plain list is deleted.

### «Вхід і матчі»

- Canonical header + StatCells; every match row is a link (middle-click
  works); date, story textarea, AccountPanel, PrivacyNote all stay
  (decision 2); the signed-out state carries the canonical hierarchy with
  the Steam sign-in control (decision 1).

### «Прогрес і фокус»

- The focus hero block renders the chosen goal `verdict-xl` on the
  attention-tinted band with the provenance mono line (metricId,
  comparator, target — insightId once Phase 2 lands); Shell gets
  `context`/`chips`. Existing sections remain below (decision 3).

### Шкода «Розгортка»

- The canonical hero-rows presentation: portraits (the app is AHEAD of the
  mockup here — real names and CDN portraits, no placeholder footnote),
  row per hero with the client's leading number, expanding to the
  by-source rows; the `no-stream` sentence stays exactly as honest as
  today. `ТИП ШКОДИ` renders the SPEC-0056 hole honestly («не названо»),
  never a guess.

### Errors / failure modes

- No view loses an existing state: signed-out, loading, error, empty all
  survive every port with at least their current honesty; error states
  gain the canonical retry button where the mockup draws one.

### Edge cases

- A chronology with zero moments keeps today's empty sentence.
- A room chronology with `deathsCoverage: none` renders the sentence and
  no axis — an empty axis would look like a calm game.
- Interval moments whose window extends past the match end clamp to the
  final clock.

## Acceptance criteria (testable)

- [ ] The axis component lives in `packages/ui`, presentational-only, with
      tests for: tone→gutter/rail/marker mapping, headline/supporting
      levels, interval rendering, the >30 s gap stub, selection's four
      property changes, and team-mirrored alignment — all via accessible
      queries (rows reachable, `aria-selected` asserted).
- [ ] The match «Хронологія» renders through the axis with `major` →
      headline; the pivot strip shows three cells with the opponent number
      and two without it; existing MatchTimelineView tests still pass
      (adapted, not deleted).
- [ ] The room chronology renders through the same component (one
      implementation, two homes — asserted by import, not by copy), with
      portraits, mirroring, and the coverage sentence; the plain list is
      gone.
- [ ] «Вхід і матчі» renders the canonical header + StatCells; match rows
      are links (`getByRole("link")`); date, story textarea, AccountPanel
      and PrivacyNote are still present (pinned by test — decision 2).
- [ ] «Прогрес і фокус» renders the focus hero block; the catalog, metrics
      table and period sections are still present below (decision 3).
- [ ] Шкода «Розгортка» renders hero rows with portraits; coverage
      sentences unchanged; the type hole says «не названо».
- [ ] No user-facing string contains «урон» — enforced by a test over the
      web + ui + core i18n surfaces (the glossary rule made checkable).
- [ ] Signed-out states across the three surfaces render the canonical
      hierarchy with the Steam sign-in control; no Steam-ID input exists
      outside the admin console (decision 1, pinned).
- [ ] `pnpm report:candidates` before/after: the wave's floor delta is
      ZERO (presentation only — any move means analysis leaked into a UI
      wave).
- [ ] designTokens/unusedComponents/tailwindSource guards stay green; every
      newly-consumed `packages/ui` component drops its unused mark in the
      same commit.

## Fair-play check

Post-match presentation of data already banked and served; no live
surface, no GSI, no new data acquisition. Every adopted competitor pattern
is post-match replay/API-derived (Green under the founder's test); the
live-HUD patterns of dotacoach.gg/LaneMind were surveyed and are named
here only as what we permanently do not build.

## Data & dependencies

- Reads existing: report insights + timestamps, `RoomTeamLayer` (SPEC-0073),
  `MatchDamageResponse`, `measuredFacts.laneCs.opponent` (Phase 2, narrow
  outward path), cached match rows for `MatchSummary` widening (Phase 2).
- No vendor fields are added; nothing in `docs/DATA-VERDICTS.md` is
  touched; no new tables.
- The competitor survey and the screen-by-screen inventory (element →
  data → PORT/ADAPT/COMPUTE) live in the session record of 2026-08-18 and
  in BACKLOG head row 8's frame; this spec carries their conclusions.

## Verification protocol

N/A — because this wave adds no teaching source, detector, or
data-derived claim: it restyles presentation over shipped data, and its
own acceptance criterion pins the floor delta at ZERO. Every Phase-3 item
that would compute something new is deferred to its own spec, where this
section becomes mandatory.

## Non-goals / future

- The Phase-3 computations (fights + gold swing; the source×target cube;
  the class table; streaks; availability column; stepped loading) — each
  its own spec.
- The coach thread; «Ефекти»; any nav change (SPEC-0060 stands).
- Re-fonting to the mockups' faces — Playfair/Inter substitution stands
  (Cyrillic, SPEC-0007).

---

**Founder approval:** approved 2026-08-18 live («затверджую»), same
message as the terminology correction; the five decisions were presented
with recommendations and accepted as recommended.
