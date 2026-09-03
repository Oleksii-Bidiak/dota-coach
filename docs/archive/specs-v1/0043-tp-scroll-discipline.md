> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: TP-scroll discipline — the first item detector

- **Status:** implemented (2026-08-09), accepted via walkthrough 2026-08-10 —
  **and WITHDRAWN the same day, on a measurement the walkthrough provoked. The
  detector ships silent; nothing in §B is a live claim.** Read «Post-ship
  defect» before quoting any number here. The machinery (finder, table,
  generator, wiring) stands and is correct; the premise does not. Probe, §B
  freeze and the §D wave all landed on 2026-08-09. The founder's three
  constraints from the SPEC-0042 walkthrough are discharged in §A; his in-chat
  decisions of 2026-08-09 — four at drafting, the trigger form after the probe
  — are recorded inline where they bind.

- **Owner:** Oleksii
- **Related:** SPEC-0042 (the purchase stream; §D's cross-source rules),
  SPEC-0039 (the finder→detector→wiring shape and the digit-rule failure story),
  SPEC-0040 / ADR-0017 (our corpus as a benchmark source), SPEC-0041
  (observation-by-design precedent), ADR-0014 (relative beats absolute),
  ADR-0015 (mechanic knowledge tiers), `.claude/rules/analysis-quality.md`,
  `docs/SKILL-CATALOG.md` §2 «TP/smoke discipline», the «THREE CONSTRAINTS ON
  THE ITEM DETECTOR SPEC» entry in `docs/BACKLOG.md`

## Post-ship defect — the finding is WITHDRAWN (2026-08-10)

**The premise «zero TP purchases in a long game = a discipline deficit» has a
documented legitimate cause, this spec did not consider it, and the measurement
that followed withdrew the finding.** Valve's own datafeed
(`data/mechanics-snapshot.json`, patch 7.41d — the same file §A already trusts
for names) states the mechanic plainly:

> `item_travel_boots` (48) / `item_travel_boots_2` (220): «Upgrade: Town Portal
> Scroll — Upgrades your Town Portal Scroll … and **does not consume a charge
> on usage**»

`pnpm probe:travel-boots` then measured the size, each cell against its OWN
role-matched control (full report at the end of this file): Legend+Ancient
cores **34.7% against 8.4%**, Divine+Immortal cores **51.3% against 10.4%** —
the majority of that cell's firings — and Divine+Immortal supports **0 of 73**,
clean. The boots also arrive early (median 13.4 min, 33.2% into the game), so
timing does not narrow the excuse to a tail.

**Implementation:** `TP_ZERO_WITHDRAWN` in `analysis/tpDiscipline.ts`, read at
the single point where the finding enters a report (`tpDisciplineOf` in
`analyze.ts`) — nothing is computed, nothing reaches the context, nothing
renders. The finder, its unit tests and the benchmark table are untouched and
still correct; what was measured false is the premise, not the arithmetic.
`report:candidates` is unchanged at **383/1615 (23.7%)** with `tp-zero: 0` —
and that 0 was already 0 before the withdrawal (the founder's rows sit in
omitted cells), so the harness does not demonstrate the change; the flipped
route test does.

**The clean support cell is withheld too** — decided as a precaution, and
**vindicated hours later by measurement**. The precaution was that a second
mechanic, a free scroll on respawn, would hit supports hardest since they die
most; the founder stated it from play, and ADR-0015 rule 5 says a SYSTEM's
existence is settled by patch notes or a demo lobby, never by the datafeed and
never from memory. Checking `DOTA_COMBATLOG_ITEM` on banked replays then showed
scrolls DO arrive unbought, everywhere — see the second probe report at the end
of this file. **So the support cell was never clean; the boots probe simply
could not see the mechanic that dirties it.** Had the cell shipped on «0 of 73»,
it would have shipped on a control that was blind to the real cause.

**Why this spec's own machinery did not catch it, which is the part worth
carrying to the next item spec.** §B's copy rule polices _what may be said_ —
we observed a purchase, so we write about a purchase, never about use or
position (that is why the finding is an observation at all). It says nothing
about _what the number means_. Every sentence the finding emits is literally
true while the frame around them can be false, so a ten-factor pre-registered
probe, this spec and its review all passed it. **Factor 3's abort criterion has
the same blind spot**: |r| ≥ 0.5 against deaths thresholds the size of a
correlation, not whether a mechanical explanation exists for it — and both
candidate mechanics here (a free scroll on death, charge-free travel boots)
would produce exactly the measured negative sign. A future item spec needs a
pre-registered question of the form «which game mechanics could produce this
number without the behaviour we intend to name», answered from the datafeed and
the patch notes before the trigger freezes.

## Probe report — run 2026-08-09 (`pnpm probe:item-discipline`, 0 vendor calls)

**Frame:** 427 matches carry the purchase stream (the §C draw plus the one
re-parsed account match; 557 banked rows predate the stream), every one with a
resolved bracket. 4,270 roster slots → **4,185 in the role×pair frame**; 85
(2.0%) had neither `laneRole` nor `role` and were excluded, never defaulted —
far fewer than the ~10.5% the §C estimate assumed, so every cell came out
thicker than planned. Method control: r(net worth, GPM) = 0.872,
r(last hits, GPM) = 0.821 — the join detects known correlations.
`item_tpscroll` exists in the frame: 8,355 events, 5 of them pre-horn.

**Three findings overturned the plan, and §B froze only after them.**

**1. The registered percentile bar died on the zero mass.** Zero-buyers are
19.5–44.1% of a cell, so the p10 bar is 0 in ALL eight cells and the p25 bar
is 0 in six — "at or below the bar" IS the zero share, firing on 19.5–44.1%
(pooled 28.4%). The amendment swept the discrete alternative — **zero TPs
bought across a whole ≥ 30:00 game**:

| pair            | role    | n (≥30:00) | zero share |
| --------------- | ------- | ---------: | ---------: |
| Herald+Guardian | core    |        561 |      32.1% |
| Herald+Guardian | support |        374 |      42.5% |
| Crusader+Archon | core    |        630 |      27.1% |
| Crusader+Archon | support |        420 |      31.0% |
| Legend+Ancient  | core    |        606 |      19.6% |
| Legend+Ancient  | support |        404 |      27.5% |
| Divine+Immortal | core    |        462 |      16.7% |
| Divine+Immortal | support |        308 |      23.7% |

_[founder 2026-08-09, in-chat, after these numbers: the frozen trigger is the
discrete form WITH a commonness cap — a cell exists only where zero-buying is
MINORITY behaviour (zero share ≤ 25%). Today that admits Legend+Ancient cores,
Divine+Immortal cores and Divine+Immortal supports: **269 of 1,376 admitted
long-game slots, 19.5% pooled fire rate**, and the probe prints that line
verbatim. In Herald the detector is deliberately silent: there the absence is
the norm, and the standing copy would refute itself («42.5% твого пулу теж не
купили жодного»). Rejected, with their rates: the p10 bar (19.5–44.1%,
degenerate at 0), the p25 bar (25.0–44.1%), the uncapped zero trigger (27.1%
pooled).]_

**2. The §D "duplicates" were honest double-buys, not double-logging.** At the
clock key: TP 819 of 8,355 (9.80%), all items 16,911 of 208,165 (8.12%). At
the exact float `timeSeconds`: **3 (0.04%)** and 307 (0.15%). A second-coarse
dedup would have wrongly deleted about one TP purchase in ten. Frozen for
finder AND generator: **one purchase per (hero, item, exact `timeSeconds`)** —
it drops what cannot be two clicks and keeps a same-second double-buy.
(SPEC-0042 §D's 26 duplicates were measured at the clock key.)

**3. The band spread is MONOTONE — the opposite of the duel result.** Core
per-30 medians 0.86 / 1.24 / 1.55 / 1.66 across the four pairs; supports
0.65 / 0.81 / 0.95 / 1.03. Higher pools buy more TPs. As factor 10
pre-registered: a finding for the report, never a licence to change the copy
rules — the copy still claims a pool standing, not a rank standard.

**The rest, factor by factor.**

- **3+4 (banality, normalization):** the per-30 rate wins the sweep
  (|r(duration)| = 0.014 against 0.246 raw and 0.026 by-30:00); on it
  r(GPM) = 0.267 and **r(deaths) = −0.354 — below the 0.5 abort bar, and the
  SIGN is opposite the registered risk**: few TPs travels with MORE deaths,
  not fewer, so the finding does not restate "you died little" (per-role:
  cores −0.324, supports −0.353). WHY it is negative is not asserted — a
  TP-economy mediation is plausible and unverified (ADR-0015), which is one
  more reason the copy says «купив», never «використав».
- **6 (upper edge):** 0 TP events beyond `durationSeconds` (45 of 208,165
  all-item events, 0.02%) — the `[0, durationSeconds]` window costs nothing.
- **8 (banked for the key-item spec):** **95.9%** (25,358 of 26,430) of
  final-inventory items have a same-name purchase entry for the same hero.
  The misses name their own classes: the Roshan-drop family (`item_famango`
  199, `item_aegis` 46, `item_roshans_banner` 45, `item_great_famango` 44,
  `item_gem` 20) and — the §D strategy-window hole seen from a third,
  independent angle — the classic starting items, bought pre-horn where the
  log is missing for 7 of 10 players and still in the bag at the end:
  `item_quelling_blade` 131, `item_branches` 112, `item_magic_stick` 108,
  `item_circlet` 38, `item_wind_lace` 33, `item_tango` 12. Recipe signature:
  **41.4%** of 51,909 recipe-carrying entries are preceded (≤ same clock) by
  their recipe entry — the assembled-entry semantics stay OPEN, which is what
  the factor was registered to establish for the future spec. _[the first run
  printed 32.0%: an index-into-sorted-array check was dropping same-clock
  recipes on sort-tie order — caught by `code-reviewer`, recomputed with an
  explicit clock comparison.]_
- **9 (smokes, recorded):** zero-buyers run 21.8% (Divine+Immortal supports)
  to 93.4% (Herald+Guardian cores); the median support in the two upper pairs
  buys 1–2 a game, cores ~0. Recorded, not shipped.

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
     _[2026-08-10, founder at the walkthrough: he asked what this discipline
     is FOR, since "always carry a TP" is banal and the teachable version is
     "you had none when the team actually needed you". That version is this
     rung, and the refusal above rests on one clause — «no consumption
     events». **MEASURED THE SAME DAY, and the clause is false**: the combat
     log carries ~700 `DOTA_COMBATLOG_ITEM` entries per match, item in
     `inflictor_name` as a NAME and user in `attacker_name` (see the second
     probe report). The claim was about our collector, not the data.
     **But the correction does not reach as far as it first appears.** For a
     consumable the inventory is `bought + GRANTED − used`, not `bought −
used`, and the same measurement proved the middle term is real and large
     (411 teleports on zero purchases across 56 slots). A surplus is a lower
     bound on grants, never a description of them — so this rung moves from
     "refused on a false premise" to **"blocked on one measurable unknown",
     the grant rule**, and stays refused until that rule is known exactly.
     Note what would still be missing even then: whether joining the fight was
     correct is a ladder-rung-4 counterfactual, and his own caveat — «а не
     просто нафідити разом» — is why.]_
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
   finder AND generator identically. _[run outcome: the per-30 rate wins and
   becomes the TABLE's context language (`ratePer30P50`, factor 10); the
   trigger itself froze on the discrete zero form — see the report.]_
5. **Duplicate rate:** exact `(hero, item_tpscroll, clock)` duplicates across
   the frame (the §D 26-duplicates fact, measured at scale) → the dedup rule,
   applied symmetrically on both sides. _[amended at the run, same commit:
   measured at BOTH granularities — the second-coarse clock cannot tell a
   double-log from two honest same-second buys; the exact float `timeSeconds`
   can, and the rule landed there.]_
6. **Post-game share:** purchases with `clockSeconds > durationSeconds`, so the
   window's upper edge is a measured choice.
7. **Trigger sweep:** fire rate at the p10 bar vs the p25 bar, per role, over
   the frame — both printed; the spec quotes the chosen AND the rejected bar
   with their rates (the `MIN_DARK_SECONDS` standard). _[amended at the run,
   same commit: the sweep also measures the discrete alternative — zero TPs
   across a ≥ 30:00 game, per cell, plus the commonness-capped pool — because
   both registered bars collapsed onto the zero mass.]_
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

- **Metric (frozen):** deduped count of `item === "item_tpscroll"` purchases
  by the viewer's hero — one purchase per (hero, item, exact `timeSeconds`),
  the factor-5 rule — with `clockSeconds` in `[0, durationSeconds]` (factor 6
  measured zero TP events beyond it). One rule, shipped identically in the
  finder and the benchmark generator.
- **Population:** role-gated, core vs support, through the one lane/role seam
  (`isLaneCore`) — the same rule on the detector side and the table side, so
  the population cannot drift the way a re-implementation would.
- **Trigger (frozen 2026-08-09, founder in-chat, after the probe):** fires iff
  the game ran ≥ `TP_MIN_GAME_SECONDS` (1800 s — the by-30:00 gate; 3,765 of
  4,185 frame slots qualify), the metric is **exactly 0**, and the viewer's
  role×pair cell is present in `ITEM_BENCHMARKS` — where a cell is admitted
  only at `sampleSize ≥ ITEM_MIN_SAMPLE` AND
  `zeroShare ≤ TP_ZERO_COMMONNESS_CAP` (0.25): the finding exists only where
  not buying is minority behaviour. Measured on the frame: admitted cells
  Legend+Ancient core (fires 19.6%), Divine+Immortal core (16.7%) and
  Divine+Immortal support (23.7%) — **pooled 19.5%, 269 of 1,376**. Rejected,
  with their rates: the p10 bar (19.5–44.1%, degenerate at 0), the p25 bar
  (25.0–44.1%), the uncapped zero trigger (27.1% pooled, self-refuting copy at
  Herald). **Deficit side only** — no strength case (buying many TPs is not a
  virtue this data can defend) and no `focus` (no next-match metric source
  exists: parse coverage is not guaranteed on any future match).
  _[implemented as: plus a one-sided honesty guard — ANY TP purchase by the
  viewer at any clock, including the 5-in-8,355 pre-horn edge, silences the
  finder, because «жодного купленого» must be literally true. The table's
  zero share stays window-only, so the guard can only make the finder
  QUIETER than the pool it is compared against, never louder.]_
  _[measured consequence, stated plainly: the founder's own pool is
  Crusader+Archon, an OMITTED cell (zero share 27.1% > the 25% cap) — so on
  his own reports this detector stays silent BY DESIGN until his pool
  changes or its zero share drops. The reach today is Legend+Ancient cores
  and Divine+Immortal cores/supports.]_
- **Insight:** id `items.tp-discipline`, `kind: "observation"`,
  `severity: "minor"`, `phase: "macro"`. Evidence carries the zero, the game
  length, the pool label, the cell's zero share as the standing («без жодного
  телепорту в цьому пулі грає лише кожен шостий») and its sample size; the
  pool's per-30 median (`ratePer30P50`) may add context — every clause carries
  a number. **Never "percentile", never "at your rank"** (the SPEC-0040 copy
  rules and their reasons). As an observation it carries no lesson and its
  copy must clear `OBSERVATION_ADVICE_BLACKLIST` in both locales.
- **Patch resilience (ADR-0014):** the metric is a comparison against the same
  patch's pool on both sides. If Valve changes TP economics (a free scroll on
  spawn, a cost change), both sides move together and no constant here needs
  editing — the spec hardcodes no TP rule of the game.
  _[2026-08-10: this bullet is right about resilience and wrong about
  tense — it names «a free scroll on spawn» as a future change Valve might
  make, and the walkthrough raised it as a mechanic that may already exist.
  The distinction the bullet blurs is the lesson: a comparison survives a
  RULE CHANGE because both sides move together, and it does NOT survive a
  rule we never knew about, because then both sides move together into a
  finding that means something other than what its copy says. Patch
  resilience is not a substitute for knowing the mechanic. See «Post-ship
  defect».]_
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
  `TpZeroCell { sampleSize; zeroShare; ratePer30P50 }` (long-game slots, the
  share of them that bought no TP, and the pool's per-30 median for copy
  context), `ItemBenchmark` with `tpZero: { core?; support? }`.
  _[was `ConsumableQuartiles` until the probe: a quartile table over a
  zero-heavy integer distribution stores bars that are all 0 — see the
  report.]_
