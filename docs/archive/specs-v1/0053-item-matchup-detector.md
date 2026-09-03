> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The first item coaching source — matchup-backed itemization, probe-first

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»).
  **§A MEASURED 2026-08-12 and §C STOPPED on its evidence** — all three
  candidate triggers clear the spec's own floor and fail the control, so no
  detector is specced from this run and §B was not written (see the §A probe
  report). The measurement is the deliverable.
  **CLOSED 2026-08-12 by founder decision, in-chat** («закривай форму
  „композиція → покупка“, активи лишай»): the composition→purchase FORM is
  closed — not item coaching in general — and the run's two assets stay where
  they are, inside `pnpm probe:item-matchup`, recomputed from the corpus on
  demand rather than frozen into a generated table nothing reads.
- **Owner:** founder
- **Related:** Phase A backlog line (item-timing/discipline detector), founder
  queue ③ 2026-08-09 (item matchup cards are THE recorded route to coaching;
  starting items stay BLOCKED), ADR-0017 (own-corpus benchmarks), SPEC-0042 /
  SPEC-0044 (the two streams), SPEC-0045 §C probe (the cooldown control),
  QUIZZES 2026-08-11 A1 (possession vs uses), `docs/VENDOR-INVENTORY.md`
  Part 5 rows 2, 4, 16–18. Meta timing: 7.41 removed facets — itemization is
  the patch's differentiator (STRATEGY-2026H2 §3).

## Problem / why

The mechanism-rate is the gate the parked deploy waits on, and its
numerator only accepts lesson sources that are NOT bare bracket comparisons.
The recorded route is item matchup cards: «why item X against composition Y»
is matchup KNOWLEDGE — a mechanism — while «your timing vs bracket» alone is
the §3 trap (a comparison restated as an imperative). This spec builds the
first item coaching source as cards + a detector that fires only where a
card's trigger condition is unambiguous, with timing evidence from our OWN
benchmarks.

**Phase C relevance, stated honestly:** the trigger asks for a NEW item
source; this spec is that candidate. It emits `items.*` ids, so it cannot
move §1 (`laning.deaths`) — the gate-mismatch trap recorded 2026-08-11 —
and nobody may quote it as moving §1.

## Scope

- **In scope:** three pre-registered probes (§A), the card shape + TWO
  founder-reviewed cards (§B), one detector (§C), and the honest wiring into
  the report (`kind: "coaching"`, `lesson.source: "matchup-knowledge"`).
- **Out of scope:** starting items (BLOCKED until the 7/10 strategy-window
  hole is explained — standing founder decision); any use of STRATZ
  `itemStartingPurchase`/`itemFullPurchase` (ADR-0017 chose own-corpus;
  VENDOR-INVENTORY row 12 is a recorded coincidence, not permission); any
  «you should have pressed it» counterfactual (killed by the §C probe).

## Behaviour (the contract)

### §A Probes first — each may STOP the spec, 0 vendor calls

1. **The Treads-toggle probe (from A1).** Does toggling Power Treads emit
   `DOTA_COMBATLOG_ITEM`? Method: over banked matches, count ITEM entries
   for `item_power_treads` per owner and per match; toggles happen tens of
   times a game — a per-match count in the tens says toggles ARE in the
   stream (and «use count» inflates for toggle items), near-zero says they
   are not. The answer calibrates every use-based clause below.
