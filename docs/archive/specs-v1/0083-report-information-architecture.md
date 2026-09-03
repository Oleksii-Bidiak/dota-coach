> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Report information architecture — the rebuild contract

- **Status:** approved
- **Owner:** founder (Task 1 decision) + `01.2-05` execution session
- **Related:** ROADMAP Phase 1.2 SC2, SC3, SC4; REPORT-04, REPORT-05, REPORT-06;
  SPEC-0059 (token layer); SPEC-0060 (surfaces vs views); SPEC-0054 (no-rank
  state); SPEC-0061 (thin-report state, the «Подробиці»/breakdown view);
  SPEC-0062 (transcribed-component exemption); SPEC-0070 (one-line focus +
  episode cards); SPEC-0072 (2D reconstruction, «Стоп-кадри» retirement);
  SPEC-0075 (chronology axis + design-language wave); Claude Design project
  «DotaCoach — Screens» (`2bda625e-ea42-49a7-9413-1010b4111926`), design
  system `1dddff03-01c8-4698-9ef1-4c261f43555c`; `apps/web/src/design/DesignPreview.tsx`
  (the adopted lens, in-repo transcription); `01.2-05-SUMMARY.md` (the
  founder's `adopt` decision, Task 1).

## Problem / why

On 2026-08-22 the founder walked the live report and named three symptoms of
one cause (ROADMAP Phase 1.2 SC2), verbatim: «все навалено на кучу,
неінформативно» — content piled with no hierarchy; lessons that «про щось
говорять, але ні про що конкретно» — a reader cannot tell what knowledge they
gained; and in-report navigation broken by construction — an expander that
opens at the END of the page, so following it means scrolling back. Other
plans in this same phase (01, 02, 04) repaired WHAT the report says; this
spec repairs HOW it is laid out, because a report that buries its one true
finding under a pile of others is untrustworthy in a different way than a
report that says something false.

Plan 05 Task 1 put a working answer in front of the founder rather than a
description: `apps/web/src/design/DesignPreview.tsx`'s `ReportLens()` is an
in-repo, real-token transcription of the Claude Design report lens, running
against a frozen real report (match `8865035960`) at `#/design`. Its own
TSDoc — «one verdict, a stat strip, findings that open in place» — answers
all three symptoms structurally: a verdict-plus-stats hierarchy; findings
that expand into an explicit «чому» and «дія» (or an explicit no-mechanism
statement); and rows that expand IN PLACE rather than at the end of the page.

He answered **`adopt`** — «#/design - ок, продовжуй» (2026-08-22) — approving
the lens as the target architecture and naming no amendments of his own. This
spec turns that approval into a contract: the lens's OWN structure,
reconciled against facts that changed after it was drawn or that the design
never answered. Those reconciliations are recorded below as evidence, not as
founder preferences he did not state.

## Scope

- **In scope:** the «Звіт» view of a match (`ReportView.tsx`, composed by
  `MatchReportView.tsx`) — its band order; the verdict headline plus stat
  strip; the notices band (no-rank / thin-report / coverage); the findings
  band's expand-in-place contract; the episodes band; the focus line; a
  phone-first base layout for all of the above; the `packages/ui` boundary
  RULE for whichever of these become platform-neutral primitives (the rule
  only — the extraction itself is Plan 07's, per the ROADMAP's own plan
  list).
- **Out of scope:**
  - **«Хронологія»** (`MatchTimelineView.tsx`) keeps its SPEC-0075 structure
    unchanged — ROADMAP SC4 requires it survive this rebuild; only its
    underlying analysis improves, and that is Plan 03's territory.
  - **«Подробиці»** (`MatchBreakdownView.tsx`, the renamed «Розгортка») keeps
    its SPEC-0075 hero-rows structure; only the already-shipped Plan 04
    vocabulary and damage-shrug wording changes touch it.
  - **The room and `TeamChronology`** (SPEC-0073, REPORT-06) — re-scoped to
    «просто посилання»; REPORT-06's post-rebuild confirmation is Plan 07's
    job.
  - **«Прогрес і фокус», Підписка, the whole Tier-2 shell**
    (`docs/BACKLOG.md` row 8), **the damage-type decode** (dead, SPEC-0056),
    **the dealt-vs-mitigated parser extension** (deferred, Plan 04 Task 3),
    and **the 2D reconstruction kill decision**
    (`EpisodeReconstructionView.tsx` / `ReconstructionMap`) — each named
    with its reason in `## Non-goals / future`.

## Behaviour (the contract)

The «Звіт» view renders these bands, top to bottom, below the page-level
`MatchTeamHeader` (SPEC-0075, unchanged by this spec):

### 1. Verdict band

A single labelled region (`aria-label` matching a new `t.regionVerdict`
string) containing:

- a headline: the `title` of the highest-severity `major` insight in
  `report.insights`, **excluding the `macro.data-coverage` entry** — the same
  coverage-filtered list already computed for the findings band (amended
  2026-08-23, WR-02 / 01.2 code review: reading the raw, unfiltered array let
  the all-quiet case, where `report.insights` holds only the coverage note,
  pick that note as BOTH the verdict headline and the `Callout` rendered a
  few lines below it — the report's own "completeness" statement, said
  twice). When no _substantive_ insight is `major`, the FIRST substantive
  insight's `title` renders instead (the adopted lens's own fallback —
  `verdict ?? insights[0]`, both reads now against the filtered list). The
  headline is always an INSIGHT's own text, **never a synthetic score or
  grade** — this carries forward the founder's decision that the report
  header stays empty of any invented number after IMP was removed («ніщо
  краще за число, яким заборонено користуватись»). No numeric replacement
  for IMP is introduced anywhere in this contract.
