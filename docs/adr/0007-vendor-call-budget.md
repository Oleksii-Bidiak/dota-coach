# 0007. Hard daily vendor-call budget; sequential bulk fetch

- **Status:** accepted
- **Date:** 2026-07-04
- **Deciders:** founder
- **Related:** ADR-0006 (Postgres cache), SPEC-0002 (first bulk consumer),
  rule `.claude/rules/api.md`

## Context

SPEC-0002's history ingest was the first feature that can fetch in bulk (up to
5 summary pages + ~40 deep matches per player), an order of magnitude beyond a
single report request. Vendor free tiers are finite (STRATZ default token:
10 000 calls/day) and some vendors (OpenDota) roll into **paid, per-call
billing seamlessly** — a runaway loop or an enthusiastic user could silently
convert free usage into a bill. The founder explicitly asked for a counter
that makes overrunning the quota impossible.

## Decision

Every outgoing vendor call from `apps/api` first consumes from a **hard daily
budget** (`apps/api/src/budget/callBudget.ts`):

- Counter per `(vendor, UTC day)` in Postgres (`vendor_call_counters`,
  atomic upsert-increment; in-memory fallback for DB-less dev), so it
  survives restarts. Retries count too — they spend real quota.
- Cap via env (`STRATZ_DAILY_CALL_BUDGET`, default 8 000 of the 10 000/day
  plan) — headroom stays reserved for interactive use.
- A call past the cap is **refused** (`BudgetExhaustedError` → HTTP 429
  `QUOTA_BUDGET` with the reset time), never silently made.
- Bulk fetch loops (ingest, window enrichment) are **strictly sequential** —
  no burst parallelism against a shared free API.
- Future vendors (OpenDota) must wire through the same budget with their own
  vendor key.

## Alternatives considered

- **Per-minute rate limiter with interactive-priority queueing** (as sketched
  in the SPEC-0002 draft). More precise, but adds queueing machinery nothing
  needs yet: sequential fetching already keeps bursts far below the 250/min
  cap. Deferred until background ingest measurably contends with interactive
  traffic.
- **Trust vendor-side 429s.** Rejected: a 429 protects the vendor, not our
  bill or our daily allowance; budget exhaustion must be _our_ decision with
  our own messaging.

## Consequences

- Positive: quota overruns (and surprise vendor bills) are structurally
  impossible; usage is visible in SQL (`vendor_call_counters`).
- Trade-offs: one extra DB roundtrip per vendor call (irrelevant at MVP
  scale); a hard cap means late-day requests can be refused — acceptable, the
  message is honest and the cap is configurable.
- Revisit when: multi-instance API (counter contention), a paid vendor plan,
  or the deferred per-minute limiter's trigger fires.
