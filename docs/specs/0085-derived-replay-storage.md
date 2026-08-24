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
