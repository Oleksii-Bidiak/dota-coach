> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the match page's other four views, and the report's states at full size

- **Status:** implemented — 2026-08-13 (approved the same day; all four open
  questions closed in session, plus two more the implementation opened and the
  founder closed — see «Decisions taken at implementation» below)
- **Owner:** founder
- **Related:** SPEC-0060 (the shell and the view row this appends to), SPEC-0021
  (freeze-frames), SPEC-0045/0046 (the damage and modifier streams), SPEC-0054
  (the uncalibrated player's report), SPEC-0056 (the damage-type enum, still
  undecoded), `.claude/rules/analysis-quality.md` (what a report may say),
  `docs/BACKLOG.md` (report thickness, 195/1410).

## Problem / why

The match page has one view. The founder drew five — Звіт · Хронологія ·
Розгортка · Стоп-кадри · Кімната — and two states of the report at full size:
«тонкий звіт» and «звіт без рангу».

The report states are the urgent half. **195 of 1410 reports carry exactly two
insights (13.8%)**, and on many of them the second is the data-coverage line.
That is a content defect with a backlog entry of its own, but it has a design
half: an honestly thin report currently looks _broken_ rather than _short_. The
same is true of a report without a bracket — SPEC-0054 shipped it, and dropping
the comparative half silently makes a report look thinner rather than more
honest.

## Scope

- **In scope:** three of the four remaining views — «Хронологія», «Розгортка»,
  «Стоп-кадри»; the thin-report and no-rank states of «Звіт» drawn at full size;
  and the moment-detail panel «Хронологія» opens.
- **Out of scope:** «Кімната» entirely, including as a placeholder view
  (founder, 2026-08-13). The room is a large spec of its own (PRODUCT.md T1) and
  the view row appends with no URL migration, so waiting costs nothing. Also out:
  any new detector, any change to what a report may say, any new endpoint that
  would cost a vendor call, and `measuredFacts`/`storyEngagement`.

## The data that exists, stated before the design

Every one of these was measured on 2026-08-13. A spec that got them wrong would
draw a screen the data cannot fill.

### «Хронологія» has no data source of its own

`TimelineMoment` and `FROZEN_TIMELINE` live only in
`apps/web/src/design/fixture.ts` — a dev mockup. The real temporal data is
exactly two things: `CoachInsight.timestamps` (already served with every
report) and the freeze-frame seconds. **That is enough for a lens and not for a
second set of facts**, which is the correct outcome: the timeline is the same
findings laid out in time, never new ones.

One trap the mockup contains and this spec must not copy: its rows read «Смерть
від Snapfire» at 5:24 and «Смерть від Disruptor» at 7:07. The report itself says
only «2 смерті до 10:00 (о 5:24, 7:07). Вбивали: Snapfire, Disruptor» — the
pairing of time to killer is **not** in the insight. It IS in the freeze-frame
payload, which carries `deathTimeSeconds` and `killerHeroId` together. So the
pairing is available and honest — but only from that source, and a timeline that
inferred it from the insight's two lists would be inventing an association,
which is the same defect class as inventing a number.

### «Розгортка» will never have data for the canonical match

The DAMAGE stream comes from parsed replays, replays die in under 57 days, and
the bank holds 192 damage rows — all public-cohort games. `data/parsed` contains
one match, `8925566573`, and it is not one of the three canonical ones. This is
**not** a gap one dump closes: that replay no longer exists.

Therefore the moment-detail panel and the breakdown draw **placeholders**, and
that is the correct state rather than a compromise — the structure of the panel
is the work, not the figures in it.

Also unavailable and drawn as a named placeholder rather than data: the damage
TYPE. `damageCategory` holds 382 distinct values and neither enum was decoded
(SPEC-0056 closed on «не називати»). The column exists with `<не названо>`.

### «Тонкий звіт» has no flag in any type

