> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: SPEC-0078 — Stage A2 of the vendor exit: progress and period survive vendor-down

- **Status:** approved (founder direction 2026-08-18: «я хочу максимального
  відступу від зовнішніх вендорів»; the A2 gap itself was found by the
  SPEC-0076 docs-sync review the same day)
- **Owner:** founder
- **Related:** ADR-0023 (stage A2 of its table), SPEC-0076 (stage A — the
  rule-set this spec reuses verbatim), SPEC-0002/0006/0017 (the features whose
  serving paths this hardens), SPEC-0007 (api-owned coverage strings — the
  honesty channel this rides)

## Problem / why

After SPEC-0076 the matches list survives vendor-down, but the docs-sync
review proved the claim «single live request-path call» false: the progress
surface calls the vendor live and UNCONDITIONALLY on every load
(`loadProgressHistory` → `ingestHistory` → `fetchPlayerMatchHistoryRaw`, no
fallback — and through it the focus catalog and the report's focus
follow-through block), and a period report does so on a cold cache or
`refresh: true`. A vendor hiccup still takes down most of «Прогрес і фокус».

The contract question that made this its own spec: is a progress VERDICT over
a knowingly un-synced window honest? Yes, by the same reasoning the founder
already approved in SPEC-0076: every verdict is ALREADY «over the stored
games» — the sync only tops the window up — so serving it with the gap named
in `dataCoverage` states exactly what happened, while dying with a 502 states
nothing. The founder's «максимального відступу» direction settles the
priority.

## Scope

- In scope: `loadProgressHistory` (and through it progress, focus catalog,
  report focus block), `generatePeriodReport`. Api-owned coverage strings for
  the stale-window note, both locales.
- Out of scope: report generation for an UNCACHED match (needs the vendor by
  nature until ADR-0023 stage B); the `enrichFacts` deep top-up (already
  degrades per-match on vendor failure — measured behaviour, unchanged);
  any web change (`dataCoverage` already renders on both views); core type
  changes (none needed).

## Behaviour (the contract)

- `loadProgressHistory` returns `{ facts, synced }`:
  - Top-up succeeds → `synced: true`, behaviour byte-identical to today.
  - Top-up fails with vendor `NOT_FOUND` → propagates unchanged (SPEC-0076's
    rule: an answer about the account, never masked by stored data).
  - Any other failure → logged at `warn`; the stored window serves with
    `synced: false`. Stored window EMPTY → the original error propagates
    (nothing to show is nothing to show).
- `generateProgressReport` appends an api-owned coverage line when
  `synced: false` (uk: «синхронізація історії недоступна — вікно без ігор,
  зіграних після останньої вдалої синхронізації»; en equivalent), joined into
  the existing `dataCoverage` channel the web already renders.
- The focus catalog and the report's focus follow-through consume `.facts`
  and serve the stored window silently: the catalog prints `historyGames`
  and every focus verdict prints its basis `n=` already, and the report
  block's own guard (`loadFocusProgress`) previously DROPPED the block on
  vendor-down — surviving with a stored window is strictly more honest than
  vanishing. Recorded here as accepted, not hidden.
- `generatePeriodReport`:
  - Cache already ≥ `MIN_HISTORY_GAMES` and no `refresh` → zero vendor calls,
    unchanged.
  - Ingest needed and fails (non-`NOT_FOUND`): stored facts ≥
    `MIN_HISTORY_GAMES` → proceed over the stored window, `warn`, and append
    the same stale-window line to the report's `dataCoverage`; stored facts
    below the floor → the original error propagates (a period report below
    its pre-registered sample floor is not served, vendor up or down).
  - `NOT_FOUND` → propagates unchanged.

## Acceptance criteria (testable)

- [x] Progress: vendor history throws `VENDOR_ERROR`, stored rows exist →
      200, `dataCoverage` carries the stale-window line, verdict computed
      over stored games. _[pinned in `progressRoutes.test.ts`]_
- [x] Progress: vendor throws, NO stored rows → today's error envelope
      unchanged (502). _[pinned]_
- [x] Progress: vendor `NOT_FOUND` → 404 even with stored rows. _[pinned]_
- [x] Progress: vendor healthy → response byte-identical to today, no stale
      line. _[existing tests re-run green; stale-line absence pinned]_
- [x] Period: `refresh: true`, vendor down, stored ≥ 30 → 200 with the stale
      line appended to `dataCoverage`. _[pinned in `periodRoutes.test.ts`]_
- [x] Period: cold cache (< 30 stored), vendor down → error unchanged.
      _[pinned]_
- [x] Report for a cached match with vendor down: the focus follow-through
      block SURVIVES on the stored window instead of being dropped.
      _[pinned in `progressRoutes.test.ts` («survives on the stored window
      when the history sync dies»); the catalog's vendor-down path is pinned
      in `focusRoutes.test.ts` — both added at the code-review's ask, so no
      AC rests on inference]_

## Fair-play check

Post-match only, narrowing: removes a live external dependency, serves data
we already hold about the user's own finished matches. No live edge.

## Data & dependencies

`player_match_summaries` via the existing `VendorCache` port;
`DotaClientError` codes; `dataCoverage` on `ProgressReport`/`PeriodReport`
(existing optional fields — no core change). Zero new vendor calls; the
fallback path is DB-only.

## Verification protocol

N/A — serving-path resilience, no new insight source or data-derived claim.
Verification is the integration tests above.

## Non-goals / future

- ADR-0023 stages B–E (credential-gated / decision-gated).
- A retry/backoff or background re-sync scheme — the next successful load
  tops up naturally (immutable rows, idempotent ingest).
