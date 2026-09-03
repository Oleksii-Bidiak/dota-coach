> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0071 — Progress surface v2 (curated focus catalog + metrics table)

- **Status:** implemented 2026-08-16 (approved the same day; core `aacb418`,
  api `46923b7`, web `ac124c5`). Deviations recorded inline as
  _[implemented as: …]_
- **Owner:** founder (decisions) + session (implementation)
- **Related:** ADR-0020 decision 6 (the contract seed — «фокус-список і
  таблиця метрик живуть на „Прогрес і фокус"»), SPEC-0017 (focus catalog —
  this extends it and inherits every constraint), SPEC-0006 (progress +
  persisted reports), SPEC-0060 (nav = surfaces; this surface's section
  order), SPEC-0070 (the focus left the match report; the full card lives
  here), SPEC-0016 §D (curated prose bans patch-volatile numbers),
  `.claude/rules/analysis-quality.md` (window hygiene)

## Problem / why

ADR-0020 moved focus setting and browsing out of the match report onto the
«Прогрес і фокус» surface — and promised that surface two things v1 does not
have. Today the catalog shows a player only their own role's 3–4 offers with
no word on why any goal matters, and the product has **no place where a
player can see the stored metric history** their progress verdicts are
computed from. A verdict the player cannot check against their own rows is
the claim class this repo treats as fabricated (the `achievedShare` lesson
of SPEC-0017, generalized). v2 adds the two promised pieces:

1. a **curated focus list** — general + per position, every entry explaining
   why it matters for that position;
2. a **filterable metrics table** — the player's stored matches with their
   metric values, the state (role, active focus) as of each match, and
   honest aggregate medians over whatever is filtered visible.

## Founder decisions (2026-08-16, in-session)

| Question                | Decision                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Catalog shape           | All positions VISIBLE (groups: «загальні» + pos1–pos5) with curated descriptions; only the player's own position is SELECTABLE |
| Description constraints | No patch-volatile numbers (SPEC-0016 §D); wording review batches with the founder sitting                                      |
| Table shape             | Match rows + an aggregate header (median per metric over the visible set, with sample sizes)                                   |
| Table filters           | Period (all / last 15 / last 30) and position; a row links to its match page                                                   |
| State at match time     | Each row marks the chosen focus whose active interval covered the match start                                                  |

## Scope

- **In:** catalog restructure into groups with curated per-position
  descriptions; the browse/selectable structural split; the metrics table —
  core view types, one new session-scoped GET endpoint, one new web section;
  the focus-interval join against `focus_selections`; aggregate header.
- **Out:** any NEW metric (the closed five-metric vocabulary of SPEC-0017
  stands — the day progress derives `wardsPer10`, that is the day it joins);
  choosing another position's goal; any change to how progress judges a
  focus or how a report composes; DB migrations (none — this is read-only
  over existing tables); custom date ranges; pagination; charts; CSV export.

## Behaviour (the contract)

### A. The curated catalog (`packages/core/src/focuses/`)

The catalog payload becomes **six groups**: «загальні» (metrics offered to
every role: `deaths`, `laningDeaths`) plus one group per position pos1–pos5
(cores carry `csAtTen`, `gpm`; supports carry `killParticipation` — the same
`isCore` split as today, restated per position, not re-judged).

- **Every entry carries a curated description**: one or two sentences on why
  this goal matters **for this position** — so `csAtTen` reads differently
  under pos1 than under pos3. Descriptions live in
  `packages/core/src/i18n/focuses.ts`, both locales, and contain **no
  patch-volatile numbers** (SPEC-0016 §D — item/ability/lane names are fine,
  cooldowns/damage/timings that Valve can move are not; the «10-th minute»
  in `csAtTen`'s NAME is part of the metric's definition, not patch data).
