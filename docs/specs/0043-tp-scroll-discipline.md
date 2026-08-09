# Spec: TP-scroll discipline — the first item detector

- **Status:** draft (2026-08-09) — probe pre-registered; §B's bars freeze only
  when the probe report lands at the top of this file. The founder's three
  constraints from the SPEC-0042 walkthrough are discharged in §A, and his four
  in-chat decisions of 2026-08-09 are recorded inline where they bind.
- **Owner:** Oleksii
- **Related:** SPEC-0042 (the purchase stream; §D's cross-source rules),
  SPEC-0039 (the finder→detector→wiring shape and the digit-rule failure story),
  SPEC-0040 / ADR-0017 (our corpus as a benchmark source), SPEC-0041
  (observation-by-design precedent), ADR-0014 (relative beats absolute),
  ADR-0015 (mechanic knowledge tiers), `.claude/rules/analysis-quality.md`,
  `docs/SKILL-CATALOG.md` §2 «TP/smoke discipline», the «THREE CONSTRAINTS ON
  THE ITEM DETECTOR SPEC» entry in `docs/BACKLOG.md`

## Probe report — (lands here before §B freezes)

_Not yet run. `pnpm probe:item-discipline` (§Probe below) writes its report into
this section, the SPEC-0039 way: the numbers come first, the contract freezes
after them. Until then every bar in §B is a named placeholder, not a value._

## Problem / why

SPEC-0042 banked the replay's purchase stream on **426 public matches across
four rank bands (116/107/106/97, 207,838 events)** and proved its clock against
the vendor to ≤1 s — and nothing reads it. `DerivedItemPurchase` exists in
`packages/core`, the zod reader `readDerivedItemPurchases` exists and is tested
in `apps/api`, and neither has a production caller. That is the sentence
SPEC-0039 opened with, and the lesson it paid for stands: a stream nobody reads
on a route is a feature that does not exist.

The banality gate is already passed on the vendor side: `probe:item-decisions`
found 161 of 178 frequent item ids below |r| 0.3 against GPM, where SPEC-0039's
lane duel restates cs@10 at 0.801 — item behaviour is genuinely not farm
restated. And the comparison axis is settled by measurement: the vendor route to
a bracket percentile is **closed** (STRATZ parses 5 of 521 public matches;
`docs/SKILL-CATALOG.md` row «item-timing discipline» has said "no bracket
percentile exists upstream" since before the stream existed), and the
own-history route is honest but nearly empty (1 of 9 consumables, 11 of 99
one-offs beat their own reshuffled null, against 0.5 and 5.0 expected). The §C
frame from SPEC-0042 is the only rank-stratified sample that can supply the
axis, and it is replay-only by construction — which is exactly what §D requires.

This spec ships **one finding**: TP-scroll discipline, as an observation. The
narrowing is the point, so the rejections come before the contract.

## What does NOT ship, and why (the scope verdict)

- **Key-item timing (SKILL-CATALOG row 107) does not ship.** Three independent
  blockers, each fatal alone:
  1. the assembled-entry semantics are known on **n = 1** (SPEC-0042 §D saw
     `item_bfury` logged beside its components on one match; whether every
     build path logs the assembled entry is unmeasured — probe factor 8
     answers it at scale, for the future spec);
  2. no key-item definition exists without a cost/components source —
     `data/mechanics-snapshot.json` carries id, name, desc and specialValues
     only (no cost, no recipe links, no consumable flag), and Valve's itemdata
     cost feed was probed (`probeValveFeed.ts`) but never banked as a dated,
     patch-named artifact;
  3. the arithmetic kills per-item×band slicing: clearing `ITEM_MIN_SAMPLE`
     (100) requires an item to be bought by ≥19% of a band's core slots, and a
     typical key item lands at ~50–60 samples per band — a table of ABSENT
     cells.
- **Smokes are measured by the probe but do not ship** (factor 9). A smoke
  purchase is a proxy for a _team_ act and needs its own denominator design;
  shipping it beside TP would be two shaky findings instead of one honest one.
- **Ward-family counts do not ship**: `item_ward_dispenser` is a replay-only
  pseudo-item (30 entries across 5 heroes on the measured match, with observer
  and sentry logged separately in the same stream), so a replay-derived ward
  count is ambiguous by construction.

## §A The three founder constraints, discharged before the contract

Raised at the SPEC-0042 walkthrough (2026-08-09); recorded in `docs/BACKLOG.md`.
They are this spec's hardest requirements, and each gets its answer in writing.

1. **(a) One source per feature.** Every number this spec produces — the
   player's metric AND the benchmark bar — is computed from
   `match_replay_derived.raw.itemPurchases` and from nothing else. SPEC-0042
   §D's rule is restated as a contract term: **a purchase COUNT is never
   compared across the parser and the vendor** (the replay carries components,
   recipes and the dispenser pseudo-item — 151 extra events on the measured
   match — so the two sources count different quantities). The §C frame
   satisfies replay-only-on-both-sides by construction. `item_tpscroll` happens
   to be a component of nothing, but the guarantee is source symmetry, not item
   innocence — and same-source symmetry also means any residual double-logging
   (the measured 26 exact `(hero, item, clock)` duplicates) biases both sides
   of the comparison identically until factor 5 settles the dedup rule.
2. **(b) `clockSeconds >= 0` is a data-completeness filter, NOT a definition
   of starting items.** The strategy-window hole is precisely bounded by §D:
   34 vendor-only events, all stamped −89, missing for 7 of 10 players — and
   it is confined to the pre-horn window; after the horn the log is complete
   for all 10. The founder's counterexample — tangos bought after the horn at
   the first 90 gold, part of the same plan — **passes** this filter. Nothing
   in this spec claims to segment anyone's plan, and the word "starting"
   appears in no user-facing surface it ships.
3. **No starting-item finding ships from this spec, from either source.**
   _[founder 2026-08-09, in-chat: keep it BLOCKED until the hole is explained —
   the «starting items are vendor-only, full stop» declaration was offered and
   declined.]_ A future starting-item spec is therefore gated on an
   investigation: why does the combat log omit the strategy window for 7 of 10
   players? Until that is answered, no starting-item finding exists anywhere in
   the product, and the plan-unit definition constraint (b) asks for is that
   spec's open question, not this one's.
4. **(c) The intent ladder.** This finding is `kind: "observation"` because no
   intent source for purchases exists today — that is the honest downgrade
   constraint (c) demands, stated here rather than hidden. What would upgrade
   an item observation to coaching, with prices:
   - **Rung 1 — item matchup cards.** `ContextTag` is death-shaped today
     (`"deaths-from-rotation" | "deaths-in-lane"`) and zero cards carry
     purchase advice. Price: a `ContextTag` extension + a curated card batch +
     founder review at a sitting (the batch-2 cadence).
     _[founder 2026-08-09, in-chat: this is a REAL planned route, not
     decoration — when the first item-card batch is authored it goes to the
     Founder queue for review.]_ This is the counter-itemization family
     (SKILL-CATALOG row 124) and the only rung that knows the matchup.
   - **Rung 2 — event linkage ("died without a TP") — REFUSED, permanently.**
     It requires inventory-at-time-t, which cannot be reconstructed honestly:
     the stream logs components (double-count) and no consumption events, and
     "while dead" is unreadable (a dead hero is stationary in `lastKnownAt`;
     respawn duration is in no field). A confident wrong inventory is the
     `value`-as-gold class of error.
   - **Rung 3 — a purchase-decision freeze-frame** (SPEC-0021 format): honest
     low-certainty coaching, counted on its own line, never merged into the
     coaching-rate. A future spec; needs its own moment selector.
   - **Rung 4 — a bracket-comparison lesson** riding the standing. Technically
     legal, but it is the "§3 remainder" analysis-quality already calls the
     weak half of the coaching-rate. _[founder 2026-08-09, in-chat: not taken —
     v1 ships as a plain observation.]_

## Scope

- **In scope:** one detector (`items.tp-discipline`, observation), its finder,
  a generated replay-only benchmark table over the §C frame, the pre-registered
  probe that calibrates the trigger, and the wiring that makes the stream reach
  both the live path and the measurement harness.
- **Out of scope:** everything in «What does NOT ship» above; plus buyback and
  rune events (separate `EVENT-SOURCES.md` gaps; `buyBackEvents.cost` is dead —
  all 677 events carry 0 and must never render), and any mapping of purchases
  into `PlayerPerformance` (no reader needs it; mapping a stream nothing reads
  is how `findSpaceCreationRuns` came to fabricate zeros).

## Probe — pre-registered factors (additions are a spec change in the same commit)

`pnpm probe:item-discipline` → `apps/api/src/scripts/itemDisciplineProbe.ts`.
Replay-only over the §C frame (`match_replay_derived` joined to `matches` for
GPM/deaths/role), **0 vendor calls**. Its report is pasted at the top of this
file before §B's bars freeze. The factors, numbered and closed:

1. **Method control:** reproduce one known correlation (e.g. r(last hits, GPM))
   so a null elsewhere is a finding, not a broken join.
2. **TP distributions** per role×pair: p10/p25/p50/p75, share of zero-buyers,
   sample sizes for all eight cells — confirming the §C arithmetic empirically.
   Also verifies the literal key `item_tpscroll` exists in the frame (guards a
   Valve rename). Role comes from the same rule the generator ships.
3. **Banality axes:** r(TP metric, GPM) and **r(TP metric, deaths)** — the
   named risk is that "few TPs" restates "few deaths". **Abort criterion,
   stated now: |r| ≥ 0.5 against deaths and the finding does not ship**; the
   wave ends with the report (the SPEC-0039 0.801 lesson, applied before
   shipping instead of after).
4. **Normalization sweep:** raw post-horn count vs per-30-minute rate vs
   count-by-30:00 (games ≥ 30:00 only) — chosen by lowest duration confound,
   with r against duration printed for each candidate; the choice lands in
   finder AND generator identically.
5. **Duplicate rate:** exact `(hero, item_tpscroll, clock)` duplicates across
   the frame (the §D 26-duplicates fact, measured at scale) → the dedup rule,
   applied symmetrically on both sides.
6. **Post-game share:** purchases with `clockSeconds > durationSeconds`, so the
   window's upper edge is a measured choice.
7. **Trigger sweep:** fire rate at the p10 bar vs the p25 bar, per role, over
   the frame — both printed; the spec quotes the chosen AND the rejected bar
   with their rates (the `MIN_DARK_SECONDS` standard).
8. **Assembled-entry semantics** (banked now for the FUTURE key-item spec,
   while the frame is fresh): per match, final inventories from the cached
   vendor payload (`item0Id..item5Id`, backpack) joined to Valve names through
   `data/mechanics-snapshot.json` (the 6/6-verified join) → what share of final
   assembled items has a matching purchase entry in the replay stream, with
   misses printed BY NAME so the failure classes (neutral items, gifts,
   courier flows) identify themselves; plus the share of assembled entries
   preceded by their `item_recipe_*` entry. _This factor compares presence
   against a vendor INVENTORY, not a purchase count — §D's count ban is about
   counts, and stating the distinction here is what keeps the factor legal._
9. **Smokes:** same distributions, recorded, not shipped (factor 9 is the
   record §«What does NOT ship» promises).
10. **Band spread:** TP medians across the four pairs. If flat (the SPEC-0040
    duel result), the copy claims a pool standing and patch-resilience only —
    never rank discrimination. If monotone, that is a finding for the report,
    not a licence to change the copy rules.

## Behaviour (the contract)

### §B The finding

- **Metric:** count of `item === "item_tpscroll"` purchases by the viewer's
  hero with `clockSeconds` in `[0, upper]` (upper edge from factor 6), deduped
  per factor 5, normalized per factor 4 — one rule, shipped identically in the
  finder and the benchmark generator.
- **Population:** role-gated, core vs support, through the one lane/role seam
  (`isLaneCore`) — the same rule on the detector side and the table side, so
  the population cannot drift the way a re-implementation would.
- **Trigger:** metric at or below the player's bracket-pair bar (p10 or p25,
  frozen by factor 7 with both fire rates quoted here). **Deficit side only** —
  no strength case (buying many TPs is not a virtue this data can defend) and
  no `focus` (no next-match metric source exists: parse coverage is not
  guaranteed on any future match).
- **Insight:** id `items.tp-discipline`, `kind: "observation"`,
  `severity: "minor"`, `phase: "macro"`. Evidence carries the count, the match
  length, the pool label, the sample size, and quartile language for the
  standing («з чотирьох таких гравців у цьому пулі троє купили більше») —
  **never "percentile", never "at your rank"** (the SPEC-0040 copy rules and
  their reasons). As an observation it carries no lesson and its copy must
  clear `OBSERVATION_ADVICE_BLACKLIST` in both locales.
- **Patch resilience (ADR-0014):** the metric is a comparison against the same
  patch's pool on both sides. If Valve changes TP economics (a free scroll on
  spawn, a cost change), both sides move together and no constant here needs
  editing — the spec hardcodes no TP rule of the game.
