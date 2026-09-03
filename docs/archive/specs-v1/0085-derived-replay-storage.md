> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Derived-replay storage — `itemStates` re-encoding, per-stream columns, stream manifest

- **Status:** draft
- **Owner:** founder
- **Related:** ADR-0026 (the storage decision this spec implements), ADR-0006
  (store-once immutable jsonb cache), ADR-0013 (replay retention <57 days —
  why the sixteen-row window is what it is), ADR-0020 (episodes are the
  report's centre — why the frozen population cannot be deleted), READ-11,
  READ-12, READ-13

## Problem / why

`match_replay_derived` is **2,015 MB, ~95% of the database**, across **1,178
rows**. Average bytes per row by parser version have gone **0.51 → 0.52 →
3.95 → 21.09 MB — 41× in two weeks** (CONTEXT.md D-19, measured 2026-08-23, 0
vendor calls). One current-version row (`8916185554`) decomposes,
decompressed, as `itemStates` **113.47 MB — 83.4%** of that row's 136 MB total,
against `positions` at 2.01 MB for the same 19,675 samples: `itemStates` is
**56× heavier per sample at identical sample counts**, because every sample is
a full re-spelled snapshot of fields that are effectively static for the whole
match. The payload has already crashed the Postgres backend mid-reparse
(CONTEXT.md D-22, `.planning/codebase/CONCERNS.md` § Performance
Bottlenecks), and `docs/specs/0086-the-read-floor.md` is about to add eleven
more streams to the same shape. `itemStates` itself is carried by only **16 of
1,178 rows** — the window to fix its representation cheaply, before the next
acquisition wave turns 16 rows at 21 MB into hundreds.

## Scope

- **In scope:**
  1. The `itemStates` re-encoding — static descriptor plus per-tick delta.
  2. Per-stream jsonb columns on `match_replay_derived`, plus a
     `stream_manifest` column recording which streams a parser version
     attempted to write.
  3. Converting the three OOM tools (`probe:attribution`, `duel:benchmarks`,
     `item:benchmarks`) to streaming reads that need no
     `NODE_OPTIONS=--max-old-space-size=12288`.
- **Out of scope:** any new `PgTable` — no new table is created by this
  spec, per ADR-0026's granularity decision and its measured GDPR-manifest
  reasoning; any deletion of the 1,162 frozen rows; any change to what
  `hasDerived` MEANS beyond letting it consult the manifest instead of a `?|`
  key-existence test.

## Behaviour (the contract)

- **The encoding.** One `descriptors` array per hero per match holds the
  fields that do not change within a match — `kind`, `slot`, `className`,
  `playerOwnerId`, `manaCost`, `cooldownLength`, `level` — each assigned a
  small integer `ref`. A per-tick `samples` array's slot entries then carry
  only the `ref` plus the VOLATILE values (`cooldown`, `frozenCooldown`,
  `indefiniteCooldown`). Where a field the descriptor claims is static
  actually CHANGES mid-match (a level-up, a swap, a purchase), the change
  emits a NEW descriptor with a new `ref` and the sample points at it —
  descriptors are append-only within a match, never mutated, so no reader has
  to know when a value changed to read one tick correctly.
- **What the read edge does.** `readDerivedItemStates` re-joins descriptor and
  delta back into the SAME `DerivedItemStateSample` shape `availabilityFactor`
  already consumes (`episodeFacts.ts`), so its six-name fan-out — `row.slots`,
  `slot.kind`, `slot.playerOwnerId`, `slot.cooldown`, `slot.className`,
  `slot.slot` — does not change. This is a requirement, not an aspiration: the
  re-encoding is a WIRE and STORAGE change, never a domain-type change, and no
  consumer of `DerivedItemStateSample` is touched by this spec.
- **The manifest.** `stream_manifest` is a nullable jsonb column holding the
  list of stream keys the WRITING parser version attempted, with that
  version's string. NULL means banked before the column existed — the
  `parser_version` precedent verbatim. The invariant that makes it useful: a
  key present in the manifest and absent from the payload means "this match
  had no such event", and only that; a key absent from the manifest means "we
  do not know" and a reader must not infer emptiness.
- **Coverage figures print the pair**, in every tool that prints one, in the
  literal form "N of M banked this stream / K of M in total" — never one half
  alone.
- **The OOM tools.** Each converts to: a `jsonb_exists` filter in SQL → select
  only `match_id` → a per-row fetch that projects the single stream it needs
  (`raw->'<stream>'`, or the new per-stream column once it exists) → process →
  discard. The falsifiable outcome: each of the three runs to completion under
  the DEFAULT heap with no `NODE_OPTIONS` set.

## Acceptance criteria (testable)

- [ ] Given the same match id, when the derived payload is measured before and
      after the `itemStates` re-encoding, then both decompressed-jsonb byte
      figures are recorded in the Results section (below) and the after
      figure is smaller.
      (No target percentage is pre-committed — the measurement is the
      deliverable, and pre-committing to a percentage would invite the number
      to be chosen rather than found.)
- [ ] Given a row banked before the `stream_manifest` column existed, when any
      coverage tool reads that row, then it reports NULL for that row's
      manifest state rather than inferring an empty stream.
- [ ] Given each of the three OOM tools (`probe:attribution`,
      `duel:benchmarks`, `item:benchmarks`), when run without
      `NODE_OPTIONS=--max-old-space-size=12288` set, then each exits 0.
- [ ] Given the GDPR manifest test suite (`accountDeletion.test.ts`,
      `accountExport.test.ts`), when run after the migration lands, then both
      stay green with no table added to either manifest.

## Fair-play check

Post-match derived data, already on disk and in our own Postgres — no live
surface, no game-process interaction, 0 vendor calls. Clean pass under
`.claude/rules/fair-play.md`. One field family worth naming explicitly:
`is_visible_radiant` / `is_visible_dire` ride the `damage` stream this storage
change touches. Their post-match use is Green (the founder's own 2026-08-11
test) and any live or real-time-inferred form is permanently Red. This storage
change does not touch that boundary and must never become the place a live
path is introduced — nothing in this spec adds a route; the parser stays
operator-CLI-only (ADR-0019).

## Data & dependencies

The sixteen `.dem` files still on disk (ADR-0013's <57-day window), local
Postgres, `pnpm db:backup` (run before any migration touching this table),
`pnpm db:migrate`, `pnpm replay:reparse-local` (the re-bank the re-encoding
requires). Zero vendor calls anywhere in this spec.

## Verification protocol (required for any new insight source / detector)

This spec introduces no new insight source and no detector — it is a storage
and wire-format change — so it carries no fire-rate bar or kill rule in the
detector sense described by this section's usual protocol. Stated explicitly
rather than leaving the section empty: the obligations that DO apply are the
before/after payload figures (measured and recorded in the Results section
below), the GDPR manifest tests staying green through the migration, and the
three OOM tools running to completion under the default heap. **The one kill
rule that does apply:** if the re-encoded payload is not measurably smaller
than the current encoding for the same match, the re-encoding does not ship
and the reason is recorded in the Results section below — a representation
change that costs a re-parse and buys nothing is a regression wearing a
design.

## Non-goals / future

- No new table — the granularity decision is columns, per ADR-0026.
- No deletion of the 1,162 permanently-frozen rows.
- No change to ADR-0006's store-once immutability guarantee.
- No compression-codec work — Postgres already TOASTs large jsonb values, and
  the measured figures above are already decompressed; the win sought here is
  in the shape of the data, not in a codec.
- Nothing read from layer 3 (demo/net messages, game events) — this phase
  inventories layer 3 and banks nothing from it (`01.3-CONTEXT.md` § Deferred
  Ideas).

## Results

_Empty at approval, by design. Every verdict this spec's implementing plans
produce is appended below this line, under a per-section heading, by the plan
that measured it. Nothing above this line moves after approval._

### `itemStates` re-encoding — Plan 06 (01.3-06), measured 2026-08-24

**0 vendor calls.** `pnpm db:backup` (741 MB dump, pruned one older dump) ran
first; the re-parse spent no network transfer, no STRATZ/OpenDota quota, and
deleted no replay.

**Method, named precisely enough to re-run.** One match at a time
(`match_id = 8916185554`), filtered in SQL — never a scan of the table, per
the `damageEnumProbe.ts:498` doctrine. Per-stream size: `jsonb_each(raw)` to
walk the top-level keys, then `pg_column_size(e.value)` on the extracted
jsonb VALUE. Row totals: `pg_column_size(raw)` for the stored (TOAST) figure,
and the sum of the per-stream reading for the decompressed total.

**A method correction found and recorded, not silently fixed.** This task's
own action text named `octet_length(value::text)` (the JSON-text
serialization length) as the technique. Run against this row, it produced
`itemStates` ≈ 99.29 MB — 17% smaller than D-19's recorded 113.47 MB, and it
did **not** reproduce D-19 within rounding on any stream. Diagnosed by
comparing three variants (`octet_length(text)`, `pg_column_size(value)`,
`pg_column_size` summed over unnested array elements) against a hand-read
sample row: `pg_column_size(e.value)` on the value **extracted via
`jsonb_each` and never cast to text** reproduced D-19 to within 0.005% on
`itemStates` (118,980,652 vs the 118,974,825 implied by "6,047 bytes ×
19,675"), because jsonb's binary container carries per-key/per-element offset
metadata that flat JSON text does not — the two are legitimately different
"decompressed" readings of the same value, and only one of them is the
reading D-19 was taken with. `pg_column_size(e.value)` is the method used
below, identically for BEFORE and AFTER, in this one session.

**Reproduction check against D-19 (`01.3-CONTEXT.md`, measured 2026-08-23),
BEFORE any re-parse:**

| Stream                 | D-19 recorded | This reading              | Agrees?                   |
| ---------------------- | ------------- | ------------------------- | ------------------------- |
| `itemStates`           | 113.47 MB     | 113.46 MB (118,980,652 B) | yes                       |
| `damage`               | 7.66 MB       | 7.66 MB (8,032,338 B)     | yes                       |
| `modifiers`            | 7.57 MB       | 7.57 MB (7,934,956 B)     | yes                       |
| `positions`            | 2.01 MB       | 2.01 MB (2,103,744 B)     | yes                       |
| `creepDeaths`          | 0.26 MB       | 0.264 MB (277,050 B)      | yes                       |
| `resourceSamples`      | 4.90 MB       | 6.10 MB (6,392,052 B)     | **no — see below**        |
| total (sum of streams) | ~136 MB       | 137.19 MB (143,855,160 B) | yes, given the line above |

`resourceSamples` is the one stream that does not reproduce, and the +1.2 MB
gap is not noise: Plan 04 (01.3-04) landed on 2026-08-24, between D-19's
measurement and this one, and added exactly two `float64` columns
(`physicalArmor`, `magicalResistance`) to this exact stream, on this exact
match's 19,675 rows — its own PARSER_VERSION changelog entry estimates "on
the order of 1.3 MB a match" for that addition, which is what the observed
delta is. The total's own +1.2 MB gap is the same fact counted once more.
Every other stream, including the one this task exists to fix, reproduced to
three significant figures. The method is trusted on this basis.

**Per-stream reading, BEFORE (`match_id = 8916185554`, `parser_version =
2026-08-24.hero-armour-and-resistance`):**

| Stream                         | Bytes           | MB         | Samples |
| ------------------------------ | --------------- | ---------- | ------- |
| `itemStates`                   | 118,980,652     | 113.46     | 19,675  |
| `damage`                       | 8,032,338       | 7.66       | 13,158  |
| `modifiers`                    | 7,934,956       | 7.57       | 12,909  |
| `resourceSamples`              | 6,392,052       | 6.10       | 19,675  |
| `positions`                    | 2,103,744       | 2.01       | 19,675  |
| `creepDeaths`                  | 277,050         | 0.26       | 943     |
| `itemUses`                     | 71,176          | 0.07       | 564     |
| `itemPurchases`                | 40,472          | 0.04       | 317     |
| `heroDeaths`                   | 12,664          | 0.01       | 57      |
| `goldLostSteps`                | 7,456           | 0.01       | 49      |
| `ownedUnits`                   | 2,072           | 0.00       | 21      |
| `playerRanks`                  | 528             | 0.00       | 10      |
| **sum**                        | **143,855,160** | **137.19** | —       |
| stored (`pg_column_size(raw)`) | 16,541,687      | 15.78      | —       |

**Step 2 — the re-parse.** `pnpm replay:reparse-local -- --dry-run` named all
sixteen files at `2026-08-24.item-state-descriptors` first. The real run then
re-parsed **16, failed 0, deleted 0** — no replay lost, no partial re-bank.
Match `8916185554` banked `itemStates 19675` (the identical sample count as
before — zero data loss) and the new `itemStateDescriptors 1029`.

**Step 3 — the AFTER reading, identical query, same session
(`parser_version = 2026-08-24.item-state-descriptors`):**

| Stream                          | Bytes          | MB        | Samples |
| ------------------------------- | -------------- | --------- | ------- |
| `itemStates` (delta)            | 45,583,120     | 43.47     | 19,675  |
| `itemStateDescriptors` (static) | 244,954        | 0.23      | 1,029   |
| `damage`                        | 8,032,338      | 7.66      | 13,158  |
| `modifiers`                     | 7,934,956      | 7.57      | 12,909  |
| `resourceSamples`               | 6,392,052      | 6.10      | 19,675  |
| `positions`                     | 2,103,744      | 2.01      | 19,675  |
| `creepDeaths`                   | 277,050        | 0.26      | 943     |
| `itemUses`                      | 71,176         | 0.07      | 564     |
| `itemPurchases`                 | 40,472         | 0.04      | 317     |
| `heroDeaths`                    | 12,664         | 0.01      | 57      |
| `goldLostSteps`                 | 7,456          | 0.01      | 49      |
| `ownedUnits`                    | 2,072          | 0.00      | 21      |
| `playerRanks`                   | 528            | 0.00      | 10      |
| **sum**                         | **70,702,582** | **67.43** | —       |
| stored (`pg_column_size(raw)`)  | 5,117,644      | 4.88      | —       |

Every stream OTHER than the possession pair is **byte-identical** to the
BEFORE reading — direct evidence the re-encoding touched nothing else, matching
the domain-type-unchanged guarantee Task 3 verified independently in code.

**The compared figure, as the sum the split key demands.** `itemStates`
BEFORE (113.46 MB / 118,980,652 B) vs `itemStates + itemStateDescriptors`
AFTER (43.71 MB / 45,828,074 B):

- **Ratio: AFTER is 38.5% of BEFORE — a 61.5% reduction**, decompressed.
- Stored (TOAST-compressed) column size: 15.78 MB → 4.88 MB, a **69.1%
  reduction**.
- Whole-row decompressed sum: 137.19 MB → 67.43 MB, a **50.9% reduction**,
  even though the possession pair is no longer the dominant stream in the row
  (it now sits behind `damage` and `modifiers` in absolute size).

**SPEC-0085's kill rule: the after IS smaller than the before. The
re-encoding ships.**

**Descriptor and slot-entry counts, this match:** 1,029 descriptors minted
for 439,001 slot entries across 19,675 samples — one descriptor per ~427
slot entries, comfortably under Task 2's own kill-rule budget (fewer than one
per twenty) and consistent with the probe replay's independent measurement
(1,035 descriptors / 537,028 slot entries ≈ 1 per 519, `services/replay-parser`
built binary, before any database row was touched).

**D-22's coverage pair, read from the database rather than the run's own
log:** `itemStateDescriptors` is present, at `parser_version =
2026-08-24.item-state-descriptors`, on **16 of 1,178 rows** — the same
sixteen rows that have ever carried this stream. `jsonb_exists(raw,
'itemStates')` alone (either shape) is also 16 of 1,178: the population did
not change, only the encoding of the rows already in it.

**What this section does NOT close.** The `stream_manifest` column and the
per-stream jsonb COLUMNS (ADR-0026's granularity decision) are Plan 07's
`[BLOCKING]` migration task and are not touched by this plan — `itemStates`
and `itemStateDescriptors` are both still keys inside the single `raw`
column, per this plan's own explicit scope boundary. The three OOM tools
(`probe:attribution`, `duel:benchmarks`, `item:benchmarks`) are **already
converted** — that closed in Plan 03 (01.3-03), before this plan ran, not
after it.

### Per-stream columns and the stream manifest — Plan 07 (01.3-07), measured 2026-08-24

**0 vendor calls.** `pnpm db:backup` (671 MB dump, pruned one older dump)
ran before any DDL; the migration is metadata-only (fourteen bare nullable
`ADD COLUMN` statements, no `DROP`/`ALTER COLUMN`/`SET NOT NULL`/
`CREATE TABLE`/`USING`/`DEFAULT`); the re-parse spent no network transfer,
no STRATZ/OpenDota quota, and deleted no replay.

**The migration.** `apps/api/drizzle/0017_calm_cyclops.sql`, generated by
`drizzle-kit generate` (offline, diffs against `drizzle/meta/`) and read
before being accepted. Applied with `pnpm db:migrate` — never
`drizzle-kit push` — after the backup completed. `match_replay_derived`
gained thirteen nullable `jsonb` stream columns (`positions`,
`creep_deaths`, `hero_deaths`, `owned_units`, `item_purchases`,
`item_uses`, `damage`, `modifiers`, `player_ranks`, `gold_lost_steps`,
`resource_samples`, `item_states`, `item_state_descriptors`) plus a
nullable `stream_manifest` jsonb column. `raw`, `match_id`, `fetched_at`
and `parser_version` are byte-identical to before. Row count unchanged at
**1,178**, and immediately after the migration zero rows carried any value
in any of the fourteen new columns — confirmed by direct query — because a
bare nullable `ADD COLUMN` is metadata-only in Postgres and rewrites
nothing.

**The manifest's shape.** `stream_manifest` is `{ parserVersion: string,
streams: string[] }`, written by `buildStreamManifest(PARSER_VERSION)` —
a function that takes NO payload argument, so it cannot record what came
out non-empty (D-20): it always lists every stream `DERIVED_STREAMS`
registers, because that is what "the writing parser version attempted"
means for a parser whose Go binary unconditionally scans every stream on
every run. `stream_manifest IS NULL` means "banked before this column
existed" — `parser_version`'s own convention, repeated verbatim.

**Ordering trap, found and worked around, not silently absorbed.** Task 5's
own Step 1 instruction — take the `alreadyParsed` baseline BEFORE the
migration — is not executable as literally written: `derivedIsComplete()`
and `derivedPayload()` (Task 3) already reference the new columns in their
generated SQL, and Postgres refuses any query naming a column that does not
exist, full stop, regardless of implementation approach. The reading was
instead taken **immediately after the migration but before the re-parse**
— substance-equivalent to a true pre-migration reading, because a bare
`ADD COLUMN` moves zero row data (confirmed above): every new column reads
NULL for every row, so `derivedIsComplete()`'s new arms are vacuously false
everywhere and the predicate reduces exactly to its pre-Task-3 legacy
raw-key form. Recorded here rather than silently reordered, because a
reader checking this section against Task 5's literal step numbering would
otherwise find a step that could not have run as written.

**Step 1/5 — the acquisition-planner control, both readings, six cohorts
(`pnpm replay:acquire -- --cohort <name> --dry-run`, 0 vendor calls each):**

| Cohort                   | in window | parsed (before) | parsed (after) | unreachable | queued (before) | queued (after) |
| ------------------------ | --------: | --------------: | -------------: | ----------: | --------------: | -------------: |
| `account:1088267496`     |       142 |             142 |            142 |           0 |               0 |              0 |
| `public:CRUSADER_ARCHON` |       311 |             261 |            261 |          50 |               0 |              0 |
| `public:DIVINE`          |       311 |             247 |            247 |          63 |               1 |              1 |
| `public:HERALD_GUARDIAN` |       310 |             257 |            257 |          53 |               0 |              0 |
| `public:LEGEND_ANCIENT`  |       305 |             237 |            237 |          68 |               0 |              0 |
| `high-mmr`               |         0 |               0 |              0 |           0 |               0 |              0 |

**`alreadyParsed` is IDENTICAL, cohort for cohort, before and after.** The
failure this control exists to catch (T-01.3-07B) — a decomposed row no
longer reading as "parsed", re-queuing every 502-viable match in the
corpus for a real download it does not need — did not occur.

**Step 3 — the re-parse.** `pnpm replay:reparse-local -- --dry-run` named
all sixteen files first; the real run **re-parsed 16, failed 0, deleted
0**. `putDerived`'s `assertDerivedShape` call ran on the whole payload
before any split, on every one of the sixteen — a completed run with zero
failures is that proof, not a claim requiring a second pass.

**Step 4 — the coverage pair, read from the database, all thirteen
streams:**

| Stream                 | N (rows banked) | Pair                                                                   |
| ---------------------- | --------------: | ---------------------------------------------------------------------- |
| `positions`            |           1,178 | 1,178 of 1,178 rows banked positions / 1,178 of 1,178 in total         |
| `creepDeaths`          |           1,176 | 1,176 of 1,178 rows banked creepDeaths / 1,178 of 1,178 in total       |
| `heroDeaths`           |           1,110 | 1,110 of 1,178 rows banked heroDeaths / 1,178 of 1,178 in total        |
| `ownedUnits`           |           1,176 | 1,176 of 1,178 rows banked ownedUnits / 1,178 of 1,178 in total        |
| `itemPurchases`        |             637 | 637 of 1,178 rows banked itemPurchases / 1,178 of 1,178 in total       |
| `itemUses`             |             204 | 204 of 1,178 rows banked itemUses / 1,178 of 1,178 in total            |
| `damage`               |             204 | 204 of 1,178 rows banked damage / 1,178 of 1,178 in total              |
| `modifiers`            |             204 | 204 of 1,178 rows banked modifiers / 1,178 of 1,178 in total           |
| `playerRanks`          |             204 | 204 of 1,178 rows banked playerRanks / 1,178 of 1,178 in total         |
| `goldLostSteps`        |              28 | 28 of 1,178 rows banked goldLostSteps / 1,178 of 1,178 in total        |
| `resourceSamples`      |              16 | 16 of 1,178 rows banked resourceSamples / 1,178 of 1,178 in total      |
| `itemStates`           |              16 | 16 of 1,178 rows banked itemStates / 1,178 of 1,178 in total           |
| `itemStateDescriptors` |              16 | 16 of 1,178 rows banked itemStateDescriptors / 1,178 of 1,178 in total |

The 1,178-of-1,178 second denominator is `positions`' own count: every row
this repository has ever banked carries positions (it was the first and,
for a while, the only stream), so "banked in at least one stream" and "the
whole corpus" are the same set today — a genuine finding, not a rounding.
`itemStates`/`itemStateDescriptors`/`resourceSamples` at 16 are the same
sixteen rows Plan 06 measured; `itemPurchases` at 637 and the 204-count
quartet (`itemUses`/`damage`/`modifiers`/`playerRanks`) mark the three
successive widenings this corpus has been through since `positions` alone.

**Spot-check: a legacy row and a decomposed row compose to the same stream
keys they held before.** Read via `store.getDerived()` (`derivedPayload()`
composition) on match `8916185554` (decomposed): `creepDeaths, damage,
goldLostSteps, heroDeaths, itemPurchases, itemStateDescriptors, itemStates,
itemUses, modifiers, ownedUnits, playerRanks, positions, resourceSamples`
— all thirteen. On a legacy row from `account:1088267496`'s cohort (match
`8849144008`, never re-parsed): `creepDeaths, heroDeaths, ownedUnits,
positions` — exactly the four streams that parser version ever wrote,
unchanged, still all inside `raw`.

**Two bugs found and fixed by this task's own live run, not by review.**
Neither is reachable by `pnpm typecheck` or by a unit test run without a
database — both are runtime-only SQL failures the live migrated database
is what surfaced them:

1. `derivedPayload()`'s `jsonb_build_object(key, column)` left the `key`
   bind parameter untyped; nested several `||`/`case` levels deep, Postgres
   could not always infer its type ("could not determine data type of
   parameter $1"), caught by `postgresReplayStore.test.ts`'s own
   `putDerived`→`getDerived` round-trip case running against the real
   database. Fixed with an explicit `::text` cast — the value is always a
   string literal, so the cast changes nothing about what is stored.
2. `replayReparseLocal.ts`'s printed `bankedAny` (D-22's second
   denominator) was `parser_version IS NOT NULL`, which is NOT a superset
   of every per-stream count: 68 rows carry `positions` (present since
   before the `parser_version` column existed) while `parser_version` is
   NULL on them, which printed a numerator EXCEEDING its own second
   denominator on the very first live run. Replaced with the OR of every
   stream's own presence test — provably a superset of each individual
   `banked` count, and the number quoted throughout this section.

**GDPR manifests, against the LIVE post-migration database, not silently
skipped.** `accountDeletion.test.ts` (4), `accountDeletionDb.test.ts` (7),
`accountExport.test.ts` (7) and `accountExport.corpus.test.ts` (1) —
19 tests, all passing, the two `Db`/`.corpus` suites measured taking
over one second each (proof they hit Postgres rather than skipping
silently on a missing `DATABASE_URL`, per `docs/RUNBOOK.md` §3a's own
warning). Zero lines changed in `accountDeletion.test.ts` or
`accountExport.test.ts`; fourteen new columns on an already-covered table
trip neither, per ADR-0026's mechanical table-versus-column reasoning.

**The corpus now holds two storage shapes permanently.** Sixteen rows
decomposed (per-stream columns, a `stream_manifest`), 1,162 rows legacy
(everything inside `raw`, `stream_manifest` NULL) — because those 1,162
replays are past ADR-0013's <57-day window and `pnpm replay:reparse-local`
can only ever reach the sixteen `.dem` files still on disk. `derivedPayload()`
composes both shapes back into the identical `readDerived*` input, and the
`readDerivedPlayback.test.ts` / `parserContract.test.ts` / `episodeFacts.test.ts`
/ `resourceSampleHasNoConsumer.test.ts` suites all pass with zero lines
changed in any of them — the domain read edge never learned the storage
split happened.

**Whole-workspace verification, post-migration:** `pnpm lint` and
`pnpm test` green (765 tests, `@dotacoach/api`; 32 tests, `@dotacoach/eval`);
`pnpm typecheck` green; `pnpm docs:field-audit` and `pnpm docs:path-audit`
green.
