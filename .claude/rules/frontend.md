---
description: React/UI conventions. Loads when working in the web app or shared UI library.
globs: apps/web/**/*.{ts,tsx},packages/ui/**/*.{ts,tsx}
---

# Frontend conventions (apps/web, packages/ui)

- The web app talks **only** to `apps/api` over HTTP. Never call STRATZ/OpenDota
  or any vendor directly from the browser — keys and rate limits live server-side.
- Functional components + hooks only. Co-locate component, styles, and test.
- Keep business logic out of components — call into `packages/core` (imported via
  the api response shapes) so the same logic can back mobile later.
- State: server state via TanStack Query (cache, dedupe, retries); local UI state
  via React state. No global store unless a concrete need is shown.
- Styling: Tailwind v4, configured **in CSS** (`@import "tailwindcss"` in the
  app's stylesheet) — v4 dropped the JS config file, so there is no preset in
  `packages/config` and inventing one would fight the framework. No ad-hoc CSS
  files unless a component genuinely needs them.
- **Every app that consumes `packages/ui` needs `@source "…/packages/ui/src"`**
  in its stylesheet. Tailwind emits only the classes it finds by scanning
  source files and it does not scan workspace packages; without the directive
  those classes are dropped from that app's bundle — silently, and only in a
  production build. `apps/web/src/tailwindSource.test.ts` guards the one we
  have.
- **Top-level navigation names SURFACES only (SPEC-0060).** «Вхід і матчі»,
  «Прогрес і фокус», «Підписка». Anything about ONE match is a VIEW on the match
  page, addressed as `#/match/<id>/<view>` — never a sibling of the surfaces.
  States of a screen («тонкий звіт», «звіт без рангу») are states, not pages.
  A new data layer earns a view; it does not earn a nav entry. The surface row
  is also CONSTANT, signed in or out: a nav that appears and disappears with a
  session teaches a visitor that the product changes shape, so each surface
  explains its own signed-out state instead.
- **A view row may have a SECOND level, and it is still not a route** (founder
  ruling 2026-09-11). The match page's six views mixed three kinds of thing —
  a summary, a text, a time axis, and three matrices over three streams — so
  the three matrices moved inside a fourth top entry, «Подробиці». What makes
  this legal under the rule above is that nothing about the URL space
  changed: each matrix keeps `#/match/<id>/<view>`, `MATCH_VIEW_IDS` is
  untouched, the group's own entry links to the first member, and the top row
  marks the GROUP current while the second row marks the member. A grouping
  that needed its own address would be a route, and a route for a group of
  views is the thing this rule exists to refuse. `AppShell`'s `subViews`
  union carries the second row's accessible name the same way `views` does —
  three unlabelled navigations on one page are indistinguishable to a screen
  reader.
- Colour lives in `packages/ui`, not in callers. A component takes a tone that
  names a MEANING (`positive`, `attention`) and maps it to a palette in one
  place; a caller that picks its own hex is how two warnings end up different
  colours.
- **Since SPEC-0059 the class name IS the meaning.** `packages/ui/src/theme.css`
  holds the token layer («Terminal Editorial»); a literal Tailwind palette
  class (`bg-slate-900`, `text-emerald-300`) is a defect in either tree and
  `apps/web/src/designTokens.test.ts` fails on it. The rule above was true for
  a month before anything could enforce it, and the app broke it in a dozen
  places in the meantime — which is why the rule now has a test instead of
  only a sentence. Token names, and the two easy mistakes (the accent is not a
  tone; `text-label` is a size while `text-dim` is a colour), are in
  `packages/ui/CLAUDE.md`.
- Every app consuming `packages/ui` needs a relative `@import` of
  `theme.css` as well as the `@source` line. Without the import no token
  resolves and the app renders with no colour at all.
- Components in `packages/ui` must be platform-neutral enough to port to React
  Native later: no direct `window`/`document` access in shared components; push
  that into web-only wrappers in `apps/web`.
- Accessibility: every interactive element keyboard-reachable and labelled.
- Charts: one charting lib (recharts). Don't add a second.

## Tests

- **Assert through accessible queries only** — `getByRole`, `getByLabelText`,
  visible text. Never by CSS class, `data-testid`, or DOM structure. This is not
  purity: it is what lets a component move into `packages/ui`, or have its
  markup rewritten, without touching a single assertion. It also means a test
  passing is evidence the thing is reachable by keyboard and screen reader.
- Give every section an `aria-label` so tests (and users) can address it. Scope
  assertions with `within(section)` rather than hoping a string is unique.
- **Mock the module boundary, not the transport.** A component test mocks
  `./api`; only `api.test.ts` mocks `fetch`. Mocking transport everywhere drags
  session handling and URL shapes into assertions that are not about them.
- Query states are behaviour: a component driven by TanStack Query is not
  covered until loading, error and success are all exercised. Render through
  `src/test/renderWithProviders` (retry off, no cache carry-over) and gate a
  promise by hand to observe loading.
- **Pin today's behaviour, including its gaps**, with a comment saying it is a
  gap and where the fix belongs. A test that documents a missing error message
  turns the eventual fix into a visible diff instead of a silent one.
- `vitest.config.ts` sets `globals: true` purely so Testing Library registers
  its own `afterEach(cleanup)`. Keep importing `describe`/`it`/`expect`
  explicitly — the globals are for the library, not for brevity.
