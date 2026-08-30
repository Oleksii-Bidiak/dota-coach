# packages/ui — shared presentational components

Web today, React Native later. That second half is the whole reason this
package exists, so it constrains everything here.

## Rules

- **Presentational only.** No state beyond what a control needs to render, no
  data fetching, no business logic. Logic lives in `packages/core`.
- **No platform APIs.** No `window`, `document`, `localStorage`, no `node:*`.
  A component that needs them belongs in `apps/web` as a wrapper around a
  neutral one here.
- **No HTML tag names in the API.** An `as="li"` prop reads fine on the web and
  is meaningless in React Native. Callers that need a specific element wrap the
  component instead — see `FindingRow` in `apps/web`, where a bare `<li>` holds
  a `Card`.
- **Accessible by construction.** Every interactive element is keyboard
  reachable and labelled; a caller should not have to remember to add a role.
- **Rule of three still applies — to INVENTED abstractions.** A component earns
  a place here on its third real duplication, not on the first hunch that it
  might be shared. **Components transcribed from the approved design system are
  exempt** (SPEC-0062): their API is not being guessed, it is being copied from
  something that has already drawn it, so the guess the rule protects against
  never happens. Such a component carries a TSDoc line saying **no screen uses
  this yet** until one does — which is the honest label for an API no usage has
  ever pushed back on. Everything else still earns its place on the third
  duplication. The same amendment lives in `docs/WORKFLOW.md` §«Claude Design →
  `packages/ui`» item 4; changing one and not the other is the drift
  `docs-sync-reviewer` exists to catch.
- **A MIGRATED component is a different case from a transcribed one, and the
  exemption above does not cover it** (Phase 1.2 Plan 07, 2026-08-23 — the
  repo's first `apps/web` → `packages/ui` component migration;
  `01.2-PATTERNS.md` § No Analog Found confirmed no prior commit of this
  shape existed to model on). The exemption exists because a transcribed
  component's API is copied from an already-drawn design, so the guess the
  rule-of-three protects against never happens — and it arrives with **no
  screen using it yet**, which is exactly what earns the mark. A component
  MIGRATED out of `apps/web` is the opposite: it arrives WITH a call site,
  because the whole point of the move is that `apps/web` was already
  rendering it. `InsightCard`, `VerdictBand`, `FindingsBand` and `StatStrip`
  are this repo's first four — none carries the mark, and
  `unusedComponents.test.ts`'s `IN_USE` list names all four so the test fails
  if one is ever marked stale. A future migration follows this shape: move
  the file, invert its `packages/core`/`useUiStrings()` dependencies into the
  caller, add it to `IN_USE` (never `UNUSED`) in the same commit.
- **A viewport-dependent decision is a NAMED PARAMETER, never a media query or
  a responsive utility prefix** (Phase 1.2 Plan 10, 2026-08-30, SPEC-0083 §
  Mobile contract). A media query is a platform API this package already bans
  (`window.matchMedia`); a Tailwind `sm:`/`md:`/`lg:` prefix means nothing off
  the web, so it is exactly as unportable as the platform API it pretends not
  to be. `ReportLayout` (`"phone" | "wide"`, `src/reportLayout.ts`) is the
  first instance: `VerdictBand` and `StatStrip` take it as a required prop and
  branch on its two named values, and the ONE place in the whole workspace
  that resolves an actual viewport into that value is
  `apps/web/src/useReportLayout.ts` — every component here only ever receives
  the already-resolved result.

## The token layer (SPEC-0059)

`src/theme.css` holds the design language — «Terminal Editorial» — as Tailwind
v4 `@theme` tokens: surfaces, text, the accent, the four tones, the size ramp,
tracking, radius and motion. **Colour is never written as a Tailwind palette
class again.** `bg-slate-900` has no meaning here; `bg-panel` does, and
`apps/web/src/designTokens.test.ts` fails on either tree if a palette class
reappears.

The names, and the traps in them:

- **Surfaces** `bg-void` (app, and only the app carries `dc-grain`) →
  `bg-panel` → `bg-raised`; every border is `border-hairline`, controls get
  `border-hairline-hi`.
- **Text** `text-hi` → `text-body` → `text-muted` → `text-dim`. `text-dim`
  (`#7F9288`) is the darkest colour permitted for text. Darker green-greys are
  lines, never letters.
