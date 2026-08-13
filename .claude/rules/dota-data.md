---
description: Dota data-source conventions for the STRATZ/OpenDota client. Loads when working in packages/dota-client.
globs: packages/dota-client/**/*.ts
---

# packages/dota-client conventions

We consume two free community APIs. Treat their quotas as a shared resource and
their data as the source of truth for MVP (no local replay parsing yet).

- **The highest-value tier-3 data never arrives on a request path.** STRATZ
  `playbackData` is banked by the weekly operator CLI `pnpm playback:capture`
  (SPEC-0026) into `match_playback`; the vendor window is ~2 months and
  backfill is impossible, so a skipped quarter is permanently lost corpus
  (ADR-0013). Detectors read the capture table, never fetch playback live.

- **STRATZ** is GraphQL — request exactly the fields you need, nothing more.
  Over-fetching wastes quota and bloats responses. See skill `stratz-graphql`
  and the `stratz-schema-explorer` subagent for schema discovery (keeps large
  schema dumps out of the main context).
- **OpenDota** is REST — prefer parsed-match endpoints; respect free-tier rate
  limits and back off on 429.
- Every public function returns **domain types from `packages/core`**, not raw
  vendor JSON. Map at the edge so the rest of the app never depends on vendor
  shapes (and we can swap to a local parser later without ripple).
  - **One sanctioned exception (ADR-0006):** `fetch*Raw` functions return the
    raw payload so `apps/api` can store it in the Postgres jsonb cache, then
    map it with the exported `mapStratz*` functions. Raw payloads go straight
    into the cache — never into business logic.
  - **A second, narrower one: a probe schema for an operator CLI**
    (`fetchMatchRoleFacts`, SPEC-0064). It still maps at the edge — narrow zod
    in, camelCase out — but the shape it returns is client-local rather than a
    `core` domain type, because the thing being measured has no domain concept
    yet and inventing one in `core` to hold a vendor's unproven opinion is
    exactly what a probe must not do. The fields under test stay `unknown` on
    purpose: typing a value the probe exists to characterise is how an
    unexpected one gets dropped before anybody sees it. If a probe's source is
    ever adopted, its mapping moves to a real domain type in the same commit.
- All network errors are typed and retried with backoff; never throw raw vendor
  errors upward.
- This package is **server-side only**. It must never be imported by `apps/web`.
- Keys come from env (`STRATZ_API_TOKEN`, etc.), never hardcoded.