There is no `thin`, `isThin` or `thinReport` anywhere in `core`, `api` or `web`.
What a UI can observe is exactly two things: `report.insights.length`, and the
presence of an insight with `id === "macro.data-coverage"`. That note is itself
conditional — `analyze.ts` only pushes it when fewer than four SUBSTANTIVE
insights survive, and it is a `minor` that the 7-cap trims first.

**So this spec defines the rule, it does not discover it.** DECIDED: a report is
thin when it carries **fewer than four** insights — the same threshold
`analyze.ts` already uses (`MIN_INSIGHTS = 4`) to decide the coverage note
exists, so the screen and the engine agree by construction instead of by
coincidence. A report that draws the short composition is exactly a report the
engine already judged short; any other number would create two definitions of
«thin» that can disagree with each other.

Rejected with the reason recorded: **exactly two insights** (the population the
thickness defect measured, 195/1410) would leave a three-insight report drawing
the full-size composition while the engine already thought it insufficient; and
**the presence of `macro.data-coverage`** is unreliable as a signal, because it
is a `minor` that the seven-cap trims FIRST — the note can vanish precisely as a
report thickens.

### «Звіт без рангу» is `bracket === undefined`

Plus `metric === undefined` on every insight (pinned by
`apps/api/src/routes/reportUncalibrated.test.ts`). `BRACKET_UNRESOLVED` is gone
from the code. The rank state is already stated in the report header
(`ReportView.tsx`), which is the ONE place it is guaranteed to appear — the
coverage note is not guaranteed. A full-size design pass must keep that property.

### There is no `GET /api/reports/:matchId`

A report is obtainable only by `POST /api/reports`. Entering a match URL
therefore POSTs. That is already true of the shipped SPEC-0060 page and is
acceptable — the server serves a stored report without spending anything — but
it must be stated, because a reader will assume a URL means a GET.

### The mono size ramp — two steps missing, not four

The drawn tables use 12/13/14/16px mono for figures. The first reading of this
was that the ramp stops at 11px and all four are missing; **that was wrong, and
the correction makes the problem cheaper**. Sizes in `theme.css` are
family-agnostic — `font-mono text-copy-xs` already renders 14px mono, and
`text-copy-sm` renders 15px. Only **12px and 13px** have no step.

DECIDED: add exactly those two steps to the ONE shared ramp — never a parallel
mono ramp, which would be two rows of sizes to keep in agreement by hand. The
four drawn sizes carry hierarchy inside a dense table; collapsing them to the
two that exist would change the design rather than implement it.

### Free surface area, deliberately left alone

`report.measuredFacts` and `report.storyEngagement` are served with every report
and rendered by nothing.

DECIDED: **this spec takes neither, and the reason is the point.** It is a
composition spec. `measuredFacts` is measured numbers with no teaching source
attached — precisely the material that could buy a report THICKNESS without
buying it a mechanism, which `.claude/rules/analysis-quality.md` calls the
founding defect wearing a metric as a disguise. A thin report that stopped
looking thin without becoming more useful is a worse outcome than a thin report
that looks honestly short. `storyEngagement` is a better candidate on its merits
— it answers what the player wrote, so it is dialogue rather than filler — but it
is new behaviour, and new behaviour does not enter through a spec about layout.
Both belong to a probe and a spec of their own.

## Behaviour (the contract)

The shape is fixed by SPEC-0060: each view is `#/match/<id>/<view>`, each appends
one entry to `MATCH_VIEW_IDS`, and an unknown view still resolves to `report`.

**This spec ships THREE new views, not four.** «Хронологія», «Розгортка» and
«Стоп-кадри» join `MATCH_VIEW_IDS`; «Кімната» does not.

Detailed per-view behaviour is written against the founder's screens during
implementation, and every figure on every one of them traces to the sources
enumerated above. Nothing here may draw a number the payload does not carry.