2. **Empirical activatability (A1's consequence, without decoding bits).**
   Per item key: activation rate over ALL banked matches (owners with ≥1 ITEM
   entry / owners). Items nobody ever activates form the measured
   passive set — «zero uses» is NORMAL there and no detector clause may read
   absence of uses as absence of the item. (`behavior` bit decode stays a
   cross-check candidate — Part 5 row 18 — not a dependency.)
3. **Trigger fire-rate probe.** For each candidate card (§B): on how many
   covered corpus matches is the trigger state unambiguous AND the gap
   present? A trigger below ~3 matches per 100 covered is a card, not a
   detector — it ships as content only, and the detector clause for it is
   dropped (conservative-trigger rule; smallness alone never disqualifies,
   unmeasurable does).

### §B Cards

Card shape follows SPEC-0005 §2 (one object + green content test +
`sourceNote` naming the patch, 7.41e). **Both cards go to the Founder queue
for review before the detector may cite them** — batch-2 measured that
agent-authored cards ship birth defects, so founder review is the gate, not a
courtesy. Candidate pair (final wording at review):

1. **BKB vs disable-heavy drafts** — enemy composition carries ≥3 hard
   disables/silences among cores' kits; the player's core bought no BKB (or
   after minute X, X from our own bracket benchmarks). The mechanism is the
   matchup fact (what pierces, what it stops — datafeed-verifiable via
   SPEC-0047 facts), NOT a death counterfactual: the §C probe killed «you
   died with it unused», and this card teaches the PURCHASE decision.
2. **The second card is picked at review** from the trigger probe's table —
   the founder chooses from measured fire-rates, not from a guess.

### §C The detector

- Reads: enemy draft (cached match data), the player's `itemPurchases`
  stream (SPEC-0042), the reviewed card table, and item timing distributions
  from our own corpus (the `itemBenchmarks.ts` infra, per bracket-pair —
  ADR-0017; a pair below the sample minimum is ABSENT and the detector is
  silent there).
- Fires only when: the card's composition trigger is unambiguous AND the
  purchase gap/lateness is present AND coverage exists (parse-covered match).
  Missing data ⇒ silence + data-coverage note; never a fabricated number.
- Emits `kind: "coaching"`, `lesson.source: "matchup-knowledge"`, evidence
  with timestamps and the card's numbers; i18n en+uk in the same commit (one
  owner for `i18n/detectors.ts` — the standing wave invariant).
- **The cooldown-control rule applies to any future «unused» clause**: this
  detector has none by design; the rule is restated here because the spec is
  the reusable place (SPEC-0045 §C: the control removed two thirds of the
  first population it met).

## Acceptance criteria (testable)

- [x] §A probe report appended to this spec (all three tables, with
      denominators) BEFORE any detector code lands; each STOP honoured.
      _[2026-08-12: appended below. The STOP written into §A.3 is a FLOOR and
      all three triggers cleared it; they were stopped instead by the control
      `analysis-quality.md` requires — every lift negative, under three
      independent controls. The stricter reading is the one honoured.]_
- [ ] Both cards founder-reviewed (Founder queue protocol recorded) before
      the detector references them.
      _[NOT DONE and deliberately not started: the cards' only route into a
      report was the §C detector, which §A.3 stopped. Card question queued
      with the numbers instead of written blind.]_
- [ ] Detector fixture tests: fire / no-fire / missing-data (stream absent ⇒
      silence + coverage note), and a toggle-item fixture asserting the §A.1
      calibration is respected.
      _[Not reached — no detector was specced from this evidence.]_
- [ ] `pnpm report:candidates` re-run; coaching-rate AND mechanism-rate
      deltas stated with denominators (covered vs corpus, the honest pair).
      The Done entry quotes both.
      _[Nothing under `packages/core/src/analysis` was touched, so the delta
      is ZERO by construction rather than by measurement — the same reasoning
      SPEC-0049 recorded.]_