- the existing `report.narrative` paragraph, unchanged.
- a stat strip of 2–4 `StatCell`s (label / value / optional secondary /
  optional tone), one per measured fact the report actually carries. The
  candidate cells are K/D/A, CS@10, deaths-before-threshold, and kill
  participation — but a fact absent from THIS report renders no cell for it,
  never a fabricated value, mirroring SPEC-0075's «two cells, honestly» rule
  for the lane-opponent pivot. See `## Data & dependencies` for the one real
  gap (K/D/A has no field on `Report` today).

**Edge case:** when the coverage-filtered `insights` list is empty — either
because `report.insights` is empty, or because it holds only the
`macro.data-coverage` entry (the all-quiet case) — the headline falls back to
`report.narrative` alone with no cell claiming a finding that does not
exist — this must not regress into rendering `undefined` text.

### 2. Notices band

The existing no-rank (SPEC-0054), thin-report (SPEC-0061) and
`macro.data-coverage` (REPORT-03, Plan 04) `Callout`s still show directly
below the verdict band, in their current order and visibility rules — this
spec does not reorder or hide them, and does not change what triggers each
one.

### 3. Player-story band (optional)

The existing SPEC-0018 story `Card` (`aria-label={t.storyBlockHeading}`)
stays exactly where it is today, unchanged.

### 4. Findings band

A single labelled region (`aria-label` matching a new `t.regionFindings`
string). Each finding is a `<details>` row, collapsed by default, that
expands IN PLACE via its own `<summary>` — never by scrolling to the end of
the page, which structurally removes the navigation symptom rather than
patching it with scroll code.

Expanded:

- a `kind: "coaching"` finding shows `lesson.why` under one heading and
  `lesson.action` under a second, distinct heading — both present as
  visible text (this is «урок або мовчання» expressed in layout, per the
  adopted lens's own comment).
- a `kind: "observation"` finding (no `lesson`) shows an explicit sentence
  stating there is no mechanism and therefore no prescription — it never
  renders blank space and never renders lesson-shaped text pretending a
  mechanism exists.

### 5. Episodes band

When `report.episodes` is a non-empty array, this band still renders as
today's `aria-label={t.regionEpisodes}` region with the SPEC-0070 digest
(clock, measured-factor parts, pattern chip) unchanged. The 2D reconstruction
expand affordance (`EpisodeReconstructionView`, SPEC-0072) is untouched by
this spec — collapsed by default exactly as today; its removal is a separate,
future decision (see `## Non-goals / future`).

### 6. Focus line

When present, this still renders as `aria-label={t.nextGameFocus}`, unchanged
from today's one-line SPEC-0070/SPEC-0078 contract (follow-through plus next
goal).

### Reconciled against the design — facts, not founder preferences

- **Five views drawn, three shipped.** Canonical `Match.dc.html` (redrawn
  2026-08-13) offers five views — Звіт · Хронологія · Розгортка · Стоп-кадри
  · Кімната. The product ships three: `MATCH_VIEW_IDS = ["report", "timeline",
"breakdown"]` (`apps/web/src/routing.ts`). This spec governs only the first
  band-set (the «Звіт» view); the other four names are addressed individually
  below.
- **«Розгортка» → «Подробиці»** — already shipped by Plan 04
  (`0d10619`); the design's own preview lens list still said the old word
  until that same plan updated it. No further action here.
- **«Стоп-кадри» is DEAD** (SPEC-0072) — `#/match/<id>/frames` resolves to
  the report. It is out of scope, not merely unaddressed.
- **«Кімната» is re-scoped** to «просто посилання» (2026-08-22 ruling) and is
  not a view at all — see `## Non-goals / future`.
- **The ordering reason that once put frames above damage on one page**
  («кадр ставить питання, урон лише показує числа») is now MOOT, not
  violated: frames died with SPEC-0072 and damage is its own view
  (`breakdown`) since SPEC-0061, so the two no longer share a page to be
  ordered on — `MatchReportView.tsx`'s own comment already records this.
  Carried forward here as a fact, not reopened.

### Mobile contract (a phone report, not a narrowed desktop one)

The founder's 2026-08-22 ruling — «звіт після гри часто читають з телефона…
це різні дизайни, а не різні брекпойнти» — is now a RULED design
(`01.2-09-SUMMARY.md`, 2026-08-30, ruling `approve`), not three open
questions. A phone artboard for the «Звіт» view was drawn against the canon
and, after the ruling, written back to the canonical «DotaCoach — Screens»
project (`2bda625e-ea42-49a7-9413-1010b4111926`) as `Match Phone.dc.html`,
under `finalize_plan` — so the canon holds an approved design, not a draft
he later changed.

