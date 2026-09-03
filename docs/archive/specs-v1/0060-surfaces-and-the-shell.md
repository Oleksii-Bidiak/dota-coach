> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the navigation becomes surfaces, and the shell moves to `packages/ui`

- **Status:** approved — 2026-08-13 (founder, in-chat: nav = surfaces only,
  match = views on one page, `#/focus` folds into progress, `#/learn` stays a
  rail link, wordmark stays 11px/.16em, subscription = coverage only)
- **Owner:** founder
- **Related:** SPEC-0059 (the token layer this sits on), SPEC-0016 §A (the hash
  router and the curriculum), SPEC-0011 (`#admin` and the operator console),
  SPEC-0036 (capture coverage — the only data the subscription surface has),
  SPEC-0046 (freeze-frames above damage), ADR-0018 (the name is deferred, so the
  wordmark is a prop and not a brand), `docs/BACKLOG.md` «Claude Design pipeline
  probe», `.claude/rules/frontend.md`, `packages/ui/CLAUDE.md`.

## Problem / why

The product has one screen. `apps/web/src/App.tsx` holds four `<main>` elements
that are the same 512-pixel column, and the signed-in one stacks everything a
user has — match picker, report, freeze-frames, damage, progress, period
analysis, feedback, account, privacy — in a single vertical run. Navigation is
two links in the corner of a heading.

That shape has a failure mode the founder named directly: **the nav grows every
time a data layer is added.** Freeze-frames, damage, and the timeline are not
siblings of «progress» — they are ways of looking at one match. Treating them as
pages is what makes a nav unreadable by the fourth one, and there are five
coming (SPEC-0061).

The founder rebuilt the screens in Claude Design around a different structure
and ruled on it: **top-level navigation is only app surfaces; everything about
ONE match is views on a single match page.** «Звіт без рангу» and «тонкий звіт»
are states of the report, not pages. This spec puts that structure in the code
and moves the existing content into it **unchanged**.

## Scope

- **In scope:** a shell component in `packages/ui`; the three surfaces («Вхід і
  матчі», «Прогрес і фокус», «Підписка»); a match page addressed by URL with a
  view row that today carries exactly one view; the 1080 container; the route
  grammar; and the mechanical move of today's sections under the new surfaces.
- **Out of scope:** the other four match views and the new report states — that
  is SPEC-0061, and this spec exists partly to make it cheap. The rest of the
  design system (SPEC-0062). The light theme (SPEC-0063). Any change to what a
  report may say, to any endpoint, or to any core type.

## Behaviour (the contract)

### The route grammar

| fragment                                       | resolves to                                                            |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| `#/`, `""`, `#code=<…>`, anything unrecognised | «Вхід і матчі»                                                         |
| `#/progress`                                   | «Прогрес і фокус»                                                      |
| `#/focus`                                      | «Прогрес і фокус» — the catalogue now lives inside it                  |
| `#/subscription`                               | «Підписка»                                                             |
| `#/match/<digits>`                             | the match page, view `report`                                          |
| `#/match/<digits>/<view>`                      | that view; an unknown view is `report`                                 |
| `#/learn`, `#/learn/<topic>`                   | the curriculum — unchanged, and NOT a surface                          |
| `#admin`, `#/admin`                            | the operator console — unchanged                                       |
| `#/design`                                     | the dev-only preview — unchanged, still gated on `import.meta.env.DEV` |

**There is still no 404, and the rule is unchanged in substance:** the fragment
is also a credential transport — a Steam sign-in returns as `#code=<…>` — so an
"unknown route" page would appear in the middle of a _successful_ sign-in. The
unknown-view fallback is the same sentence applied one level down, and is
written next to it so that a later reader cannot fix one and leave the other.

`#/focus` resolving to the progress surface is a **resolution, not a redirect**:
no history entry, no flash, and an operator bookmark keeps working. The focus
catalogue is a section of that surface, so the old URL still lands on the
content it named.

`matchId` is parsed as digits and accepted only if `Number.isSafeInteger` — a
30-digit fragment must not become `Infinity` inside a query key. A rejected id
falls to «Вхід і матчі», like any other unrecognised fragment.

