# Spec: the match page's other four views, and the report's states at full size

- **Status:** draft — 2026-08-13, awaiting founder approval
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

- **In scope:** the four remaining views; the thin-report and no-rank states of
  «Звіт» drawn at full size; and the moment-detail panel «Хронологія» opens.
- **Out of scope:** «Кімната» beyond a marked placeholder — the room is
  specced separately and is large (PRODUCT.md T1). Any new detector, any change
  to what a report may say, any new endpoint that would cost a vendor call.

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

**So this spec must define the rule, not discover it.** Proposed, and the number
is the one to argue about: a report is thin when it carries **fewer than four**
insights — the same threshold `analyze.ts` already uses to decide the coverage
note exists, so the screen and the engine agree by construction instead of by
coincidence.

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

### The mono size ramp stops at 11px

The drawn tables use 12/13/14/16px mono for figures; `theme.css` offers
`text-label` (11px) and `text-label-sm` (10px) and nothing between. Three
options, and the spec must pick one rather than leave arbitrary values in the
markup: extend the ramp with named steps; map the tables onto the existing
`text-num` (22px) / `text-label` pair; or accept that mono tables are a new type
role and give it its own token. **Recommended: extend the ramp**, because the
drawn screens use four distinct sizes deliberately and collapsing them to two
would change the design rather than implement it.

### Free surface area

`report.measuredFacts` and `report.storyEngagement` are served and rendered by
nothing. Either is a candidate for the timeline or the report; taking neither is
also a decision, and should be a stated one.

## Behaviour (the contract)

To be written once the founder rules on the open questions below. The shape is
fixed by SPEC-0060: each view is `#/match/<id>/<view>`, each appends one entry
to `MATCH_VIEW_IDS`, and an unknown view still resolves to `report`.

## Open questions for the founder

1. **The thin-report threshold**: fewer than four insights, as proposed above,
   or a different line?
2. **The mono ramp**: extend it with named steps, or map onto what exists?
3. **«Кімната»**: ship a marked placeholder view now, or leave the view out of
   `MATCH_VIEW_IDS` until its own spec lands? A view that says «this does not
   exist yet» is honest; a view that is absent is quieter.
4. **`measuredFacts` / `storyEngagement`**: take one, or record deliberate
   silence?

## Acceptance criteria (testable)

To be filled in with the behaviour section. The ones already known:

- [ ] No number on any view comes from anywhere but the served payload; the
      placeholder states render angle-bracketed mono placeholders, never a zero
      and never a plausible figure.
- [ ] A thin report renders its own composition, and a test asserts the
      threshold rather than a screenshot.
- [ ] A no-rank report still states the rank state in the header, and a test
      fails if that line is dropped when the comparative half is.
- [ ] Every assertion uses an accessible query.

## Fair-play check

Post-match only, and clean: every view reads data already banked from finished
matches. The freeze-frame view keeps its SPEC-0021 property — unrevealed enemy
positions are filtered out of the DOM, not hidden by style. No live surface, no
GSI, no game-client contact.

## Data & dependencies

No new endpoint and no vendor call. Reads `Report` (already served),
`GET …/freeze-frames` and `GET …/damage` (both already served, both zero-cost).
Possibly new type tokens in `packages/ui/src/theme.css`, per open question 2.

## Non-goals / future

- The room itself (PRODUCT.md T1) and the friends checkpoint it gates.
- The two actions the report mockup draws — «Спитати коуча "чому"» and «Показати
  на хронології» — which are features that do not exist. They stay marked
  `proposal` in the design project and are not built here.
- Decoding the damage-type enum. SPEC-0056 measured it and the founder chose not
  to name it; this spec draws the column and leaves it unnamed.