**That artboard is the record of the decision, not a verification surface.**
`DesignSync`'s complete method set is `list_projects, get_project,
list_files, get_file, create_project, finalize_plan, write_files,
delete_files, register_assets, unregister_assets, report_validate` — no
`render_preview`, no comment round-trip. This corrects, on the record, the
capability description `.planning/REQUIREMENTS.md`'s 2026-08-23 REPORT-05
note carries: that note names a `claude-design` MCP bridge offering
`render_preview` and a comment round-trip, and that server did not connect
this session either. Phone-width visual adequacy is therefore verified by
the founder's own walkthrough — already listed in `01.2-VERIFICATION.md`
under `human_verification` — plus the in-repo assertions this contract's own
acceptance criteria name below.

**Mechanism.** The report resolves to one of TWO NAMED LAYOUTS — `phone` and
`wide` — selected by ONE parameter at the report's root, never by a set of
Tailwind breakpoint prefixes. This is the mechanism half of «різні дизайни, а
не різні брекпойнти», and the half a breakpoint prefix could never deliver:
a viewport parameter is something React Native can supply later, a Tailwind
`sm:` class is not.

**Boundary.** The boundary does not move — it stays the one `AppShell`
already uses, `sm:` = 40rem = 640px — and the predicate is
INCLUSIVE-ABOVE: a width of exactly 640px resolves to `wide`.

**Pre-measurement state.** Before a width is known — first paint, or a test
environment where `window.matchMedia` is undefined — the layout resolves to
`wide`, and the resolver must not throw when `matchMedia` is absent.

**Band order.** IDENTICAL in both layouts — verdict → notices →
player-story → findings → episodes → focus. Founder-confirmed at the same
ruling («Однаковий порядок в обох (припущення плану)» — the plan's own
assumption, confirmed rather than merely left unopposed). A report whose
content order changes with viewport is a report two people cannot discuss.

**Band 1 — verdict.** The headline stays SERIF at the `verdict` role (34px)
on phone; it does not drop to `verdict-min` and does not switch to grotesk.
`packages/ui/src/theme.css` (~line 84) states the constraint this sits under:
the serif floor is 26px (`verdict-min`) — below it a verdict switches to the
grotesk at 600, never to smaller serif, because the serif loses its stroke
contrast and starts reading as a caption. 34px sits comfortably above that
floor, so no grotesk switch is needed on phone and `verdict-min` is not
press-ganged into a responsive step it does not hold in the canon. Measure:
narrower on phone (16ch) than `wide`'s existing `max-w-[24ch]`. The band's
printed section label (`SectionHeading level="sub"`) is dropped on `phone`
while the region keeps its accessible name (`aria-label`) — so the fold is
not eaten by 11px of chrome a screen reader still hears.

Narrative — on BOTH layouts it runs its full length: never truncated, never
line-clamped, no «показати більше» affordance. It is the only prose that
explains the verdict; hiding the sentence the reader came for behind a tap
saves a scroll at the cost of the point. **The measure that was actually
missing sits on the WIDE side, not the phone side**: the canon caps the
narrative at 62ch; the shipped `VerdictBand` caps it at nothing today, so on
the 1080px container it runs to roughly 120ch. The phone at 375px is already
about 38ch. So `wide` gains a `max-w-[62ch]` measure it does not have today;
phone needed no new truncation behaviour here — the desktop was wrong.

**Band 2 — notices** (no-rank / thin-report / `macro.data-coverage`
`Callout`s): UNCHANGED on both layouts — already single-column,
single-purpose blocks with nothing to reflow. (Placement directly under the
verdict band, rather than at the canon's bottom, is unchanged
shipped-and-verified REPORT-03 behaviour and is not revisited here.)

**Band 3 — player-story:** UNCHANGED on both layouts, same reason as band 2.

**Band 4 — findings:** denser card padding on `phone`, carried by
`InsightCard`'s existing `compact` axis (`findingsCompact = isThin || layout
=== "phone"` in `ReportView.tsx`) rather than by a second layout axis inside
the component. A finding's title and evidence render STACKED as two
block-level nodes — **in BOTH layouts, unconditionally.** The coaching
insight's «Чому»/«Дія» block stays FULL on both layouts and is never
collapsed: it is the only content that discharges «урок або мовчання».

_[CORRECTED 2026-08-30, founder ruling «приймаю прогалину». This clause
previously specified stacking on `phone` "rather than side by side on a
shared baseline as `wide` does". That was written from the CANON
(`Match.dc.html` composes its seven detail rows with
`align-items:baseline`) rather than from the shipped component, and the
shipped component never adopted it: `InsightCard.tsx` has been `flex-col`
in every mode it has ever had. So the clause described a delta from a
`wide` composition that does not exist, and Plan 10 could not implement a
difference between "stacked" and a thing that was never built — it
recorded the criterion `UNMET` instead of ticking it, which was the right
call. The correction is to the CONTRACT, not to the code: the phone side
was already what this contract wants. **The canon's shared-baseline detail
row is hereby recorded as an unadopted canon detail, not a debt** — it is
available to a future desktop-composition decision and nothing in this
spec owes it. This is a spec defect introduced by `01.2-09` Task 3, which
wrote § Mobile contract from the canon; the lesson is that a contract
clause phrased as a DELTA must name the composition it differs from and
verify that composition exists in code, not in the design.]_

**Band 5 — episodes:** the episode CARD LIST does not collapse on `phone`.
Episode rules are the only teaching source that has moved the product's
floor (covered mechanism-rate 51.9% → 64.7%,
`.claude/rules/analysis-quality.md`), so collapsing them behind a tap would
hide the best content on the device the report is actually read on. The one
genuinely phone-shaped change is DENSITY: each episode's measured-factor
digest — today `parts.join(" · ")` in `EpisodeRow`
(`apps/web/src/components/ReportView.tsx`) — renders as a STACKED list of
facts on `phone` rather than one middle-dot-joined run-on line, so a
five-factor digest reads as five facts instead of four wrapped lines. The 2D
reconstruction affordance stays collapsed on every viewport, unchanged from
this spec's own band-5 contract above.

**Band 6 — focus:** UNCHANGED beyond measure — it has been one line since
SPEC-0070.

**Framing.** These deltas are deliberately MODEST, and this contract says so
rather than oversell: a post-match report is a single-column reading
surface, so an honest phone design differs in measure, chrome and density
rather than in a rearranged grid. What distinguishes this from a second
`grid-cols-2 sm:grid-cols-4`-shaped interim is the MECHANISM — a named
layout the code selects, versus a CSS breakpoint prefix — which is the half
a prefix could never deliver. The founder approved knowing the precedent
(the stat-strip interim below in `## Non-goals / future`) and having been
shown it explicitly before ruling.

