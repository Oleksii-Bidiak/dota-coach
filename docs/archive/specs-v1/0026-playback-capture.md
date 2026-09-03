> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Playback capture while fresh

- **Status:** implemented 2026-07-30 — contract ratified with the tier-3
  pivot plan (founder sign-off 2026-07-30); implements ADR-0013 clauses 2–6
- **Owner:** Oleksii
- **Related:** ADR-0013 (the decision this executes), ADR-0006 (store-once
  cache), SPEC-0004 (the ingest CLI shape this clones), SPEC-0022 (why
  playback is not in the `matches` row), `.claude/rules/analysis-quality.md`
  (the coaching-rate floor this feeds), ROADMAP Phase 2

## Problem / why

Tier-3 data (positions over time) is the only way past the ~10% coaching-rate
ceiling, and STRATZ serves it only inside a ~2-month window (measured
2026-07-28, ADR-0013): backfill is impossible, so every week nobody captures
is corpus permanently lost. The golden set was rescued by hand (`9daa791`);
the growing population that tier-3 detectors will be calibrated on has no
capture path at all. This spec is that path.

## Scope

- In scope: a budgeted, resumable operator CLI that stores raw `playbackData`
  for corpus matches still inside the window; the `match_playback` table; the
  shared query in `packages/dota-client`; weekly-cadence documentation.
- Out of scope: mapping playback to domain types (next step of the pivot
  plan), any detector, any endpoint, report-time auto-capture, cohorts beyond
  the two named below.

## Behaviour (the contract)

```
pnpm playback:capture -- --account <steam32> [--max-calls N] [--dry-run]
pnpm playback:capture -- --high-mmr        [--max-calls N] [--dry-run]
```

Operator CLI — never an endpoint (SPEC-0004 precedent). Exactly one cohort
flag per run, mirroring `corpus:ingest`. The weekly routine is two commands:
founder account, then the high-MMR etalon (ADR-0013 clause 6). _[amended
2026-08-03 by SPEC-0036 §c.3: `--entitled` collapses the routine into one
command that ingests and captures every entitled account in drain order and
the etalon last. The single-cohort flags are unchanged and stay the surgical
tool; "never an endpoint" is superseded only for the drain, which has a
budget-gated admin trigger with a run row behind it.]_

- **Candidates** come from the already-ingested corpus, filtered to the run's
  cohort, with a start time inside `PLAYBACK_WINDOW_DAYS = 60` of now, ~~newest
  first~~ **OLDEST first** _[amended 2026-08-03 by SPEC-0036 §c.4: the
  ordering is reversed for every caller. Newest-first was reasoned from "the
  freshest matches have the longest remaining window"; under budget pressure
  that is the argument for the opposite. A stopped run loses its oldest
  unreached match FOREVER — it ages out before the next pass — while a fresh
  one keeps ~59 days of retry runway. Ordered by the payload's own
  `startDateTime`, with match id only as a tiebreaker.]_. The window is a
  **measured vendor property, not a game constant**
  (ADR-0013 coverage table, 2026-07-28; the boundary is patchy) — the constant
  carries that source note. Matches outside the window are never candidates:
  no call is spent on a certainly-expired match.
- **Inputs:** cohort flag; `--max-calls` per-run ceiling (defaults and
  trimming exactly as `createCorpusContext` — safety floor of 500 interactive
  calls stays reserved); `--dry-run` spends 0 vendor calls.
- **Outputs:** one row per captured match in `match_playback` (`match_id` PK,
  `raw` jsonb = the `match` object as returned, `fetched_at`); a run summary
  (candidates, already stored, captured now, empty, calls spent); on hitting
  the ceiling, the ingest's resume line — re-running continues, nothing
  stored is ever re-fetched (ADR-0006: matches are immutable).
