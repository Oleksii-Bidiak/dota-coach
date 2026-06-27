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
- Styling: Tailwind with the shared preset in `packages/config`. No ad-hoc CSS
  files unless a component genuinely needs them.
- Components in `packages/ui` must be platform-neutral enough to port to React
  Native later: no direct `window`/`document` access in shared components; push
  that into web-only wrappers in `apps/web`.
- Accessibility: every interactive element keyboard-reachable and labelled.
- Charts: one charting lib (recharts). Don't add a second.
