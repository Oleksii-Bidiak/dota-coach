---
description: Backend API conventions. Loads when working in the API service.
globs: apps/api/**/*.ts
---

# apps/api conventions

- This service owns secrets, vendor access, caching, auth, and all business
  endpoints. The browser/mobile/desktop clients never see vendor keys.
- Validate every request body/query with zod at the boundary; reject early.
- Uniform error envelope: `{ error: { code, message, details? } }`. Never leak
  stack traces or vendor responses verbatim.
- Wrap every STRATZ/OpenDota call behind `packages/dota-client` — no inline fetch
  to vendors from route handlers.
- Cache vendor responses in Redis with sensible TTLs (match data is immutable
  once a game ends — cache hard; live-ish data — short TTL). This is both a cost
  control and a courtesy to free APIs.
- Auth via bearer tokens (not cookie-only) so native clients work later.
- Keep handlers thin: parse → call core/service → shape response. Logic lives in
  `packages/core` or service modules, not in routes.
- Every endpoint has at least one integration test.
