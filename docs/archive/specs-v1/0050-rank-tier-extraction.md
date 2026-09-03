> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Extract `m_iRankTier` and measure agreement — ADR-0019 gate 2

- **Status:** implemented and CLOSED (2026-08-12). §A and §B shipped; **§C ran
  the same day over the 16 replays on disk and its report is appended at the
  end.** The number is the deliverable — gate 2 does NOT open here, and no
  source switched. Walkthrough queued in `docs/BACKLOG.md` per the 2026-07-30
  batching rule.
- **Was:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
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

- [x] Contract, Go test, TS mirror and read edge all carry `playerRank`; the
      11-slot fixture (a slot-10 zero row) survives round-trip untouched.
      _[the TypeScript contract fixture IS that row — `sampleValues` carries
      `slot: 10, rankTier: 0`, so the generic round-trip test is the check.]_
- [x] A player with `rankTier = 0` reaches TS as 0 and maps to
      `undefined` bracket — pinned by test, absent-≠-zero respected (a slot
      missing from the wire is absent, not 0).
- [x] `replay:reparse-local` run over the on-disk replays; the probe prints
      the §C table; report appended to this spec. _[16 of 16 re-parsed, 0
      failed, replays kept.]_
- [x] No production code path reads the new stream yet — asserted the
      SPEC-0037 way (imports), not by counters
      (`apps/api/src/corpus/playerRankHasNoConsumer.test.ts`).
- [x] `pnpm lint && pnpm typecheck && pnpm test` green (Go tests included);
      `pnpm report:candidates` delta ZERO (no analysis change) — 389/1621
      (24.0%), mechanism 222/1621 (13.7%), §1 164 (10.1%), all unchanged.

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

## §C report — measured 2026-08-12, `pnpm probe:rank-agreement`, 0 vendor calls

**The population is 16 matches, all of one cohort, and that is the headline
before any percentage below it.** The rank stream exists only on matches whose
`.dem` is still on disk, so this is the whole world it can be measured in today:
16 replays, every one from `public:HERALD_GUARDIAN`. Nothing here says anything
about Legend or above, because no replay above Crusader was in reach. **Widening
this is SPEC-0052's job (the coverage wave and gate-1 reach), not a threshold
anybody can lower.**

Every match compared cleanly — no exclusions of any kind:

| population                        |   n |
| --------------------------------- | --: |
| banked rows carrying the stream   |  16 |
| no cached match payload           |   0 |
| stream absent after the read edge |   0 |
| stream present but empty          |   0 |
| no vendor bracket (`rank` null)   |   0 |
| no replay bracket (all tiers 0)   |   0 |
| **compared**                      |  16 |

### Agreement, per bracket — never in total (ADR-0019 gate 2 wording)

Keyed by the VENDOR's label, since that is the reference being tested. Replay
label = `bracketFromRankTier(median of the non-zero tiers)`, the rule this spec
fixed **before** the numbers existed.

| vendor bracket |   n | exact      | ±1 bracket | >1 bracket |
| -------------- | --: | ---------- | ---------- | ---------- |
| herald         |   4 | 4 (100.0%) | 0          | 0          |
| guardian       |  10 | 5 (50.0%)  | 5 (50.0%)  | 0          |
| crusader       |   2 | 0 (0.0%)   | 2 (100.0%) | 0          |

The confusion matrix (rows: vendor · columns: replay), printed so «per bracket»
holds whichever side a reader keys on:

|              | herald | guardian | crusader | archon+ |
| ------------ | -----: | -------: | -------: | ------: |
| **herald**   |      4 |        0 |        0 |       0 |
| **guardian** |      5 |        5 |        0 |       0 |
| **crusader** |      0 |        2 |        0 |       0 |

**No label is ever more than one bracket out — and every one of the 7
disagreements points the SAME way, with the replay label lower. Zero point
upward.** A one-sided error is a different object from noise, and it is the fact
this report most wants a reader to carry: noise would scatter, this does not.

Two candidate mechanisms exist and **neither is measured, so neither is
adopted**: (a) the vendor's number is a lobby AVERAGE while ours is a MEDIAN,
and at these brackets one tier point is often a bracket boundary; (b) 14.8% of
slots read 0 and the median rule drops them, while nothing here knows what the
vendor's average does with the same players. Deciding between them is a
measurement somebody has to run — naming a winner from this table would be the
name-that-fits reasoning gate 2 exists against.

_(A second vendor reading is already in the cache and was deliberately NOT used:
`MATCH_FOR_REPORT_QUERY` also selects STRATZ's own `bracket` enum, which
`mapStratzMatch` does not map. The spec fixes the comparison to the `rank` →
`bracketFromRankTier` path **because that is the label reports actually carry**.
Anyone opening gate 2 has a free cross-check available there.)_

### «No rank on record» (`rankTier = 0`)

| cohort                   | all slots      | slots 0–9      |
| ------------------------ | -------------- | -------------- |
| `public:HERALD_GUARDIAN` | 24/162 (14.8%) | 22/160 (13.8%) |

Both denominators are printed because the difference between them is exactly the
thing nobody has measured: an eleventh slot exists and reads 0, and 0 also
happens to real players, so the two are indistinguishable **by value**. Telling
them apart needs an index join to `m_vecPlayerTeamData` that no measurement
supports.

**The sweep's «index 0010 exists» narrows here, and it narrows in our favour.**
That claim came from one replay; across all 16, **the wire names slot 10 on only
2 of them, and it reads 0 on both**. So the mechanical floor the two denominators
were meant to bracket is 2 rows out of 162 — the 14.8% is very nearly all real
players. Had the extractor assumed eleven slots and padded the missing ones with
0, it would have manufactured 14 extra «uncalibrated» players out of nothing.

### Depth of each per-match median

No minimum sample is applied — this spec authorises none — so the depth is
reported instead of being turned into a filter.

| non-zero tiers the median was taken over | matches |
| ---------------------------------------: | ------: |
|                                        5 |       1 |
|                                        8 |       4 |
|                                        9 |       9 |
|                                       10 |       2 |

### What this report does NOT do

It sets no pass/fail threshold, opens no gate and switches no source. Gate 6's
mixing rule stands untouched: the archive keeps the vendor's labels. Whether 16
matches of one bracket band is enough to open gate 2 — and whether a one-sided
one-bracket offset is a defect in our aggregate or in theirs — is the founder's
decision, citing this table.
