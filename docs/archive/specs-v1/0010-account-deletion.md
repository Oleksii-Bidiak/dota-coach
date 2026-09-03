> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0010 — GDPR-lite account deletion

- **Status:** implemented (2026-07-28)
- **Owner:** founder
- **Related:** ADR-0009 (identity and privilege model — decides who may run
  this), ADR-0006 (Postgres cache), SPEC-0004 (operator CLI conventions),
  SPEC-0006 §non-goals and SPEC-0008 §non-goals (both deferred this here),
  BACKLOG P1

## Problem / why

The closed beta holds real people's data — their match history summaries, the
reports generated for them, the free-text feedback they wrote — and there is
no way to remove any of it. There is also no way to revoke a bearer token,
because nothing ever deletes a session row.

GDPR gives a person the right to erasure, and that right does not wait for the
product to be ready. Before **public** beta this becomes a hard blocker; during
a ten-person closed beta the obligation is already real, even if a human
channel can satisfy it.

The dangerous part is not the policy, it is the SQL. The schema has **zero
foreign keys**, so nothing cascades and nothing protects us: every table has to
be named explicitly, and a table forgotten here is personal data retained
silently and indefinitely.

## Scope

- **In scope:** a transactional `deleteAccount` service in `apps/api`; an
  operator CLI that defaults to a dry run and reports per-table row counts;
  `docs/PRIVACY.md`; a privacy note in the web app; the RUNBOOK procedure.
  _[shipped as an always-visible footer rather than a link: there is no router
  and no deployed docs site, so a link would point at nothing, and a note a
  tester has to hunt for is not a note.]_
- **Out of scope:** a self-service delete endpoint — ADR-0009 requires a
  verified identity for irreversible actions and we do not have one yet. Data
  **export** (portability) is a separate right and a separate feature. Retention
  policies, anonymisation of shared rows, and soft-delete/undo.

## Behaviour (the contract)

### The deletion manifest — this table IS the contract

| Table                    | Action                                  | Why                                                                                             |
| ------------------------ | --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `reports`                | DELETE by `steam_account_id`            | Personal: the coaching text generated about this player.                                        |
| `player_match_summaries` | DELETE by `steam_account_id`            | Personal: their ranked history rows.                                                            |
| `events`                 | DELETE by `steam_account_id`            | Personal, and includes free-text feedback in `payload.text` (SPEC-0008).                        |
| `focus_selections`       | DELETE by `steam_account_id`            | Added 2026-07-29 by SPEC-0017 — the manifest test caught it the same day. Goals the player set for themselves, including retired ones. |
| `corpus_labels`          | DELETE `WHERE cohort = 'account:<id>'`  | The steam32 is inside the VALUE, not a column — a `WHERE steam_account_id` would silently miss. |
| `ingest_runs`            | DELETE `WHERE cohort = 'account:<id>'`  | Added 2026-07-28 by SPEC-0011 — the manifest test caught it the same day. Same account-in-a-value shape as `corpus_labels`. |
| `sessions`               | DELETE by `steam_account_id` — **LAST** | Also the token revocation that does not exist today. Last, so the caller is not 401'd mid-run.  |
| `matches`                | **KEPT**                                | Shared vendor cache; each row is a public match containing nine other players. See below.       |
| `benchmarks`             | KEPT                                    | Bracket aggregates. No personal data.                                                           |
| `vendor_call_counters`   | KEPT                                    | Per-vendor daily totals. No personal data.                                                      |

**`matches` is an honest hard edge.** A match row is one public game that
STRATZ already publishes to anyone, and it holds nine other players who did not
ask to be deleted. Removing it would delete their data to satisfy one person's
request, and would corrupt a shared cache. The privacy note states this plainly
rather than hiding it behind "we delete your data".

### Inputs / outputs

- Input: one `steamAccountId` (positive integer), and a mode: dry run or real.
- Output: a `DeletionReport` — the account id, whether it was a dry run, and a
  **row count per table**, including zeros. Zeros are information: a table
  missing from the report is a bug, a table reporting 0 is a fact.
- The whole erasure runs in **one transaction**. A partial deletion is the one
  outcome that must be impossible: it leaves a person half-erased with no
  record of which half.

### Errors / failure modes

- No `DATABASE_URL` → refuse to run and say so. There is no in-memory mode
  worth having here; a deletion tool that silently does nothing is worse than
  one that fails.
- The CLI requires the account id **twice** (`--account N --confirm N`) for a
  real run, and mismatched values abort before touching the database.