- **Empty response** (every player's `playbackData` null): **no row is
  written** — an empty row would look like a capture and stop retries. Because
  absence of a row keeps the match a candidate, re-runs retry it on every
  weekly pass until it ages out of the window, which handles STRATZ's parse
  lag on fresh matches and its patchy coverage without any extra state.
  _[amended 2026-08-03 by SPEC-0036 §c.5: still true for this CLI, and the
  absence of a `match_playback` row is still the retry state. The DAILY drain
  additionally suppresses a retry for one UTC week per match, recorded in
  `playback_capture_attempts` — without it a daily tick would re-ask about
  every never-parsing match every day and cost ×7 what the SPEC-0036 §d
  capacity formula budgets. The weekly CLI passes no interval and is
  unchanged.]_
- **Errors / failure modes:** HTTP or GraphQL error on one match → log it,
  write nothing, continue with the next (one bad match must not kill a bulk
  run). Daily budget at the safety floor → refuse before the first call with
  the standard resume-after-midnight message. Missing `DATABASE_URL` or
  `STRATZ_API_TOKEN` → fail fast before any call.
- **Edge cases:** a match already in `match_playback` is skipped without a
  vendor call (existence check only — the jsonb is never pulled to decide);
  partially populated players (some null) are stored as returned — the raw
  payload is the cache, interpretation belongs to the mapper; `--dry-run`
  prints candidates / already stored / would-fetch and makes no calls.

The GraphQL query is `PLAYBACK_QUERY`, moved to `packages/dota-client` with a
`fetchMatchPlaybackRaw` wrapper (the sanctioned `fetch*Raw` exception in
`.claude/rules/dota-data.md`); `eval/capturePlayback.ts` imports it so the
stream selection cannot fork. Stream set is ADR-0013 clause 3, verbatim —
changing it is a contract change to both documents.

## Acceptance criteria (testable)

- [x] Given N in-window cohort matches of which K are stored, `--dry-run`
      reports candidates N, already stored K, would-fetch N−K, and spends 0
      vendor calls.
- [x] Given a populated response, a `match_playback` row is written and an
      immediate re-run skips that match with 0 vendor calls for it.
- [x] Given an all-null `playbackData` response, no row is written, the
      summary counts it as empty, and the match remains a candidate for the
      next run.
- [x] Given a corpus match older than `PLAYBACK_WINDOW_DAYS`, it never appears
      as a candidate and no call is spent on it.
- [x] Given more candidates than the per-run ceiling, the run stops early
      with the resume line, and a re-run continues where it stopped.
- [x] Given the daily budget spent to the safety floor, the run refuses
      before any vendor call.
- [x] `eval/capturePlayback.ts` and the capture CLI resolve the same
      `PLAYBACK_QUERY` export from `packages/dota-client` (asserted by test or
      import check, not convention).
- [x] `match_playback` has no `steam_account_id` column; the GDPR manifest
      tests pass. _[implemented as: the manifest tests demand an explicit
      decision for EVERY table, not just ones with an account column — so the
      table is listed in `RETAINED_TABLES` (deletion) and `EXPORT_EXCLUDED`
      (export), each with its reason: ten players' public game, same standing
      as `matches`, and no export projection of playback exists yet.]_

## Fair-play check

Post-match only: capture targets finished matches already in the corpus, via
the read-only official STRATZ API, and is used for later analysis. No live
data, no in-match advantage, no memory/automation/file access. Green.

## Data & dependencies

- STRATZ: `match.players.playbackData` — the five streams of ADR-0013
  clause 3. 1 call/match, ~800 KB median compact, 3.1 s/call measured.
- DB: new `match_playback` table (drizzle migration — the single
  migration-bearing item of its wave); reads the corpus store for candidates.
- Code: `packages/dota-client` (`PLAYBACK_QUERY`, `fetchMatchPlaybackRaw`),
  `apps/api/src/scripts/playbackCapture.ts`, playback store beside
  `postgresVendorCache.ts`, `createCorpusContext` reused as-is.

## Non-goals / future

- Report-time auto-capture — deferred with a written trigger (deploy / first
  external users), ADR-0013 clause 2.
- Public/bracket cohorts — trigger: a shipped tier-3 detector needing
  bracket-diverse calibration (ADR-0013 clause 6).
- Mapping to domain types, freeze-frames, tier-3 detectors — the next pivot
  steps, each with its own spec.
- Deleting or compacting stored playback — rows are immutable per ADR-0006;
  revisit only if storage sizing (≈50 MB/month) proves wrong.
