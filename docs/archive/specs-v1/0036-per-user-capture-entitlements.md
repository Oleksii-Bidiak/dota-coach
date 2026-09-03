> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Per-user playback capture + entitlements

- **Status:** **implemented 2026-08-03** — approved by the founder's
  instruction to implement it as written; direction fixed at the 2026-08-03
  sitting close (BACKLOG «UI/UX + productization track»); four in-session
  founder decisions recorded below (D-1…D-4). Three implementation deviations
  are recorded inline as `_[implemented as: …]_`; nothing in the contract
  moved.
- **Owner:** Oleksii
- **Related:** ADR-0013 (perishability; this spec fires the clause-2 deferral
  trigger «deploy / first external users»), ADR-0012 (the per-vendor budget
  defect — this spec writes the signature the ADR left open), SPEC-0026 (the
  capture CLI this wraps; its candidate ordering is amended at implementation
  time), SPEC-0011 (the operator console this extends), SPEC-0004 (the
  account-cohort ingest the drain reuses), SPEC-0012/0013 (session auth +
  GDPR manifests), ADR-0006 (store-once cache), GO-TO-MARKET §4 (tier
  vocabulary), `docs/WORKFLOW.md` §Model capacity (audience: implementing
  sessions run on weaker models — every ordering and number here is pinned so
  they transcribe, never design)

## Problem / why

- **Playback is perishable and per-user.** STRATZ serves `playbackData` only
  inside a ~60-day patchy window; backfill is impossible (ADR-0013, measured
  2026-07-28). The weekly operator CLI protects the founder account and the
  etalon — it cannot promise anything to a stranger, which is exactly why
  ADR-0013 clause 2 deferred auto-capture with the trigger «deploy / first
  external users». This spec is that trigger firing: the first external user
  whose capture we manage is a promise we must be able to keep.
- **Capture is the first sellable asset — and overselling it is not a refund
  case.** GO-TO-MARKET §4 sells capture-backed depth as what Pro buys. A
  subscription sold past our call budget does not degrade gracefully: the
  matches we fail to capture are permanently lost corpus for that customer
  (founder invariant, sitting close 2026-08-03: _entitlements are sized BY
  the measured budget — переданий обіцянками capture = назавжди втрачені
  дані_).
- **The single-scalar budget defect stops being theoretical.** ADR-0012
  recorded it: both budget adapters close over one scalar and both call
  sites pass `STRATZ_DAILY_CALL_BUDGET`, so the budget currently permits
  spending more OpenDota calls than the vendor will serve (free tier
  3000/day vs our 8000 scalar). The first standing multi-account job is
  where that bites; the fix lands here.

## Scope

- **In scope:** the `capture_entitlements` table; per-vendor budget caps (the
  ADR-0012 signature, env vars included); the capture-drain service with its
  three triggers (env-gated timer — default off, admin endpoint, CLI flag);
  admin endpoints (entitlement CRUD, capture-now, extended stats);
  self-service coverage endpoint; the console panel «Захоплення playback»
  and the user-facing coverage line; the window-edge-first candidate
  ordering (amending SPEC-0026); GDPR manifest updates.
- **Out of scope:** billing/Stripe (plan values are operator-asserted — see
  Behaviour §a); Free-tier capture (founder deferred, see Non-goals);
  report-time synchronous capture; cohorts beyond `account:<steam32>` +
  `high-mmr`; the per-minute rate limiter with interactive-priority queueing
  (stays on its [deploy] BACKLOG line, which after this spec owns only the
  _queueing_ — the per-vendor _caps_ are consumed here).

## Founder decisions (2026-08-03, in-session)

- **D-1 — drain = ingest + capture.** Capture candidates come from
  `corpus_labels`; an entitled stranger with no ingest would have 0
  candidates forever unless an operator acted by hand — the silent-skip
  smell. The drain therefore runs the incremental account ingest before
  capture, per account.
- **D-2 — Free-tier capture: DEFERRED** («зараз не можу вирішити»). The
  closed plan set ships without `free`; no row = no capture, so deferral is
  safe by default. The open question is recorded in Non-goals and appended
  to the Founder queue — it was not silently decided.
- **D-3 — «paying → window-edge-first → etalon» reads as: paying accounts in
  turn; window-edge-first is the match ordering WITHIN an account** (not a
  separate global edge pass); the etalon cohort is always last.