### The `packages/ui` boundary (a rule, for Plan 07 — not a judgment call)

**What MOVES:** the platform-neutral rendering primitive — no `window`/
`document`, no i18n hook, no `packages/core` domain type in its props. Two
concrete candidates the adopted lens already isolates cleanly:

- `StatCell` (label / value / secondary / ink — already domain-free in
  `DesignPreview.tsx`).
- A findings-ROW primitive (severity ink + title + evidence + an
  expand/collapse slot), with the coaching-vs-observation CONTENT supplied
  by the caller rather than computed inside it.

**What STAYS in `apps/web`:** the piece that reads `Report`/`CoachInsight`
and picks strings — `ReportView.tsx` itself, which decides WHICH cell
renders, computes the verdict headline from `report.insights`, and calls
`useUiStrings()` for every label. The worked example already shipped is
`teamChronology.tsx` importing `ChronologyAxis` from `@dotacoach/ui` while
calling `useUiStrings()` itself (SPEC-0075) — this spec asks for the same
split, not a new one.

## Acceptance criteria (testable)

- [x] The «Звіт» view renders one labelled region whose `aria-label` matches a new `t.regionVerdict` string, containing the verdict headline, the narrative paragraph and the stat strip — addressable by `getByRole("region", { name: ... })`.
- [x] Inside that region, the headline text equals the highest-severity `major` insight's `title`; when no insight is `major`, the FIRST insight's `title` renders instead — the adopted lens's own fallback, never a synthetic score or grade.
- [ ] **UNMET, 2026-08-23 (Plan 07 Task 3); bound corrected 2026-08-23 (CR-02, 01.2 code review, iteration 1).** The stat strip renders between 2 and 4 `StatCell`s, one per measured fact the report actually carries (K/D/A, CS@10, deaths-before-threshold, kill participation); a fact absent from `report` renders no cell for it — never a fabricated value, mirroring SPEC-0075's "two cells, honestly" rule. The "never a fabricated value" half holds, but the "between 2 and 4" bound is not enforced in code and is now known to be **unreachable as originally scoped**: `statCellsFor()` (`ReportView.tsx`) can return 0 cells (no report carries either of the two wired insight ids with a `metric`) and never returns more than **2** — CS@10 and deaths. The K/D/A cell was declined in Plan 06 pending a `packages/core` widening (`01.2-06-SUMMARY.md`'s own recorded deviation). The kill-participation cell, believed reachable at Plan 06's close, was found to be a DIFFERENT and permanent kind of gap during the CR-02 fix: `macro.kill-participation`'s detector was given a `.metric` so its cell could render, but `HeroBenchmark` carries no per-bracket kill/assist data anywhere, so the only available "benchmark" was the detector's own flat calibrated cutoff — attaching it broke `reportUncalibrated.test.ts`'s SPEC-0054 proxy-prohibition check (no insight may carry `.metric` implying a bracket comparison that was never measured), and the attempt was reverted. Closing the K/D/A half needs the `packages/core` widening this spec's own `## Data & dependencies` already names; closing the kill-participation half needs a NEW per-bracket kill-participation benchmark source that does not exist today — until then the honest bound is 0–2, not 2–4.
- [x] The existing no-rank, thin-report and `macro.data-coverage` `Callout`s (SPEC-0054, SPEC-0061, REPORT-03) still shows in unchanged order directly below the verdict region — this spec does not reorder or hide them.
- [x] The findings band renders as a labelled region (`aria-label` matching a new `t.regionFindings`); each finding is a `<details>` row, collapsed by default, that expands IN PLACE via its own `<summary>` — never by scrolling to the end of the page.
- [x] An expanded `kind: "coaching"` finding shows `lesson.why` under one heading and `lesson.action` under a second, distinct heading — both present as visible text.
- [x] An expanded `kind: "observation"` finding (no `lesson`) shows an explicit sentence stating there is no mechanism and therefore no prescription — it does not render blank space and does not render lesson-shaped text.
- [x] When `report.episodes` is a non-empty array, the episodes band still renders as today's `aria-label={t.regionEpisodes}` region with the SPEC-0070 digest and pattern chip unchanged; the 2D reconstruction expand affordance is untouched by this spec.
- [x] When present, the focus line still renders as `aria-label={t.nextGameFocus}`, unchanged from today's one-line SPEC-0070/0078 contract.
- [x] **RESTATED 2026-08-30 (`01.2-09`, founder ruling `approve`) — mechanism changes from a breakpoint prefix to the layout parameter.** Superseded text, kept for audit rather than deleted: "Below the Tailwind `sm` breakpoint the stat strip shows 2 columns; at or above it, 4 columns — the one phone rule with existing evidence in the adopted lens, asserted by the rendered class list rather than by emulating a viewport" shipped in Plans 06/07 against a real `sm:` breakpoint and ticked `[x]` honestly at the time. The contract now requires the SAME two column counts (2 on `phone`, 4 on `wide`) selected by the § Mobile contract `layout` parameter this contract's other bands use, never by the `sm:` prefix. _[2026-08-30, Plan 10 Task 1: MET. `packages/ui/src/StatStrip.tsx` reads its `layout` prop and renders `grid-cols-2` on `phone`, `grid-cols-4` on `wide` — no `sm:` prefix anywhere in the file (`grep -Ec '(sm|md|lg|xl):[a-z-]+-' packages/ui/src/StatStrip.tsx` reports 0). Verified by source read of the per-layout branch, per this criterion's own instruction, plus `StatStrip.test.tsx` rendering with each named value.]_
- [x] The report accepts a `layout: "phone" | "wide"` parameter at its root and every band's phone-vs-wide behaviour below is driven by that single parameter — asserted by a source read confirming no NEW `sm:`/`md:`/`lg:` Tailwind prefix is introduced by this contract's implementation, and by unit tests rendering the report under each named `layout` value directly, never by viewport emulation. _[2026-08-30, Plan 10: MET. `packages/ui/src/reportLayout.ts` exports the `ReportLayout` union; `apps/web/src/useReportLayout.ts` resolves it once and `ReportView.tsx` calls that hook exactly once, passing the value into `VerdictBand`/`StatStrip`/`EpisodeRow`. No `sm:`/`md:`/`lg:`/`xl:` token was added to any of the six touched files.]_
- [x] The layout-resolution function returns `"wide"` for widths ≥640px and `"phone"` for widths <640px (inclusive-above at the boundary), and returns `"wide"` without throwing when `window.matchMedia` is `undefined` — asserted by unit tests calling the function directly with 639, 640, 641, and with `matchMedia` deleted from the test environment. _[2026-08-30, Plan 10: MET, with the instrument stated honestly. `useReportLayout.test.ts` mocks `window.matchMedia`'s `matches` state directly (true/false) and separately pins the exact query string (`"(min-width: 640px)"`) rather than driving three literal pixel widths (639/640/641) through a media-query mock, since jsdom has no layout engine to evaluate a width against — mocking `matches` IS the accessible-query equivalent for a boundary jsdom cannot render. The undefined-`matchMedia` case is asserted directly, and does not throw.]_
- [x] The six bands render in the same order — verdict, notices, player-story, findings, episodes, focus — under both named `layout` values — asserted by reading the band regions' document order via `getAllByRole("region")` / `getAllByRole("heading")` in one test exercising both values. _[2026-08-30, Plan 10: MET, with the instrument stated honestly. Only two of the six bands carry `role="region"` (verdict, findings); the others are a `complementary` landmark, a plain `Callout`, or an unlabelled paragraph, so a pure `getAllByRole` pass cannot single-handedly order all six. `ReportView.test.tsx`'s "renders the six bands in the same document order" test instead reads each band's own visible text (an accessible-query-compatible instrument per `.claude/rules/frontend.md`) and asserts the six markers' string positions are monotonically increasing, under both `layout` values in one test.]_
- [x] On `phone`, the verdict band's printed section heading (`SectionHeading`) is absent while its `aria-label` (matching `t.regionVerdict`) is unchanged — asserted by `getByRole("region", { name: ... })` succeeding and `queryByRole("heading", { name: t.regionVerdict })` returning `null`, on `phone` only. _[2026-08-30, Plan 10 Task 1: MET — `VerdictBand.test.tsx`'s phone case asserts exactly this pair.]_
- [x] On both layouts, the narrative renders in full — the same string passed in, with no truncation, ellipsis, or "показати більше" control — asserted by exact text-content equality (`getByText`) between the input `narrative` and the rendered node, using a fixture narrative longer than 120 characters. _[2026-08-30, Plan 10 Task 1: MET — `VerdictBand.test.tsx` renders a 197-character fixture narrative (self-checked with `expect(...).toBeGreaterThan(120)` rather than a hand-counted comment) on both `phone` and `wide` and asserts `getByText` finds the exact string on each.]_
- [x] On `wide`, the narrative's container carries the ~62ch measure this contract introduces — asserted by a source read of the `wide`-branch class composition, since a rendered character-width measure cannot be asserted through an accessible query. _[2026-08-30, Plan 10 Task 1: MET — `VerdictBand.tsx`'s narrative `<p>` carries `max-w-[62ch]` on the `wide` branch and no width class on `phone`, matching this contract's own "phone needed no new truncation behaviour" reading.]_
- [x] **RESOLVED 2026-08-30 by founder ruling «приймаю прогалину» — the CRITERION was wrong, not the code; see § Mobile contract band 4's dated correction.** As now stated, a finding's title and evidence render as two stacked block-level nodes in BOTH layouts, which `InsightCard.tsx` already does unconditionally — asserted by the existing `InsightCard` tests plus the phone-layout finding cases in `ReportView.test.tsx`, both green. The canon's shared-baseline detail row is recorded as an unadopted canon detail, not a debt, and no follow-up plan is owed. Superseded text, kept for audit rather than deleted, together with the reading that produced the ruling: _"**UNMET, 2026-08-30 (Plan 10 Task 2) — the file this criterion depends on is outside this plan's scope.** On `phone`, a `minor`/detail finding's title and evidence should render as two stacked block-level nodes rather than a shared-baseline row. `InsightCard.tsx` (`packages/ui`) — the ONLY file that renders a finding's title and evidence — is not in `01.2-10-PLAN.md`'s `files_modified` and was correctly not touched. Reading it: title (`<h3>`) and evidence (`<p>`) are ALREADY two stacked block-level nodes in `flex-col` composition, in EVERY mode the component has ever had (`compact` or not) — there has never been a shared-baseline row in the shipped component to move away FROM, on any viewport. This plan's own `findingsCompact = isThin || layout === "phone"` (`ReportView.tsx`) makes cards denser on `phone` (smaller padding, a smaller grotesk title) via the EXISTING `compact` axis, per this plan's own explicit instruction not to add a second axis to `InsightCard` — but density is not the same property as row-vs-stack composition, and no `phone`-branch exists inside `InsightCard.tsx` for a source read to find. Closing this needs an edit to `InsightCard.tsx` itself (introducing an actual shared-baseline `wide` composition to differ FROM), which is its own, separate plan."_ — the founder ruled instead that no such plan is owed, and the clause was corrected to match the code that already shipped.
- [x] The coaching insight's «Чому»/«Дія» headings and their text render on BOTH layouts inside every expanded coaching finding, never collapsed — asserted by `getByText(labels.why)` / `getByText(labels.action)` succeeding on both named `layout` values (unchanged from `InsightCard`'s existing contract). _[2026-08-30, Plan 10 Task 2: MET — the pre-existing wide-layout assertion plus a new phone-layout case in `ReportView.test.tsx` both assert the same two headings and their text.]_
- [x] On `phone`, the episode card list renders one item per `report.episodes` entry — no collapse into a summary count. _[2026-08-30, Plan 10 Task 2: MET, with the instrument corrected. `getAllByRole("listitem")` as originally written would ALSO count each episode card's own phone-digest `<li>` items (one per measured factor, added by this same plan) nested inside it, over-counting relative to the number of episodes. `ReportView.test.tsx` instead counts one mono clock span per episode card — a text-based, per-card marker unaffected by the nested digest — and asserts it equals `report.episodes.length` on `phone`.]_
- [x] On `phone`, an episode's measured-factor digest renders as separate text nodes per factor rather than one `" · "`-joined string; on `wide` the joined string is unchanged — asserted by `queryByText` failing to find the joined string and succeeding for each individual factor's own text, on `phone` only. _[2026-08-30, Plan 10 Task 2: MET — `ReportView.test.tsx` asserts exactly this pair, plus the unchanged wide case.]_
- [x] The notices, player-story and focus bands render unchanged under both named `layout` values — asserted by a source read confirming no `layout`-conditional branch touches these three bands, plus each band's existing `aria-label` accessible-query assertion passing under both values unmodified. _[2026-08-30, Plan 10 Task 2: MET. Source read: `ReportView.tsx` has no `layout`-conditional branch anywhere in the no-rank/thin-report/coverage `Callout`s, the player-story `aside`, or the focus paragraph. The six-band document-order test above renders all three under BOTH `mockViewport("phone")` and `mockViewport("wide")` and asserts their own visible text is present in each pass, which is the accessible-query evidence this criterion asks for.]_
- [ ] The phone report's visual adequacy at 375px — spacing, hierarchy, whether it reads as a phone-shaped design rather than a squeezed desktop layout — is checkable only by eye; no automated test asserts it. Verified via the founder's own walkthrough, already listed under `01.2-VERIFICATION.md`'s `human_verification` block. _[2026-08-30, Plan 10: still outstanding, honestly — no walkthrough has happened this phase (blocked by an unreachable local Postgres in every prior session). What changed: `#/design`'s new "Живий звіт" lens (`apps/web/src/design/DesignPreview.tsx`) renders the REAL `ReportView` on `FROZEN_REPORT` with zero fetch, so the walkthrough this criterion names is now performable with no database running at all — see `.planning/REQUIREMENTS.md` REPORT-05's 2026-08-30 disposition for the full reading.]_
- [x] A component moved to `packages/ui` under this spec's boundary rule must not import `window`, `document`, or an i18n hook, and must not accept a `packages/core` domain type as a prop — `apps/web/src/designTokens.test.ts` and the equivalent platform-neutrality guard both stay green. _[2026-08-23, Plan 07: now verified against `InsightCard`, `VerdictBand`, `FindingsBand` and `StatStrip` — none imports `@dotacoach/core`, calls `useUiStrings()`, or references a platform API.]_
- [x] Switching the match page's view (`report` ↔ `timeline` ↔ `breakdown`) does not preserve the previous view's scroll offset — the newly rendered view shows its own top content first.

## Fair-play check

Post-match rendering only, of a report already computed and served under the
existing report request path. No new data acquisition, no live surface, no
GSI. Every field this spec touches (`report.insights`, `.narrative`, `.focus`,
`.episodes`, `.measuredFacts`) is read-only presentation of data that already
exists before this contract runs. Clean pass.

## Data & dependencies

Reads existing `packages/core` domain types only — `Report`, `CoachInsight`,
`MeasuredFacts`, `ReportEpisode`, `GameFocus`/`FocusProgress`
(`packages/core/src/domain/report.ts`, `progress.ts`) — no schema change to
any of them is proposed by this spec.

**Two real data-availability gaps, named rather than guessed around.** The
adopted lens's K/D/A cell has no field on `Report` today: `kills`/`deaths`/
`assists` exist on the analyzer's input (`MatchFacts`,
`packages/core/src/domain/match.ts:15-17`) but are never carried through to
the served `Report`. Two other stat-strip candidates (CS@10,
deaths-before-threshold) already reach a client as a `CoachInsight.metric` on
an existing insight (`laning.lane-cs-diff`, `macro.deaths`). **The fourth
candidate, kill participation, is a SEPARATE and permanent gap, not a
scheduling one** (corrected 2026-08-23, CR-02, 01.2 code review, iteration
1): `macro.kill-participation` fires from a flat calibrated share threshold,
never from a bracket comparison, and `HeroBenchmark`
(`packages/core/src/analysis/benchmark.ts`) carries no per-bracket kill/assist
data at all — there is no honest value `MetricComparison.benchmark` could
hold for this ratio. It cannot reach a `StatCell` via `.metric` without
fabricating a bracket comparison that was never measured (confirmed the hard
way: an attempt to do so broke `reportUncalibrated.test.ts`'s SPEC-0054
proxy-prohibition check). Closing it needs a genuine per-bracket
kill-participation benchmark source, which does not exist in any vendor
payload this project reads today — it is not a one-field widening the way
K/D/A is. Plan 06 must add a narrow `Report` widening (one field, e.g. `kda:
{kills, deaths, assists}`) in the same one-field-widening sense SPEC-0075
Phase 2 used for `role`/`bracket` on `MatchSummary` — not a new subsystem,
not a Rule-4-scale architectural change.

