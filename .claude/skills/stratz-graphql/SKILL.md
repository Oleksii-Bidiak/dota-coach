---
name: stratz-graphql
description: >-
  Write, debug, and optimize STRATZ GraphQL queries for Dota 2 data (matches,
  players, heroes, drafts, benchmarks, IMP). Use whenever the task touches STRATZ,
  GraphQL queries against Dota data, fetching match/player/hero stats, or
  building anything in packages/dota-client. Always prefer fetching the minimum
  fields needed to protect the free-tier quota.
---

# STRATZ GraphQL

STRATZ is the primary data source for MVP. It is GraphQL, free, and quota-limited
— so query discipline is a feature, not a nicety.

## Workflow
1. **Discover schema cheaply.** Don't paste the whole schema into context. Use
   the `stratz-schema-explorer` subagent to find the exact types/fields for the
   task and report back just those.
2. **Request only needed fields.** Every extra field costs quota and bloats the
   response we then have to map. Match the query to the `core` type you'll return.
3. **Map at the edge.** Convert the response to `packages/core` domain types in
   `packages/dota-client`. Nothing downstream should see STRATZ shapes.
4. **Cache.** Finished-match data is immutable — cache hard in Redis. Use short
   TTLs only for live-ish/player-profile data.

Common query patterns and the field→core-type mapping table:
`references/query-patterns.md`.

## Auth & safety
- Token from `STRATZ_API_TOKEN` (env). Never hardcode (the protect-secrets hook
  will block it anyway).
- Server-side only. This never runs in the browser.
- On 429/quota errors: back off, surface a typed error, don't hammer.