- **D-4 — no capacity override.** Hard 422; the sanctioned lever is raising
  the env caps, which moves the formula instead of bypassing it.

## Behaviour (the contract)

### a) Entitlements — rights, never calls

New table (drizzle migration — **the migration-bearing item of its wave**):

```
capture_entitlements
  steam_account_id  bigint       PK      -- bare steam32, house identity pattern
  plan              text         not null -- "pro" | "team" | "comp" (closed set, zod)
  active_until      timestamptz  not null
  granted_at        timestamptz  not null default now()
  updated_at        timestamptz  not null default now()
```

_[implemented as: one extra nullable column, `last_drained_at timestamptz`.
Two things this spec REQUIRES have no other source: §c.3's least-recently-
drained ordering and §e's `lastCaptureAt` per entitlement. Both were written
as "read from run history", but one drain run row spans many accounts, so
`ingest_runs` cannot answer "when was account X last drained" at all. Null =
never drained and sorts first. A renewal deliberately does NOT reset it —
otherwise a renewal would send the account back to the head of the queue.]_

- The column is **`plan`, not `tier`** — a deliberate naming deviation from
  the sitting's word: «tier» already means data tiers 1–3 across every ADR
  and rule file, and a weaker-model session reading `tier = "pro"` next to
  «tier-3 detector» would pay for the collision. The spec maps plan values
  to GO-TO-MARKET §4 tiers: `pro`/`team` = the paying tiers; `comp` =
  complimentary (the founder's own account, testers) — payment status stated
  honestly, not faked.
- One row per account. Entitled ⇔ `active_until > now()`. Renewal is an
  upsert of the same row (never re-checks capacity); revoke is DELETE;
  an expired row stays as history and does **not** count against capacity.
- **Editing rights makes zero vendor calls, by construction, not
  convention:** the entitlement route handlers' deps contain no
  `CorpusContextFactory`. Only `POST /api/admin/capture` receives one.
- **«Paying» without billing:** until Stripe exists, `plan` is an operator
  assertion and the console IS the billing system. Stated so nobody builds
  entitlement checks against payment state that does not exist. The table is
  billing-ready: a future webhook writes the same row.
- GDPR: `capture_entitlements` is a steam32-keyed table → appended to
  `DELETED_TABLES` (`apps/api/src/services/accountDeletion.ts`) and exported
  as a section of `AccountExport.data` (`accountExport.ts`) — a person's
  subscription state is squarely their data. The manifest tests enforce
  both.

### b) Per-vendor budget caps (the ADR-0012 signature)

```ts
type VendorCaps = Record<string, number>; // { stratz: 8000, opendota: 3000 }
createPostgresCallBudget(db, caps: VendorCaps, now?);
createMemoryCallBudget(caps: VendorCaps, now?);
```

- `consume(vendor)` looks the cap up in `caps`; an **unknown vendor throws**
  — a typo must never become an unlimited budget. `used`/`usage` are already
  vendor-keyed and do not change. `BudgetExhaustedError(vendor, cap)` and
  the 429 `QUOTA_BUDGET` envelope are unchanged.
- Env: new `OPENDOTA_DAILY_CALL_BUDGET`, default **3000** — the vendor's
  documented free tier (source note in `env.ts`, per the category-2 constant
  rule); `STRATZ_DAILY_CALL_BUDGET` default 8000 unchanged. Both wiring
  sites (`app.ts`, `corpus/run.ts`) construct `{ stratz, opendota }` from
  env.
- The run-ceiling headroom math and `BUDGET_SAFETY_FLOOR = 500` in
  `createCorpusContext` stay STRATZ-only: STRATZ is the interactive vendor
  the floor protects; the OpenDota cap is purely protective.

### c) The capture drain

One service, `startCaptureDrain(deps)`, three triggers — one code path:

1. **Timer** (deploy-coupled): env `CAPTURE_SCHEDULER=daily|off`, default
   **`off`** — absent/off means no timer is registered and zero background
   activity exists (the parked-deploy safety). When `daily`, it fires once
   per UTC day at `CAPTURE_SCHEDULER_UTC_HOUR` (default `4`, off-peak).
2. **Admin endpoint**: `POST /api/admin/capture` (contract in §e).
3. **CLI**: `pnpm playback:capture -- --entitled [--max-calls N] [--dry-run]`
   — the operator fallback that replaces the weekly two-command routine
   while the deploy stays parked (RUNBOOK edit in the implementation
   commit). The existing `--account`/`--high-mmr` flags survive unchanged
   for surgical runs.

The drain algorithm — transcribe, do not redesign:

1. **Lock:** insert-row-is-the-lock, shared with ingest runs — `ingest_runs`
   gains `kind text not null default 'ingest'` (values `ingest | capture`),
   and the existing partial unique index on `status = 'running'` already
   spans kinds, so an ingest run and a drain can never overlap (they contend
   for the same quota — two locks would defeat the point). Heartbeat and
   `sweepStale` exactly as `ingestRunService`.
2. **Budget:** through `createCorpusContext` (ADR-0013 clause 5 — safety
   floor 500, throttle 1500 ms, strictly sequential), with
   `maxCalls = CAPTURE_DAILY_CALL_CAP` (env, default 1500 =
   `DEFAULT_RUN_CALL_CAP`).
3. **Drain list:** accounts with `active_until > now()`, ordered by
   (a) plan priority — `team` and `pro` (paying) before `comp`; (b) within a
   band, least-recently-drained first, never-drained first (read from run
   history) — so a budget stop mid-list cannot starve the same tail account
   every day. The etalon `high-mmr` cohort is appended **last, always**
   (D-3).
4. **Per account (D-1):** first the incremental account-cohort ingest
   (`ingestAccountCohort`, reused as-is — already-stored matches are skipped
   by construction, ADR-0006), then `capturePlayback` on cohort
   `account:<steam32>` with candidates ordered **window-edge-first =
   ascending `startDateTime`** among in-window matches.
   - This deliberately reverses SPEC-0026's newest-first (and the reasoned
     comment in `postgresPlaybackStore.ts`): under budget pressure, the
     match nearest the window edge is the one a stopped run loses
     _forever_, while a fresh match keeps ~59 days of retry runway. The
     asymmetry is the rationale; SPEC-0026 gets an amendment note in the
     implementation commit (docs change with the behaviour change).
