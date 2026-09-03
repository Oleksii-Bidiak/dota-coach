> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The replay inventory and its drift mechanism — the signature threshold pre-registered

- **Status:** draft. This document IS the pre-registration for the drift
  signature (`01.3-CONTEXT.md` D-08/D-09). **No number produced by Phase 1.3
  appears anywhere below this line** — every figure quoted above the Results
  section (below) comes from an already-published measurement and names the
  source it is quoted from.
- **Owner:** founder
- **Related:** ADR-0025 (the three-column read model), ADR-0013 (replay
  retention <57 days, backfill impossible), ADR-0019 (our parser as the
  single source, behind measured gates), ADR-0021 (mechanics verification —
  patch CONTENT, not identity), SPEC-0086 (the read floor this inventory
  justifies), READ-01, READ-02, READ-03, READ-05

## Problem / why

The inventory is a SNAPSHOT of one replay of one build, and its freshness is
a REMEMBERED obligation: `CLAUDE.md` says re-run it after a patch and nothing
fails if nobody does. This is the same defect class this repo has already
paid for once — `.claude/rules/frontend.md` records that its own colour rule
was true for a month, broken in a dozen places, and only became real when
`designTokens.test.ts` could fail. A rule with nothing that can fail it is
not enforced; it is remembered, and remembered obligations lapse.

The measured gap this spec closes, so nobody re-derives it wrongly
(`01.3-CONTEXT.md` D-01): `CMsgDOTACombatLogEntry`'s own combat-log type enum
declares **45** combat-log types; the one-replay dump
(`docs/generated/replay-schema.json`) observed **20**; the parser reads
**9**. The same message declares **82** fields; **66** were observed across
all types; **16** never appeared. So today's ROADMAP accounting (20/9/11)
understates the format by 25 types and 16 fields — the subject of
SPEC-0088, not this spec.

The second force, stated plainly: under ADR-0013's <57-day window a
disk-snapshot artifact SHRINKS with the window — every `.dem` the inventory
is ever built from is itself perishable, so «not in the dump» drifts toward
meaning «the replay expired» rather than «the client never sends it», unless
observations accumulate across replays and across time instead of being
overwritten by the next run.

## Scope

- **In scope:**
  - The three-column artifact split by layer (D-01…D-05): `declared` ×
    `observed` × `read`.
  - Folding the census into the extraction pass so a replay stream is read
    once (D-10).
  - The three drift legs — static, live, patch identity (D-07, D-11).
  - The halt-with-acknowledgement record on firing (D-09).
  - The SIGNATURE definition and its pre-registration: the bar, the
    candidate ladder, the controls, the kill rules (D-08).
