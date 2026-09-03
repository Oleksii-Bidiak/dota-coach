> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0013 — Account data export

- **Status:** implemented (2026-07-28) — operator CLI **and** the
  self-service endpoint, once the projection had evidence rather than a
  promise (see below)
- **Owner:** founder
- **Related:** SPEC-0031 (structured rows export rendered), SPEC-0010
  (deletion — the mirror of this), ADR-0009 (who may
  run it), ADR-0010, SPEC-0006 §non-goals (deferred this here)

## Problem / why

GDPR Art. 20 gives a person the right to receive their data in a structured,
commonly used, machine-readable form. SPEC-0006 deferred it, SPEC-0010 shipped
the destroying half of the same obligation and named this as the other half.

Deletion and export fail differently, and that difference is the whole design.
**Deletion fails by keeping something. Export fails by handing something
over.** A deletion that misses a table leaves data we should not have; an
export that includes the wrong field discloses someone else's data to a
stranger, invisibly and permanently.

So where SPEC-0010's manifest is a list of tables, this one is a list of
`(table, filter, projection)` — and the projection is where the risk lives.

## Scope

- **In:** an `exportAccount` service reading one consistent snapshot; an
  operator CLI writing a directory of JSON plus a README; a manifest test
  holding the decisions against the live schema.
- **Out:** a self-service endpoint (below); scheduled exports; a UI;
  re-import; anything that emits `matches.raw`.

## Behaviour (the contract)

### The manifest

| Table                    | In            | Filter / projection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `player_match_summaries` | yes           | by account; whole row — already subject-only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `reports`                | yes           | by account; whole row, labelled **derived** (Art. 15 completeness, not Art. 20 portability). _Since ADR-0011/SPEC-0031 a structured row is exported RENDERED in its generation locale (`renderExportedReport`) — prose, never the internal ref format; tested in `accountExport.test.ts`. It is NOT a mirror of what was on screen, and since SPEC-0032 wave E2 that is visible: the export keeps `measuredFacts` (facts the analyzer measured before the 7-insight display cap), which `outwardShape` removes from the served report. Completeness is the row's stated purpose, so the export is the wider of the two on purpose._ |
| `focus_selections`       | yes           | by account; whole row, including retired goals — a retired goal is why past games were judged the way they were (SPEC-0017)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `events`                 | yes           | by account; includes the free text of feedback                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `matches`                | **projected** | see below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `corpus_labels`          | yes           | exact `cohort = "account:<id>"`, never a prefix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `ingest_runs`            | yes           | same exact cohort match                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `sessions`               | **partial**   | `created_at` and `verified_at` only — **never the token**, which is a live credential and not a record of anything                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `auth_handoff`           | no            | a live single-use sign-in code; exporting one exports a way in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `benchmarks`             | no            | aggregates over thousands of players; not about this person                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `vendor_call_counters`   | no            | operational totals, no subject                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `openid_nonces`          | no            | a string Steam chose and when we saw it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

### `matches` — the part that matters

A cached match holds **ten** players' data: per-minute last hits, every death
with its timestamp and killer, ward placements. Handing that row to one
participant discloses nine strangers' game timelines to them.

The export gives: match id, start, duration, bracket, ranked flag, who won,
**the subject's own player record in full**, and for the other nine **only
`heroId` and `isRadiant`** — enough to make "died to Lina at 8:14" readable,
far short of their statistics. Their Steam ids are not included.

This is a **whitelist over the mapped domain type**, not a redaction pass over
`raw`. A redaction list starts leaking the day the vendor adds a field; a
whitelist does not. A payload the current mapper cannot read is **skipped and
counted**, never exported raw.

A match the subject does not appear in is **skipped**, not exported: emitting
ten strangers under a heading that promises "your own record in full" would be
the exact failure this projection exists to prevent.

Verified rather than asserted: run over the founder's real 1561-game history,
`matches.json` contained exactly one `steamAccountId` — his — across 1557
matches, and no other player's metrics. (Match-level fields like the lobby
bracket are present; they describe the game, not a person.)

### Format

A directory: `manifest.json` (per-table decision, reason and row count,
including zeros), `README.md` (what each file is, and what was deliberately
left out), and one JSON file per section. JSON satisfies "structured, commonly
used, machine-readable"; a PDF would not.

A directory rather than a ZIP so there is no archive dependency and an
operator can read what they are about to send.

The whole read is one transaction — a document assembled from several moments
is not a snapshot of anything.

### Who may run it

**Operator-only, by the same rule as deletion and for a sharper reason.**
ADR-0009 gates _irreversible_ actions on a verified identity. A wrong
disclosure is strictly worse than a wrong deletion on that axis: a deletion is
visible to its victim, bounded, and restorable from `pnpm db:backup`; a
disclosure is invisible, unbounded and permanent.

A self-service endpoint therefore needs `requireVerifiedSession` as a
_floor_, not as sufficient. It was a non-goal in the first draft because the
risky part is the projection, which had existed for a day — and "let it earn
trust" is not something waiting accomplishes on its own.

**What earned it: `accountExport.corpus.test.ts`.** It runs the projection
over the founder's real 1500-match corpus on every test run and fails unless
the output contains exactly one steamAccountId and every other player carries
exactly `heroId` and `isRadiant`. A fixture would only prove the code does
what the fixture says; the corpus is the only thing that can answer "whatever
shape the vendor actually sent". That converted "verified once by hand" into
"verified on every run", so `GET /api/account/export` ships — gated by
`requireVerifiedSession`, with `Cache-Control: no-store` and
`Content-Disposition: attachment`.

### Errors

- No `DATABASE_URL` → refuse to start.
- An account with no data → every section reports 0 and the run **succeeds**;
  an empty export is a valid answer to a valid request.
- An unreadable cached payload → skipped, counted, and named in the manifest
  note. Never emitted raw.

## Acceptance criteria (testable)

- [x] Every table in the live schema has an explicit in-or-out decision; a new
      table with no decision fails the test. _(mirrors SPEC-0010's guard)_
- [x] No table is both included and excluded.
- [x] Every table carrying a `steam_account_id` is exported, except
      `auth_handoff`, whose exclusion is asserted explicitly.
- [x] `benchmarks` and `vendor_call_counters` are never exported.
- [x] **The session token is never written.** The projection selects two
      columns and the token is not one of them.
- [x] Third-party data: run against 1557 real matches, the output contains one
      steamAccountId and no other player's metrics.
- [x] Row counts including zeros appear in the manifest and the CLI summary.
- [x] The projection is re-verified against the real corpus on every test run,
      and the test fails loudly rather than vacuously if the corpus is empty.
- [x] `GET /api/account/export` is 403 for an unverified session, and its
      response contains no session token anywhere in the document.

## Fair-play check

Reads our own database and writes files. No vendor call, no game process, no
live match involvement. Not a coaching feature at all.

## Data & dependencies

- **DB:** read-only, one transaction. No schema change, no migration.
- **Vendors:** none.
- **Core:** uses `mapStratzMatch` to project cached payloads through the
  domain type rather than reading vendor JSON directly.

## Non-goals / future

- ~~`GET /api/account/export`~~ — **shipped 2026-07-28** once the corpus
  test existed. It wraps this service unchanged, as predicted.
- **Re-import / portability to a competitor.** Art. 20 speaks of transmitting
  to another controller; nobody consumes this format and inventing an
  interchange schema for an audience of zero is not the work.
- **The other nine players' data, in any form.** Not a feature to add later —
  it is the thing this spec exists to prevent.
