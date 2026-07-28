# Spec: 0011 — Operator console

- **Status:** draft
- **Owner:** founder
- **Related:** ADR-0009 (identity and privilege — decides the auth), ADR-0007
  (vendor call budget), SPEC-0004 (corpus ingest, whose CLI this exposes),
  SPEC-0008 (beta stats), BACKLOG P1
- **Blocked on:** the P0 deploy for its _value_, not its correctness. Every
  endpoint below is buildable and testable now; the reason to want a web page
  is having no checkout at hand, which only starts being true once the app
  runs somewhere.

## Problem / why

Every operational action is a terminal command: corpus ingest per cohort,
corpus and beta stats, today's vendor spend. That is exactly right while the
only operator has the repo open. It stops being right the moment the app is
deployed and the founder wants to start an ingest from a phone.

Two things break when a command becomes an endpoint, and both are the point of
this spec rather than incidental to it:

**A long run cannot live inside a request.** A full-history ingest takes
minutes to an hour. Today the only record of progress is `console.log` — no run
id, no persisted state, nothing to reconnect to. A request that blocks for an
hour is not a design, it is a timeout waiting to happen.

**The threat model is not data theft.** It is a stranger sending
`--public --count 5000` and burning the day's STRATZ quota, denying service to
every real user at no cost to themselves. That is resource exhaustion, and it
is why the gate is a server-held secret rather than anything the client claims.

## Scope

- **In:** an `ingest_runs` table with a migration; a run service with
  single-flight enforcement and stale-run detection; admin endpoints for
  starting and observing a run and for reading corpus/beta/budget stats; the
  `OPERATOR_TOKEN` gate; a minimal admin page in `apps/web`; the `usage(days)`
  bug fix below.
- **Out:** scheduled or automatic runs (an operator decides when to spend
  quota); multi-operator accounts and roles; editing corpus data through the
  UI; log streaming (the counters answer the question the founder asks);
  anything that lets the console spend MORE quota than the CLI can.

## Behaviour (the contract)

### Authorisation — a server-held secret, never a session

Every `/api/admin/*` route requires `Authorization: Bearer <OPERATOR_TOKEN>`,
compared against the env value server-side. Wrong or missing → `401
UNAUTHORIZED` in the standard envelope, with no hint about which.

Explicitly **not** a session check. ADR-0009: `POST /api/sessions` mints a
token for any steam32 anyone types, so a gate of the form
`sessionAccountId === FOUNDER_STEAM32` is defeated by one curl. The comparison
is constant-time to keep a wrong token from leaking its correct prefix through
response timing.

When `OPERATOR_TOKEN` is unset the admin routes are **not registered at all** —
a deployment that forgot the secret has no admin surface rather than an open
one.

### Starting a run — 202 and a run id, never a blocked request

`POST /api/admin/ingest` with `{ cohort, count?, maxCalls? }`:

- Validates with zod at the boundary; unknown cohort → `400`.
- Refuses with `409 RUN_IN_PROGRESS` when a run is already active. Enforced by
  a **partial unique index** on `status = 'running'`, not by an in-process
  check: two API instances would each pass an in-process check and both start
  spending quota.
- Otherwise inserts a `queued` row, starts the ingest in the background, and
  answers `202 { runId }` immediately.

`maxCalls` may only **lower** the ceiling. `BUDGET_SAFETY_FLOOR`,
`DEFAULT_RUN_CALL_CAP` and `THROTTLE_MS` live in the transport
(`corpus/run.ts`) and the endpoint has no way to weaken them — the console must
never be able to spend more quota than the CLI can.

### Observing a run

`GET /api/admin/ingest/:runId` returns the row: status, cohort, requested
count, the five `CorpusRunSummary` counters, `stoppedEarly`, timestamps, and an
error message when it failed. `GET /api/admin/ingest` returns recent runs,
newest first.