### The shell

One shell renders every product screen: a mono rail carrying the wordmark, the
screen name, an optional right-aligned context line, optional chips and an
actions slot; a navigation row of the three surfaces; **optionally** a second
navigation row of views; and a 1080-wide body.

- **A shell with no views is the ordinary case, not an edge case.** Three of the
  three surfaces have none, and so does the curriculum. When there are no views,
  the second row is not rendered at all — not an empty labelled landmark.
- **Both navigations are named, and the names come from the caller.**
  `packages/ui` holds no dictionary, so the accessible names arrive as props.
  Two unlabelled `<nav>` landmarks on one page are indistinguishable to a screen
  reader; the props are typed so that a view row without a label is a **compile**
  error, not a review note.
- Exactly one destination per navigation carries `aria-current="page"`. A page
  that is not a surface (the curriculum) marks none.
- Views are **links**, not buttons. A view is an addressable location, so
  middle-click, the back button and a copyable match-view URL all follow for
  free.
- The screen name is the page's only `h1`. Body content already starts at `h2`.

### What moves, and what must not move with it

The content of every existing section is unchanged. Only its address changes.

| surface                 | holds                                                                             |
| ----------------------- | --------------------------------------------------------------------------------- |
| «Вхід і матчі»          | tagline, the player-story field, `MatchList`, `AccountPanel`                      |
| «Прогрес і фокус»       | `ProgressView`, the period controls and `PeriodReportView`, the focus catalogue   |
| «Підписка»              | capture coverage (SPEC-0036) and an honest sentence about what does not exist yet |
| match page, view «Звіт» | the late-story note, `ReportView`, `FreezeFramesSection`, `DamageSection`         |

**Freeze-frames stay above damage.** That order is a founder decision — a
freeze-frame asks the player a question, damage only shows numbers, and putting
the dashboard where the coaching goes inverts the product. It has survived so
far as a comment next to two adjacent JSX blocks; moving those blocks into a new
file is exactly how such a decision gets flipped silently, so this spec makes it
**asserted**, not commented.

**Capture coverage is stated on TWO surfaces, and that is not a slip.** The
account panel on «Вхід і матчі» already said it before this spec, and «Підписка»
is the surface the sentence properly belongs to. Both are kept — moving it would
be a redesign of the account panel, which this spec explicitly does not do — and
they share one helper so the two can never drift into two different answers
about the same account. Whether the account panel should eventually stop saying
it is a product call, recorded here rather than made here.

**«Підписка» invents nothing.** The subscriptions table is empty and no plan
name or price exists anywhere in the code. The surface renders the coverage
states that are real and says plainly that there is no subscription yet. A
plausible invented price in a mockup is the same defect class as an invented
GPM, one step closer to the user.

**The surface navigation is constant.** Today the focus link appears only once
an account exists. A surface that appears and disappears with a session teaches
the user that the product changes shape; a constant nav whose surfaces explain
their own signed-out state does not.

### Edge cases / failure modes

- **The sign-in exchange must outlive the route.** The `#code=` exchange
  currently runs inside the signed-in screen's own component. Once screens are
  per-route, an exchange that only mounts on one route loses the session for any
  other landing. It moves above the router, where a hash change cannot remount
  it.
- **The player-story snapshot crosses a navigation.** Picking a match becomes a
  hash change, so the SPEC-0018 snapshot taken at pick time has to survive it.
  Reloading directly on a match URL loses an unsent draft; that is accepted for
  MVP and already has its escape hatch — the report says out loud when a story
  did not ride along, with regenerate beside it.
- **The design-preview fold is fragile by construction.** Its guard reads
  `App.tsx` as _text_. Rewriting that file can defeat a measured 2.87 KB win
  without any test noticing except that one, so the ternary stays in that file,
  no `./design/` import is added, and no rail link points at `#/design`.