- **Dry run is the default.** Deleting requires opting in, not remembering to
  opt out.
- Any error rolls the transaction back; the report is not printed, because a
  count that did not commit would be a lie.

### Edge cases

- An account with no data at all: every count is 0 and the run **succeeds**.
  Erasing nothing is a valid outcome, not an error, and treating it as one
  would push an operator toward re-running with different arguments.
- An account that only ever created a session (never generated a report): the
  session row is deleted, everything else is 0.
- Re-running after a successful deletion: all zeros, success. Idempotent by
  construction.
- A corpus cohort belonging to a different account is never matched: the label
  filter is an exact `account:<id>` string, not a prefix or a LIKE.

## Acceptance criteria (testable)

- [x] Given an account with rows in EVERY personal table, when deletion
      runs, then all of them are empty for that account and the report names a
      non-zero count for each. _(`accountDeletionDb.test.ts`)_
- [x] Given a second account with its own rows, when the first is deleted, then
      the second account's rows in every table are untouched. _(same file)_
- [x] Given a corpus label `account:222` and a deletion of account `22`, then
      the `account:222` label survives — the match is exact, not a prefix.
      _(seeded with a real prefix-sharing pair, not asserted in the abstract)_
- [x] Given `matches`, `benchmarks` and `vendor_call_counters` rows, when
      deletion runs, then their row counts are unchanged.
- [x] Given a dry run, then no row is deleted anywhere and the report carries
      the counts that WOULD have been deleted.
- [x] Given an account with no data, then the run succeeds with every count 0,
      and a second real deletion is a no-op rather than an error.
- [~] Given a failure partway through, then no table is left partially
  deleted. **Structural, not tested:** the erasure is one `db.transaction`.
  Forcing a mid-transaction failure would mean injecting a fault into
  drizzle, and the test would then be asserting the mock rather than the
  rollback. Named here rather than ticked.
- [x] The report includes an entry for every personal table in the manifest —
      `accountDeletion.test.ts` enumerates the LIVE schema through drizzle, so
      adding a table with a `steam_account_id` and forgetting the deletion is
      a failing test rather than a silent leak. Verified by removing `reports`
      from the manifest: two tests fail.
- [x] The CLI refuses a real run when `--confirm` does not match `--account`
      (smoke-checked: exit 1, nothing written), and defaults to a dry run.

## Fair-play check

Post-match only, and not a coaching feature at all. It reads and deletes our
own database rows; no vendor call, no game process, no game files, no live
match involvement of any kind. Deleting data cannot confer an in-match edge.

## Data & dependencies

- **DB:** the manifest above is the list, and it is the one that grows —
  `DELETED_TABLES` in `accountDeletion.ts` is held against the live schema by a
  test, so a new table with a `steam_account_id` fails a test rather than
  leaking. It has grown twice since: `ingest_runs` (SPEC-0011),
  `focus_selections` (SPEC-0017). No migration — no schema change.
- **Vendors:** none. Zero calls.
- **Core:** untouched. This is app plumbing over the database, not domain
  logic, and `packages/core` may not touch I/O.
- **Known test gap — CLOSED 2026-07-28 as part of this work.** CI now runs a
  Postgres service and `pnpm db:migrate` before the suite, so the erasure
  tests execute there instead of skipping. What follows is the situation that
  made it urgent, kept because it explains the mitigations that stayed:
  `.github/workflows/ci.yml` had no Postgres service, so
  the three existing `describe.skipIf(DATABASE_URL === undefined)` suites are
  **silently skipped in CI** — and this feature's entire risk lives in exactly
  that kind of test. Mitigated three ways: the dry-run row report is the
  operator's real safety net; the RUNBOOK says to run the suite with
  `DATABASE_URL` set before touching deletion code; and the P0 deploy/CI item
  is amended to add a Postgres service so this class of code stops riding
  untested.

## Non-goals / future

- **Self-service deletion endpoint** — blocked on Steam OpenID by ADR-0009.
  When identity is verified the endpoint is a thin wrapper over this service.
- **Data export / portability** — a different right, a different shape
  (produce a file, not destroy rows). Needed before public beta too.
- **Anonymising `matches`** — rewriting a shared cached payload to strip one
  player would corrupt the cache for the other nine and destroy the corpus's
  value. If it is ever required, it is a research task, not a flag.
- Soft delete, undo windows, and deletion audit logs: a log of who deleted what
  is itself personal data, and for a ten-person beta the operator IS the log.
