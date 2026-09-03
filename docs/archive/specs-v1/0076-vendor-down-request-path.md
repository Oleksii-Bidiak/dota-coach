> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: SPEC-0076 — Stage A of the vendor exit: the request path serves without vendors

- **Status:** approved (founder directive 2026-08-18: «потрібно відмовитись від
  нього. і від opendota. якщо не вийде - відкатити назад»)
- **Owner:** founder
- **Related:** ADR-0023 (the staged exit this implements stage A of), ADR-0006
  (the durable cache this reads), SPEC-0002 (`player_match_summaries` writer),
  AUDIT-2026-08 §4

## Problem / why

On 2026-08-18 STRATZ answered 503 at its balancer and the app's first screen —
«Вхід і матчі» — died with it: the matches list calls a vendor live on every
load. (It is not alone — the progress route does too, unconditionally, and a
cold-cache period report conditionally; those are stage A2, deliberately not
this spec, because a progress VERDICT over a knowingly stale window is a
contract question, not just a fallback.) The same diagnostic caught
OpenDota's `/health` at 500 simultaneously. A product whose front door is
keyed to a free third-party API being up is the founder's named defect; this
spec removes that keying. It deliberately does NOT add any new data source —
stage B (Valve Web API) does that, behind a credential we do not hold yet.

## Scope

- In scope: `GET /api/players/:steamAccountId/matches` gains a cache fallback
  from `player_match_summaries`; the response envelope names its source; the
  web matches surface shows an honest one-line note when it is looking at the
  stored window.
- Out of scope: any new vendor or Valve Web API call (stage B); write-through
  of live list rows into the summaries cache (the SPEC-0002 sync already keeps
  it fresh; revisit only if measured staleness says otherwise); changes to
  report generation, period analysis, benchmarks, acquisition CLIs.

## Behaviour (the contract)

- Inputs: unchanged — `steamAccountId` path param, `limit` query (1–20,
  default 10), session required, own-account only.
- Outputs: `{ matches: MatchSummary[], source: "live" | "cache" }`. `source`
  is **always present**: `"live"` when the vendor answered, `"cache"` when the
  list was served from `player_match_summaries`. Cache rows are mapped through
  the existing `mapStratzMatchFacts` edge (raw jsonb never leaks), ordered
  newest-first by the store's own contract (`matchId` desc — ids grow over
  time), truncated to `limit`, and carry the same optional `role`/`bracket`
  enrichment the live path has (`bracketFromRankTier` over the row's lobby
  average rank).
- Errors / failure modes:
  - Vendor failure of any kind EXCEPT its `NOT_FOUND` (HTTP failure,
    rate-limit exhaustion, network refusal, unexpected shape) → fall back to
    the cache. The caught error is logged at `warn` so a code bug cannot hide
    inside the fallback.
  - Vendor `NOT_FOUND` (STRATZ does not know the account / profile not
    public) → propagates unchanged, even when cache rows exist: it is an
    answer about the account, not an outage, and masking it would hide the
    «Expose Public Match Data» fix from exactly the user who needs it.
  - Fallback with **zero** cached rows → the original vendor error propagates
    unchanged (today's behaviour; nothing to show is nothing to show).
- Edge cases:
  - The cached window has no `isParsed` filter (SPEC-0002 history rows), so a
    cache-served list may include a match whose report cannot be generated.
    Honest and accepted: picking it lands in the report flow's existing error
    handling, which vendor-down would produce for ANY new match anyway.
  - Rows whose jsonb no longer validates against `historyMatchSchema` fail
    loudly per the mapper's contract (vendor drift is a bug, not a skip).
- Web: `fetchRecentMatches` returns the widened envelope. When
  `source === "cache"`, «Вхід і матчі» renders one plain sentence inside the
  picker section (uk: «Джерело матчів зараз недоступне — показую збережене
  вікно.», en equivalent), token classes only, no tone drama — this is an
  information note, not an error state. When `source === "live"` the note is
  absent. Nothing else about the surface changes.

## Acceptance criteria (testable)

- [x] Given the vendor answers, when the list is requested, then
      `source: "live"` and behaviour is byte-identical to today's.
      _[implemented as: `matchListService.serveRecentMatches` live path +
      `players.ts`; pinned in `routes.test.ts` («returns the recent ranked
      matches list»)]_
- [x] Given the vendor throws `VENDOR_ERROR` and the account has cached
      history rows, when the list is requested, then 200 with
      `source: "cache"`, rows newest-first, truncated to `limit`, mapped with
      role/bracket where the row carries them. _[pinned in `routes.test.ts`:
      3 stored rows, limit 2, order + bracket/role asserted]_
- [x] Given the vendor throws and the account has NO cached rows, when the
      list is requested, then the error envelope is unchanged from today.
      _[pinned: 502 `VENDOR_ERROR`]_
- [x] Given the vendor throws `NOT_FOUND`, when cached rows exist, then
      `NOT_FOUND` propagates and the cache is not served. _[pinned]_
- [x] Given a cache-served response, the web surface shows the stored-window
      note and still renders the list; given a live response, it does not.
      _[pinned in `App.routes.test.tsx`, accessible text queries]_
- [x] Session scoping is untouched: no session → 401, foreign account → 403,
      both unchanged. _[existing `routes.test.ts` auth cases, re-run green]_

## Fair-play check

Post-match only, narrowing: this spec REMOVES a live external dependency and
serves data we already durably hold about the user's own finished matches. No
live edge, no GSI, no game-client contact.

## Data & dependencies

- DB: `player_match_summaries` (read-only; written by SPEC-0002 sync as
  before).
- Types: `MatchSummary`, `MatchFacts`, `bracketFromRankTier` (core);
  `mapStratzMatchFacts`, `DotaClientError` (dota-client).
- No new vendor fields; zero new vendor calls (the fallback path is DB-only
  and never touches the call budget).

## Verification protocol

N/A — no new insight source, detector, or data-derived claim. This is a
serving-path resilience change; its verification is the integration tests
above.

## Non-goals / future

- Stage B: Valve Web API discovery as primary (needs `STEAM_API_KEY` —
  founder). Stage C: GC-salt-primary acquisition (needs a GC account
  decision). Stage D: own-corpus benchmarks. Stage E: playback stop decision.
  All per ADR-0023, one spec each.
- Write-through of live list rows into `player_match_summaries` (measured
  staleness would justify it; today's same-day freshness does not).
