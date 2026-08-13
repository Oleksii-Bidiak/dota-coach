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
- **Rule of three still applies.** A component earns a place here on its third
  real duplication, not on the first hunch that it might be shared.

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

Every consumer app needs its own relative `@import` of `theme.css` beside its
`@source` line — see the trap below; without the import, no token resolves at
all.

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