The ingest already logs progress every 25 fetches; that same tick updates the
row's counters and `heartbeatAt`. Progress is therefore observable without a
second mechanism.

### Restart semantics — the row outlives the process

An instance restart mid-run leaves a `running` row nobody is advancing. A run
whose `heartbeatAt` is older than **two heartbeat intervals** is stale: reading
it marks it `failed` with "process died". Without this, one crash blocks every
future run forever via the single-flight index.

### Stats

`GET /api/admin/stats` returns what `corpus:stats` and `beta:stats` print:
per-cohort corpus counts, the beta funnel, and vendor usage per day. Read-only,
**zero vendor calls**.

### A bug this surfaces

`callBudget.usage(days)` does `LIMIT days` over ROWS, not days. With two
vendors recording per day, `usage(7)` returns about three and a half days. It
only corrupts CLI output today; a page makes the wrong number authoritative-
looking. Fixed here: select rows whose `day` is within the window.

### Errors / failure modes

- Missing/incorrect operator token → `401`, no detail.
- Second concurrent run → `409 RUN_IN_PROGRESS` naming the active run id.
- Unknown run id → `404`.
- Budget exhausted mid-run → the run finishes `stoppedEarly: "budget"`, not
  `failed`. It is a clean stop, and re-running continues where it left off.
- The API is not configured for vendors (no STRATZ token) → `503
NOT_CONFIGURED`, same as the data routes.

### Edge cases

- A run that ends before its first heartbeat: counters are whatever the
  summary reports, `heartbeatAt` equals `startedAt`.
- Two starts racing: exactly one wins the unique index; the loser gets `409`.
- A stale run and a new start in the same instant: the stale sweep runs first
  inside the same transaction as the insert, so the new run is not rejected by
  a corpse.

## Acceptance criteria (testable)

- [ ] Given no `Authorization` header, every admin route answers 401.
- [ ] Given a wrong token, the response is byte-identical to the missing-token
      one (no oracle).
- [ ] Given `OPERATOR_TOKEN` unset, the admin routes are not registered — a
      request 404s rather than 401s.
- [ ] Given a valid token and no active run, `POST /api/admin/ingest` answers
      202 with a run id and does not block.
- [ ] Given an active run, a second start answers 409 and names the active id.
- [ ] Given a `running` row whose heartbeat is older than two intervals, a read
      marks it `failed` and a new start is then accepted.
- [ ] Given `maxCalls` above `DEFAULT_RUN_CALL_CAP`, the run still uses the
      default — the endpoint cannot raise the ceiling.
- [ ] Given a completed run, its row carries the same five counters the CLI
      prints for the same cohort.
- [ ] `usage(7)` returns seven days of rows regardless of how many vendors
      recorded calls (regression test for the LIMIT bug).
- [ ] `GET /api/admin/stats` makes zero vendor calls.

## Fair-play check

Post-match only, and not player-facing at all. This starts and observes the
dev-corpus ingest, which reads finished public matches through the sanctioned
vendor clients. No game process, no memory, no input automation, no game files,
nothing during a live match.

## Data & dependencies

- **DB:** new `ingest_runs` table + migration; a partial unique index on
  `status = 'running'`. No existing table changes.
- **Vendors:** none directly. The runs it starts spend STRATZ/OpenDota quota
  under the existing budget and per-run ceiling (ADR-0007).
- **API:** `AppDeps` gains the call budget and the corpus context so routes can
  read usage and start runs.
- **Core:** untouched. Operator tooling is app plumbing.

## Non-goals / future

- Cancelling a run from the UI. `stoppedEarly` already covers the cases that
  happen in practice (call ceiling, budget, rate limit); a cancel button needs
  cooperative cancellation plumbed through three ingest modes for a button
  pressed roughly never.
- Multiple concurrent runs, even for different cohorts: they would contend for
  the same free-tier quota, which is the resource single-flight exists to
  protect.
- Operator accounts, audit logs, role separation — one operator, one secret.