- **Out of scope, each with its own home:**
  - Any CONSUMER of the inventory.
  - Mechanics CONTENT — stays with ADR-0021; this spec stops at patch
    IDENTITY (a string comparison), never patch MEANING.
  - The description layer (every field's prose meaning) — SPEC-0090's.
  - The verdicts for the 25 declared-but-unseen types and the 16
    never-observed fields — SPEC-0088's.
  - Reading anything from layer 3 (demo/net messages, game events) — this
    phase INVENTORIES layer 3 and banks nothing from it.
  - Forking or patching manta to export the flattened serializer — deferred
    until §A's sampling-step measurement says what it would buy.

## Behaviour (the contract)

### §A The artifact

Three columns per type and per field: `declared` (the pinned manta's own
combat-log type enum and `CMsgDOTACombatLogEntry`'s fields) ×
`observed` (accumulated, with counts) × `read` (`contract.json`). Split by
layer into `docs/generated/replay-inventory-combatlog.json`,
`replay-inventory-entities.json`, `replay-inventory-messages.json`, plus a
generated `replay-inventory-index.json` carrying the summary numbers. For
entity properties the `declared` column holds the explicit string
«unavailable — manta does not export the serializer», never a blank —
manta v1.5.0 keeps `class`/`serializer`/`field` unexported and only
`Entity.Map()` is public.

§A also carries D-03's measurement obligation: the entity key union is made
exhaustive or near, and the OLD and NEW counts are printed side by side
against `censusSampleEvery = 500` (`census.go:39`), so whether the
declared-vs-observed gap is Valve's, manta's, or our own COST KNOB is
answered by a number rather than deferred to taste. Layer 3 is inventoried
at parity — types AND fields — with engine plumbing SEGREGATED from
Dota-domain messages rather than dropped.

### §B Accumulation

The `observed` column is keyed by game build (`p.GameBuild`, manta-exported,
parsed from `/dota_v(\d+)/`) and never erases. The merge algorithm, stated
precisely enough to implement: names union across runs; per
`(build, type, field)` the counters ADD; every row carries the build, the
date, and the replay count it was last seen on. A field Valve stops sending
becomes «last seen build N» — a fact the artifact could not express before —
rather than silently vanishing. This is the same provenance argument the
schema already makes for `parser_version`: provenance can only be recorded
at write time and cannot be reconstructed afterwards.

### §C One pass

The census registers alongside the extraction callbacks in ONE
`parser.Start()` call, because a replay stream cannot be read twice —
`censusjson.go`'s own docstring is the citation. Every banked replay
therefore contributes to the inventory with no second command anybody has to
remember. The generation tool must run on the operator machine at all,
which is Plan 04's extracted build→smoke-test→fallback launcher (D-11a), not
a concern this spec re-specifies.

### §D The three legs

- **STATIC** — a Go test in the existing ubuntu `go` CI job reflects over
  the pinned manta's declared set and compares it with a checked-in
  baseline (`services/replay-parser/testdata/declared-baseline.json`); it
  catches a library bump before any replay exists, and it carries the
  anti-vacuity guard `contract_test.go` already models — a pin that goes
  green reading an empty file is not one.
- **LIVE** — every newly parsed replay's census is compared against the
  accumulated artifact by NAMES and by SIGNATURE; this is the only leg
  where a Valve change is visible, and it runs on the operator machine
  because no replay is in the repo and none can be.
- **PATCH IDENTITY** — the unquota'd Valve datafeed
  (`createValveDatafeedClient`, whose own header states «Zero budgeted
  vendor calls — Valve's datafeed is not under quota») is asked for the
  newest patch STRING and compared with the string recorded at generation
  time. The boundary is stated in the same breath: patch strings only, no
  `GameBuild`↔patch mapping is invented by this phase, and mechanics
  CONTENT belongs to ADR-0021.

### §E Halt with a recorded acknowledgement

Firing STOPS banking and demands a written reason that lands IN the
artifact — build, date, what appeared, what disappeared, what changed
shape, the reason, and who acknowledged it. It is never a hard build
failure: a Dota patch is not our bug, and the mechanism's job is to stop a
change being SILENT, not to prevent change — a hard failure teaches people
to route around it. The precedent already works here: `HISTORICAL` and
`ABSENT_BY_RECORD` in `docsFieldAudit.ts` are acknowledgement-with-reason
lists, and `ABSENT_BY_RECORD` FAILS if the world changes back. The
invariant that keeps it honest: an UNACKNOWLEDGED drift keeps halting, and
an acknowledgement whose reason cell is empty is not one.

### §F What the SIGNATURE is

Per `(layer, type, field)`: FILL RATE, which the artifact can already
compute as `setOn / entries`; CARDINALITY, the count of distinct observed
values under a bounded map; and RANGE — min and max for numeric fields, the
whole observed set for low-cardinality ones. The census collector already
tracks `setOn` and exactly ONE `sample` string per field — that half exists
today. Plan 11 adds the other half: cardinality and range, using the SAME
counter idiom `possession.go`'s bounded map with deterministic
`sortedCounts`/`sortedSet` rendering already uses, rather than a new counter
type.

**Why the signature is not optional, as history rather than preference:**
this repo has been burned twice by MEANING and never by a name — `value` on
a death entry is not gold, at **1.1%** agreement on 1,415 aligned events
(SPEC-0042 probe); and `is_target_hero` is false on a purchase whose target
IS the buyer. A name-only drift check would have caught neither: both
fields kept their NAMES the whole time. Only a per-field statistical
signature — fill rate, cardinality, range — can register that a field's
SHAPE changed without claiming to know what it means.

## Acceptance criteria (testable)

- [ ] Given the pinned manta and the checked-in baseline, when the static
      leg runs in CI, then a divergence fails that job and names every
      added and removed symbol.
- [ ] Given a baseline file emptied by accident, when the static leg runs,
      then it FAILS rather than passing vacuously.
- [ ] Given a second replay of the same build, when the live leg runs, then
      the artifact gains observations and erases none.
- [ ] Given a drift with no acknowledgement recorded, when banking is
      attempted, then it halts and prints what must be written.
- [ ] Given an acknowledgement with an empty reason, then it does not count
      as one.
- [ ] Given the datafeed's newest patch string differing from the one
      recorded at generation time, when the patch-identity leg runs, then
      it halts with zero budgeted vendor calls.

## Fair-play check

Post-match reading of `.dem` files already on disk, plus one unquota'd
datafeed read; operator CLI only, never a request path (ADR-0019). Named
explicitly rather than left implied: the inventory RECORDS field names
including `is_visible_radiant` and `is_visible_dire`, and
`.claude/rules/fair-play.md` makes their post-match use Green under the
founder's own 2026-08-11 test, while any live or real-time-inferred form of
vision, fog or detection state stays permanently Red. Recording that a name
exists is not reading a value onto a surface, and this inventory must not
become the place a live path is introduced.

## Data & dependencies

| Dependency                               | Role                                                  | Standing today                                                    |
| ---------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------- |
| 16 `.dem` files on disk                  | population for the census and the drift controls      | only ONE (`8916184747.dem.bz2`) has ever been censused            |
| pinned manta v1.5.0 protos               | the `declared` column                                 | current for the static leg's baseline                             |
| `docs/generated/replay-schema.json`      | the artifact being split and superseded               | 2.27 MB, one replay, fully overwritten on each run today          |
| `createValveDatafeedClient` / patch list | the patch-identity leg's referee, zero budgeted calls | in production use by `mechanics:volatility`                       |
| `data/mechanics-snapshot.json`           | shows the identity gap is real                        | patch `7.41e`, taken `2026-07-30` — nearly a month old at writing |

Zero vendor calls throughout, with the datafeed's unquota'd status named
rather than assumed.

## Verification protocol (required for any new insight source / detector)

1. **The unit of firing**, stated before any threshold: ONE `(layer, type,
field)` comparison between an incoming census and the accumulated
   artifact. A fire rate is the share of such comparisons that fire in a
   run, and every number below is quoted in that unit.
2. **The bar, two-sided.**
   - **SPECIFICITY ceiling: at most 5% of same-build comparisons may
     fire.** Set low because the whole point of a drift signature is to
     distinguish a client/build change from ordinary match-to-match
     variance; a check firing on one comparison in twenty would generate
     noise nobody could triage, and 5% sits in the same low-single-digit
     register `MIN_DARK_SECONDS`'s own 7.4% established as «ordinary, not a
     finding» for a comparably rare condition.
   - **SENSITIVITY floor: at least 90% of injected perturbations at or
     above the declared magnitude must be caught.** 90% mirrors this
     repo's own discriminating-semantics bars (SPEC-0080 §A's A2/A3 gates,
     both set at 0.90) — a check that misses one genuinely-injected change
     in ten is not sensitive enough to trust silence from.
   - Both numbers are written here, before any measurement exists.
3. **The candidate LADDER**, pre-registered per signature component — the
   sweep may choose ONLY from these values, which is what makes the
   eventual constant category 3 rather than a guess:
   - Fill-rate delta (percentage points): **{2 pp, 5 pp, 15 pp}**.
   - Cardinality novelty share (share of newly observed distinct values not
     previously seen for that field): **{5%, 15%, 40%}**.
   - Range span multiple (how many multiples of the previously observed
     range a new min/max may fall outside before flagging): **{1.5×, 3×,
     8×}**.
     Each spans roughly an order of magnitude, and a value picked from a list
     written before the numbers exist cannot be the value that made the
     output look right.
4. **Control 1 — the same-build placebo.** Pairwise comparisons among
   replays of ONE build. Any firing there is a false positive by
   construction, because the build did not change. Corpus: the 16 `.dem`
   files already on disk, of which only `8916184747.dem.bz2` has ever been
   censused, so this control costs 0 vendor calls and 15 local parses. The
   honest limitation, stated beside it: the 16 are one tight numeric
   cluster from one acquisition run, so this control is widened by Plan
   15's designed sample, and the spec that reports it says which
   measurement used which corpus.
5. **Control 2 — synthetic injection.** Perturb one field's signature in a
   real census by a KNOWN magnitude (drop the fill rate to zero, halve it,
   introduce values outside the observed set) and require the check to
   fire. The **discrimination clause**, which is the half that makes this a
   control rather than a demo: the check must stay SILENT on a
   perturbation below the smallest ladder candidate, on the same field and
   the same replay. A check that fires on everything is not sensitive, it
   is broken.
6. **Control 3 — the instrument.** Any run that reports on the absent must
   first reproduce the present: the same run must observe the 20 types
   already known to be emitted. If it does not, the run is VOID and
   reports nothing about drift. This is SPEC-0055's own lesson, named
   directly: its control reproduced its run to the unit at 100.0%, and the
   INSTRUMENT was what was wrong, not the idea.
7. **The referee is not a subset.** The same-build control runs over ALL
   `(type, field)` comparisons including sparse and rarely-set fields,
   never over a «stable fields only» subpopulation — the fields that break
   a threshold are exactly the ones such a filter would remove
   (SPEC-0056's lesson).
8. **The kill rules**, one sentence each, unambiguous:
   - **Kill rule 1 (the signature half).** If no value on the
     pre-registered ladder clears the specificity ceiling and the
     sensitivity floor at the same time, the SIGNATURE half does NOT ship —
     the drift check ships NAMES-only, which still catches appeared,
     disappeared and renamed, and the Results section (below) records
     every ladder value tried and what each produced.
   - **Kill rule 2 (the mechanism as a whole).** If the same-build
     false-positive rate cannot be brought under the specificity ceiling
     by any ladder value, the direction is closed and recorded, not
     widened.
9. **The category-3 shipping condition.** Whichever value lands, the
   constant's comment in code states the fire rate it produces AND the
   rate the rejected value produced, in `MIN_DARK_SECONDS`'s exact register
   («fires on 7.4% of the support games that have ward data, where 120 s
   would fire on 17.1%»). A threshold whose comment cannot say that does
   not ship. This is the obligation `.claude/rules/analysis-quality.md`
   category 3 imposes, and a fallback ladder is category 3 in disguise —
   so a default value used when the accumulated artifact is missing a
   field is held to the exact same bar, with its own two-rate comment.
10. **Where the verdict lands.** `docs/DATA-VERDICTS.md` in the same commit
    as the measurement — § «Controls that transfer» gains the same-build
    placebo and the synthetic injection if they hold, and § «Open
    questions with a clock» takes anything the on-disk corpus cannot
    settle.

## Non-goals / future

- **Any CONSUMER of the inventory** — deferred to whatever plan first reads
  it for a purpose; this spec only produces the artifact.
- **Mechanics CONTENT** — stays with ADR-0021's scripted lab and
  replay-measured probes; this spec's patch-identity leg is a string
  comparison only.
- **The description layer** — SPEC-0090's, once the existence question this
  spec answers is settled.
- **The 25 declared-but-unseen types' verdicts** — SPEC-0088's, refereed by
  its own pre-registered universal/common/rare classification.
- **Reading layer 3** — inventoried in full by this phase (D-04), banked by
  none of it.
- **Forking or patching manta** — deferred until §A's sampling-step
  measurement says what it would buy.
- **Deciding what to BUILD on the completed read** — the founder's own
  «і тільки після цього планувати наступний крок: можливо отримані дані
  перевернуть усю роботу» is the whole reason this is out.

## Results

_Empty at approval, by design. Every verdict this spec's implementing plans
produce is appended below this line, under a per-section heading, by the
plan that measured it. Nothing above this line moves after approval, so a
single `git diff <freeze-commit> HEAD -- docs/specs/0087-replay-inventory-and-drift.md`
is the whole proof that the bars predate their numbers. Plan 11 (the
signature widening and the sampling-step measurement) and Plan 13 (the
three legs and the sweep) are the two plans that write into this section._

### Plan 11 — the signature widening and the sampling-step measurement (2026-08-25)

**Instrument control passed** (§ Verification protocol item 6), reproduced
before anything else ran: the adaptive, unscoped census over the probe
replay (`8916184747.dem.bz2`) named exactly 10 hero classes and 20
combat-log types — the same counts §A's own D-01 measurement and the
01.3-10 pass already established. The run that follows is not void.

**The three-way key union, one pass, nested by construction:**
`sampled = adaptive = exhaustive = 272`, scoped to `CDOTA_Unit_Hero_`
(the probe replay's own ten-hero roster — the same scope the circulating
"272 hero properties" figure came from), against `censusSampleEvery = 500`.
The nesting invariant (`sampled ≤ adaptive ≤ exhaustive`) holds, degenerately:
**all three predicates converged on the identical 272-key union.** Elapsed
wall clock for the scoped exhaustive pass: 503.07s (~8.4 min). An UNSCOPED
exhaustive pass over all 426 classes in the replay was attempted and did
NOT finish inside multiple hours of machine time — a measured cost, not an
assumption, which is why every exhaustive run this plan reports is scoped
and `sampling.scope` in the artifact says so on every row rather than
leaving a whole-replay number implied.

**What this settles about the sampling knob, stated in the terms §A asks
for:** for the ten hero classes measured, `censusSampleEvery = 500` cost
**zero** of the observed-vs-declared gap in KEY NAMES. `Entity.Map()`
returns the same key set on every call for a given class regardless of how
often it is sampled — the 1-in-500 predicate changes how many VALUES are
seen per property (which is what feeds fill rate, cardinality and range),
never which PROPERTY NAMES appear at all. The "old vs new count" §A asked
for is therefore 272 vs 272: the sampling step was never the reason 272
undercounts whatever the hero entity actually carries.

**What this does NOT settle, stated in the same breath and no stronger:**
the residual between manta's own (unreachable) serializer-declared set and
the 272 observed keys stays unmeasurable from this side — a property the
serializer declares and the wire never sets during this one match, or a
property assembled by a code path this measurement cannot see, would look
identical to "does not exist" either way. That residual is exactly the
question forking or patching manta to export the flattened serializer
would answer, and this measurement does not take, re-pose or recommend
that fork — CONTEXT.md's deferral stands. The 272-vs-272 finding narrows
what a fork would even be FOR (it would not recover missing hero-class
property NAMES on this replay; it could only speak to properties this
measurement never touched, or to values within properties already seen)
without answering whether that narrower question is worth its cost.

**Signature coverage, measured against the artifact actually written**
(`docs/generated/replay-inventory-entities.json`, 6,232,771 bytes, under
the 6,291,456-byte / 6 MB halt bound): of **1,013** entity classes carrying
observations, **12** (1.2%) carry the full D-08 per-property signature
(fill rate as the `presentOn`/`ofSamples` pair, bounded cardinality, a
numeric range or its refusal reason) across **3,594** class×property pairs;
the other **1,001** classes (98.8%) carry `signatureScope: "namesOnly"` —
every property NAME still counted (D-04, nothing dropped), with no
per-property signature row. Of the 3,594 full-signature rows, **213
(5.9%)** overflowed `censusValueSetCap = 32` and carry `distinctAtLeast`
rather than a value set. This split is a MEASURED deviation from this
plan's own literal text, forced by the same byte bound this section
reports against, and it is recorded here rather than silently narrowed:

1. The literal rule "every `CDOTA`-prefixed class carries the full
   signature" marks 409 of 426 classes on ONE replay (Source 2 gives every
   individual ability and item its own entity class), rendering to 31.5 MB
   — over five times the bound before a second replay is even merged.
2. Narrowing to "any `CDOTA_Unit_Hero_*` class" is still UNBOUNDED across a
   multi-replay corpus: each replay is a different match with different
   hero picks, so the full-signature population grows with every new
   replay. Measured directly: replay 3 of 16 under this narrower rule
   pushed a write attempt to 7,941,777 bytes and the halt correctly
   refused it (recorded in `docs/RUNBOOK.md`).
3. The shipped rule is a CLOSED set of twelve classes — the same ten heroes
   this section's own key-union measurement covers, plus
   `CDOTA_PlayerResource` and `CDOTAGamerulesProxy` — bounded regardless of
   corpus size. Every other class still carries its property NAMES
   (`propertyNames`) and its own class-level `updates`/`samples`
   aggregate; only the per-property fill-rate/cardinality/range row is
   absent for those classes. A per-property row for the ~42,500
   `namesOnly`-scope pairs one replay alone produces was measured at 25.8
   MB pretty / 13 MB minified from the mandatory `declared` string and row
   shape ALONE — over four times the bound before any signature value is
   even added.

**Corpus coverage, D-22's pair — layer 2 against layer 1:** layer 2 merged
**11 of 16** on-disk replays before the artifact reached the 6 MB bound;
the 12th replay's write attempt was refused by the same halt (its other,
unrelated parse streams are unaffected — `--census-only` banks nothing to
the database in this run regardless), and the run correctly stopped adding
new entity observations rather than writing over the bound. This is
NARROWER than layer 1's own coverage — the combat-log artifact (`declared
45/82`, `observed 20/68`, `read 18/63`, 01.3-10) merged all 16 replays,
because a combat-log census is a flat, small type→field table while an
entity census's `namesOnly` classes grow with every new hero, ability and
item a new match's draft introduces. Quoted as the pair this repo's own
doctrine requires: **11 of 16 replays merged into the entity inventory /
16 of 16 on disk in total** (never the numerator alone).

**No threshold, no chosen ladder value, no constant governing when drift
fires is written here.** The sweep, the ladder choice and the category-3
comment are Plan 13's, per §9 and this spec's own Non-goals.

### Plan 13 — the three drift legs, the sweep, and the constant (2026-08-25)

**Instrument control passed** (§ Verification protocol item 6), reproduced
before the sweep ran: the FIRST census in the sweep's own pass over the
probe replay (`8916184747.dem.bz2`) named exactly 10 hero classes and 20
combat-log types — the same counts Plan 11's own instrument control and the
01.3-10 pass already established. The sweep that follows is not void.

**The three legs all ship.** STATIC (`TestDeclaredSetMatchesBaseline`,
`services/replay-parser/internal/parse`) runs in the existing ubuntu `go`
CI job; watched to fail against a corrupted in-memory baseline
(`DOTA_COMBATLOG_DAMAGE` removed) and confirmed to name the added type and
the regeneration command before being restored. LIVE
(`apps/api/src/corpus/inventoryDrift.ts` + `pnpm replay:drift`) compares
NAMES for every layer plus the full D-08 signature for entity properties.
PATCH IDENTITY (`pnpm replay:drift` Leg A) reads `fetchPatchList()` only,
compares the newest patch STRING against the one recorded at generation
time, and spends nothing (`createValveDatafeedClient`'s own header:
"not under `STRATZ_DAILY_CALL_BUDGET`"; verified against the client's
source before use — no budget path is reached).

**Control 1 — the same-build placebo, run over the full corpus, not a
subset.** 16 on-disk replays, all build 6869 (D-23's one tight numeric
cluster) → 240 ORDERED pairs (previous = a synthetic single-replay
artifact built from replay _i_'s own census via `mergeEntityObservation` +
`renderEntityInventory`; incoming = replay _j_'s raw census, i≠j). 249,500
full-signature comparisons per axis (196,680 after excluding refused range
rows; 248,204 after excluding overflowed value-set rows). Per §7 ("the
referee is not a subset"), every full-signature class×property pair ran,
sparse and rarely-set fields included — no "stable fields only" filter.

**Fill-rate delta — every candidate on the ladder clears the 5% ceiling:**

| Candidate | Fired / total | Fire rate |
| --------- | ------------- | --------- |
| 2pp       | 60 / 249,500  | 0.024%    |
| 5pp       | 56 / 249,500  | 0.022%    |
| 15pp      | 0 / 249,500   | 0.000%    |

**Value-set novelty — every candidate FAILS the 5% ceiling, by a wide
margin:**

| Candidate | Fired / total    | Fire rate |
| --------- | ---------------- | --------- |
| 0.05      | 66,932 / 248,204 | 26.967%   |
| 0.15      | 65,321 / 248,204 | 26.317%   |
| 0.40      | 58,447 / 248,204 | 23.548%   |

**Range span multiple — every candidate ALSO fails the 5% ceiling:**

| Candidate | Fired / total    | Fire rate |
| --------- | ---------------- | --------- |
| 1.5x      | 41,084 / 196,680 | 20.889%   |
| 3x        | 35,702 / 196,680 | 18.152%   |
| 8x        | 32,725 / 196,680 | 16.639%   |

**Control 2 — synthetic injection, per axis, against `compareSignatureRow`
directly (no replay needed — a known perturbation on a synthetic
signature).** Every candidate on every axis caught BOTH a large injection
(a 100pp fill-rate drop-to-zero; a 100pp halve; a 20-of-32 value-set
novelty injection; a 100x range-span growth) and stayed SILENT on an
injection below the smallest candidate (a 1pp fill-rate move; a 1-of-32
value-set novelty injection, 3.125% — under the 5% smallest candidate; a
1.05x range-span growth — under the 1.5x smallest candidate). The
discrimination clause holds for all three axes; it is fill-rate's Control 1
result, not Control 2, that decides which axes ship.

**Kill rule 1 applied, per signature component — a mixed result, and the
Results are recorded for ALL three axes, not only the winner:**

- **Fill-rate delta SHIPS at 2pp** — the tightest candidate that clears the
  ceiling, which is also the one producing the LOWEST same-build fire rate
  (0.024%, vs 15pp's 0.000% — 15pp is tighter on paper but only because it
  is nearly unreachable; 2pp is chosen for maximum sensitivity margin while
  still clearing the ceiling by over 200x).
- **Value-set novelty is DISABLED** — no candidate clears the ceiling; its
  best candidate (0.40) still fires 4.7x over 5%.
- **Range span multiple is DISABLED** — no candidate clears the ceiling;
  its best candidate (8x) still fires 3.3x over 5%.

**Kill rule 2 (the mechanism as a whole) does NOT fire** — at least one
axis (fill-rate) clears the ceiling, so the signature half ships in part
rather than falling back to names-only entirely. The two disabled axes
still COMPUTE and REPORT their pair (evidence for a human reading a fired
row), they simply never GATE a halt — `Number.POSITIVE_INFINITY` is the
disabling sentinel (`inventoryDrift.ts`'s own comment on
`DISABLED_SIGNATURE_THRESHOLD`).

**Why value-set and range failed, named rather than left as a bare
number:** the full-signature population is dominated by HANDLE-typed
(`m_hItems`, `m_hOwnerEntity`, `m_nEntityId`, `m_hTransientCastItem`, …)
and table-index-typed (`m_pEntity.m_nameStringTableIndex`) fields whose
concrete VALUES are inherently match-specific. Two different matches of
the IDENTICAL build produce near-disjoint value sets and wildly different
numeric ranges by construction — exactly the false-positive-by-
construction the same-build placebo exists to catch, and exactly why
SPEC-0087 pre-registered a control rather than trusting a threshold on
reputation.

**The shipped constant, in `MIN_DARK_SECONDS`'s own register** (both rates,
both as measured count pairs, population named):
`inventoryDrift.ts`'s `MIN_SIGNATURE_FILL_RATE_DELTA_PP = 2` — "fires on
60/249,500 (0.024%) of same-build entity-property comparisons, where the
rejected 15pp candidate fires on 0/249,500 (0.000%)."
`DISABLED_SIGNATURE_THRESHOLD = Number.POSITIVE_INFINITY` covers both
killed axes, each with its own two-rate comment beside its definition.

**Where the verdict lands (§ Verification protocol item 10):** this is a
DEDUCTIVE-lane-adjacent but still STATISTICAL-basis result (a same-build
corpus control, not a mechanics referee) — `docs/DATA-VERDICTS.md` is not
updated by this plan; the same-build placebo and the synthetic-injection
control are reusable and are recorded here, in SPEC-0087, as their
canonical home per this spec's own §10 instruction for THIS spec's
controls.

**`pnpm report:candidates` criterion-6 check:** this plan ships no
`LessonSource` member and no detector — expected delta ZERO against
Plan 01's BEFORE figures. Recorded in `01.3-13-SUMMARY.md`.
