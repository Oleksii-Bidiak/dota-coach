# Spec: The coverage wave — a fresh four-band draw, acquisition, and gate 1

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім, N=50»)
- **Owner:** founder (he runs the CLIs; the session prepares and measures)
- **Related:** ADR-0019 gate 1 (reach as a rate, blocks every other gate),
  SPEC-0004 (public cohorts), SPEC-0037 (acquisition statuses), ADR-0017 /
  SPEC-0040 (benchmarks are a snapshot — re-run after a wave), SPEC-0053
  (consumes the coverage).

## Problem / why

Everything Phase A ships is capped by coverage: the damage/modifier/uses
streams exist on 16 matches of ONE bracket, item benchmarks read a corpus
whose public bands are ~13 days from expiry cliffs, and ADR-0019 gate 1 —
which blocks every retirement decision — needs reach BY CLUSTER measured
over a full wave. One operator evening produces all of it: a fresh public
draw across the four bands, an acquisition pass (run twice — the salt queue
is 2–5 min), and the reach table read off statuses that already exist.

## Scope

- **In scope:** the sizing arithmetic (below, approved by the founder before
  running), the RUNBOOK addendum, a small reach-report addition to the
  acquisition summary (rates by cluster, `unreachable` ≠ `expired` — the
  statuses exist, the per-cluster aggregation is the new code), and the
  post-wave re-runs with deltas stated.
- **Out of scope:** any parser change; any detector; raising the GC cap
  (12/day stands); the founder-account cohort (no cliff, covered weekly).

## Behaviour (the contract)

### §A Sizing — computed here, approved by the founder, not improvised

Recommended **N = 50 per band, 200 matches** total — _[approved as written,
founder 2026-08-11: «N=50»]_. The arithmetic, from measured numbers (re-check
`pg_database_size` before running):

- Transfer: ~56 MB/match × 200 ≈ **11 GB** over the wave (sequential).
- Banked rows: ~2.9 MB/match × 200 ≈ **+580 MB**; DB today 623 MB → ~1.2 GB.
- Disk budget: `DOTACOACH_DATA_BUDGET_GB = 20` shared with `db:backup`
  (keeps 7 gzip dumps); at ~1.2 GB live the dump set stays well inside — the
  enforcement in `dataBudget.ts` is the backstop, not the plan.
- Vendor calls: discovery pages + 2 OpenDota calls/match (request + match)
  ≈ **~450 calls** against `OPENDOTA_DAILY_CALL_BUDGET = 3000` — one day
  absorbs it; the budget module refuses past the cap anyway.
- `.dem` files are deleted after successful parse — transient disk is one
  file (~56 MB compressed) at a time.

The founder may change N at approval; the spec records the final number and
the session recomputes the table above for it.

### §B The operator sequence (RUNBOOK §, added by this spec, in Ukrainian)

1. `pnpm corpus:ingest -- --public --count <N×4>` — the four bands
   (`PUBLIC_BANDS`, `publicIngest.ts:39`) redraw fresh, patch-aligned.
2. `pnpm replay:acquire -- --cohort <band>` per band, **twice** (salt queue).
   Oldest first is already the CLI's order; a stopped run loses only what
   was already dying.
3. `pnpm duel:benchmarks -- --write` — the table is a snapshot and nothing
   forces it (its own doc says re-run after an acquisition wave); same for
   the item-benchmark sibling.
4. `pnpm report:candidates` — coaching-rate / mechanism-rate deltas stated
   in the Done entry (coverage growth is expected to move the covered
   denominators — say by how much, honestly).

### §C Gate 1 — the reach report

Over the wave's acquisition outcomes, print rates **by cluster and by band**:
`parsed / unreachable / expired / lost / failed`, with `unreachable` and
`expired` never merged (the 2026-08-11 status split exists for exactly this).
Output: a table appended to this spec AND quoted in the ADR-0019 gate-1
backlog line. **One wave gives the first rate; «stable» needs the next weekly
wave to repeat it** — the gate-1 wording says known AND stable, so this spec
opens half the gate and says so rather than rounding up.

## Acceptance criteria (testable)

- [ ] The reach aggregation has a unit test over synthetic outcomes (three
      clusters, mixed statuses — rates per cluster, statuses kept apart).
- [ ] The wave ran at the approved N; the §C table is appended to this spec
      with denominators, and per-band parse coverage is stated.
- [ ] Benchmarks re-built (`--write`) and `report:candidates` deltas stated
      in the Done entry — including the tier-3-covered denominator change.
- [ ] RUNBOOK carries the sequence in Ukrainian with the sizing table.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.

## Fair-play check

Green. Public finished matches, official salts, post-match parsing — the
established acquisition pipeline at a planned size.

## Data & dependencies

`publicIngest.ts` (bands), `replayAcquire.ts` (statuses + summary; the
per-cluster aggregation lands here or beside it), `duelBenchmarks.ts` /
`itemBenchmarks.ts` (re-run), `docs/RUNBOOK.md`. Vendor calls per §A, all
through the budget module, sequential.

## Non-goals / future

- The second weekly wave that turns «known» into «stable» — the standing
  weekly routine covers it; gate 1's line closes then, citing both tables.
- Immortal etalon growth (STRATZ ladder route unchanged, not this wave).
