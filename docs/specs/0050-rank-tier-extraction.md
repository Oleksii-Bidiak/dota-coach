# Spec: Extract `m_iRankTier` and measure agreement — ADR-0019 gate 2

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
- **Owner:** founder
- **Related:** ADR-0019 (gate 2 verbatim; gate 6 mixing rule),
  `docs/REPLAY-INVENTORY.md` Part 2 (the field, the 11-slot trap, the 0-for-
  real-players trap), SPEC-0054 (consumes the «no rank on record» state).

## Problem / why

The replay carries the rank — `m_vecPlayerData.NNNN.m_iRankTier`, the same
medal×10+stars encoding `bracketFromRankTier` already accepts — and the
extractor reads 3 of 856 `CDOTA_PlayerResource` keys, none of them this one.
Gate 2 of ADR-0019 opens only when agreement against the vendor's label is
MEASURED per bracket; «a name that fits is not evidence» (paid for four
times). Today every report's bracket comes from the STRATZ lobby-average
`rank` mapped at the read edge (`map.ts:228`); nothing banked carries a
replay-side label.

## Scope

- **In scope:** the extraction (Go + contract + TS + read edge), a
  re-parse of the replays still on disk, and the agreement measurement with
  its report appended here. **Nothing switches sources** — gate 6's mixing
  rule stands untouched; this spec produces the number that would let a
  LATER decision open gate 2.
- **Out of scope:** using the replay rank in any report, benchmark cell, or
  cohort label; touching `bracketFromRankTier`.

## Behaviour (the contract)

### §A Extraction

- Go: read `m_vecPlayerData.%04d.m_iRankTier` alongside the two keys
  `readPlayerResource` already reads (`positions.go:358-376`). **The array
  has 11 slots; index 0010 exists and reads 0** (REPLAY-INVENTORY) — bank
  exactly what the wire says per slot, drop nothing, fabricate nothing.
- Contract: new stream `playerRank` — `{ slot, rankTier }` per occupied
  slot, `rankTier` verbatim including 0. Contract test + TS mirror
  (`DerivedPlayerRank` in `replayDerived.ts`) + zod at the read edge +
  `readParsedReplay` surfacing, the SPEC-0044/0045 pattern exactly.
- `0` maps to «no rank on record» downstream (`bracketFromRankTier` already
  returns `undefined` for it) — it is a real state of real players, never an
  error and never the empty slot's signature alone.

### §B Coverage

`pnpm replay:reparse-local` re-parses whatever `.dem` files are on disk (0
vendor calls) so the stream exists on day one; every future acquisition banks
it automatically. Check the disk through `ls`/`stat`, not Glob —
`data/replays` is gitignored and Glob shows it empty.

### §C The agreement measurement

Over every banked match holding BOTH the new stream and a vendor bracket
label (the STRATZ `rank` → `bracketFromRankTier` path reports use today):

- **Per-match replay label** = `bracketFromRankTier(median of the non-zero
rankTiers)`. The vendor's number is a lobby AVERAGE, so a per-match
  aggregate is the only like-for-like comparison; median is the aggregate
  least moved by one outlier smurf. This rule is fixed HERE so the
  measurement is not free to pick the flattering aggregate after seeing data.
- Report agreement **per bracket, never in total** (ADR-0019 gate 2 wording),
  plus: the share of players with `rankTier = 0` per cohort, and the count of
  matches where the two labels differ by exactly one bracket vs more.
- The report is appended to this spec. **No pass/fail threshold is set here**
  — the number goes to the founder, and the gate-2 opening (and any source
  switch) is his separate decision citing it.

## Acceptance criteria (testable)

- [ ] Contract, Go test, TS mirror and read edge all carry `playerRank`; the
      11-slot fixture (a slot-10 zero row) survives round-trip untouched.
- [ ] A player with `rankTier = 0` reaches TS as 0 and maps to
      `undefined` bracket — pinned by test, absent-≠-zero respected (a slot
      missing from the wire is absent, not 0).
- [ ] `replay:reparse-local` run over the on-disk replays; the probe prints
      the §C table; report appended to this spec.
- [ ] No production code path reads the new stream yet — asserted the
      SPEC-0037 way (imports), not by counters.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green (Go tests included);
      `pnpm report:candidates` delta ZERO (no analysis change).

## Fair-play check

Green. Post-match extraction from finished replays; rank is data the client
shows on every profile unless hidden, and 0/hidden survives as its own state.

## Data & dependencies

`services/replay-parser/internal/parse/positions.go` (+ contract.json,
contract tests both sides), `packages/core/src/domain/replayDerived.ts`,
`apps/api/src/corpus/readDerivedPlayback.ts`,
`apps/api/src/scripts/replayReparseLocal.ts`, a new probe script for §C.
0 vendor calls throughout.

## Non-goals / future

- Extracting `m_iPlayerSteamID` / `m_iLeaderboardRank` (named in ADR-0019
  context; extend the same stream later if a consumer appears).
- Any benchmark or cohort re-labelling — gate 6 territory, its own decision.
