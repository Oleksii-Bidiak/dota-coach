> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the rest of the design system moves into `packages/ui`

- **Status:** implemented — 2026-08-13, with ONE criterion deliberately not met
  and queued instead (the design-project correction, see the last acceptance
  line and its note). All twenty-four components are ported with
  accessible-query tests, and the rule is amended in both homes. Approved
  2026-08-13 (founder, in-chat: port all of it, and the narrow rule-of-three
  exemption below is accepted as drafted).
- **Owner:** founder
- **Related:** SPEC-0059 (the token layer these sit on), SPEC-0060 (the shell,
  the first component ported this way), SPEC-0063 (the light theme, which needs
  `ThemeToggle` from here), `packages/ui/CLAUDE.md`, `docs/WORKFLOW.md`
  §«Claude Design → `packages/ui`», `.claude/rules/code-quality.md` (rule of
  three).

## Problem / why

The design system carries **29 component files**; `packages/ui` carries seven.
The founder's ruling is to port all of it — «в ході розробки все пригодиться».

That ruling collides head-on with a rule this repo states twice, in the same
words, in two places: **a component earns a place in `packages/ui` on its third
real duplication, not on the first hunch that it might be shared.** Porting
twenty components no screen uses is the exact thing that rule forbids.

So the rule has to change, deliberately and in writing, or the port is a
standing contradiction that the next review will fairly fail. That is the first
deliverable of this spec, not an afterthought.

## What the design system actually contains (measured 2026-08-13)

Its own `readme.md` is the source, and it is more honest than a reader might
expect — it grades every component:

- **verbatim (6)** — distilled from real `packages/ui` / `apps/web` code.
- **reconstructed (2)** — `FreezeFrameMap` and `QuizQuestionCard`. Named in the
  source but never drawn, rebuilt there from the language rules. The readme says
  in as many words: _"verify them against the code before shipping"_, and that
  `FreezeFrameMap` draws a fallback quarter grid because the real region
  polygons were never supplied. **The code wins; the design gets corrected.**
- **proposed (22)** — _"no counterpart in `packages/ui`. Follows the language
  but documents nothing. A proposal, not a description of existing code."_

Two corrections to figures that circulate: the count is **22 proposed, not 18**
(`Textarea`, `Breadcrumbs`, `Pagination` and `Link` were added after the 18 was
written), and **`Pagination` has no file at all** — the readme names it and the
directory does not contain it.

**Only eleven distinct components are used by the four drawn screens.** Five of
those already exist here. So the work splits cleanly, and the split is the plan.

## Scope

- **In scope:** every component from the design system, in the order below, each
  on tokens, each with accessible-query tests, each obeying the `packages/ui`
  constraints. Plus the rule-of-three amendment, in both of its homes.
- **Out of scope:** the icons. `assets/icon.js` pulls Lucide from unpkg, and this
  app has **zero external runtime calls** — a decision SPEC-0059 already paid
  for once. If icons are wanted they are a separate decision about bundling SVG
  paths, not a port.
- **Out of scope:** the design system's `ui_kits/` and `templates/` — those are
  compositions, and their real counterparts are the screens SPEC-0061 builds.

## Behaviour (the contract)

### (a) First, the six the ported screens actually use

`StatCell`, `Callout`, `Input`, `ProgressBar`, `Badge`, `ThemeToggle`.

These are verified by real use rather than by inspection, which is the whole
reason they go first. `ThemeToggle` is the exception in kind — it has no consumer
until SPEC-0063 — and it is in this group because SPEC-0060 left it a generic
`actions` slot to land in, so it can be ported and dropped in the same week.

_[implemented as: `ThemeToggle` turned out to be the only one of the six with a
consumer on landing — SPEC-0063 wired it the same day — so the other five carry
the group-(b) «no screen uses this yet» line until a screen takes them. That is
the rule this spec just wrote, applied to itself: the line marks an API no usage
has pushed back on, and five of these six are exactly that today. Three things
the port changed rather than copied, each for a rule already in
`packages/ui/CLAUDE.md`: `ThemeToggle` lost its `localStorage`/`documentElement`
access to the app; `ProgressBar` gained `role="progressbar"` and its aria values,
which the design system's version had none of; and `Input`'s hint moved out of
the label wrapper, because inside it the hint becomes part of the field's
accessible NAME — measured, not reasoned.]_

### (b) Then the remainder

Everything else, each carrying a TSDoc line saying **no screen uses this yet**.
That line is not decoration: it is what tells the next reader that the
component's API is a proposal that no usage has ever pushed back on.

### (c) Every component ships with accessible-query tests

`getByRole` / `getByLabelText` / visible text. Never a CSS class, never a
`data-testid`. The three sanctioned class-assert exceptions in this package stay
exactly three (`Card`, `Chip`, `Button`) and this spec does not add a fourth.

### (d) The rule of three changes, in BOTH homes, in the same commit

The rule lives in two places, in the same words:

- `packages/ui/CLAUDE.md` — _"Rule of three still applies. A component earns a
  place here on its third real duplication…"_