- **Only the player's own position group is selectable.** Its entries carry
  a `goal` or `unavailable` block exactly as SPEC-0017 §A–B computes them
  (targets from the player's own window — unchanged). Entries of OTHER
  position groups are **browse-only by structure**: they carry the
  description and no goal at all, so a UI cannot offer choosing one even by
  mistake — the same «structural, not boolean» move SPEC-0017 §E made for
  selectability.
- **Role unresolved is no longer an empty screen** (behaviour change vs
  SPEC-0017 «Role unresolved → no catalog»): all six groups still render
  browse-only, with the reason why nothing is selectable. The player learns
  what exists; nothing is offered that cannot be judged.
- `POST /focuses` is untouched: it already re-checks the metric against the
  player's role server-side and rejects anything else with
  `FOCUS_NOT_AVAILABLE` — that check is what makes browse-only safe.

_[implemented as, three notes on §A:_

1. _`FocusCatalogView.offers` is REPLACED by `groups`, not duplicated beside
   them — one payload shape, one owner. The SPEC-0017 route assertions
   survive re-pointed at the entries that carry an `offer`; the goal
   computation itself is untouched and its tests run unmodified._
2. _«Загальні» is selectable for every resolved role — it is not a position
   group, and its two metrics were already offered to everyone. «Only the
   player's own position group is selectable» in the decision table means
   «of the five position groups», which the wording above now states._
3. _The choose service searches for the entry CARRYING the offer, not the
   first name match: `csAtTen`/`gpm` appear browse-only in pos1's group
   before a pos2/pos3 player's own — pinned by a route test.]_

### B. The metrics table

A read-only view over the account's **stored ranked matches** — the same
history assembly the progress endpoint uses, served newest-first.

Each row:

- `matchId`, `startDateTime`, `heroId`, `won`, `role` (as stored for that
  match — the state at match time, never today's role);
- the five metric values off the stored row — **a value absent on the row is
  absent in the cell**, never 0, never re-fetched;
- `focusActive?`: the chosen focus (metric + target) whose interval covered
  the match **start** — `chosen_at ≤ startDateTime < cleared_at` (open
  interval when never cleared). A match already under way when the focus was
  chosen is NOT marked, consistent with SPEC-0017 §F's judging rule. Games
  before any chosen focus carry no mark; report-proposed focuses are
  proposals, not state, and never mark a row.

The **aggregate header**: per metric, the median over the currently visible
(filtered) rows plus the count of rows carrying that metric — «медіана 5
смертей (n=23)». Sample sizes always printed
(`.claude/rules/analysis-quality.md`); the header never compares two windows
— that is `computeStatDeltas`' job and stays where it is.

**Filters** (client-side over the served rows): period — all / last 15 /
last 30 (15 is the analysis-quality floor; 30 is two delta windows) — and
position pos1–pos5/all. Filtering recomputes the aggregate header over what
is visible.

A row links to `#/match/<matchId>` (SPEC-0060 addressing).

_[implemented as: the default period filter is «останні 15» — the same
window every other cross-match view leads with; «вся історія» is one click
away. And «останні N» counts within the position-filtered set, so the two
filters compose instead of fighting.]_

### C. API

`GET /api/players/:steamAccountId/metrics` — session-scoped
(`assertOwnAccount`, same 401/403 envelope as every data route), zod at the
boundary, returns a `MetricsTableView` defined in `packages/core` (it
crosses the wire; a response shape declared twice is a contract nobody owns
— the `FocusCatalogView` precedent).

- **Zero vendor calls, zero LLM calls.** Reads stored rows only. It does
  NOT top up history — the progress endpoint on the same surface already
  does that (budgeted); duplicating the top-up would double the vendor cost
  of one page view.
- No stored games → `200` with empty `rows` and an explanatory state — the
  request is fine (the SPEC-0006 `focusState` reasoning).

_[implemented as: deep metrics come from payloads ALREADY in the cache —
existence checked in bulk (`hasMatches`), then one payload read per hit, a
miss stays an absent cell and is never fetched (the `loadDeathPatterns`
pattern). And the route takes no locale: the response is numbers, ids and
the focus text rendered when it was chosen; the aggregate and coverage
sentences render client-side in core over the filtered visible rows, which
is what lets them describe the FILTERED set at all.]_

_[found while wiring it, and repaired in the same commit (`46923b7`):
**`deps.focuses` was never set in `buildApp`**, so the chosen-focus branch
of `generateProgressReport` — SPEC-0017 §F, a ticked criterion — was
unreachable from a real request: progress silently kept judging the
report-derived focus after the player chose their own. One line plus a
route-level test that pins it. Recorded here because THIS spec's interval
join is what made the gap visible.]_

### D. Web (`apps/web`)

- The surface keeps its SPEC-0060 section order with the table added after
  the catalog: ProgressSection → FocusCatalog (restructured) → MetricsTable
  (new) → PeriodSection → FeedbackBox. Each section keeps its `aria-label`.
- The table is wide content: it scrolls inside its own `overflow-x`
  container, per the frontend rule.
- Signed-out: the surface row stays constant (SPEC-0060); the new section
  explains its signed-out state like its siblings.
- Query states (loading / error / success) exercised per the frontend test
  rules; assertions through accessible queries only.

### Errors / edge cases

- No session → `401`; another account's id → `403`. Same envelope as today.
- Account with zero stored games → catalog renders (browse-only if no role),
  table renders its explanatory empty state. Never a blank screen.
- A metric missing on a stored row → an empty cell and that row excluded
  from that metric's aggregate `n`. A coverage line under the table names
  thin metrics («laningDeaths відомий у N з M ігор») — the `dataCoverage`
  pattern.
- A focus interval covering zero stored matches → simply no marked rows.
- Fewer visible rows than 15 after filtering → the header still renders,
  with its `n` making the thinness visible — a summary of visible rows is
  not a window CLAIM, so it does not need the ≥15 floor; the floor governs
  comparisons, which the table never makes.

## Acceptance criteria (testable)

- [x] The catalog payload carries six groups; every entry in every group has
      a description in both locales, sourced from
      `packages/core/src/i18n/focuses.ts`.
- [x] Entries outside the player's position group carry NO `goal` and no
      `unavailable` — browse-only is structural (type-level + payload test).
- [x] Own-group entries behave byte-for-byte as SPEC-0017 built them
      (targets, `unavailable`, `achievedShare`) — existing tests stay green.
- [x] With role unresolved, all six groups render browse-only with the
      stated reason — no empty screen.
- [x] `POST /focuses` still rejects a metric not offered for the player's
      role (`FOCUS_NOT_AVAILABLE`) — pinned, since browse-only relies on it.
- [x] `GET /metrics`: 401 without a session; 403 for another account; `200`
      with empty rows + state for an account with no stored games.
- [x] The route performs zero vendor calls (asserted with the vendor client
      mock counting calls).
- [x] Row values equal the stored values; a metric absent on the stored row
      is absent in the response — never 0 (fixture with gaps).
- [x] A match started inside `[chosen_at, cleared_at)` carries that focus; a
      match started before `chosen_at` does not, even if it finished after.
- [x] Aggregate medians are computed over the FILTERED visible rows, per
      metric, each with its own `n`; filtering by period and by position
      recomputes them (component test).
- [x] The table renders empty cells as absence, links each row to
      `#/match/<id>`, and scrolls horizontally inside its own container.
- [x] Both locales render; every number-carrying sentence lives in core
      i18n, screen chrome in `apps/web/src/i18n.tsx` (the SPEC-0017 split).
- [x] No migration in the wave; GDPR manifest tests untouched and green (no
      new table, no new personal-data location).

## Fair-play check

Green. Post-match only: stored history of finished matches, the player's own
chosen goals, and curated educational descriptions read between games. No
live surface, no GSI, no game process, no automation, and zero vendor calls
on the new endpoint.

## Data & dependencies

- **Reads:** `playerMatchSummaries` + cached deep rows via the existing
  progress history assembly (`MatchFacts` already carries `role`, `heroId`,
  `won`, the five metrics as optionals); `focus_selections` for the
  intervals. No new query shapes against vendors; no field this spec touches
  is listed in `docs/DATA-VERDICTS.md` as a corpse.
- **New in core:** catalog group types + curated descriptions in
  `i18n/focuses.ts`; `MetricsTableView` (+ row type) in
  `packages/core/src/focuses/` or `domain/progress.ts` — crosses the wire.
- **New in api:** the `GET /metrics` route + integration tests.
- **New in web:** restructured catalog section, new MetricsTable section +
  tests.
- **DB: nothing.** No table, no migration — the wave's migration slot stays
  free, both GDPR manifests untouched.

## Verification protocol

N/A — no new insight source, detector, or data-derived claim: the surface
renders stored values and computations that already shipped with their own
protocols. The curated descriptions are content of the SPEC-0016 §D class —
founder-reviewed wording carrying no measured claims and no patch-volatile
numbers.

## Non-goals / future

- New metrics (`wardsPer10`, `xpm`) — offered/tabled the day progress can
  derive them, not before (SPEC-0017's rule, unchanged).
- Choosing a goal for another position.
- Custom date ranges, pagination, CSV export — wait for someone to want
  them.
- Charts over the table (recharts only, when they earn their place).
- Any change to progress verdict machinery or report composition.