- **Styling that only fails in production.** The shell's classes now live in
  `packages/ui`, which Tailwind does not scan without the `@source` line —
  `pnpm dev` and every test look perfect while the build ships it unstyled.
  Checked against `dist`, the same way the `Card` extraction was checked on
  2026-07-28.
- **`max-w-[1080px]` and `dc-grain` change sides.** They are preview-only today
  purely because `index.css` carries `@source not "./design"`. After this spec
  they are ordinary production classes, and any check that asserted their
  absence from the built CSS is asserting the opposite of the truth.

## Acceptance criteria (testable)

- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.
- [ ] A shell rendered with no views exposes exactly **one** navigation, and no
      navigation named for views.
- [ ] A shell rendered with views exposes exactly **two** named navigations, and
      exactly one `aria-current="page"` link in each.
- [ ] A shell whose page is not a surface (the curriculum) marks **no**
      destination current.
- [ ] Passing views without an accessible name for them does not compile.
- [ ] `#/progress`, `#/focus` and `#/subscription` each resolve to their surface;
      `#/focus` resolves to progress rather than redirecting.
- [ ] `#/match/8879735392`, `#/match/8879735392/report` and
      `#/match/8879735392/nonsense` all render the match page on the report view;
      `#/match/abc` and a 30-digit id fall to «Вхід і матчі».
- [ ] `#code=<…>` still resolves to the default surface **and** still exchanges —
      asserted after the router change, not only before it.
- [ ] On the match page the freeze-frames region precedes the damage region in
      document order, asserted by position rather than by comment.
- [ ] A story typed before picking a match still reaches `requestReport` after
      the navigation.
- [ ] `apps/web/src/design/route.test.ts` passes unmodified.
- [ ] **Manual, and stated as manual** — nothing in the suite runs a build, so
      these two are checked by hand after `pnpm --filter @dotacoach/web build`,
      the same way SPEC-0059's Cyrillic check is: `DesignPreview` does not
      appear in `apps/web/dist`, and `apps/web/dist/assets/*.css` **contains**
      the 1080 container class — the proof that the `packages/ui` emission path
      still works end to end. Note the escaping trap: the generated CSS carries
      `.max-w-\[1080px\]`, so a grep for the unescaped string lies.
- [ ] No literal Tailwind palette class in either tree
      (`apps/web/src/designTokens.test.ts` stays green).
- [ ] Every assertion above uses an accessible query — role, accessible name, or
      visible text. No CSS class, no `data-testid`.

## Fair-play check

Not applicable in substance and clean by construction: this is navigation and
presentation. No new data, no vendor call, no GSI, no game-client contact,
nothing that runs during a match. The surfaces are the same post-match surfaces
at different addresses, and what they may say is unchanged and still governed by
`.claude/rules/analysis-quality.md`.

## Data & dependencies

No API change, no core type change, no DB table, **no new npm dependency** — the
hash router stays hand-rolled. One new component in `packages/ui`, new UI
strings in both dictionaries, and new modules in `apps/web` that hold code moved
out of `App.tsx`.

## Non-goals / future

- The other four match views — «Хронологія», «Розгортка», «Стоп-кадри»,
  «Кімната» — and the thin-report and no-rank states at full size (SPEC-0061).
  The view row exists here with one entry precisely so that adding them is an
  append with no URL migration.
- The rest of the design system (SPEC-0062), including the components the drawn
  screens use that `packages/ui` does not have yet.
- The light theme (SPEC-0063). The shell takes a generic actions slot rather
  than a named toggle prop, so the toggle lands in one line without touching the
  shell's contract — a named hole shaped like a component that does not exist is
  worse than no hole.
- **The wordmark stays at the existing tokens** — `text-label` (11px) and
  `tracking-label` (.16em). The 12px/.18em in the older mockups is a
  sketch-era artefact: it survives only in `sketch-Overview.dc.html` and
  `sketch-Match-Room.dc.html`, which are pre-token files still naming Archivo
  and Instrument Serif, the two faces retired on 2026-08-13 for carrying no
  Cyrillic. Every current screen, including the founder's own `Shell.dc.html`,
  draws it through the token. Recorded here so the question does not return.
