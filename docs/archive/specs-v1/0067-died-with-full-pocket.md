> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: died with a full pocket — extract `m_iGoldLostToDeath`, then price a death against the bracket

- **Status:** SHIPPED §A + §B.1, §B.2 recorded not-yet-measurable (2026-08-15).
  The extraction is validated — **§A.1 pairing 1289/1299 = 99.2% against a
  pre-registered ≥99%** — and **kill rule (ii) fired**, so §C did not ship.
  Report at the bottom of this file. Approved 2026-08-13, in-chat «затверджую»
  after the Ukrainian retelling; open questions resolved — decisions recorded in
  this file.
- **Owner:** founder
- **Related:** `docs/SKILL-CATALOG.md` row «Gold management (смерть з повним
  карманом)» (🟡, tier 2 — the row this spec exists to answer),
  `docs/REPLAY-INVENTORY.md` Part 2 (the field, and the `m_iTPScrollsPurchased`
  corpse that is why §A validates rather than trusts), SPEC-0041 (the banked
  hero-death stream this aligns against), SPEC-0049 (the orphan-counting trap),
  SPEC-0050 (the extraction pattern and the one-cohort on-disk population),
  ADR-0017 + SPEC-0040 (our own corpus as a benchmark source, and the
  below-minimum rule), ADR-0013 (replays expire; a parse is not repeatable),
  `.claude/rules/analysis-quality.md` («relative beats absolute», the
  insight ladder, «урок або мовчання»).

**This is THE extraction of its wave.** The standing invariant is one
migration-bearing or extraction-bearing item per wave, and this spec spends it.
Nothing else in the wave may add a parser stream. _(No SQL migration is needed —
the derived row is `jsonb` in `match_replay_derived`, so the wire change is
`contract.json` plus both mirrors. The invariant binds on the **extraction**,
not on the DDL: a parser stream is the thing that cannot be re-run once the
`.dem` is gone.)_

## Problem / why

SKILL-CATALOG has carried «Gold management (смерть з повним карманом)» as a bare
🟡 — «unspent gold at death moments (verify granularity)» — with no source. The
census closed that: `CDOTA_DataRadiant` / `CDOTA_DataDire` carry a per-player
**`m_iGoldLostToDeath`**, sampled all match, so it is a **time series and not
only a final total** (REPLAY-INVENTORY Part 2). That is Valve's own accounting
for the exact quantity the row asks about, and we read none of it: the extractor
reads 5 hero keys of ~253 and 4 `PlayerResource` keys of 856, and zero keys of
the ~1,285 on either `CDOTA_Data*` entity.

The founder opened this line without waiting for reach wave 2, so **the
extraction rides inside this spec** rather than behind a coverage gate.
`pnpm replay:reparse-local` re-parses the `.dem` files already on disk at **0
vendor calls and 0 transfer**, which buys an immediate population plus forward
growth on every future acquisition.

### The trap this spec is built against, stated before the design

**`networth` on a DAMAGE entry is NOT unspent gold, and may never proxy the
pocket.** It is banked on every one of ~28,098 damage entries per match
(`DerivedDamageEntry.networth`) and it is the whole player — gold _plus_ the
value of everything in the inventory. A player who just spent 4,000 on a BKB has
the same net worth a second later and an empty pocket. Using it here would
produce a confident number about the wrong quantity, which is the
`buyBackEvents.cost` failure (0 on all 677 events) in a new costume.
`m_iGoldLostToDeath` is Valve's own counter for this and is the only source —
which is precisely why the extraction has to exist at all.

## Scope

- **In scope:** the extraction (§A: Go + `contract.json` + TS mirror + read
  edge + `PARSER_VERSION` bump + a `reparse-local` run), the alignment rule and
  its validation, and the offline probe (§B) with pre-registered kill rules.
- **Conditionally in scope:** ONE `kind: "observation"` insight (§C), licensed
  only by §B passing its own bars.
- **Out of scope:** any prescription, any coaching-kind insight, buyback
  economics, and any use of `networth` as a stand-in.

## Behaviour (the contract)

### §A The extraction

