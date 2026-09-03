> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Closed-beta instrumentation (minimal)

- **Status:** implemented (approved 2026-07-20, implemented same day)
- **Owner:** founder (Oleksii)
- **Related:** ADR-0008 (launch-first ordering — closed beta needs eyes),
  SPEC-0001 v1b (bearer sessions), SPEC-0006 (stored reports), BACKLOG P0
  "Closed-beta instrumentation (minimal)".

## Problem / why

The closed beta is 5–10 real testers. Without instrumentation the founder
cannot answer the only questions that matter at this stage: did a tester
activate (get a first report), did they come back, did they ever get a
focus, and what did they think. Server logs don't survive as answers;
asking testers "то як воно?" doesn't scale past two people. We need the
smallest honest event log + an in-app way to leave feedback
(founder decision 2026-07-20: feedback form inside the app, no external
services).

## Scope

- In scope: an append-only `events` table; **server-side** event logging in
  the existing API handlers (zero client-side analytics code); a
  `POST /api/feedback` endpoint + a small feedback form in the web app;
  an operator funnel script `pnpm beta:stats`.
- Out of scope: external analytics services, client-side JS event
  tracking, dashboards/admin UI (psql + the script suffice for 10
  testers), error-event capture (server logs already have it), event
  schema versioning.
  _[addendum 2026-07-28, SPEC-0011: an admin page now reads these totals.
  The reasoning above holds while the operator has a checkout open; it stops
  holding once the app is deployed and psql is not to hand. The script is
  unchanged and stays the source of truth for the numbers.]_

## Behaviour (the contract)

### Event log (server-side, invisible to users)

All events are written by the API itself when a request **succeeds** —
the SPA's user actions map 1:1 onto API calls, so no browser code is
needed. Closed vocabulary:

