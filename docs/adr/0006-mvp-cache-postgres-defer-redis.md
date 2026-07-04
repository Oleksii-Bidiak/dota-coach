# 0006. MVP caching in Postgres; defer Redis

- **Status:** accepted
- **Date:** 2026-07-04
- **Deciders:** founder
- **Related:** ARCHITECTURE.md (stack), ADR-0005 (benchmark sourcing), rule
  `.claude/rules/api.md`

## Context

The architecture prescribed Redis as the cache for vendor responses and computed
benchmarks. The caching _requirements_ for the MVP are modest: finished-match
data is immutable (cache forever), benchmarks are keyed by
`(patch, bracket, role, hero)` and refresh on a slow cadence (days). Pre-beta
traffic is a handful of users. Meanwhile every extra service in the dev stack is
real overhead for a solo founder still learning the stack: one more container,
one more connection string, one more thing CI and onboarding can break on.

## Decision

We will cache in **PostgreSQL** for the MVP — no Redis:

- Raw vendor responses stored as `jsonb` alongside the normalized match rows
  (fetch a finished match once, keep it forever).
- Benchmark aggregates stored in a `benchmarks` table keyed by
  `(patch, bracket, role, hero, metric)` with a `fetched_at` timestamp; staleness
  is checked in SQL.
- Cache access goes through repository modules in `apps/api`, so swapping the
  backing store later is a local change, not a ripple.

**Trigger to introduce Redis:** measured latency/throughput pressure on hot
paths, short-TTL "live-ish" data (none exists in the MVP), or a multi-instance
API where an in-DB cache becomes a bottleneck.

## Alternatives considered

- **Redis from day one (as originally written).** Correct at scale, but adds a
  moving part whose benefits (sub-ms reads, TTL eviction) nothing in the MVP
  needs. Rejected for now — this ADR is the deliberate doc-first record of that
  simplification.
- **In-process memory cache.** Simplest, but lost on restart and wrong once a
  second instance exists; match data belongs in the DB anyway. Rejected.

## Consequences

- Positive: one fewer service in dev/CI/deploy; match data and its cache are the
  same rows (no double bookkeeping); SQL visibility into what's cached.
- Negative / trade-offs: no TTL eviction (acceptable: match data is immutable,
  benchmark staleness is a `WHERE` clause); slower than Redis at scale (not an
  MVP concern).
- Revisit when: any trigger above fires. The repository-module seam keeps the
  migration cheap.

## Addendum (2026-07-04): dev-only in-memory fallback

`apps/api`'s `buildDeps` falls back to an in-memory `VendorCache` when
`DATABASE_URL` is unset, logging a boot warning (`apps/api/src/server.ts`).
This narrows, not reverses, the rejected "in-process memory cache" alternative:
it exists solely so `pnpm dev` runs without a live Postgres container, never
survives a restart, and is never selected once `DATABASE_URL` is set — i.e.
never in any deployed environment. If the memory fallback ever gets relied on
beyond local dev, treat that as a trigger to revisit this ADR.