- **Silence rules:** no parse, or a banked row without the `itemPurchases` key
  (pre-SPEC-0042 rows) → silent; absence is a claim and never becomes `[]`
  (the `findSpaceCreationRuns` fabricated-zero defect is the named
  counterexample). Bracket pair absent from the table → **silent — there is no
  fallback constant on this path**, deliberately: the duel's constants were a
  calibrated heritage; inventing one here would be a category-3 threshold with
  no corpus behind it, the exact «fallback ladder» smell analysis-quality
  names.

### §C The benchmark table

- **Interface (hand-written):** `packages/core/src/domain/itemBenchmark.ts` —
  `ConsumableQuartiles { p10; p25; p50; p75; sampleSize }`, `ItemBenchmark`
  with `tpPostHorn: { core?; support? }`.
- **Table (generated):** `packages/core/src/domain/itemBenchmarkTable.ts` —
  `ITEM_BENCHMARKS: ReadonlyMap<Bracket, ItemBenchmark>` keyed by
  `bracketPairKey`, header stamped with the build date and frame description,
  «GENERATED — do not edit» (the `duelBenchmarkTable.ts` shape).
- **Generator:** `apps/api/src/scripts/itemBenchmarks.ts` = `pnpm
item:benchmarks [-- --write]`. Deterministic; groups by the **match's own
  bracket, never the cohort label** (the SPEC-0040 rule); prints per-pair
  counts and every omitted cell with its reason; without `--write` it diffs
  computed vs shipped and prints the drift.