_[amended 2026-08-16 by SPEC-0072: «Стоп-кадри» left `MATCH_VIEW_IDS` when
the freeze-frames layer was deleted — `["report", "timeline", "breakdown"]`
now; an old `#/match/<id>/frames` bookmark resolves to the report through the
existing unknown-view rule. «Хронологія»'s killer pairing switched sources in
the same wave: the report's own episodes carry the death second and the
killer together, so the frames fetch is gone and the pairing reaches
parse-covered matches too. The DEATH_INSIGHT_IDS guard is unchanged.]_

_[implemented as: `MATCH_VIEW_IDS = ["report", "timeline", "breakdown",
"frames"]`, with one component per view in `apps/web/src/match/`.
**«Хронологія» builds one row per (insight, timestamp) pair**, sorted by
second — an insight naming two seconds names two moments — and its detail panel
has exactly two shapes, which are the payload's rather than a design choice: a
moment a freeze-frame stands at is a DEATH and may name who dealt the damage;
any other moment is a measurement and shows the insight's own `metric`, both
halves of it. The per-moment source rows are angle-bracketed placeholders.

**Review caught the invented association this spec exists to prevent, in a form
the spec had not imagined.** The first version paired a killer to a moment
whenever a freeze-frame stood at the same SECOND — and seconds are shared
between findings: `mid.farm-flatline` marks the start of a window that a death
very plausibly caused, so a frame at that second would have printed «джерело
урону: X» beside «Фарм зупинився» and asserted a link nothing in the payload
makes. Fixed with `DEATH_INSIGHT_IDS` in `packages/core/src/analysis/
detectors.ts`, beside the detectors that fill those timestamps: which findings
are about deaths is analysis knowledge, and a screen carrying that list would
drift the first time a death detector is added. The spec's own warning was about
two lists inside ONE insight; the same defect was available BETWEEN two
insights, and only a test with a colliding second finds it.
**«Розгортка» and «Стоп-кадри» are the existing `DamageSection` and
`FreezeFramesSection`, moved** — not rewritten — plus, on the breakdown, the
damage-type block that says `<не названо>`. The signed-out state is said ONCE
for the whole page rather than four times: no view of a match has anything to
draw without an account.]_

## Decisions (founder, in-chat 2026-08-13)

All four questions this draft opened are closed. Each is written into the
section it belongs to; collected here so a reader sees them as a set:

1. **Thin report = fewer than four insights**, matching `analyze.ts`'s own
   `MIN_INSIGHTS`. Two rejected alternatives recorded above with their reasons.
2. **The mono ramp gains exactly two steps, 12px and 13px**, in the one shared
   ramp — and the count is two rather than four because sizes are
   family-agnostic, which the draft had got wrong.
3. **«Кімната» stays out of `MATCH_VIEW_IDS`.** SPEC-0060 already proved the
   view row appends with no URL migration, so nothing is lost by waiting. A
   `proposal` chip is honest inside Design; in a shipped product a tab that does
   nothing is noise for however long the room's own spec takes — and the room is
   large (PRODUCT.md T1, and it gates the friends checkpoint).
4. **Neither `measuredFacts` nor `storyEngagement` is taken**, with the reason
   recorded above rather than left as silence.

## Decisions taken at implementation (founder, in-chat 2026-08-13)

Two questions the spec text did not answer, both user-visible, so both were
asked rather than defaulted:

5. **The freeze-frames and the damage table MOVE out of «Звіт».** They hung
   below the report; drawing them there as well as on their own views would
   show the same content twice and make the view row decoration. The old rule
   that ordered them — frames above damage, because a freeze-frame asks a
   question and a dashboard only shows numbers — is retired rather than broken:
   they no longer share a screen to be ordered on, and the view row's own order
   is the founder's own drawing.
