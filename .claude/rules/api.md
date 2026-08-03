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
- Cache vendor responses in Postgres for the MVP (ADR-0006): match data is
  immutable once a game ends — store the raw `jsonb` once and never re-fetch;
  benchmarks carry `fetched_at` and refresh on staleness. Redis only when an
  ADR-0006 trigger fires. Caching is both a cost control and a courtesy to
  free APIs.
- Every outgoing vendor call goes through the daily call budget
  (`src/budget/callBudget.ts`), which takes **per-vendor caps** — build them
  with `vendorCaps(env)` so nothing reaches `consume()` without one. Free
  vendor tiers can silently roll into paid ones, so calls past a cap are
  refused (429 `QUOTA_BUDGET`) and a vendor with NO configured cap is refused
  outright — never treated as unlimited. Bulk fetch loops stay sequential —
  never burst-parallel against a shared free API.
- Auth via bearer tokens (not cookie-only) so native clients work later.
- Keep handlers thin: parse → call core/service → shape response. Logic lives in
  `packages/core` or service modules, not in routes.
- Every endpoint has at least one integration test.