- **Sample floor:** `ITEM_MIN_SAMPLE = 100` (named export beside the finder's
  constants). A role×pair cell below it is **ABSENT, never zeros**.
- **The viability arithmetic** (estimates; probe factor 2 replaces them with
  measured cells): 426 matches → 4,260 player-slots; ~89.5% resolve a coarse
  role (SPEC-0040's fill measurement) → cores ≈ 623/574/569/521 and supports ≈
  415/383/379/347 per pair. All eight cells clear 100, worst 347; the p10 tail
  rests on 35–62 samples — thicker than the duel table's accepted p05.
  Zero-buyers of the role are IN the denominator (a support who bought no TP
  is the distribution's left edge, not missing data).
- **Not zero-sum, and the spec says so:** unlike the duel gap (whose mean is 0
  by construction), a TP count's median is a real reference — the duel table's
  zero-sum caveat inverts here.
- **Regeneration:** _[founder 2026-08-09, in-chat: the RUNBOOK line, not a CI
  gate.]_ After every acquisition wave, BOTH tables (duel + item) are rebuilt
  in one commit; the no-`--write` drift mode makes staleness one command away
  from visible. RUNBOOK gains the line in this spec's implementation wave.

### §D Wiring

The SPEC-0039 lesson is the design here: nothing below the route proves a
feature is connected, and the measurement harness is a second, independent
consumer that lies if forgotten.

1. `ParsedReplay` gains `itemPurchases?: readonly DerivedItemPurchase[]`
   (`packages/core/src/domain/replayDerived.ts`) — absence means a pre-0042
   row, mirroring `heroDeaths`.
2. Finder `packages/core/src/analysis/tpDiscipline.ts` — pure; thresholds as
   named exports whose comments state the fire rate of the chosen and rejected
   values; `reference` attached only when the table supplied the firing bar.
3. `analyze.ts` — `tpDisciplineOf(...)`, reading
   `input.parsedReplay?.itemPurchases` and
   `ITEM_BENCHMARKS.get(bracketPairKey(input.bracket))`; new
   `DetectorContext.tpDiscipline?`.
4. Detector declared in `analysis/detectors.ts` and registered LATE in
   `DETECTORS` — a minor observation must not displace strengths when a report
   trims; the placement carries its reason as a comment.
5. i18n: interface key + en + uk in `i18n/detectors.ts`; the existing
   blacklist sweep covers the new copy automatically once it fires.
6. Live path: `reportService.loadParsedReplay` reads
   `readDerivedItemPurchases` and spreads it the way `heroDeaths` is spread —
   "never looked" stays distinct from "nothing bought".
7. **The harness, both places:** `reportCandidates.ts` builds its own
   `parsedReplay` — the stream is added there too, AND the existing divergence
   is fixed in this wave: today the harness drops every stream when
   `creepDeaths` is undefined, where `reportService` keeps them. Both readers
   follow identical absence rules, pinned by test.
8. Route test `apps/api/src/routes/reportItemDiscipline.test.ts` (the
   `reportLaneDuel.test.ts` model): a memory replay reader carries a purchase
   stream through `buildApp`, POST `/api/reports`, and the test fails if any
   layer drops the stream.
9. Generator + table + `pnpm item:benchmarks` + the RUNBOOK regeneration line.
10. Rider fix (recorded in BACKLOG since 2026-08-09): `itemDecisionProbe.ts`
    doc comment and stdout still claim no verified id→name table exists in the
    repo; both now cite `data/mechanics-snapshot.json`, verified 6/6.

## Acceptance criteria (testable)

- [ ] Given a derived row carrying `itemPurchases` and a player of a resolved
      role whose post-horn TP metric sits at or below their pair's bar, when
      the report is composed, then exactly one `items.tp-discipline` insight
      fires: `kind: "observation"`, `severity: "minor"`, no `lesson`, no
      `focus`; evidence carries the count, the pool label, the sample size and
      quartile-language standing.
- [ ] Given the same player above the bar, when the report is composed, then
      nothing is emitted.
- [ ] Given a bracket pair absent from `ITEM_BENCHMARKS`, when the detector
      runs, then nothing is emitted — pinned by a test proving no fallback
      constant exists on this path.
- [ ] Given a row banked before SPEC-0042 (no `itemPurchases` key), when the
      report is composed, then it is byte-identical to today's, at 0 vendor
      calls, with no throw.
- [ ] Given a row whose creep stream was withheld but which carries purchases,
      when both `composeReport` and `pnpm report:candidates` run, then the
      finding fires in BOTH — the harness divergence fix, pinned by a test
      that fails if the two readers' absence rules differ.
- [ ] The route test POSTs to `/api/reports` against a memory replay reader
      and fails if `loadParsedReplay` (or any layer above it) drops the
      stream — verified by removing the wiring line.
- [ ] Every emitted string passes `OBSERVATION_ADVICE_BLACKLIST` in en and uk
      and contains neither "percentile" nor any "at your rank" phrasing.
- [ ] `pnpm item:benchmarks` run twice produces byte-identical output; omitted
      cells are printed with reasons; every shipped cell carries `sampleSize`.
- [ ] `pnpm probe:item-discipline` reproduces the fire rate this spec states,
      and the spec quotes the chosen and rejected bars with both rates.
- [ ] The probe's factor-3 abort criterion is evaluated and its verdict stated
      in the probe report before any detector code lands.
- [ ] `pnpm report:candidates` is re-run and the coaching-rate delta stated —
      **expected 0 twice over** (an observation never counts, and the
      founder's cohort carries the stream on at most one row today), with the
      ceiling stated BEFORE the delta, SPEC-0039-style.
- [ ] `pnpm lint && pnpm test && pnpm eval` green.

## Fair-play check

**Green, and identical in kind to SPEC-0040's.** Everything here reads banked
rows derived from `.dem` files of FINISHED public matches, downloaded by the
operator CLI that is never an endpoint. The benchmark is an aggregate artifact
(quartiles per bracket pair); nothing per-account leaves the corpus, and the
GDPR export surface is untouched. Nothing runs during a live match and nothing
could — the detector reads a database row written post-match.

## Data & dependencies

- **Vendor calls: 0.** The probe, the generator and the detector all read the
  banked corpus. Factor 8 reads cached vendor payloads already in Postgres.
- **Go / parser: no changes.** No `PARSER_VERSION` bump, no re-parse of any
  banked row, no migrations.
- **Core:** `replayDerived.ts` (type extension), new `itemBenchmark.ts` +
  generated `itemBenchmarkTable.ts`, new finder, detector + i18n entries.
- **API:** `reportService.loadParsedReplay`, `reportCandidates.ts` (both-places
  rule + divergence fix), new probe and generator scripts, route test. The
  replay reader stays the read-only module pinned by
  `replayAcquisitionBoundary.test.ts`; nothing here touches the acquisition
  surface it guards.
- **Names:** `data/mechanics-snapshot.json` (patch 7.41d) — factor 8's join
  only; the finder itself needs no table (the stream already carries names).

## Non-goals / future

- **Starting items — blocked, from any source**, until the strategy-window
  omission is explained (§A.3, founder decision 2026-08-09). The future spec
  inherits constraint (b)'s open definition question.
- **Key-item timing** — needs factor 8's answer, a banked patch-named
  cost/components source, and a pooling design that survives the per-item×band
  arithmetic.
- **Counter-itemization cards** — the planned rung 1: `ContextTag` extension +
  a curated batch + founder review (§A.4).
- **Power-spike awareness** — key-item timing is its prerequisite.
- **Smoke/ward findings** — need their own denominator/ambiguity designs.
- **Buyback/rune streams** — separate gaps; buyback `cost` must never render.
- **A purchase freeze-frame** — rung 3, its own spec, separate metric line.
- **Inventory-at-time-t — refused permanently**, not deferred (§A.4 rung 2).