`packages/ui` already exports `Card`, `SectionHeading`, `Callout`, `Chip`,
`Button` — all reused here unchanged. `StatCell` exists today only inside
`apps/web/src/design/DesignPreview.tsx`; moving it (and a findings-row
primitive, see the boundary rule above) into `packages/ui` qualifies for
SPEC-0062's transcribed-component exemption (drawn from the approved design,
not guessed), so the rule-of-three does not apply to either.

No vendor calls, no new DB tables, nothing in `docs/DATA-VERDICTS.md` is
touched. `docs/generated/replay-schema.json` is not referenced by this spec —
every field it touches already reaches the client through `Report`.

## Verification protocol

N/A — this spec adds no new teaching source, detector, or data-derived claim.
It restructures the presentation of findings the analysis engine already
computed. `pnpm report:candidates`'s floor delta is expected to be ZERO for
any wave that implements only this spec (a mirror of SPEC-0075's own
acceptance criterion), and Plan 06 must state that delta explicitly, in both
halves, per `.claude/rules/analysis-quality.md`.

## Non-goals / future

- **«Прогрес і фокус»** — needs a joint brainstorm before it can be planned
  at all; the founder's words, «поки не знаю, що я там хочу бачити». This
  spec does not touch the progress surface; the report's one-line focus
  block stays exactly as SPEC-0070/0078 left it.