- **Table (generated):** `packages/core/src/domain/itemBenchmarkTable.ts` —
  `ITEM_BENCHMARKS: ReadonlyMap<Bracket, ItemBenchmark>` keyed by
  `bracketPairKey`, header stamped with the build date and frame description,
  «GENERATED — do not edit» (the `duelBenchmarkTable.ts` shape).
  _[implemented as: the header stamps the FRAME (380 long-game matches,
  3,765 role-resolved slots), not a calendar date — the duel table's
  convention, and what keeps two same-corpus runs byte-identical; the frame
  counts say more than a date would.]_
- **Generator:** `apps/api/src/scripts/itemBenchmarks.ts` = `pnpm
item:benchmarks [-- --write]`. Deterministic; groups by the **match's own
  bracket, never the cohort label** (the SPEC-0040 rule); prints per-pair
  counts and every omitted cell with WHICH reason (thin, or zero-buying too
  common); without `--write` it diffs computed vs shipped and prints the
  drift.
- **Sample floor and the commonness cap:** `ITEM_MIN_SAMPLE = 100` and
  `TP_ZERO_COMMONNESS_CAP = 0.25` (named exports beside the finder's
  constants, each with the measured rates in its comment). A role×pair cell
  failing either is **ABSENT, never zeros** — thin means "cannot answer";
  too-common means "the absence is the pool's norm and saying it teaches
  nothing".