| type                      | logged when                                                                                        | payload                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session_created`         | POST /api/sessions 201                                                                             | `{}`                                                                                                                                               |
| `report_generated`        | POST /api/reports 200                                                                              | `{ matchId, stored, locale, hasFocus, narrativeSource, hasStory }` — `hasStory` since SPEC-0018 (whether the SERVED report carries a player story) |
| `period_report_generated` | POST /api/period-reports 200                                                                       | `{}`                                                                                                                                               |
| `progress_viewed`         | progress endpoint 200                                                                              | `{}`                                                                                                                                               |
| `feedback_submitted`      | POST /api/feedback 201                                                                             | `{ text, locale }`                                                                                                                                 |
| `freeze_frames_viewed`    | RETIRED 2026-08-16 (SPEC-0072) — old rows stay in the append-only log; nothing records it any more | `{ matchId, frames }`                                                                                                                              |
| `reconstruction_viewed`   | reconstruction GET 200 with `coverage:"ok"` (SPEC-0072)                                            | `{ matchId, episodes }`                                                                                                                            |

Growing this vocabulary is a spec change by design — `freeze_frames_viewed`
was added with SPEC-0021 because the tier-3 pivot's beta question is
whether the new format reaches a player at all; `reconstruction_viewed`
continues exactly that question for the format that replaced it (the funnel
field is `reconstructionViews` now, counting only the new name — old rows
are kept, not recounted).

- `stored` is `true` when the reports endpoint served an already-stored
  row (a re-view), `false` when the pipeline ran. `hasFocus` mirrors
  `report.focus !== undefined` — this is the "focus set" signal.
- Every event carries the session's `steamAccountId` and a server
  timestamp. Nothing else identifies the tester (no IP, no user agent).
- **An event insert must never break the user request**: insert failures
  are logged as a warning and the response is returned as if nothing
  happened (fire-and-forget). Without `DATABASE_URL` (in-memory dev mode)
  events are silently skipped.

### Feedback

- `POST /api/feedback`, session required. Body: `{ text: string }`,
  trimmed, 1–2000 chars. Locale comes from the standard optional `locale`
  field (default uk) and is stored so the founder knows which language the
  tester wrote in. Success: `201 { ok: true }`.
- Errors use the uniform envelope: 400 `VALIDATION` (empty/too long),
  401 without a valid token — same as every other route.
- Feedback is stored as a `feedback_submitted` event — one table, one
  retention story, visible next to the tester's actions.
  _[implemented as: unlike instrumentation events, a failed feedback insert
  surfaces as 500 instead of fire-and-forget — storing the text IS the
  request, and a silent 201 would lose it while the client clears the box.]_
- Web: a small feedback block on the main screen (a textarea and a submit
  button, strings in the existing uk/en dictionary). After a successful
  submit the box clears and thanks the tester; on error it says so and
  keeps the text (nothing typed is ever lost).
  _[implemented as: shown once a Steam account is set — feedback is tied to
  a session, and no session exists before the account; entering the account
  is the first thing every tester does anyway.]_

### Funnel script (operator)

`pnpm beta:stats` (apps/api script, DB only, 0 vendor calls) prints one
row per steamAccountId plus a totals line:

- first seen, last seen (UTC timestamps of first/latest event);
- counts: sessions, reports new / stored, focuses set, progress views,
  feedback;
- **activated**: has ≥1 `report_generated`;
- **returned-within-48h**: has an event `t` with
  `6h < t − first_event ≤ 48h` (the 6-hour gap separates "same sitting"
  from "came back"; boundaries are exact and tested).

## Acceptance criteria (testable)

- [x] Given a valid session, when POST /api/reports succeeds, then exactly
      one `report_generated` event row exists with that steamAccountId and
      payload `{ matchId, stored, locale, hasFocus, narrativeSource,
  hasStory }` (`hasStory` since SPEC-0018);
      `stored` is false on first generation and true on a repeat request.
- [x] Given the event store throws on insert, when POST /api/reports is
      called, then the response is still 200 with the report and a warning
      is logged.
- [x] Given a valid session, when POST /api/feedback is called with
      `{ text: "  добре  " }`, then 201 `{ ok: true }` and a
      `feedback_submitted` event stores the trimmed text and locale.
- [x] POST /api/feedback returns 400 (uniform envelope) for empty/
      whitespace-only text and for >2000 chars; 401 without a token.
- [x] `session_created`, `period_report_generated` and `progress_viewed`
      are each written on their route's success (one integration assertion
      per type).
- [x] `beta:stats` on seeded events reports: an account whose second event
      is 5h59m after the first as NOT returned; 6h01m as returned; 48h01m
      as NOT returned; an account with zero `report_generated` as not
      activated.
- [x] Web: the feedback box submits, shows the thank-you state, and keeps
      the typed text on a failed submit (component test); strings exist in
      both uk and en dictionaries.
- [x] Without `DATABASE_URL` the API starts and serves requests; no event
      writes are attempted.

## Fair-play check

Post-match only: the feature records which **coaching pages** a tester
used and what they wrote to us. It reads nothing from the game, adds no
live capability, and grants no in-match advantage.

## Data & dependencies

- New table `events` (drizzle migration):
  `id uuid PK, steam_account_id bigint NOT NULL, type text NOT NULL,
payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()`,
  index `(steam_account_id, created_at)`. Append-only, no updates.
- No vendor APIs, no new runtime dependencies.
- Touches: `apps/api` (schema, event store, routes, feedback route,
  beta-stats script), `apps/web` (feedback box + dictionary entries).
  `packages/core` untouched — instrumentation is app plumbing, not domain
  logic.

## Non-goals / future

- GDPR-lite deletion (BACKLOG P1) must delete `events` rows for the
  account along with everything else — noted here so the P1 item picks it
  up; not implemented now.
  _[done 2026-07-28, SPEC-0010: `events` is in the deletion manifest, and a
  test holds that manifest against the live schema so the next table with a
  `steam_account_id` cannot be forgotten the same way.]_
- Aggregated retention charts, cohort analysis, per-day activity — the
  script's totals line is enough for 10 testers; revisit at public beta.
- Client-side events (scroll depth, card expansions): deliberately none —
  every question the closed beta must answer is visible server-side.