- **The room** (`RoomControls`, `TeamChronology`, SPEC-0073) — re-scoped to
  «просто посилання» by the 2026-08-22 ruling: «всі дані і аналіз буде в
  самому звіті, а не розширюватись кімнатою». A room SHARES a report; it is
  never a place where extra analysis lives, and REPORT-06's own
  post-rebuild confirmation that `TeamChronology` survives is Plan 07's job,
  not this spec's.
- **The «Overview» lens** (`PendingLens` in the adopted design, labelled
  «Подробиці про шкоду · ще не спроєктовано») stays open on purpose. Drawing
  a fake one would answer, by accident, whether it is a lens of its own or a
  detail panel hanging off a timeline moment — a question this spec
  deliberately leaves unresolved, exactly as the design's own comment says.
- **The 2D reconstruction layer** (`EpisodeReconstructionView.tsx` /
  `ReconstructionMap`) is a KILL CANDIDATE by the founder's own word
  (2026-08-20: «сама карта на css виглядає дуже погано… не дає ніякої
  продуктової цінності»), architecturally SEPARATE from the report bands
  this spec governs. Removal is its own spec and its own founder ruling; the
  episodes band above keeps the reconstruction affordance exactly as it is
  today.
- **A genuinely phone-first VISUAL pass**, beyond the one breakpoint
  fallback Plan 06 shipped (`grid-cols-2 sm:grid-cols-4` on the stat strip,
  an honest INTERIM at the time it shipped, never a claim that mobile-first
  was satisfied) — this was previously an open gap here. **RESOLVED
  2026-08-30** (`01.2-09`, founder ruling `approve`): the phone-first pass
  is now specified band by band in § "Mobile contract" above, drawn against
  the canon and ruled on by the founder rather than generated fresh a third
  time. This bullet stays in place to record where the gap was and when it
  closed, rather than silently disappearing — see § Mobile contract for the
  contract itself. **Implemented 2026-08-30** (`01.2-10`): the `ReportLayout`
  union, `useReportLayout()` and the band-by-band changes above shipped
  against this contract. One more fact belongs on the record here because it
  changes HOW the phone layout is reviewed, not just that it was built:
  `apps/web/src/design/DesignPreview.tsx` gained a "Живий звіт" lens that
  renders the REAL `ReportView` component on `FROZEN_REPORT` with no
  `steamAccountId` — zero fetch — so the founder's own phone-width
  walkthrough (still outstanding; see the last "Acceptance criteria"
  bullet above) is now performable on `#/design` with no database running
  at all, closing the gap this phase has recorded as blocked in every
  prior session.