- [ ] `pnpm eval` green (narrative gates unaffected or improved).
      _[Not reached — no prompt, detector or report path changed.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green.

## Fair-play check

Green. Post-match itemization coaching over finished matches; draft
education is explicitly Green («Draft _education_ tools used pre-queue or
post-match»). Nothing reaches a live surface.

## Data & dependencies

Depends on SPEC-0047 (display names + item facts for card text and evidence)
and SPEC-0052 (coverage + rebuilt item benchmarks). Streams: `itemPurchases`,
`itemUses` (`replayDerived.ts:167/196`); benchmarks:
`itemBenchmarkTable.ts`; detector registry `analysis/detectors.ts` +
`i18n/detectors.ts` (single-owner invariant).

## Non-goals / future

- Starting items (blocked, named above). TP rung 2 («died without a TP») —
  still blocked on the grant rule (M3 lobby question).
- Card scaling beyond two — content track, on founder's order only.

## §A probe report — the composition trigger does not select anybody (2026-08-12)

`pnpm probe:item-matchup`, **0 vendor calls**, over the 625 banked rows that
carry the purchase stream (of which 192 also carry uses and modifiers).
Snapshot patch **7.41e**. No detector, insight id or i18n key was added and
nothing under `packages/core/src/analysis` was touched, so the coaching-rate
delta is **ZERO by construction**.

**The headline, stated before the tables that produce it: §A.1 and §A.2 came
back with usable answers, and §A.3 killed all three candidate triggers.** The
STOP the spec wrote down is a FLOOR (below ~3 per 100 covered ⇒ card only) and
all three clear it — 33.3, 13.1 and 53.9 per 100. They die on the control the
spec did not ask for and `analysis-quality.md` requires anyway: where the
composition holds, the purchase gap is **no likelier** than where it does not.

| population                            | matches |
| ------------------------------------- | ------: |
| purchase stream (`itemPurchases`)     |     625 |
| use stream (`itemUses`)               |     192 |
| BOTH — the §A.1/§A.2 denominator      |     192 |
| modifier stream — the §A.3 classifier |     192 |
| skipped (uncached / unreadable)       |   0 / 0 |

**The denominator is not «parse-covered».** `derivedIsComplete` means positions
plus the creep log; both item streams are forward-only and never backfilled, so
the 1,154 parsed matches SPEC-0052's wave counted on 2026-08-12 — a different
script on a different day, cited rather than recomputed here — yield only 625
with purchases and 192 with uses. Any later coverage claim must name the
stream, not the parse.

### §A.1 — toggling Power Treads DOES emit `DOTA_COMBATLOG_ITEM`

One row per owner-match (a hero that bought the key in a match carrying both
streams).

| item                  | owner-matches | zero uses   | p50 | p90 |     max | total uses |
| --------------------- | ------------: | ----------- | --: | --: | ------: | ---------: |
| `item_power_treads`   |           596 | 195 (32.7%) |   4 |  81 | **420** |     15,104 |
| `item_black_king_bar` |           464 | 27 (5.8%)   |   3 |   7 |      14 |      1,673 |
| `item_tpscroll`       |         1,351 | 0 (0.0%)    |   9 |  13 |      33 |     12,071 |

**A p90 of 81 and a maximum of 420 entries for ONE hero in ONE match is not
item usage, it is attribute toggling** — the controls bound what real
activation looks like: an activated item tops out at 14, a consumable at 33.
So the stream carries events that are not «use» in the sense a detector means,
exactly as the founder predicted unprompted in A1, and **no clause anywhere may
read a use COUNT for a toggle item as activation**. The distribution is also
bimodal — 32.7% of treads owners emit none at all — so the count does not even
measure «does this player toggle».

**Verified element-wise, and the probe prints the evidence rather than asking
for trust.** The heaviest row in full: match **8941414513**, hero **93**, 420
entries across **283 distinct instants**, spanning 7.2–55.2 min, gaps between
consecutive entries min 0 s / median 2 s / max 317 s, first clocks
`431, 434, 434, 440, 444, 444, 444, 445, 445, 458, 498, 498`. Same-second pairs
and a two-second median is the tread-dance — toggle out, cast, toggle back —
and it cannot be read as 420 item usages. _[This block was hand-queried in the
first pass and is now printed by the script itself: a number that decided a
product question and could not be re-derived from anything committed was the
review's finding, and making the tool print it is the fix.]_

The modifier stream is silent here: **0** entries carry `modifierAbility =
item_power_treads`. The toggle is visible only in the combat log, which is why
the corroboration is worth stating rather than assuming.

### §A.2 — the measured passive set, and a cross-check the decode will need

Owner = a (match, hero) pair that bought the key at least once; activated =
that pair has ≥1 `ITEM` entry for it. 219 of 271 bought keys clear the 30-owner
reporting floor; **156 of those 219 sit at exactly 0.0%** — that is the
measured passive set, and «zero uses» is NORMAL there.

What the passive set turns out to be, read off Valve's raw `behavior` field
without decoding a single bit:

| `behavior` of a 0.0% row | items | what they are                                                         |
| ------------------------ | ----: | --------------------------------------------------------------------- |
| `2`                      |    93 | components and passives (`item_boots`, `item_wind_lace`, `item_kaya`) |
| `0`                      |    61 | recipes                                                               |
| `35184372088834`         |     2 | `item_orb_of_venom`, `item_mage_slayer`                               |

**Every zero-activation row carries one of three behavior values, and exactly
one row contradicts the converse**: `item_ultimate_scepter` is `behavior = 2`
with 2 activations in 644 owners (0.3%). That is a cross-check the future bit
decode (VENDOR-INVENTORY row 18) can be held against — 155 agreements and one
0.3% exception — and it stays a cross-check: nothing here decodes anything, and
the activation rate is the fact this spec measured.

### §A.3 — the classifier, built from our own replays

Founder decision, 2026-08-12: the trigger's knowledge comes from the modifier
stream's own typed flags, never a hand-written hero list and never a
`behavior`-bit decode. An ability earns a kind from the wire (`stunDuration`,
`rootModifier`, `motionControllerModifier`, `silenceModifier`,
`invisibilityModifier`) and a hero from `sourceHeroId`. The only name
comparison in the run is an exact key lookup against the committed datafeed,
which is what keeps items out of a table describing hero kits.

| step                                       |   entries |
| ------------------------------------------ | --------: |
| `add` entries seen                         | 2,129,679 |
| carrying one of the five flags             |   160,957 |
| dropped — no `modifierAbility`             |     1,811 |
| dropped — the key is an ITEM in the feed   |    20,233 |
| dropped — the key is in neither feed table |     4,944 |
| dropped — no `sourceHeroId`                |        34 |
| **abilities classified**                   |   **209** |

**The attribution checks itself against a second, independent source**, and the
probe prints the result: a hero ability's Valve name carries the hero's own key
as a prefix, while the hero id came from `sourceHeroId` on the wire. **204 of
207 agree (98.6%)**, and all three disagreements are named rather than
buried:

- `sandking_sand_storm` and `sandking_burrowstrike` → hero 16, whose key is
  `sand_king`. A naming difference in Valve's own data, not a mis-attribution.
- `marci_unleash` → hero 86, **Rubick** — a real steal that outnumbered Marci's
  own casts of it in this corpus. That is the modal rule failing exactly where
  it was predicted to, on a rarely-seen ability, and it is the honest cost of
  the rule.

A drifting attribution would have corrupted every trigger rate below while
still printing a plausible table, so this is the check that mattered most.

**112 heroes** carry at least one classified ability (hard disable 105, silence
34, invisibility 15); 15 distinct enemy heroes in the corpus were never seen
and therefore count for nothing. 94 abilities were cast by more than one hero —
Rubick is real — and the modal hero holds at least **76.5%** of the entries in
the worst case, which is what makes «attribute to the modal caster» safe. An
unclassified hero can only make a trigger fire LESS, so every rate below is a
lower bound.

The BKB timing distribution this produced, from our own corpus (ADR-0017), is
a real asset and admits four cells:

| bracket pair    | role    | slots | buyers | buy share |      p50 |      p75 |
| --------------- | ------- | ----: | -----: | --------: | -------: | -------: |
| Herald+Guardian | core    |   921 |    292 |     31.7% | 33.3 min | 38.9 min |
| Crusader+Archon | core    | 1,015 |    369 |     36.4% | 31.4 min | 36.3 min |
| Legend+Ancient  | core    |   948 |    367 |     38.7% | 30.6 min | 35.1 min |
| Divine+Immortal | core    |   805 |    313 |     38.9% | 28.4 min | 33.5 min |
| every pair      | support |     — |  28–51 |  4.1–8.3% | _absent_ | _absent_ |

Higher brackets buy it earlier and more often, monotonically across all four
pairs. Every support cell is ABSENT — below `ITEM_MIN_SAMPLE` = 100 buyers —
and absent means silent, never «fine».

### The three triggers, and the control that kills them

The unit is a SLOT — one (match, viewer) pair, which is what one report is
written about. **6,250 slots** sit on the purchase stream.

| trigger                                                  | eligible | fires |   gap | per 100 covered | vs the spec's floor |
| -------------------------------------------------------- | -------: | ----: | ----: | --------------: | ------------------- |
| ① BKB — core viewer, enemy cores' disabling abilities ≥3 |    3,689 | 3,308 | 2,082 |        **33.3** | passes              |
| ② Detection — ≥1 invisibility hero in the enemy draft    |    6,250 | 2,620 |   818 |        **13.1** | passes              |
| ③ Dispel — enemy cores carry ≥1 silence or root          |    6,250 | 4,575 | 3,367 |        **53.9** | passes              |

And the same gap where the composition does **not** hold:

| trigger     | gap where it HOLDS | gap where it does NOT |        lift |
| ----------- | -----------------: | --------------------: | ----------: |
| ① BKB       |              62.9% |                 69.8% | **−6.9 pp** |
| ② Detection |              31.2% |                 37.5% | **−6.2 pp** |
| ③ Dispel    |              73.6% |                 74.9% | **−1.3 pp** |

**Every lift is negative.** Three independent controls were run and none of
them rescues a single trigger:

1. **The bar swept**, so «the bar is wrong» is a measurement rather than an
   excuse. ① at bars 3/4/5/6/8/10/12: −6.9, −5.9, −5.0, −4.2, −14.9, −22.1,
   −30.3 pp. ② at 1/2/3: −6.2, −7.9, −10.5 pp. ③ at 1/2/3/4: −1.3, −0.4,
   +0.3, −4.4 pp — the one positive row covers 9.6% of slots and moves the
   rate by a third of a point. **No bar, anywhere, separates.**
2. **Duration matched.** An unbought expensive item is partly a statement about
   how long the game ran (①'s gap is 89.8% under 30:00 against 60.1% over it),
   so every lift was recomputed on long games alone: −8.0, −6.6, −0.3 pp. The
   negative sign is not a duration artefact.
3. **Hero matched**, the only form in which «did the draft change THIS player's
   decision» has an answer. ① at bar 5: 30 heroes with ≥20 slots on both sides,
   sample-weighted lift **−5.6 pp**, positive on 10. ② at bar 1: 56 heroes,
   **−5.5 pp**, positive on 13. ③ at bar 2: 47 heroes, **−1.2 pp**, positive on
   23 — a coin flip. (① at the spec's own bar 3 admits **zero** heroes: the bar
   is met by 89.7% of drafts, so no hero has a control side. A trigger that is
   nearly a constant cannot select anybody, and that is the finding, not a gap
   in the method.)

_A defect found by the review and fixed before these numbers were read:
`disableWeightOf` summed two `Set` sizes where an ability carrying both a hard
disable and a silence belongs to both, so a weight the bar is compared against
was inflated. Unioned before counting; the whole run above is post-fix, and the
conclusion did not move — ① went 34.3 → 33.3 per 100 and its lift −7.0 →
−6.9 pp._

The ambiguity ledger, every line a reason the rates are lower bounds: 105 slots
whose own coarse role did not resolve, 525 enemy slots likewise, 15 enemy
heroes with no classified ability, 0 matches without a bracket, 0 pre-horn BKB
purchases.

### What this changes

1. **No detector is specced from this evidence, and §C does not proceed.** The
   floor passed and the purpose failed: a trigger that fires on a third to a
   half of all slots while making the gap no likelier is «technically correct
   but banal», which `analysis-quality.md` opens by calling a defect. This is
   the SPEC-0045 §C shape again — «a base rate of 69.7% is not a finding, it is
   the game» — arrived at from the other direction.
2. **The claim that survives is narrow, and it is worth stating exactly.** What
   is established is that the composition trigger does **not select** the
   population a lesson would be for. What is NOT established is why: «players
   already answer the draft» is one reading, bracket mix and selection are
   others, and this run matched hero and duration but not bracket. Nobody may
   quote the negative sign as a behavioural fact.
3. **Two assets outlive the negative result**, and both are new to the repo:
   the ability→effect→hero classifier (209 abilities, 112 heroes, built with no
   hand list and no decode) and the BKB timing table (4 admitted cells, ordered
   by bracket). Neither has a consumer today, and by the founder's decision
   neither was frozen into a generated file: both live inside
   `pnpm probe:item-matchup` and are recomputed from the corpus on demand. A
   generated table with no reader would be dead code wearing an asset's
   clothes, and it would also go stale silently — recomputing is the honest
   form of «keep».
4. **§B is not written.** The two cards were to be reviewed «before the
   detector may cite them», and their only route into a report was the detector
   this report stops. Writing them now would be content with nowhere to attach.
   _[founder decision, 2026-08-12: the form is closed, so the cards are not
   written later either — a new item direction would need its own trigger and
   its own control before any card text is worth writing.]_

### What this report does NOT do

It does not say item coaching is dead — it says the **composition→purchase**
shape of it is, on three candidates and every bar we could measure. It does not
touch the `items.tp-discipline` withdrawal, which stands on its own evidence.
And it does not retire the classifier or the timing table: they cost nothing to
keep and any later item direction starts from them rather than from a list
somebody wrote from memory.