5. **Empty-retry cadence (load-bearing for capacity):** an empty capture
   (all-null `playbackData`, no row written — SPEC-0026 semantics unchanged)
   is retried at most **once per UTC week** per match, not on every daily
   tick — otherwise daily ticks multiply the retry cost ×7 and the capacity
   formula below is fiction. (Implementation freedom: skip matches whose
   last empty attempt is < 7 days old; where the attempt timestamp lives is
   the implementer's choice, but it must not be a row in `match_playback` —
   absence of a row stays the retry state.)
   _[implemented as: a second small table in the same migration,
   `playback_capture_attempts (match_id PK, last_empty_at)`. Keyed by match
   only, like `match_playback`, so the GDPR manifests classify it identically
   (retained, not exported). `capturePlayback` RECORDS an empty answer on every
   trigger but only SUPPRESSES a retry when given `retryEmptyAfterMs` — so the
   weekly SPEC-0026 CLI keeps its retry-every-run behaviour exactly, and only
   the daily drain is throttled. The capture summary gained an `emptySkipped`
   count: a drain that skipped everything must not read as a drain that found
   nothing.]_
6. **Stops — visible, never silent:** `BudgetExhaustedError` or the run
   ceiling finishes the run row with `status: "stopped"`,
   `stoppedEarly: "budget" | "max-calls"`, and a summary listing per-account
   results **plus the ordered list of entitled accounts not reached**. A
   per-match vendor error keeps SPEC-0026 semantics: log, write nothing,
   continue.
   _[implemented as: `ingest_runs` gained a nullable `summary jsonb` column in
   the same migration. The row's four scalar counters describe the CAPTURE
   half (what the console's existing run line reads); the per-account
   breakdown, the ingest half and `notReached` live in the jsonb, where they
   cannot be mistaken for capture numbers. Ingest runs leave it null.]_

### d) Capacity — the sizing invariant

Named constants in one exported object, each with its measured source:

```
M  = 18   new matches / account / week   (founder rate: ~150 matches per
                                          60-day window, ADR-0013/BACKLOG)
W  = 150  in-window matches / account    (same source)
f  = 0.25 never-parses fraction          (ADR-0013: ~75% in-window coverage,
                                          patchy boundary)
C  = 2·M + f·W ≈ 74 calls / account / week
     (2 = ingest + capture per new match (D-1); f·W = weekly empty-retry
      pass — the cadence pin in §c.5 is what makes this term weekly)
A  = 7 × CAPTURE_DAILY_CALL_CAP = 10 500 calls / week
S  = 2    safety factor (patchy-coverage re-measurement risk, interactive
          growth, the etalon slice riding the same cap)

MAX_ENTITLED = floor(A / (C × S)) ≈ 70 accounts
```

- Enforced at **grant time**: `PUT` of a _new_ entitlement row past
  `MAX_ENTITLED` → **422 `CAPACITY_EXCEEDED`** with `{ granted, max }` in
  details; no row is written. Renewals never trip it. There is **no
  override** (D-4): the sanctioned lever is raising
  `CAPTURE_DAILY_CALL_CAP` / the vendor caps in env — that moves the
  formula's inputs instead of bypassing its output. Grant-time refusal is
  the dual of the drain's visible stop: overselling is refused at the moment
  of overselling, loudly.
- Derived numbers, stated for the record: storage ≈ 800 KB × 18/wk
  ≈ 60 MB/month/account → ~4 GB/month at full capacity — this restates the
  ADR-0006/SPEC-0026 storage-sizing revisit trigger with the new
  multiplier. Wall clock: a full 1500-call tick ≈ 2 h sequential at
  3.1 s/call + throttle — acceptable off-peak.

### e) Endpoints

All admin routes behind `requireOperator` (SPEC-0011 patterns); the
self-service route follows `routes/account.ts` (account from
`request.sessionAccountId`, never from the body).

| Route                                            | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/admin/entitlements`                    | `{ entitlements: [{ steamAccountId, plan, activeUntil, coverage, lastCaptureAt }], capacity: { granted, max, formulaInputs } }` where `coverage` is `{ inWindow, captured, pct }` or `{ status: "no-data" }`. Zero vendor calls — a `corpus_labels` ⋈ `matches` ⋈ `match_playback` read.                                                                                                                                                                                                                                                                                 |
| `PUT /api/admin/entitlements/:steamAccountId`    | Body `{ plan, activeUntil }`, zod-validated against the closed plan set. Upsert; new row past capacity → 422 `CAPACITY_EXCEEDED` (§d). Rights-only by construction (§a).                                                                                                                                                                                                                                                                                                                                                                                                 |
| `DELETE /api/admin/entitlements/:steamAccountId` | Revoke. 404 if absent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `POST /api/admin/capture`                        | Body `{ steamAccountId }` (one account) \| `{ cohort: "high-mmr" }` \| `{ all: true }` (full drain). 202 `{ runId, run }` / 409 `RUN_IN_PROGRESS` / 429 `QUOTA_BUDGET` — the exact clone of the ingest button contract. This is the **only** entitlement-adjacent route holding a `CorpusContextFactory`.                                                                                                                                                                                                                                                                |
| `GET /api/admin/stats`                           | Additive: `caps: { stratz, opendota }` beside the existing `usage` — the console burn-down needs a denominator. Non-breaking.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `GET /api/account/coverage`                      | `requireSession` only — reading your own coverage is neither destructive nor disclosing beyond the owner, so no `requireVerifiedSession` (the SPEC-0012 gates ladder). Returns `{ windowDays: 60, inWindow, captured, pct, entitled, plan?, activeUntil? }`; with zero in-window ingested matches → `{ status: "no-data", entitled }` — **never `100%` on 0/0**. Empty captures count as _uncaptured_ (the honest number); out-of-window matches are simply absent. The response shape is the product contract — `corpus_labels` internals may move without breaking it. |

### f) Console + user surface

New aria-labelled section «Захоплення playback» in `AdminConsole.tsx`
(house patterns: Ukrainian inline — the console is deliberately outside the
i18n catalog; the `operator()` bearer helper; accessible-query tests):

- **Entitlements table**: steam32 · план · активний до · покриття
  `captured/inWindow (pct%)` · останній прогін; row actions: edit rights
  (PUT) and «захопити зараз» (POST capture) — the button is disabled _with a
  visible reason_ when a run is active or the STRATZ budget is under the
  500-call floor (budget-gated, never a silent no-op).
- **Capacity strip**: «надано N з M» — M comes from the API payload, never
  computed client-side.
- **Burn-down**: per-vendor `used today / cap` bars plus the existing 7-day
  usage table; the 500-call interactive floor stated in words next to the
  STRATZ bar.
- **Grant form**: steam32 + план + дата; a 422 shows the capacity message
  verbatim.

User side: one line on the signed-in account/report surface — through the
i18n catalog (uk + en, unlike the console) — showing the same coverage
number `GET /api/account/coverage` returns, including the `no-data` and
not-entitled states honestly.

### g) Events

**No new `AppEventType`.** Entitlement edits are operator actions — logged
via the request log, the `POST /api/admin/sessions` precedent — and no named
funnel question exists yet for coverage views. The closed union stays closed
deliberately; the recorded trigger to grow it: add `coverage_viewed` when
the founder asks whether external users actually look at their coverage.

## Acceptance criteria (testable)

Every box below names the test that closes it, so a later reader can check the
claim rather than trust it.

- [x] Given `MAX_ENTITLED` computed as N with N entitled rows, when the
      operator PUTs a new account, then 422 `CAPACITY_EXCEEDED` with
      `{ granted, max }` and no row is written.
      — `routes/entitlementRoutes.test.ts` "refuses a NEW account past
      capacity, and writes nothing" (run at a cap that yields exactly one seat).
- [x] Given an existing entitlement row, when the operator PUTs the same
      account (renewal), then the row updates regardless of capacity.
      — same file, "lets a renewal through a full table"; the Postgres SET
      clause is pinned separately in
      `entitlements/postgresEntitlementStore.test.ts`.
- [x] Given entitlement routes wired with a `CorpusContextFactory` that
      throws on invocation, all entitlement CRUD requests succeed — proving
      rights-edits cannot spend vendor calls by construction.
      — same file, "edits rights with a context factory that throws on sight".
      Structural, not incidental: `EntitlementDeps` in `routes/entitlements.ts`
      has no context factory to hold.
- [x] Given entitled accounts across plans, the drain order is
      deterministic: paying plans before `comp`, least-recently-drained
      first within a band, matches ascending `startDateTime` within an
      account, `high-mmr` last.
      — `entitlements/entitlementStore.test.ts` (four `drainOrder` cases),
      `services/captureDrainService.test.ts` "puts the etalon last",
      `corpus/playbackCapture.test.ts` "asks about candidates oldest first",
      and `corpus/postgresPlaybackStore.test.ts` "orders candidates
      window-edge-first, by start time and not by id".
- [x] Given the budget exhausts mid-drain, the run row finishes
      `status: "stopped"`, `stoppedEarly: "budget"`, and the summary names
      the ordered entitled accounts not reached.
      — `services/captureDrainService.test.ts` "stops on a budget refusal and
      names who was not reached, in order" (+ the max-calls twin).
- [x] Given an empty capture attempt this UTC week, the next daily tick
      skips that match; the next weekly pass retries it (and the match
      still ages out of the window as in SPEC-0026).
      — `corpus/playbackCapture.test.ts` "empty-retry cadence" (three cases,
      including that the weekly CLI is unaffected) and
      `corpus/postgresPlaybackStore.test.ts` "remembers an empty answer".
- [x] Given the STRATZ budget at the safety floor, `POST /api/admin/capture`
      refuses 429 `QUOTA_BUDGET` before the first vendor call.
      — `routes/captureRoutes.test.ts` "refuses 429 at the interactive floor,
      before a run row exists" (asserts `runs.start` was never called).
- [x] Given a running drain (or ingest), a second `POST /api/admin/capture`
      answers 409 `RUN_IN_PROGRESS` — single-flight shared across `kind`.
      — same file, "answers 409 when an ingest already holds the shared lock".
- [x] Given `caps = { stratz: 8000, opendota: 3000 }`,
      `consume("opendota")` refuses at 3000 while `used("stratz") < 8000` —
      and a mutation check reverting to a shared scalar fails this.
      — `budget/callBudget.test.ts` "per-vendor caps" ("exhausts the cheaper
      vendor while the dearer one still has room").
- [x] Given `consume("unknown-vendor")`, the call throws — it never
      consumes and never passes.
      — same block, plus a prototype-pollution case: a vendor named
      `toString` must not inherit a cap.
- [x] Given an account with zero in-window ingested matches,
      `GET /api/account/coverage` returns the `no-data` shape — never a
      percentage.
      — `routes/coverageRoutes.test.ts` (seven cases, incl. the expired-plan
      and out-of-window ones); the same rule at the admin listing is in
      `routes/entitlementRoutes.test.ts`, and in the UI in
      `AdminConsole.test.tsx` / `AccountPanel.test.tsx`.
- [x] Given `CAPTURE_SCHEDULER` unset or `off`, no timer is registered and
      no background vendor call can occur.
      — `env.test.ts` pins the `off` default and that a typo is rejected
      rather than read as "on"; `services/captureScheduler.test.ts` pins the
      fire-once-per-UTC-day decision. _[the `if` that registers the timer
      lives in `server.ts`, the composition root, which has no test in this
      repo — that gap is unchanged by this spec.]_
- [x] The GDPR manifest tests pass with `capture_entitlements` in
      `DELETED_TABLES` and in the export; `pnpm gdpr:delete` removes the
      row, `pnpm gdpr:export` includes it.
      — `services/accountDeletion.test.ts` (manifest vs live schema),
      `services/accountDeletionDb.test.ts` now SEEDS an entitlement row and
      asserts it is deleted, `services/accountExport.test.ts`.

## Fair-play check

Green — the same standing as SPEC-0026, which this wraps: capture targets
**finished** matches via the read-only official STRATZ API, for post-match
analysis only. One added sentence for the new surface: capture is initiated
by a _schedule or an operator_, never by a live-match event, so holding a
subscription confers no in-game edge of any kind. No live data, no memory
reads, no input automation, no game-file modification.

## Data & dependencies

- **STRATZ:** `PLAYBACK_QUERY` / `fetchMatchPlaybackRaw` unchanged — the
  stream set stays ADR-0013 clause 3 verbatim; this spec adds no field. The
  account ingest reuses the existing SPEC-0004/0022 queries.
- **DB:** new `capture_entitlements`; `ingest_runs` gains `kind` (one
  migration — the wave's migration-bearing item); reads
  `corpus_labels` / `matches` / `match_playback` for coverage.
- **Env:** `OPENDOTA_DAILY_CALL_BUDGET` (3000), `CAPTURE_SCHEDULER` (off),
  `CAPTURE_SCHEDULER_UTC_HOUR` (4), `CAPTURE_DAILY_CALL_CAP` (1500) — all
  added to `.env.example` by hand (it is gitignored-adjacent; the SPEC-0011
  lesson). _[implemented as: every default lives in `env.ts` with its source
  note and is pinned by `env.test.ts`, so a `.env` that names none of them
  behaves exactly as specified. The `.env.example` edit is founder homework —
  the implementing session's tooling cannot write that path. Documented in
  RUNBOOK §1b instead, as a table.]_
- **Code touched:** `apps/api/src/budget/callBudget.ts` (caps signature),
  `corpus/run.ts` + `app.ts` (wiring), new
  `services/captureDrainService.ts` cloning `ingestRunService.ts`,
  `corpus/postgresPlaybackStore.ts` (ordering), `routes/admin.ts` +
  `routes/account.ts`, `scripts/playbackCapture.ts` (`--entitled`),
  `services/accountDeletion.ts` + `accountExport.ts` (manifests),
  `apps/web` AdminConsole section + `api.ts` + the user coverage line
  (i18n catalog).
- **Docs in the implementation commits:** SPEC-0026 amendment note
  (ordering), RUNBOOK weekly-routine edit, `.env.example`.

## Non-goals / future

- **Free-tier capture — deliberately open (D-2, founder deferred
  2026-08-03).** The plan set ships without `free`; no row = no capture, so
  nothing is silently promised. The question — none / best-effort below
  paying / sign-up trial window — is appended to the Founder queue and
  reopens with the billing decision. Any answer that adds capture load
  re-runs the §d formula first.
- **Billing/Stripe** — `plan` is billing-ready; a webhook writes the same
  row. GO-TO-MARKET §10 owns the sequencing.
- **Report-time synchronous capture** — still deferred; the drain narrows
  the gap a fresh match can fall into to at most one day (+ parse lag).
- **Bracket-diverse capture cohorts** — ADR-0013 clause 6 trigger unchanged
  (a shipped tier-3 detector needing bracket-diverse calibration).
- **Per-minute rate limiting / interactive-priority queueing** — stays on
  its [deploy] BACKLOG line, which now owns only the queueing; the
  per-vendor caps land here.
- **Per-user stream selection, storage compaction** — unchanged from
  SPEC-0026 non-goals; the storage-revisit trigger now carries the ~4
  GB/month full-capacity number (§d).