- **The whole Tier-2 shell** (header, особистий кабінет, pagination,
  filtering, footer, the misplaced feedback box) — `docs/BACKLOG.md` row 8
  is its only home, by founder decision.
- **The damage TYPE decode is REOPENED by founder ruling (2026-08-23) — it
  is not dead.** SPEC-0056's own numbers are the failure of an INSTRUMENT,
  at a bar that still stands: referee 1 (plain attacks) gave 98.00%/97.38%
  against a pre-registered ≥99% bar — one point short, not a rout — and
  referee 2 clears at 99.92%/100% but names nothing, because it is a
  SUBSET of referee 1 that excludes precisely the entries breaking it
  (`docs/specs/0056-damage-type-enum-decode.md`). `docs/ANALYSIS-ROUTES.md`
  files the question `open`, not `killed`, with a <57-day disk deadline and
  its own reopening condition in the repo's words: «What would move it is
  a referee that is NOT a subset of «attacks»» — never a narrower
  population; entry point `pnpm probe:damage-enum` §1 and the
  `--census-combatlog` dump. A reopening clears that FRESH pre-registered
  bar with such a referee — it does not reuse SPEC-0056's failed one, and
  it stays OUT OF SCOPE for SPEC-0083 itself: this is a report-LAYOUT
  contract, and the decode is parser/data work that must carry its own
  pre-registered bar and control, becoming its own spec and its own plan
  rather than an addition to this spec's `## Scope`, acceptance criteria,
  or `## Data & dependencies`. Until such a decode ships, the report draws
  NOTHING as phys/magic/pure data — `ux-audit.md` §D is explicit: «фіз/
  магія/чиста ПОКИ НЕ малювати як дані — enum типу урону ще не декодований
  (спершу проба); можна закласти МІСЦЕ під нього з плейсхолдером.» The
  damage drill-down itself lives in the `breakdown` view («Подробиці»), not
  in the «Звіт» bands this spec governs — the placeholder slot is that
  view's business, named here, not specified here.