6. **The stat strip on «Звіт» is NOT built.** The mockup draws K/D/A ·
   Тривалість · cs@10 · Участь у вбивствах, and `Report` carries none of them:
   they live in `measuredFacts`, which decision 4 forbids, or in the match-list
   payload, which this page does not fetch. Four cells of `<…>` on a SUCCESSFUL
   report would read as breakage, and inventing them is the thing this spec
   spends most of its words preventing. The strip returns with a source, in a
   spec of its own.

## Acceptance criteria (testable)

- [x] No number on any view comes from anywhere but the served payload; the
      placeholder states render angle-bracketed mono placeholders, never a zero
      and never a plausible figure. (`MatchTimelineView.test.tsx` — including
      that «7:07» gets NO killer, because the pairing exists only in the
      freeze-frame payload and the insight's two lists are independent.)
- [x] A thin report renders its own composition, and a test asserts the
      threshold rather than a screenshot.
- [x] A no-rank report still states the rank state in the header, and a test
      fails if that line is dropped when the comparative half is.
- [x] A report with exactly three insights draws the SHORT composition and one
      with four draws the full one — the threshold asserted at its boundary,
      which is the only place an off-by-one can hide.
- [x] `MATCH_VIEW_IDS` gains three entries and not four; a test names the ids,
      so «Кімната» cannot arrive by accident before its spec does. It also
      asserts that `#/match/<id>/room` still resolves to the report, which is
      what makes the room's absence cheap.
- [x] The two new ramp steps exist as tokens and no view carries an arbitrary
      `text-[13px]`-shaped value. (`designTokens.test.ts`, both halves.)
- [x] Every assertion uses an accessible query.

_[implemented as: the thin threshold is `MIN_INSIGHTS`, **exported from
`packages/core/src/analysis/analyze.ts`** rather than restated in the app — the
spec's own argument was that screen and engine must agree by construction, and
a copied `4` cannot.

**One consequence of that choice, measured in the code rather than guessed, and
recorded because it is not obvious from either side.** The two counts are not
the same count. `analyze.ts` decides the coverage note exists by counting
SUBSTANTIVE insights — `CONTEXT_INSIGHT_IDS`, which is `macro.rotations` and
`macro.gifted-space`, excluded — and then **pushes the note and re-selects**.
The screen counts `report.insights.length`, which is what a UI can observe, as
this spec's own «thin report has no flag» section says. So a report with three
substantive findings gains the note, lands at four, and draws the FULL
composition even though the engine had just judged it short. Reports at two
insights — the 195/1410 population this spec was written for — are thin under
both counts, so the state does the work it was built for; the boundary case sits
one step above it.

Left as the spec wrote it rather than fixed here: the alternative is to teach
the view which ids are context and whether one of them is a note about the other
insights, which puts analysis knowledge in a screen. If the boundary matters, it
is a change to what the engine EXPORTS, not to what the view counts.]_

## Fair-play check

Post-match only, and clean: every view reads data already banked from finished
matches. The freeze-frame view keeps its SPEC-0021 property — unrevealed enemy
positions are filtered out of the DOM, not hidden by style. No live surface, no
GSI, no game-client contact.

## Data & dependencies

No new endpoint and no vendor call. Reads `Report` (already served),
`GET …/freeze-frames` and `GET …/damage` (both already served, both zero-cost).
Two new size tokens in `packages/ui/src/theme.css` (12px and 13px), per decision
2 — and no other token, because the ramp already covers 14px and 15px for any
family.

## Non-goals / future

- The room itself (PRODUCT.md T1) and the friends checkpoint it gates. It is not
  in this spec even as a placeholder view.
- `measuredFacts` and `storyEngagement`, per decision 4 — a probe and a spec of
  their own, not an addition to a layout spec.
- The two actions the report mockup draws — «Спитати коуча "чому"» and «Показати
  на хронології» — which are features that do not exist. They stay marked
  `proposal` in the design project and are not built here.
- Decoding the damage-type enum. SPEC-0056 measured it and the founder chose not
  to name it; this spec draws the column and leaves it unnamed.