- **`text-label` is a SIZE, `text-dim` is a COLOUR.** The design system calls
  both "label"; one had to yield, or Tailwind would generate the same utility
  name twice.
- **The accent is not a tone.** `accent` is a button, a link, a focus ring or a
  glow, and never means "good" — that is `positive`. Getting this wrong is the
  one thing the sweep could not automate.
- **Radius is 0.** The single exception in the whole system is hero art
  (`rounded-art`, 2px), and `Card.test.tsx` fails if a `rounded-*` class comes
  back.
- **Depth is `glow-*`, not `shadow-*`.** Measured, not assumed: Tailwind
  inlines a `--shadow-*` value into the utility it generates, so a themed
  override of it would be dead code. The glows are plain custom properties
  behind `@utility`, which re-theme correctly.
- **Focus and disabled live in one place** — `:focus-visible` globally in
  `theme.css`, `disabled:opacity-35` in `Button`. Disabled is opacity, never a
  grey colour.
- **The ramp is family-agnostic, and that is why it is short.**
  `font-mono text-copy-xs` renders 14px mono; there is no parallel mono ramp to
  keep in step. SPEC-0061 added the two steps a dense table needs —
  `text-copy-2xs` (13px) and `text-copy-3xs` (12px) — and
  `apps/web/src/designTokens.test.ts` fails on any `text-[13px]`-shaped value,
  which is what a screen reaches for when the ramp is missing a step.
- **`src/tones.ts` maps a tone to its classes and is NOT exported** from
  `index.ts`. A caller that can import the maps is a caller that can pick its
  own colour, which is the thing the rule above exists to stop. It was extracted
  on the third duplication, not the second.

Every consumer app needs its own relative `@import` of `theme.css` beside its
`@source` line — see the trap below; without the import, no token resolves at
all.

## `AppShell` — surfaces are not views (SPEC-0060)

`src/AppShell.tsx` renders every product screen: a mono rail, a row of app
SURFACES, optionally a row of VIEWS on this page's subject, and the 1080
container. The distinction is the component's reason to exist — a surface is a
place in the app, a view is a way of looking at one subject, and collapsing them
is what makes a navigation grow by one entry every time a data layer is added.

Three things in its API are load-bearing rather than taste:

- **A shell with no views is the DEFAULT shape.** Three of the app's three
  surfaces have none, and so does the curriculum. No views ⇒ the second row is
  not rendered at all, never an empty labelled landmark.
- **`views`, `currentViewId` and `viewsLabel` are a discriminated union.**
  Passing views without an accessible name for them does not compile. Two
  unlabelled `nav` landmarks on one page are indistinguishable to a screen
  reader, and that is too easy to forget for a review to be the only guard.
- **`href` is a location, not a tag name.** The rule below bans `as="li"`
  because an element name means nothing off the web; a destination does. Views
  are links for the same reason — a view is addressable, so middle-click, the
  back button and a copyable URL come free.

`actions` is a generic slot, deliberately not a named `themeToggle` prop: a hole
shaped like a component that does not exist yet is worse than no hole, and
SPEC-0063 drops the real toggle in without touching this contract.

## The Tailwind trap (read before adding a component)

Tailwind v4 scans source files for class names and emits only what it finds. It
does **not** know about workspace packages. A class used only in this package
is silently dropped from the built CSS: `pnpm dev` and `pnpm test` look correct
because neither purges, and `pnpm build` ships an unstyled component.

`apps/web/src/index.css` carries `@source "../../../packages/ui/src";` to fix
this, and `apps/web/src/tailwindSource.test.ts` fails if that line disappears.
Any NEW consumer app (desktop, mobile web) needs its own `@source` line.

Verified rather than assumed: extracting `Card` on 2026-07-28 dropped
`border-amber-900`, `border-emerald-900` and `bg-slate-900/60` from
`apps/web/dist` until the directive existed.

**The directive cuts both ways, measured on SPEC-0062's port.** Because Tailwind
scans source files rather than the import graph, a component nothing imports
still ships its classes to every visitor. The eighteen unused components moved
the JS bundle by 10 bytes (Rollup drops what nothing imports) and the CSS from
23.45 kB to 29.26 kB. That is the shape of the trade, not a bug: dropping the
`@source` line to avoid it would silently purge the components that ARE used.
