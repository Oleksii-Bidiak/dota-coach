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