- `docs/WORKFLOW.md` §«Claude Design → `packages/ui`» item 4 — _"Rule of three
  still applies. A screen earns a shared component on its third real
  duplication, not on its first mockup."_

Changing one and leaving the other is precisely the drift `docs-sync-reviewer`
exists to catch, and it would be self-inflicted.

**The amendment, ACCEPTED by the founder 2026-08-13 as drafted, and the
reasoning is the important half.** The rule of
three protects against _inventing_ an abstraction from one use — guessing at a
shape nobody has pressure-tested. It does not protect against _transcribing_ one
that already exists elsewhere, which is what this port is: the API is not being
guessed, it is being copied from a design system that has drawn it. The amended
rule should therefore say: **new abstractions still earn their place on the
third duplication; components transcribed from the approved design system are
exempt and are marked as unused until a screen uses them.** The exemption is
narrow, names its source, and leaves the original rule intact for everything
else.

Two wider options were put to the founder and rejected: **dropping the rule for
`packages/ui` altogether** — simpler and more honest to «все пригодиться», but it
would lose the guard against invented abstractions everywhere in the package, not
only for this port — and **leaving the rule untouched**, which would have shrunk
this spec to the six screen-verified components and reversed his ruling.

The cost, recorded so it is not a surprise later: ~20 components in the package
that no screen exercises, whose APIs will move when the first real screen
disagrees with them. That is the price of the founder's ruling and it is
accepted, not hidden.

_[implemented as: there is a SECOND cost, measured against `dist` rather than
reasoned about, and it is the more surprising one. The JS bundle did not move —
384.77 kB before, 384.76 kB after — because nothing imports the unused
components and Rollup drops them. **The CSS did: 23.45 kB → 29.26 kB (gzip 5.59
→ 6.58).** Tailwind scans SOURCE FILES, not the import graph, and
`apps/web/src/index.css` points `@source` at all of `packages/ui/src` — so the
classes of a component no screen imports still ship to every visitor. That
directive is not optional (without it the classes of components that ARE used
get purged silently — measured on `Card` in July), so this is the shape of the
trade, not a bug to fix. ~1 kB gzipped for the whole ruling.]_

## Acceptance criteria (testable)

- [x] `pnpm lint && pnpm typecheck && pnpm test` green.
- [x] Every ported component has a test file asserting through accessible
      queries only. Group (b) shares one file,
      `packages/ui/src/groupB.test.tsx`: what is worth pinning on a
      transcription is the property each one had to CHANGE to live here, and
      eighteen files of two assertions would bury that.
- [x] `apps/web/src/designTokens.test.ts` stays green — no literal Tailwind
      palette class in any ported component.
- [x] No ported component imports anything from a network origin, and no new
      runtime dependency is added. The icons stayed out, so `IconButton` and
      `NavItem` take a glyph as a node from the caller.
- [x] Every component in group (b) carries the TSDoc "no screen uses this yet"
      line; a test or a lint rule that greps for it would be better than a
      review promise, and this spec should say which.
      _[implemented as: a TEST — `packages/ui/src/unusedComponents.test.ts`. A
      review promise is a thing that holds until the first busy week. It gates
      both directions: a component on the unused list must carry the line, one
      on the in-use list must NOT, so the mark cannot outlive its truth either;
      and a third assertion fails if any file in `src` is on neither list — a
      component nobody decided about.]_
- [x] `packages/ui/CLAUDE.md` and `docs/WORKFLOW.md` §4 carry the amended rule,
      and they agree with each other.
- [x] `FreezeFrameMap` and `QuizQuestionCard` are NOT overwritten from the
      design system.
- [ ] Their divergence is corrected in the design project instead, and this spec
      records that it was.
      _[NOT done, and queued for the founder rather than done quietly —
      measured, not assumed. The two do not merely differ in detail: they have
      different APIs. Ours takes `{label, dots, regions}`; the design system's
      takes `{points, activeId, onSelect, size}` — **and `Match.dc.html`, the
      founder's current canonical screen, imports the design-system one with
      those exact props.** Rewriting it to match the code would break the
      screen this whole wave was built from. «The code wins» is still right
      about which is the source of truth, but the correction is then a choice
      between rewriting his screen and annotating the component, and that is
      his call rather than a side effect of a port. Founder queue.]_

## Fair-play check

Not applicable in substance: presentation only. No data, no vendor call, no GSI,
nothing that runs during a match.

## Data & dependencies

No API, no core type, no DB table, **no new npm dependency**. The icons are
explicitly excluded for exactly that reason.

## Non-goals / future

- Icons, per the scope note.
- Any screen. A component landing here does not put it on a page; that is
  SPEC-0061's job and the job of whatever follows it.
- `Pagination`, until the design system actually contains it.
  _[implemented as: it IS ported. The condition this non-goal names was met —
  `components/navigation/Pagination.jsx` exists in the design system as of
  2026-08-13, checked at implementation time rather than assumed from the spec
  text. Group (b) is therefore eighteen components, and the port is
  twenty-four in total: thirty in the system minus the six already here.]_
