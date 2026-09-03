---
name: replay-analysis
description: >-
  Interrogate the banked replay corpus — read streams, aggregate, compare,
  measure coverage — without repeating the mistakes this repo has already paid
  for. Use whenever a question is answered by looking at match data: "how often
  does X happen", "what does field Y hold", "is this signal usable on his
  matches", "what would the plan have been". Trigger on any request to analyse,
  measure, probe, or check something against real matches.
---

# Analysing the banked corpus

The data is already here: ~1,600 matches, 40 preserved `.dem` files, 35 jsonb
stream columns. **0 vendor calls are needed for almost every question.** Before
writing anything, check whether `pnpm replay:streams -- --match <id>` already
prints it.

## Read the data through these, never by hand

| need | use | file |
| --- | --- | --- |
| one match's streams | `readParsedReplay` | `apps/api/src/corpus/readDerivedPlayback.ts` |
| one stream across matches | `derivedStreamColumn(key)` in the select | `apps/api/src/db/derivedPayload.ts` |
| a reader with a memory double for tests | `createPostgresDerivedReplayReader` / `createMemoryDerivedReplayReader` | `apps/api/src/corpus/derivedReplayReader.ts` |
| game constants (costs, cooldowns, patch) | `data/mechanics-snapshot.json` — 734 abilities, 544 items | — |
| which fields exist at all | `docs/generated/replay-inventory-{combatlog,entities}.json` | — |

**Never select the composed payload.** `derivedPayload()` folds all 28+ stream
columns into one object; on a corpus-wide read Postgres detoasts every one of
them and dies. This is not hypothetical — it broke `pnpm report:candidates`
for three days (2026-08-31 to 09-03). Select the columns you need by key.

## Six ways a number here has been wrong

1. **A pooled rate over a heterogeneous population describes the pool.** The
   mana referee read 64.8% pooled and killed the field; its four clean anchors
   read 71–88%, and one anchor with a demonstrably wrong constant supplied 41%
   of the denominator. **Always print the per-cell split beside the pooled
   number.** If one cell dominates the denominator, the pooled number is that
   cell wearing a disguise.
2. **The referee can be wrong.** Before concluding a field disagrees with a
   constant, check the constant. Same key, same spec: its cooldown was 20 s off
   the observed value while its mana cost was being used to judge `m_flMana`.
3. **A field is not what its name says.** Measured here: `value` on a death
   entry is not gold (1.1% agreement); `is_target_hero` is false on a purchase
   whose target IS the buyer. Check against a case whose answer you already
   know, and never confirm a field because the asker sounded certain.
4. **Declared is not observed.** The combat log declares 45 types; **20 ever
   appear**. `inventory.types[name].observed` is the test. A declared-only name
   is not "rare", it is absent.
5. **Sampling cadence leaks into the result.** Resource samples are 1 Hz, so
   any bracket wider than a second contains regen and other spends. Subtract
   what you can measure; state the residual. (`m_flManaRegen` is observed in
   the inventory and **not yet banked** in `ResourceSample` — that is the term
   that would close the 18-mana gap on the tpscroll anchor.)
6. **A row's `parser_version` decides which columns it has.** A row banked by
   an older parser carries NULL for newer streams, which is not "this match had
   no such event". `streamManifest` tells the two apart. Filter by parser
   version before computing coverage, and print the pair with its denominator.

## Performance, measured

- One pass with a `Map`, never `.filter()` over millions of rows: a `.filter`
  over 6.2 M damage rows OOM'd at 12 GB.
- Read matches one at a time when rows are large (some are 21 MB); batch only
  the keys, not the payloads.
- `pnpm replay:reparse-local` re-parses the `.dem` files already on disk:
  0 vendor calls, 0 transfer. This is the free door after a parser change.

## Output discipline

- Every rate is a **pair with its denominator**, never a bare percentage.
- Every claim about a field names the artifact it was read from.
- A result that does not support the hypothesis is a result: say what it was,
  say which subset it still holds on, and move on. **Do not write a document
  about it** — the finding goes in the commit message, and any number that
  should stay current goes in `docs/generated/` as something a command prints.
- Never conclude "this cannot be used". Conclude "this is usable when
  <condition>; otherwise the output degrades to <fallback>".

## Before writing probe #59

There are already **58 probe scripts, 35,988 lines** in
`apps/api/src/scripts/` — more than three times the size of
`packages/core/src/analysis`, which is where lessons are actually made. Almost
all of them ran once. Before adding another:

- can an existing probe answer this with a flag?
- is this a one-off question, or should the answer be a function in
  `packages/core/src/analysis` that runs on every report?

If it is the second, write it there. A probe that proves a signal exists and
then leaves it unread is how this corpus grew without the product growing.