- **The viability arithmetic** (estimates; probe factor 2 replaces them with
  measured cells): 426 matches → 4,260 player-slots; ~89.5% resolve a coarse
  role (SPEC-0040's fill measurement) → cores ≈ 623/574/569/521 and supports ≈
  415/383/379/347 per pair. All eight cells clear 100, worst 347; the p10 tail
  rests on 35–62 samples — thicker than the duel table's accepted p05.
  Zero-buyers of the role are IN the denominator (a support who bought no TP
  is the distribution's left edge, not missing data). _[measured 2026-08-09:
  role resolves on 98.0% of slots, the cells came out 371–678 — all eight
  above the floor; the probe report above is the record.]_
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
   _[implemented as: `loadParsedReplay` no longer assembles streams itself —
   it delegates to the shared `readParsedReplay` of item 7, which carries the
   spread-if-present rule for both `heroDeaths` and `itemPurchases`.]_
7. **The harness, both places:** `reportCandidates.ts` builds its own
   `parsedReplay` — the stream is added there too, AND the existing divergence
   is fixed in this wave: today the harness drops every stream when
   `creepDeaths` is undefined, where `reportService` keeps them. Both readers
   follow identical absence rules, pinned by test.
   _[implemented as: STRUCTURALLY — both consumers now call one shared
   `readParsedReplay` in `readDerivedPlayback.ts` (any one stream present ⇒ a
   `ParsedReplay`; `creepDeaths` degrades to `[]`; `heroDeaths`/`itemPurchases`
   stay absent when never written; all three absent ⇒ `undefined`), so the
   rules cannot diverge again; its contract suite is the pin.]_
8. Route test `apps/api/src/routes/reportItemDiscipline.test.ts` (the
   `reportLaneDuel.test.ts` model): a memory replay reader carries a purchase
   stream through `buildApp`, POST `/api/reports`, and the test fails if any
   layer drops the stream.
9. Generator + table + `pnpm item:benchmarks` + the RUNBOOK regeneration line.
10. Rider fix (recorded in BACKLOG since 2026-08-09): `itemDecisionProbe.ts`
    doc comment and stdout still claim no verified id→name table exists in the
    repo; both now cite `data/mechanics-snapshot.json`, verified 6/6.

## Acceptance criteria (testable)

- [x] Given a derived row carrying `itemPurchases` and a player of a resolved
      role in an admitted cell, whose game ran ≥ 30:00 and whose deduped TP
      count is exactly 0, when the report is composed, then exactly one
      `items.tp-discipline` insight fires: `kind: "observation"`,
      `severity: "minor"`, no `lesson`, no `focus`; evidence carries the zero,
      the game length, the pool label, the cell's zero share and its sample
      size — `tpDiscipline.test.ts` + the route test, which asserts against
      the LIVE table cell so regenerations move the assertions with them.
- [x] Given the same player with ≥1 deduped TP purchase, or a game under
      30:00, or a cell absent from the table (thin or too common), when the
      report is composed, then nothing is emitted — finder tests, incl. the
      pre-horn-only edge where «жодного» would be false.
- [x] Given a bracket pair absent from `ITEM_BENCHMARKS`, when the detector
      runs, then nothing is emitted — pinned by the «no admitted cell» finder
      test proving no fallback constant exists on this path.
- [x] Given a row banked before SPEC-0042 (no `itemPurchases` key), when the
      report is composed, then it is byte-identical to today's, at 0 vendor
      calls, with no throw — the eval harness's structured-equality gate over
      all 13 frozen cases stayed green, and none of them carries the stream.
- [x] Given a row whose creep stream was withheld but which carries purchases,
      when both `composeReport` and `pnpm report:candidates` run, then the
      finding fires in BOTH — structurally, via the shared `readParsedReplay`
      (§D.7), whose contract suite pins the purchases-only-row case the old
      harness rule dropped.
- [x] The route test POSTs to `/api/reports` against a memory replay reader
      and fails if `loadParsedReplay` (or any layer above it) drops the
      stream — mutation-verified this wave: with the `itemPurchases` spread
      removed the test goes red, restored it is green.
- [x] Every emitted string passes `OBSERVATION_ADVICE_BLACKLIST` in en and uk
      and contains neither "percentile" nor any "at your rank" phrasing —
      swept in both locales, plus «використ»/" used " as the purchase-only
      framing guard.
- [x] `pnpm item:benchmarks` run twice produces byte-identical output (the
      no-`--write` drift mode reports «IN SYNC» against the shipped file);
      omitted cells are printed with WHICH reason; every shipped cell carries
      `sampleSize`.
- [x] `pnpm probe:item-discipline` reproduces the fire rate this spec states
      (the capped-pool line: 3 of 8 cells, 19.5% of 1,376), and the spec
      quotes the chosen and rejected bars with both rates.
- [x] The probe's factor-3 abort criterion is evaluated and its verdict stated
      in the probe report before any detector code lands (|r(deaths)| = 0.354,
      below the 0.5 bar — and the sign is opposite the registered risk).
- [x] `pnpm report:candidates` is re-run and the coaching-rate delta stated —
      **0, thrice over, and the ceiling was stated first**: an observation
      never counts; the founder's cohort carries the stream on at most one
      row; and his own pool is an omitted cell. Measured: coaching-rate
      383/1615 (23.7%) unchanged, `tp-zero: 0 — 0.0% of the 158 reports with
a parsed replay`.
- [x] `pnpm lint && pnpm test && pnpm eval` green (eval: 13/13 hard checks,
      deterministic gate PASS; the judge signal dipped >0.3 on one case —
      signal, not gate, per the eval harness's own policy).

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

## Probe report — Boots of Travel (run 2026-08-10, `pnpm probe:travel-boots`, 0 vendor calls)

**Verdict, first: the finding is WITHDRAWN** (founder, same day). The
measurement below is what withdrew it, and the rule it was judged against was
fixed before the number existed — a large share withdraws rather than filters,
because «zero scrolls» then does not mean a deficit at all.

The populations are imported from the shipped code, not re-derived: the probe
calls `dedupedTpCount`, `coarseRoleOf` and `ITEM_BENCHMARKS`, so «what the
probe measured» and «what the product printed» cannot drift.

**Keys verified against Valve's datafeed, patch 7.41d:** all four present (`item_travel_boots`, `item_travel_boots_2` and both recipes).

**Frame:** 380 long-game matches carry the purchase stream (47 shorter than 30:00 and 557 without the stream were excluded before any slot was built; 0 rows failed to map). 3765 role- and bracket-resolved slots; 35 slots excluded for an unresolved role or bracket, never defaulted. 0 roster misalignments skipped the inventory read only.

### The population the detector actually fires in (admitted cells only)

Slots 1376 · TP-zero 267 (19.4%) · other 1109

| Signal              | TP-zero slots | Other slots | The gap |
| ------------------- | ------------- | ----------- | ------- |
| Assembled in stream | 80 (30.0%)    | 86 (7.8%)   | 22.2 pp |
| Recipe in stream    | 80 (30.0%)    | 87 (7.8%)   | 22.1 pp |
| In final inventory  | 80 (30.0%)    | 85 (7.7%)   | 22.3 pp |
| ANY of the three    | 80 (30.0%)    | 87 (7.8%)   | 22.1 pp |

### Pooled — every long-game slot, admitted cell or not

Slots 3765 · TP-zero 1017 (27.0%) · other 2748

| Signal              | TP-zero slots | Other slots | The gap |
| ------------------- | ------------- | ----------- | ------- |
| Assembled in stream | 154 (15.1%)   | 207 (7.5%)  | 7.6 pp  |
| Recipe in stream    | 154 (15.1%)   | 209 (7.6%)  | 7.5 pp  |
| In final inventory  | 154 (15.1%)   | 204 (7.4%)  | 7.7 pp  |
| ANY of the three    | 154 (15.1%)   | 209 (7.6%)  | 7.5 pp  |

### Per admitted cell — each with its OWN control

The pooled control above mixes roles, and supports never buy travel boots at all, so it understates the rate a core should be compared against. Within one cell the role is held fixed and the gap is the honest one.

| Cell                    | TP-zero | with boots | other slots | with boots | gap     |
| ----------------------- | ------- | ---------- | ----------- | ---------- | ------- |
| Legend+Ancient core     | 118     | 41 (34.7%) | 488         | 41 (8.4%)  | 26.3 pp |
| Divine+Immortal core    | 76      | 39 (51.3%) | 386         | 40 (10.4%) | 41.0 pp |
| Divine+Immortal support | 73      | 0 (0.0%)   | 235         | 6 (2.6%)   | -2.6 pp |

### When the boots arrive — the window they cannot explain

80 TP-zero slots have a timed purchase. Median first travel-boots clock **13.4 min**, median share of the game elapsed before it **33.2%**.

Read this as the limit of the excuse: before that moment the player had no charge-free teleport, so the boots explain the tail of the game and not its head. A finding that survives here would have to be about the head — which is NOT what the shipped copy says.

### Stream ↔ inventory agreement (SPEC-0043 blocker 1, for this item)

358 slots end the game with travel boots in a slot. Of those, 358 (100.0%) have the ASSEMBLED entry in our stream and 358 (100.0%) have the recipe. A low assembled share would mean the stream cannot see finished items for this build path — which is the unmeasured semantics SPEC-0043 named, answered here for one item.

### Limits this probe states about itself

- **Ownership is not the only exemption.** A player who never bought a scroll may also have died a lot (if the game grants one on respawn — unconfirmed, and in the demo-lobby queue), so a small travel-boots share does NOT clear the finding.
- **The inventory side is blind to selling and to timing**; the stream side is blind to a build path whose assembled entry is never logged. Neither is quoted alone above, which is why all three signals are printed.
- **Nothing here decides the verdict.** The rule was fixed before the number existed (BACKLOG, 2026-08-10): a large share withdraws the finding rather than filtering it, because «zero scrolls» would then not mean a deficit at all.

## Probe report — item USES exist, and they finish the case (2026-08-10)

Run after the withdrawal, on the founder's instruction to check
`DOTA_COMBATLOG_ITEM`. `--dump-combatlog` over the **16 replays already on
disk**: 0 vendor calls, 0 transfer, no `PARSER_VERSION` bump and no re-parse —
the dump is diagnostic and the production path is untouched.

**§A.4 rung 2 rests on a sentence that is false.** It refuses "died without a
TP" permanently because "the stream logs components (double-count) and **no
consumption events**". The combat log carries ~700 `DOTA_COMBATLOG_ITEM`
entries per match. The claim was about our collector, not about the data.

The fields, read off the dump rather than assumed: the item is
`inflictor_name` **as a name** — no decode table, unlike a purchase — and the
user is `attacker_name`, the OPPOSITE field from a purchase entry, where the
buyer is `target_name`.

**The measurement, per hero per match, scrolls bought against scrolls used:**

- 137 of 160 hero-slots own no Boots of Travel (the confound already measured).
- **56 of those 137 (40.9%) bought ZERO scrolls — and all 56 used at least
  one.** Median 7 uses, max 17, **411 teleports on zero purchases**.
- Surplus (`used − bought`): median 6 across no-boots slots, **129 of 137 at 2
  or more**. A surplus of 1 is the starting scroll (four slots sit exactly
  there); 2 or more needs a repeating grant.

**This retires the finding for a second, larger reason than travel boots.** The
boots made the premise wrong for a third of two cells; this makes the premise
wrong in general — a purchase COUNT does not measure TP availability for
anybody, in any cell, at any bracket. The support cell the boots left clean is
not clean here: supports carry the largest surpluses, because they die most.

**The cost, had it shipped further:** in match 8916184747 Pudge bought zero
scrolls and teleported **17 times**. The copy — «жодного купленого телепорту» —
would have been literally true and would have destroyed the report's
credibility in one line. That is the §A(c) risk the founder named at the
SPEC-0042 walkthrough, arriving exactly where he said it would.

**What it does NOT settle, stated because the surplus is tempting to
over-read:** the grant RULE. A surplus is a lower bound on grants, not a
description of them (on death? on respawn? only when holding none? does the
free scroll occupy a dedicated slot?). So inventory-at-time-t is
`bought + granted − used`, and the middle term is still unobserved. Rung 2 is
therefore **not** re-opened as reachable — it moves from "refused on a false
premise" to "blocked on one measurable unknown", and the demo-lobby question
survives with a new purpose: the exact rule, not the existence.

### The alternative explanation, tested and refuted (2026-08-10)

The surplus above has two possible causes and the first write-up named only
one. **A:** the game grants scrolls. **B:** our purchase stream under-logs
them — which would be far worse, because it would taint every item measurement
rather than one finding.

**Valve's patch notes do not settle it, and that is a result.** 7.07 gives a
STARTING scroll only («Heroes now start with a TP Scroll»), and 7.20 says
explicitly «Added a new dedicated inventory slot to hold Town Portal Scrolls.
**You still must purchase Town Portal Scrolls from shops as usual.**» So as of
7.20 there was no grant, while the corpus (patch ~7.41) shows one — the
mechanic arrived in a patch whose notes this search did not surface. ADR-0015
rule 5's preferred source came back inconclusive, which is why B had to be
tested directly rather than argued away.

**`pnpm probe:tp-source`, 0 vendor calls — B is refuted.** 347 matches carry
both our parsed stream and the vendor's `stats.itemPurchases`; over 3,470
hero-slots the TP counts are **identical on 97.3%**, and our totals are
**101.3% of the vendor's** — we see marginally MORE, not fewer. Only 6 slots of
3,470 fall short, with no pattern.

The probe compares COUNTS across sources, which §D bans for a FINDING; it is
legal here for the reason it states in its own header — this is a diagnostic
about our completeness, never a number shown to anyone, the same shape §F used
when it treated STRATZ as ground truth for the decode.

**So A stands, now with its alternative closed:** scrolls arrive unbought,
repeatedly, and our stream is not the reason. The founder's claim is confirmed;
what the patch notes still owe is the RULE, which is what the lobby question
was reframed to ask.
