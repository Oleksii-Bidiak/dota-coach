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

The founder's 2026-08-22 ruling is explicit: «звіт після гри часто читають з
телефона… це різні дизайни, а не різні брекпойнти» — mobile-first, stated
per band rather than as a breakpoint note:

- **Stat strip — the one band with existing evidence.** The adopted lens
  already carries a phone fallback transcribed from the design:
  `grid-cols-2 sm:grid-cols-4`. Below the Tailwind `sm` breakpoint the strip
  shows 2 columns; at or above it, 4 columns. This is preserved as the
  contract. (Column COUNT is independent of CELL count — see band 1; a
  2-cell report on a wide viewport simply fills half the 4-column grid.)
- **Verdict narrative truncation on phone — UNDESIGNED.** No artifact read
  this session (the in-repo transcription, or the ROADMAP's own citations of
  the four Claude Design source files) specifies whether the narrative
  paragraph truncates on a phone width. Named honestly as a gap rather than
  guessed at; see `## Non-goals / future`.
- **Episodes band collapse-by-default on phone — UNDESIGNED as a band-level
  behaviour.** The 2D reconstruction affordance is already collapsed by
  default on every viewport (today's code, unconditional on width); whether
  the episode CARD LIST itself should collapse into a summary specifically
  on a phone width has no answer in any artifact read this session. Named as
  a gap, not decided here.
- **The genuinely phone-first VISUAL pass the founder's ruling asks for —
  beyond the one breakpoint fallback above — is undesigned.** No artifact
  read this session draws a report that is shaped differently for a phone
  rather than merely narrower. This is the honest state of the material, not
  an oversight; see `## Non-goals / future` for what Plan 06 should ship
  instead.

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
- [x] Below the Tailwind `sm` breakpoint the stat strip shows 2 columns; at or above it, 4 columns — the one phone rule with existing evidence in the adopted lens, asserted by the rendered class list rather than by emulating a viewport.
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
  fallback the adopted lens already carries (`grid-cols-2 sm:grid-cols-4` on
  the stat strip), is undesigned. The founder's own ruling is explicit that
  «звіт після гри часто читають з телефона… це різні дизайни, а не різні
  брекпойнти» — and no artifact read this session draws that different
  design. Plan 06 ships the breakpoint fallback as an honest INTERIM, never
  a claim that mobile-first is satisfied.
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
