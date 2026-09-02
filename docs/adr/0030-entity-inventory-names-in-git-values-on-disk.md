# 0030. The entity inventory splits: names stay in git, value statistics live on disk

- **Status:** accepted
- **Date:** 2026-09-03
- **Deciders:** founder
- **Supersedes:** ADR-0029 **D5 in part**. D5 said the entity artifact «stays
  in git» and prescribed a staging file plus a deliberate merge step and a
  250 MB bound. This ADR keeps the NAME half in git, moves the VALUE half out,
  drops the staging/merge step (the on-disk file IS the live accumulator), and
  leaves the bound at 60 MB on the committed half only. D1–D4 and D6 of
  ADR-0029 are untouched.

## Context

`docs/generated/replay-inventory-entities.json` was one file doing two jobs.
It is the **authority on names** — «is entity property X in the replay?» is a
`grep` of it (CLAUDE.md § Generated facts, D-06), and `pnpm docs:field-audit`
reads it on every run. It is also the **accumulator of value statistics**:
for every property of every `signatureScope: "full"` class it carries, per
game build, `presentOn`, `ofSamples`, `sample`, `valueSet`, `min`/`max`,
`firstSeen`/`lastSeen` — and `entityAccumulatedFromArtifact` reads the file
back, merges the next replay's census into it, and rewrites it on **every
parse** (`createInventoryObserver`, on the `replay:acquire` and
`replay:reparse-local` paths).

The founder's reading — «він дописує тільки нові поля» — was true of the
first job and false of the second, measured on the last merge before this
ADR (`e1990f7`, 2026-09-02):

| What                                                                 |                            Measured |
| -------------------------------------------------------------------- | ----------------------------------: |
| File on disk (pretty-printed)                                        |                    59,318,984 bytes |
| Of which indentation whitespace                                      |                              ~32 MB |
| Classes / distinct property names / per-property rows                | 1,288 / 121,957 names / 19,864 rows |
| Names half, rendered alone (pretty)                                  |                     5,070,081 bytes |
| Lines changed by ONE merged replay (`e1990f7`)                       |                     +627 k / −382 k |
| Of those, `sample` / `max` / `min` / `presentOn` / `ofSamples` lines |    48 k / 47 k / 38 k / 38 k / 37 k |

Every merged replay touches every counter of every property it carries, so a
weekly acquisition wave is a half-million-line commit that says nothing new
about NAMES. The same file's 60 MB gate stopped the 2026-09-02 preservation
pass at 14 of 113 matches (ADR-0029 § The event), and sixteen scripts parse
it whole. ADR-0029 D5 kept it in git because it is unrecoverable and git was
its only replication; D-05 (`--preserve-dem` default, the same day) changed
that premise: from 2026-09-02 on, every acquisition keeps its `.dem`, so the
statistics ARE regenerable by `pnpm replay:reparse-local -- --census-only`.

## Decision

**We render TWO files from ONE accumulation, and only the names go in git.**

1. **`data/inventory/replay-inventory-entities.json`** (gitignored) is the
   full `EntityInventory` — the file every merge reads and writes. It is
   written first and **ungated**: an acquisition pass never waits on a
   documentation artifact (ADR-0029 D5.1, now implemented).
2. **`docs/generated/replay-inventory-entities.json`** (committed) is its
   `projectEntityNames` projection: same shape, same `classes`,
   `propertyNames`, `signatureScope`, class-level `observed.byBuild` and
   `sampling`; every per-property `properties` map is empty by construction.
   It changes only when a new class, property, build or replay appears.
   The 60 MB `ENTITY_ARTIFACT_BYTE_BOUND` halt applies to THIS file only —
   5 MB on the day of the split, so it binds only if the name layer itself
   outgrows what a reader can parse whole.
3. **Readers choose by what they need.** Names: `docs:field-audit`,
   `familyCensus`, `inventoryMeaningAudit`, `replayFieldQuery`/`Table`,
   `undecidableBatchMint`, and the two tests that pin the artifact — all
   unchanged, reading the committed file. Values: `probe:hero-entity`,
   `probe:entity-shapes`, and `replay:describe` (through the index row's new
   `valuesFile`) open the accumulator and fail loud, naming the rebuild
   command, when it is absent; `readEntityArtifactIfPresent` prefers the
   accumulator and falls back to the committed projection, so
   `replay:inventory`, `replay:census-widen`, `replay:drift` and
   `probe:player-resource` follow without edits.
4. **The projection is a valid seed.** `entityAccumulatedFromArtifact`
   already re-seeds an empty `byBuild` for every `propertyNames` entry, so a
   fresh clone with no `data/inventory/` starts accumulating statistics from
   zero **without losing a single name**.
5. **Recovery story, stated so nobody has to reconstruct it:** the last full
   committed version is `e1990f7` (git history keeps it forever); everything
   merged after this ADR has its `.dem` preserved by default (D-05) and is
   rebuilt by `pnpm replay:reparse-local -- --census-only`. The only
   unrecoverable statistics would come from a replay merged after this ADR
   with `--no-preserve-dem` and then expired — an operator choice, made
   per run.

## Alternatives considered

- **ADR-0029 D5 as written** (staging under `data/`, a deliberate
  `replay:inventory` merge into git, 250 MB bound). Keeps the value churn in
  git, only less often; every merge is still a half-million-line commit and
  every reader still parses 60+ MB. Rejected: it postpones the problem rather
  than removing its cause.
- **Git LFS for the file as it is.** Moves the blob out of the pack but not
  out of the working copy or the readers; adds a tool nobody else here
  needs. The pack cost was never the problem (2.7 MB per version).
- **Only remove the 60 MB halt.** Cheapest, unblocks acquisition, and leaves
  the file growing without bound in git. Rejected for the same reason D5.3
  gave: the bound protects readers, not the repository.
- **Postgres table for the statistics.** Durable and backed up by
  `db:backup`, but it is a schema, a migration and a rewrite of nine readers
  for a measurement artifact whose consumers are operator probes. Kept as
  the follow-up if `data/inventory/` ever needs a second replica.

## Consequences

- Positive: the committed artifact drops from 59.3 MB to 5.1 MB in one
  −1,767,257-line commit and then changes only when something is NEW; the
  acquisition path never waits on it; `docs:field-audit` (143 docs, 890
  claims) and `replay:describe --coverage` (1,945 / 1,972) read byte-identical
  answers after the split; `preserve-plan` reports 8.1 % of the bound used.
- Negative / trade-offs: `data/inventory/` is not covered by `pnpm db:backup`
  (a pg_dump), so its replication today is «the `.dem` files plus git
  history», not a second copy. A reader that needs values on a machine that
  never parsed anything must run the rebuild first. `RUNBOOK` gains one more
  path to know.
- Follow-ups: fold `data/inventory/` into the backup routine when
  ADR-0029 D4's `backups/` sub-budget is implemented; revisit if the names
  projection alone approaches the 60 MB bound (today: 8.1 %), which would
  mean the NAME layer — not the values — has outgrown a single file.
