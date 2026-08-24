# 0026. Derived-replay storage: per-stream columns, a re-encoded `itemStates`, and a stream manifest

- **Status:** accepted
- **Date:** 2026-08-23
- **Deciders:** founder
- **Supersedes:** nothing. This ADR sits ON TOP of ADR-0006 (store-once
  immutable jsonb) — it keeps that decision's shape (fetch a finished match's
  derived state once, keep it forever, no Redis) and narrows only the
  representation and column layout of the `raw` payload. Both statements are
  true at once: nothing here reverses ADR-0006, and ADR-0006 alone does not
  answer the question this ADR answers.
- **Related:** ADR-0006 (store-once immutable jsonb cache), ADR-0013 (replay
  retention <57 days, backfill impossible — why the frozen population is
  permanent), ADR-0020 (episodes are the report's centre — why the frozen
  population cannot be deleted), ADR-0025 (the three-column read model, the
  sibling decision this phase also records), `docs/specs/0085-derived-replay-storage.md`
  (the contract this ADR's decision is implemented against),
  `docs/specs/0086-the-read-floor.md` (the eleven streams this storage
  decision must absorb)

## Context

`match_replay_derived` is **2,015 MB, ~95% of the database** (everything else
together ≈ 112 MB), across **1,178 rows** and 1,585 MB of jsonb. Average bytes
per row by parser version have gone **0.51 → 0.52 → 3.95 → 21.09 MB — 41× in
two weeks**, so at the current version across all 1,178 rows the table would
be **~24 GB**. One current-version row (`8916185554`) decomposes, decompressed,
as `itemStates` **113.47 MB (83.4%)** of that row's 136 MB, `damage` 7.66 MB,
`modifiers` 7.57 MB, `resourceSamples` 4.90 MB, `positions` 2.01 MB,
`creepDeaths` 0.26 MB, everything else under 0.1 MB. The payload has already
crashed the Postgres backend mid-reparse, and this phase is about to add
eleven more streams to that shape (`docs/specs/0086-the-read-floor.md`).

**The window to fix the representation is now, and that is itself a force.**
`itemStates` is carried by **16 of 1,178 rows** — the sixteen `.dem` files
still on disk, per ADR-0013's <57-day acquisition window. Fixing the
representation today costs a re-parse of those sixteen. After the next
acquisition wave it is hundreds of 21 MB rows, and every one of them would
need the same re-parse this ADR is choosing to do while it is still cheap.

**The counter-force, named honestly.** `.planning/codebase/CONCERNS.md` §
Performance Bottlenecks advises AGAINST reflexive decomposition of this blob
and recommends SQL-side projection (`raw->'creepDeaths'`) at each call site
instead — "do not decompose the blob reflexively... the cheap win is
projecting in SQL". D-18 (`01.3-CONTEXT.md`) accepted decomposition's cost
anyway, with the founder's explicit ruling: «Перепроєктувати зберігання в тій
же фазі.» CONCERNS is right that the interpretation is expensive — a schema
migration on the table holding 95% of the database, landing in the same phase
that rewrites the parser and adds eleven streams. This ADR's job is to pick
the granularity that satisfies both the founder's ruling and CONCERNS' own
caution, rather than pretend the tension between them is not there.

## Decision

**Representation.** `itemStates` is re-encoded to separate the STATIC slot
descriptor from the VOLATILE per-tick value. The measured cause: each sample
today is a full snapshot of every slot with every key name spelled out on
every tick, while `kind`, `slot`, `className`, `playerOwnerId`, `manaCost`,
`cooldownLength` and `level` are effectively static for the whole match —
repeated key strings alone are tens of MB per match. `itemStates` is **56×
heavier per sample than `positions` at identical sample counts** (19,675
samples each, 6,047 bytes vs 107 bytes).

**Granularity.** Decomposition is **per-stream JSONB COLUMNS on the existing
`match_replay_derived` table, never new tables.** The reason is mechanical,
not a preference: `accountDeletion.test.ts` and `accountExport.test.ts`
enumerate `Object.values(schema)` filtered by `is(value, PgTable)`, so a new
nullable COLUMN trips neither test and a genuinely new `PgTable` trips BOTH
until it is added to `DELETED_TABLES`/`RETAINED_TABLES` and the export-side
equivalent with a stated reason. A column split gets the same benefit as a
table split — a query needing only `creepDeaths` stops paying to read
`damage` and `itemStates` — at zero GDPR-manifest cost and with metadata-only
DDL (`ADD COLUMN`, no table rewrite). This is the middle path neither D-18 nor
CONCERNS considered on its own: CONCERNS argued against tables, D-18 asked for
decomposition, and per-stream columns satisfy both.

**GDPR, explicitly.** The schema comment's whole argument for the current
shape is that keying by match alone keeps the deletion manifest untouched —
"ten players' public game, no personal-data column, so the GDPR deletion
manifest is deliberately untouched." That argument SURVIVES a column split
and would NOT survive a table split silently — which is precisely why the
shape is chosen mechanically rather than by taste. The standing obligation
stated here for the record: if a future change genuinely does add a new
`PgTable`, `accountDeletion.test.ts` and `accountExport.test.ts` failing IS the
mechanism working correctly, and the correct response is a manifest entry
with a reason, never a test edit.

**Provenance.** Every row carries a STREAM MANIFEST — a nullable jsonb column
naming which streams that parser version ATTEMPTED to write, not which came
out non-empty. Rows banked before the column exists get NULL, which is a true
and useful statement rather than missing data — the `parser_version` precedent
verbatim ("NULL means banked before this column existed... a true and useful
statement rather than missing data"). The number this answers: `hasDerived`
today is a `?|` key-existence test that was never extended when the newer
streams landed, and it cannot separate "this match had no such event" from
"this match was parsed before we banked that stream" — **974 rows at ~0.5 MB
versus 16 at 21 MB.**

**Two populations, forever.** The 1,162 permanently-frozen rows stay, and
every coverage figure prints the PAIR: "N of M banked this stream / K of M in
total." 1,082 of them carry episode facts, and episodes are the report's
centre (ADR-0020); their replays are past ADR-0013's <57-day window, so
`replay:reparse-local` reaches exactly the same 16 it always does. Excluding
the awkward half of a denominator is the defect
`.claude/rules/analysis-quality.md`'s quote-the-pair doctrine exists to name,
applied here to storage rather than to the coaching-rate.

**Operator tooling reads streams, never blobs.** The `jsonb_exists` filter →
select-id-only → per-row `raw->'<stream>'` projection shape
(`damageEnumProbe.ts:498`) is the standard for anything reading the corpus.
`NODE_OPTIONS=--max-old-space-size=12288` is a workaround, not a fix
(`docs/RUNBOOK.md`: "Це обхід, а не полагодження"), and stops being an
accepted answer once the three OOM tools convert.

## Trigger to revisit

- **A per-stream column grows past what a single jsonb value should hold** —
  at that point the column-vs-table trade this ADR made is re-priced against
  the new size, not assumed to still hold.
- **A stream acquires a personal-data column.** The GDPR argument this
  decision rests on — keying by match alone keeps the manifest untouched —
  stops holding the moment any stream carries something about a specific
  person rather than a public match, and the shape is re-decided at that
  point, not silently kept.
- **The corpus grows past the point where per-match keying is the right
  primary key at all.** Nothing in this ADR assumes that scale is permanent;
  it assumes today's ~1,200-row, 2 GB table is the one being decided about.

## Alternatives considered

- **Leave the blob and only project in SQL (`raw->'creepDeaths'`).** The
  cheapest option and CONCERNS' own recommendation. It gets most of the READ
  benefit but does not shrink what is WRITTEN, and the write side is the
  41×-in-two-weeks curve — a query-time fix does nothing about the row that
  already crashed the backend mid-reparse.
- **Per-stream TABLES.** The cleanest relational shape and the one most
  people reach for. Rejected on the measured GDPR-manifest cost above, plus
  CONCERNS' own caution against reflexive decomposition; a table also loses
  the store-once atomicity ADR-0006 rests on (a partial write across several
  tables is a real failure mode a single jsonb column does not have).
- **Compress the jsonb column ourselves.** Rejected — Postgres already TOASTs
  large jsonb values, and the 113.47 MB `itemStates` figure above is measured
  DECOMPRESSED. The win available here is in the shape of the data, not in
  the codec compressing it.
- **Delete the 1,162 frozen rows.** Considered and rejected as tidying that
  destroys unrecoverable data — their replays are past ADR-0013's window and
  1,082 of them carry episode facts that cannot be regenerated from anything
  else on disk.

## Consequences

- **Positive.** Adding a stream becomes ordinary — a nullable `ADD COLUMN`,
  not a blob that grows without anyone deciding it should. An empty stream
  becomes distinguishable from an unbanked one in a single read via the
  manifest. Coverage figures stop measuring parse history and start measuring
  the game.
- **Negative, stated plainly.** A schema migration lands in the same phase
  that rewrites the parser and adds eleven streams — real, simultaneous risk
  on the table holding 95% of the database. The `itemStates` re-encoding
  forces a `PARSER_VERSION` bump and a visible re-bank of the sixteen
  reachable replays. Every read edge that today knows only the single `raw`
  column has to learn the new columns, with the zod schemas in
  `readDerivedPlayback.ts` as the gate that catches anything missed.
- **The `docs:field-audit` ordering trap does not apply to this ADR.** Unlike
  ADR-0025, nothing in this document names any of the 25 declared-but-unseen
  combat-log types — it is entirely about storage shape, not about which
  types exist. `pnpm docs:field-audit` needed no prior gate-tooling change
  before this ADR could be written.