- **The dealt-vs-mitigated parser extension**
  (`m_flPhysicalArmorValue`/`m_flMagicalResistanceValue`) — DEFERRED to its
  own spec after Phase 1.2 closes, per the founder's `defer` at
  `01.2-04-SUMMARY.md` Task 3.
- **«Хронологія»'s own analysis** — SC4 requires the view survive this
  rebuild unchanged structurally; improving what it teaches is Plan 03's
  territory, not this spec's.
- **Browser back/forward is NOT handled by `useScrollResetOnRoute`
  (Plan 06 Task 3).** The hook resets scroll to the top on a change of the
  route's identity — a different match view, surface, room token or topic —
  which removes the OTHER half of the founder's navigation complaint (the
  first half, expand-in-place findings, is Task 1's). A browser history POP
  already restores its own prior scroll position, and overriding that would
  trade one navigation annoyance for a worse one. Distinguishing a push from
  a pop needs a `popstate` listener, which is a bigger change than this
  complaint justifies — left as a known, named limitation rather than
  shipped silently. `01.2-06-SUMMARY.md` carries this line for
  `docs/BACKLOG.md` row 8 to pick up (Plan 07 Task 3, the phase's single
  writer of that file).

---

**Founder decision — Task 1 (`01.2-05`):** `adopt` — «#/design - ок,
продовжуй» (2026-08-22). No amendments of his own were named; the
reconciliations above (view-count mismatch, vocabulary, room re-scope,
mobile-first gap, the now-moot frames-above-damage ordering, the
empty-header carry-forward) are evidence-forced corrections against the
design's own material and against what changed after it was drawn — not
founder preferences he stated.

**Provenance — corrected 2026-08-23.** Of the four Claude Design source
files, the session that froze this spec DID reach the canonical project
«DotaCoach — Screens» (`2bda625e-ea42-49a7-9413-1010b4111926`) and read
two: `ux-audit.md` and `README.md`. **Not read:** `Match.dc.html`
(80,961 B), `study-Report-Directions.dc.html`, `sketch-Overview.dc.html`.
Two facts came from that read, attributed to it rather than to the
ROADMAP's own citations: (a) `study-Report-Directions.dc.html` and
`sketch-Overview.dc.html` are **ARCHIVE**, not current screens — the
project's own README says so, and direction 1c was taken into
«Хронологія»; the current canonical screen is `Match.dc.html` (already
named above). (b) `ux-audit.md` §D is the source of the «reserve the slot,
draw no data» rule cited in the damage-type-decode non-goal above. Where
this spec might cite `ux-audit.md`, its §A figure «195 із 1410 звітів
мають рівно 2 інсайти (13.8%)» is a 2026-08-12 snapshot against a corpus
now at 1,633 — flagged here rather than quoted, precisely because it is
stale. Nothing in this spec is built from an assumption about what the
three unread files say beyond what the ROADMAP already quotes
(§«THE DESIGN ALREADY EXISTS AND WAS NEVER TAKEN»).