**Where.** `services/replay-parser/internal/parse/positions.go` —
`(*extractor).onEntity` currently switches on `CDOTAGamerulesProxy`,
`CDOTA_PlayerResource` and the `CDOTA_Unit_Hero_` prefix, and sends **everything
else** to `x.ownership.observe(e)`. A new case for the `CDOTA_Data` prefix
therefore **removes those two entities from the ownership collector's view**.
That is almost certainly harmless — a team-data entity has no `m_hOwnerNPC` — but
the ownership join is audited at 99.269% over 1,166 matches (99.054%/504 at
spec-writing time — refreshed 2026-08-15, see §C's own note) and «almost certainly»
is not the standard here, so acceptance re-runs the attribution audit and
requires it unchanged. The reader lives in its own file
(`internal/parse/goldlost.go`), the way `ranks.go` sits beside
`readPlayerResource` rather than folded into it.

**What to read.** The per-player array the census prints as
`m_vecDataTeam.NNNN.m_iGoldLostToDeath`, on both team entities. Read whatever
the wire names and **print the key that was read** in the validation output —
this repo quotes no Source 2 path it has not seen printed.

_[implemented as: printed before it was quoted. `--census-entities=CDOTA_Data`
on match 8916184747 gives `m_vecDataTeam.0000.m_iGoldLostToDeath = 2739
(int32)` and four more per team entity — indices `0000`–`0004` only, 91 fields
each, on `CDOTA_DataRadiant` and `CDOTA_DataDire` (1,283 keys apiece). The
`%04d` padding is mandatory: manta's `getFieldPathForName` **panics** on a
non-4-digit index rather than returning nil.]_

_[implemented as: **the `CDOTA_Data` prefix matches FOUR classes, not two** —
`CDOTA_DataCustomTeam` (8 entities), `CDOTA_DataRadiant`, `CDOTA_DataDire` and
`CDOTA_DataSpectator`, eleven entities in all. The spec's sentence below says
«those two entities»; the prefix it names takes eleven. Kept as the spec writes
it, because the same census measured the thing the spec was worried about:
**none of the four classes carries `m_hOwnerNPC` or `m_hOwnerEntity`**, the only
two properties `ownershipCollector.observe` reads. A data entity has no owner,
so nothing reaching the new case could ever have reached the census. The reader
declines the other two classes by name rather than by switch, so one function
knows which classes hold the array.]_

**Seating is not assumed.** `censusExclusionProbe.ts` assumes Radiant holds
slots 0–4 and Dire 5–9. This spec assumes nothing: the alignment validation
below _is_ the seating proof, because a wrong seating cannot make a player's
gold steps land on that same player's deaths.

**No sampling.** `censusSampleEvery = 500` in `census.go` is a **cost knob for
the census tool**, documented there as owing no fire rate. Copying it into the
extractor would merge or drop steps and silently understate every delta. The
reader runs on every update of those two entities; the cost is 10 integer reads
per update against the hero entities' ~25k updates each, which is noise.

**What is banked: the STEPS, verbatim — not the per-death deltas.** A positive
change of the counter for slot _p_ emits one row:

```
{ slot, heroId, timeSeconds, clockSeconds, from, to }   // delta = to − from
```

_[implemented as: two mechanical choices this row shape left open. **(1)** An
entity-sourced row has no combat-log `rawTimestamp` to subtract, so the step
banks `effectiveTicks` at read time and both clocks are resolved at FLUSH
against the final `startTime` — `clockSeconds = clockFromTicks(ticks)`,
`timeSeconds = ticks/30 − startTime`. That is the SPEC-0042 split, and it is
not cosmetic: `m_flGameStartTime` is 0 until the horn, so reading the clock
inline subtracts nothing and would put every pre-horn step at a positive clock.
**(2)** `heroId` is resolved at flush from the extractor's own slot table; a
slot that never resolved banks `0` rather than dropping the row, and the probe
excludes it by reason. Both are also why the first reading of a counter is a
BASELINE and emits nothing — emitting it would invent one death per player per
match.]_

_Recommendation and its reason, because this is a real fork._ The per-death
delta is the product, but the **alignment is a judgement with a tolerance**
(±5 s, below), and a judgement must not be baked into a bank that cannot be
re-derived: `.dem` files die in under 57 days and cannot be re-requested
(ADR-0013), so a window we later want to change would be unfixable on every row
already banked. Banking the wire's own steps and doing the join at the read edge
follows SPEC-0050 exactly («bank exactly what the wire says per slot, drop
nothing, fabricate nothing») and leaves the alignment revisable forever. The
join itself is a pure function in `packages/core` so both the probe and any
future consumer read one implementation.

**Contract plumbing** (the SPEC-0044/0045/0050 pattern, unchanged): new stream
`goldLostSteps` in `contract.json`, Go contract test, `DerivedGoldLostStep` in
`packages/core/src/domain/replayDerived.ts`, zod at
`apps/api/src/corpus/readDerivedPlayback.ts`, surfaced by `readParsedReplay`.
`PARSER_VERSION` bumps to `2026-08-NN.gold-lost-to-death`; without the bump
`replay:acquire` skips every already-parsed match and the stream never appears.
No field carries `omitempty` — a step of 0 is not a step, but a `from` of 0 is a
real reading and dropping it would arrive downstream as «never on the wire».

### §A.1 The alignment rule, pre-registered

Fixed here, before any data exists:

> A positive step at time _t_ for slot _p_ **pairs** with the banked hero death
> (SPEC-0041 stream) of the hero seated at _p_ whose `timeSeconds` is nearest to
> _t_ and lies within **±5 s**. Each death takes at most one step and each step
> at most one death; ties resolve to the earlier death.

_[implemented as: `pairGoldLostSteps` in `packages/core/src/domain/goldLostAlignment.ts`,
where §A puts it. Two notes. **(1)** The rule fixes the tiebreak between two
DEATHS and says nothing about two STEPS competing for one death; the smallest
deterministic rule was taken — steps consumed in chronological order, so the
earlier step wins — and it is pinned by name in the tests. On the measured
residual (0.000 s p50, 0.033 s p95) the corner essentially never fires. **(2)**
The two most recent probe helpers, `disableIntervals.ts` and `saveItemWindow.ts`,
sit in `apps/api` on the opposite convention («core is the vocabulary of things
that DO reach a report»). The spec is the approved document and wins; the
divergence is written into the module so it reads as a decision.]_

**The window is a category-3 threshold and it pays its obligation by
measurement, not by assertion.** The validation prints the residual
`|step time − death time|` at median and p95 — the SPEC-0049 instrument check —
and sweeps the window at **±1 / ±2 / ±5 / ±10 s**, showing the pairing rate at
each. A window that only works at ±10 s is a different claim from one that works
at ±1 s, and the table says which we have.

**The bar, pre-committed: ≥99% of positive steps pair.** Below 95% the
extraction is recorded as **unvalidated**, §B does not run and no detector is
licensed. Between 95% and 99% the number is the deliverable and the founder
decides — SPEC-0056 is the precedent for what that looks like (98.00% against a
99% bar, and the founder chose not to name the enum rather than lower the bar).

**The bar runs in ONE direction only, and that asymmetry is the design.** A
death with an empty pocket produces **no step at all**, so «every death carries a
step» is false by construction and would be a bar the data cannot pass. Deaths
with no paired step are therefore **counted and reported as a distribution, not
as a failure** — they are the other tail of the very quantity being measured
(«died with nothing on you»), and treating them as join failures would delete
the population §B needs most.

**The orphan trap — cite it and avoid it.** SPEC-0049's first run reported
**82,306 orphans against a real 11**, because it counted unmatched `remove`
entries over the _whole_ stream when only the disable-carrying subset was ever
paired. The same shape is available here: a step for a slot whose hero never
resolved, or on a match with no banked hero-death stream, is **not an orphan** —
it is outside the population being paired. Unpaired counts are printed **over
the same filtered population the pairing runs on**, with the excluded rows
listed separately and by reason.

**And the reason this validation exists rather than trust:**
`m_iTPScrollsPurchased` reads **0 for all ten players** on a match where the
combat log records 16 scroll purchases by 8 heroes. A counter that agrees with
its name is not a measurement. If `m_iGoldLostToDeath` turns out to increment on
something other than deaths, the pairing rate is where we find out — and that
finding is a valid outcome of this spec, not a failure of it.

### §A.2 Population — the fact that shapes everything below

`m_iGoldLostToDeath` is an **entity** field. It exists only in a `.dem`, so it
cannot be recovered from any banked combat-log stream. The reachable population
is therefore **exactly the `.dem` files still on disk, plus every future
acquisition** — and `replay:acquire` **deletes** each replay after parsing it
(`replayAcquire.ts:212`), while `replay:reparse-local` deliberately does not.

The last stated count is **16 replays on disk, all from one cohort
(`public:HERALD_GUARDIAN`)** — SPEC-0050 §C, 2026-08-12. The 192 matches whose
damage and modifier streams came out of the SPEC-0052 wave are **not** reachable:
their `.dem` files were deleted at parse time. The run prints the real on-disk
number and **that number, with its cohort spread, is the headline of the report,
printed before any percentage.** Check the disk with `ls`/`stat`, never with
Glob — `data/replays` is gitignored and Glob shows it empty.

The consequence is stated here rather than discovered later: **§B.2's
bracket-relative read cannot be measured on a single-cohort population.** §B is
therefore split, and only the half that has data runs now.

### §B The probe — `pnpm probe:gold-lost`, 0 vendor calls

#### §B.1 Runnable today: alignment + shape

1. The §A.1 validation table in full: steps, paired, unpaired (over the paired
   population), excluded-with-reason, residual median/p95, the four-window
   sweep.
2. Deaths **without** a step, as a share of banked deaths of resolved heroes —
   the empty-pocket tail, named as such.
3. **Distribution of gold lost per death by game-minute**, in fixed 5-minute
   buckets (`0–5, 5–10, … 40+`), with p50/p90 and `n` in every cell. The bucket
   width is fixed **here**, before the run, so the data cannot pick the flattering
   one.
4. The same distribution by cohort/bracket **if and only if** more than one band
   is present; otherwise the column is **absent and the absence is stated**.

#### §B.2 The comparison, and the pre-registered kill rules

This is the half that decides whether anything ships, and it is **relative by
construction** — `.claude/rules/analysis-quality.md` prefers a comparison to a
threshold because a comparison does not rot, and gold values move with every
patch that touches bounties or item prices.

- The reference is **our own corpus**, keyed by **(bracket × 5-minute bucket)**,
  built the ADR-0017 way and generated by a script into a file marked
  «GENERATED — do not edit by hand» with its build date. `pnpm duel:benchmarks`
  is the precedent to copy, including its rule: **a cell below the stated
  minimum is ABSENT from the table, never present with zeros** (SPEC-0040;
  `DUEL_MIN_SAMPLE = 100` is the number that rule already carries). **Minimum
  fixed here: 100 deaths per (bracket × bucket) cell.**
- A death is **«expensive»** when its gold lost is **≥ 1.5× the same-minute
  bracket median**. The bar is swept at **1.25 / 1.5 / 2.0** and printed as a
  sensitivity column; **the voting value is 1.5, fixed before the run**.
- **Kill rule (i) — the minute explains it.** If per-death gold lost is
  explained by game-minute alone — that is, if after the same-minute comparison
  fewer than **3 per 100 covered reports** carry at least one death above the
  1.5× bar — the direction is **recorded dead** here and in EVENT-SOURCES, and
  §C does not ship. A quantity that only says «you died late» is the clock
  wearing a gold sign.
- **Kill rule (ii) — no reference.** If fewer than two brackets have a cell
  clearing the 100-death minimum, §B.2 is **recorded as not-yet-measurable** and
  waits for an acquisition wave. That is a coverage fact, never a reason to
  lower the minimum or to compare against a global median.
- Every cross-bracket difference is phrased as a **correlate**, never a cause
  (cross-match hygiene, same rules file).

### §C Conditional — ONE insight, `kind: "observation"`

Licensed **only** if §B.2 ran and neither kill rule fired. Exactly one insight
id (`economy.gold-lost-to-death`), uk + en:

> «смерть на MM:SS із X золота в кишені — Y× медіани твого брекету на цій
> хвилині»

Numbers and timestamps come from the actual match — the minute, the gold, the
bracket median it is measured against and that cell's `n`. Nothing is
prescribed. This sits at rung 3 of the insight ladder (replay-derived game
state) and stops there deliberately: it says **what happened**, not what to do.

**The coaching upgrade is named here and NOT taken.** The `explicit-rule`
version — _unspent gold at death ≥ the price of the player's NEXT recorded
purchase_, i.e. «you could have bought the thing you bought twelve seconds
later» — is measurable, because the purchase stream is banked (SPEC-0042,
208,165 purchases over 625 matches) and item prices are in
`data/mechanics-snapshot.json`. It is a prescription, so «урок або мовчання»
requires it to carry its mechanism and its own control (a player holding gold
for a buyback, or 30 s from the shop, is not making a mistake). **It needs its
own spec and its own kill rules; taking it here would be exactly the
observation-restated-as-an-imperative this repo already counts as a defect.**

## Acceptance criteria (testable)

- [x] `contract.json`, the Go contract test, the TS mirror, the zod edge and
      `readParsedReplay` all carry `goldLostSteps`; a fixture step round-trips
      with `from: 0` intact (absent ≠ zero).
- [x] `PARSER_VERSION` bumped; `pnpm replay:reparse-local` run and its output
      recorded in this spec — files found, re-parsed, failed, and the confirmed
      fact that replays were **kept**.
- [x] `pnpm probe:attribution` re-run after the `onEntity` switch change; the
      ownership join **unchanged** at its audited rate.
- [x] §A.1 validation printed with every count in it: steps, paired %, unpaired
      over the paired population, exclusions by reason, residual median/p95, and
      the ±1/±2/±5/±10 s sweep. The ≥99% bar stated as met, missed, or below 95%
      (in which case §B does not run and the spec closes on that number).
- [x] The §B.1 tables appended to this spec, with the on-disk population and its
      cohort spread as the **first** line of the report.
- [x] §B.2 either produces the bracket table (every cell ≥100 deaths, thin cells
      absent rather than padded) with the 1.25/1.5/2.0 sensitivity column, or
      records kill rule (ii) and names what coverage would open it.
- [x] Until §C ships, **no production code path reads the stream** — asserted the
      SPEC-0037/0050 way, by imports (`goldLostHasNoConsumer.test.ts`), not by
      counters.
- [x] `pnpm lint && pnpm typecheck && pnpm test` green (Go tests included).
- [x] `pnpm report:candidates` deltas stated as the pair (coaching-rate and
      mechanism-rate, each with its numerator and denominator). **Zero is the
      expected result while no consumer exists, and zero must be read the
      SPEC-0054 way**: a report that gains no insight already sits in the
      denominator as a zero, so «the rate did not move» is evidence about the
      corpus, not proof that nothing shipped. What would make it non-zero is §C
      landing — and even then it is an `observation`, so the **mechanism-rate
      cannot move by construction** and only the coaching-rate could.

## Fair-play check

**Green.** Post-match only. Every input is a finished `.dem` already on disk plus
rows already banked from finished matches; nothing is fetched, nothing runs
during a match, no GSI, no game files, no native module. `m_iGoldLostToDeath` is
data any player can read out of their own replay — the founder's own test
(«could any player obtain this themselves, from the replay or from Valve's own
API?») answers yes, and this feature is never delivered into a live game.

## Data & dependencies

- Go: `services/replay-parser/internal/parse/positions.go` (the `onEntity`
  switch), new `internal/parse/goldlost.go` + test,
  `services/replay-parser/contract.json`,
  `cmd/replay-parser/contract_test.go`.
- TS: `packages/core/src/domain/replayDerived.ts`,
  `apps/api/src/corpus/readDerivedPlayback.ts`,
  `apps/api/src/corpus/parserContract.test.ts`,
  `apps/api/src/corpus/replayParse.ts` (`PARSER_VERSION`), the alignment join in
  `packages/core`, a new `apps/api/src/scripts/goldLostProbe.ts` +
  `probe:gold-lost` script line.
- Reads the banked SPEC-0041 hero-death stream and the SPEC-0050 rank stream is
  **not** read (ADR-0019 gate 2 is closed; bracket comes from the match's own
  vendor label, as SPEC-0057 §C did).
- **0 vendor calls throughout.** No SQL migration (`jsonb` row).

## Non-goals / future

- **Buyback economics.** `m_iGoldSpentOnBuybacks` is a different counter with a
  different meaning; mixing the two would produce a number that is neither.
- **Any `networth`-based proxy** for unspent gold, from any stream, ever — see
  the trap above.
- **Any «shop earlier» / «spend before you fight» prescription.** Out of scope
  at every stage of this spec, including §C.
- The `explicit-rule` coaching upgrade (next-purchase price) — named in §C,
  deferred to its own spec with its own control.
- The other ~1,285 `CDOTA_Data*` keys (`m_fStuns`, `m_iCampsStacked`,
  `m_iStartingPosition`, the fifteen gold-by-source counters). One extraction
  per wave; this one spends the slot.

---

## Questions for the founder

1. **§B.2 has no data today and §B.1 does.** The reachable population is the
   `.dem` files on disk — last counted at 16, all `public:HERALD_GUARDIAN` — so
   the bracket-relative comparison, which is the whole point of the direction,
   cannot be measured until an acquisition wave adds bands. Do we **ship §A +
   §B.1 now** (extraction validated, shape measured, direction left open, kill
   rule (ii) recorded), or **hold the whole spec** until reach wave 2 gives the
   bands? _Recommendation: ship now._ The extraction is the perishable half —
   every replay acquired before it lands is one whose entity data is deleted
   forever, while the comparison can be run any time afterwards at 0 vendor
   calls.

   **Decision (founder, 2026-08-13, in-chat):** as recommended — ship §A + §B.1
   NOW. The extraction is the perishable half; §B.2 waits for the next
   acquisition wave, exactly as this spec already provides.

2. **The ±5 s window and its bar.** ±5 s is written as the pre-registered
   tolerance and ≥99% as the pass bar, with a four-window sweep printed
   alongside. Do you accept those two numbers as the pre-commitment, or do you
   want the tolerance set only after seeing the residual distribution? _(The
   second option is more accurate and less honest: it lets the data choose the
   window, which is the thing pre-registration exists to stop.)_

   **Decision (founder, 2026-08-13, in-chat):** accepted as the
   pre-commitment — ±5 s and ≥99% stand as written, fixed before the run. The
   second option, setting the tolerance after seeing the residuals, is declined
   for the reason the question itself names: more accurate and less honest.

---

# The run (2026-08-15)

## What happened, in four sentences

**The extraction is validated and the direction is not yet measurable.**
`m_iGoldLostToDeath` measures exactly what its name says: 1,289 of 1,299
positive steps pair with a banked hero death of the same hero, **99.2% against
a pre-registered ≥99%**, at a residual of 0.000 s p50 and 0.033 s p95. What
§B.2 needed and did not get is a SECOND bracket with a cell clearing the
100-death minimum — **kill rule (ii)** — so §C did not ship and
`economy.gold-lost-to-death` stays unwritten. Nothing in `packages/core/src/analysis`
changed; there is no detector, insight id, i18n key or migration in this wave.

## Three things worth keeping, beyond the verdict

**1. The seating is now PROVEN, and it was the one assumption that could have
silently poisoned everything.** `m_vecDataTeam` is a per-team array of five, so
a team→slot join is unavoidable; `censusExclusionProbe.ts` has assumed Radiant
0–4 / Dire 5–9 for weeks with nothing checking it. Running the same pairing
with the halves swapped scores **9.4% against 99.2%**. That is what §A meant by
«the alignment validation IS the seating proof», and the two-sided form is what
turns a hypothetical 0% into a diagnosis.

**2. The ±5 s window turned out not to be the question.** The pre-registered
sweep is FLAT: ±1 s scores the identical 99.2% as ±10 s, because the counter
steps on the death tick itself. Pre-registering the tolerance still mattered —
it is what makes that sentence a finding instead of a choice — but the honest
reading is that this is an exact join and not a tolerance-shaped one. A future
spec pairing anything against this stream should not inherit a ±5 s habit from
here.

**3. All ten unpaired steps are PRE-HORN, and they stay in the denominator.**
The counter moves before the horn (clock −25 s and −5 s, 13–19 gold) on matches
whose death stream holds no death before 0:45. Whatever that is, it is not a
death — and excluding it after seeing the data is exactly the post-hoc filter
pre-registration exists to stop. So 99.2% is the unfiltered number, the pre-horn
count sits beside it as characterisation, and «what moves this counter before
the horn» is an open question this spec hands on rather than answers.

## The operator runs

```
pnpm replay:reparse-local     → 16 replay(s) on disk, target 2026-08-15.gold-lost-to-death
                                re-parsed 16, failed 0, deleted 0   (replays KEPT)
pnpm probe:attribution        → 186792/188168 (99.269%) — byte-identical before and after
pnpm probe:gold-lost          → the report below, 0 vendor calls
```

The attribution audit is acceptance criterion 3, and it was taken BEFORE the
switch changed as well as after — a number taken only afterwards has nothing to
be compared against. **Note the recorded 99.054%/504 figure is stale**: the
corpus is 1,166 parsed matches now, and today’s rate is 99.269%
(186,792/188,168). Four files still quote the 2026-08-06 number.

A sharper instrument than the corpus-wide rate was available and used: the
per-match `ownedUnits` counts of all 16 re-parsed rows were captured before the
change and match afterwards **exactly**, one by one (22, 23, 18, 20, 22, 20, 20,
18, 18, 20, 21, 19, 16, 19, 22, 21).

## The `report:candidates` pair (acceptance criterion 8)

**Coaching-rate 24.2% (393/1621) · mechanism-rate 13.7% (222/1621) corpus,
50.3% (92/183) of the tier-3-covered reports.** Both **unchanged, and ZERO by
construction**: nothing under `packages/core/src/analysis` changed in this wave,
so the tool was deliberately not re-run (the SPEC-0064/0065/0066 precedent, and
`.claude/rules/analysis-quality.md` only mandates a re-run when that directory
is touched).

Read the zero the SPEC-0054 way: a report that gains no insight already sits in
the denominator as a zero, so «the rate did not move» is evidence about the
corpus, not proof that nothing shipped. What would make it non-zero is §C
landing — and even then only the coaching-rate could move, because §C is an
`observation` and the mechanism-rate cannot change by construction.

**The pair above is quoted as the rules file defines it, after a docs-sync
review caught the first draft quoting «§1 mechanism 10.1% (164)» instead.** That
is a THIRD number — the `laning.deaths` insight id — and not the mechanism-rate;
`analysis-quality.md` keeps the three apart on purpose, and each of them has
been the flattering half of some pair at least once.

**One operational fact worth banking:** `pnpm probe:attribution` now OOMs on the
default heap — it `select`s every derived row’s full `raw` payload at once, and
those payloads carry ~28,000 damage entries each since SPEC-0045. It runs under
`NODE_OPTIONS=--max-old-space-size=12288`. Not fixed here (it is outside this
spec), and logged in BACKLOG.

---

0 vendor calls; nothing written.

### The population — the first line, before any percentage

**16 `.dem` file(s) on disk**, and 16 banked row(s) carry `goldLostSteps`.

| cohort                   | replays on disk |
| ------------------------ | --------------: |
| `public:HERALD_GUARDIAN` |              16 |

This stream is ENTITY state: it exists only in a `.dem`, so no banked combat-log row can recover it. The reachable population is exactly the files above plus every future acquisition — and `replay:acquire` deletes each replay after parsing it, while `replay:reparse-local` deliberately does not.

### §A.1 — the alignment validation

| count                                                  |    value |
| ------------------------------------------------------ | -------: |
| banked rows swept                                      |       16 |
| — no cached match payload                              |        0 |
| — unreadable derived row                               |        0 |
| — no banked hero-death stream (outside the population) |        0 |
| **matches measured**                                   |   **16** |
| positive steps banked                                  |     1299 |
| — excluded: slot never resolved to a hero              |        0 |
| — excluded: hero has no death in the stream            |        0 |
| **steps in the paired population**                     | **1299** |
| paired                                                 |     1289 |
| unpaired (over that same population)                   |       10 |
| banked hero deaths                                     |     1474 |

**Pairing rate: 1289/1299 (99.2%)** at the pre-registered ±5 s. Residual |step − death|: p50 0.000 s, p95 0.033 s.

#### The four-window sweep, pre-registered

| window | paired | population |          rate |
| -----: | -----: | ---------: | ------------: |
|   ±1 s |   1289 |       1299 |         99.2% |
|   ±2 s |   1289 |       1299 |         99.2% |
|   ±5 s |   1289 |       1299 | 99.2% ← votes |
|  ±10 s |   1289 |       1299 |         99.2% |

A window that only works at ±10 s is a different claim from one that works at ±1 s, which is why the table says which we have.

#### The seating, tested in both directions

The parser banks Radiant index 0–4 as slots 0–4 and Dire 0–4 as slots 5–9. That is a hypothesis, and §A says the alignment IS its proof — so here is the same pairing with the two halves swapped:

| seating   | paired | population |  rate |
| --------- | -----: | ---------: | ----: |
| as banked |   1289 |       1299 | 99.2% |
| swapped   |    120 |       1281 |  9.4% |

#### Pre-horn steps, as a diagnostic and NOT as an exclusion

10 of 1299 step(s) happen before the horn, and 10 of the 10 unpaired one(s) are among them. **They stay in the denominator.** Filtering them out after seeing the data is exactly the post-hoc choice pre-registration exists to stop, so the rate above is the unfiltered one and this line is the characterisation.

#### The bar

**MET** — ≥99%.

### §B.1 — shape

#### Deaths with no step — the empty-pocket tail

185 of 1474 death(s) of resolved heroes carry no step (12.6%).

**This is not a join failure and the bar above deliberately does not count it as one.** A death with an empty pocket produces no step at all, so «every death carries a step» is false by construction — this is the other tail of the very quantity being measured.

#### Gold lost per death, by game-minute

Buckets fixed in the spec before the run, so the data cannot pick the flattering width.

| minute |   n | p50 gold | p90 gold | stepless deaths |
| ------ | --: | -------: | -------: | --------------: |
| 0–5    |  75 |       26 |       41 |              25 |
| 5–10   | 107 |       52 |       81 |              28 |
| 10–15  | 165 |       82 |      134 |              16 |
| 15–20  | 158 |      122 |      206 |              17 |
| 20–25  | 145 |      169 |      261 |              20 |
| 25–30  | 142 |      193 |      322 |              13 |
| 30–35  | 156 |      251 |      422 |              20 |
| 35–40  | 107 |      325 |      548 |              15 |
| 40+    | 234 |      418 |      688 |              31 |

### §B.2 — the bracket comparison

Reference: our own corpus, keyed by (bracket × 5-minute bucket), minimum **100 deaths per cell**. A cell below the minimum is ABSENT, never present with zeros (SPEC-0040, ADR-0017).

6 cell(s) clear the minimum, across 1 bracket(s). 12 cell(s) are below it and are named rather than padded.

Thin cells: herald|0 (69), herald|300 (90), herald|2100 (96), crusader|0 (6), crusader|300 (17), crusader|600 (26), crusader|900 (25), crusader|1200 (12), crusader|1500 (12), crusader|1800 (23), crusader|2100 (11), crusader|2400 (35)

#### Kill rule (ii) — NO REFERENCE

Fewer than two brackets have a cell clearing the 100-death minimum, so §B.2 is recorded **not-yet-measurable** and §C is not licensed. **This is a coverage fact and never a reason to lower the minimum or to compare against a global median.**

What would open it: an acquisition wave that puts replays from a SECOND rank band on disk. The on-disk population above is the whole reachable set, and it spans public:HERALD_GUARDIAN.

**The shortfall is not a total, it is a distribution.** 1289 priced deaths carry a bracket — comfortably more than 2×100 — but they are in the wrong cells: the best cell outside the admitted bracket is `crusader|2400` with 35, **65 short**. At today's yield of ~81 priced deaths per replay, spread across ten players and nine buckets, that is a wave of replays whose vendor bracket label is the second band — not simply more replays.

§C does not ship. The insight id `economy.gold-lost-to-death` stays unwritten, which is what «licensed only by §B passing its own bars» means.
