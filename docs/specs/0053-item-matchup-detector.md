# Spec: The first item coaching source — matchup-backed itemization, probe-first

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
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

- [ ] §A probe report appended to this spec (all three tables, with
      denominators) BEFORE any detector code lands; each STOP honoured.
- [ ] Both cards founder-reviewed (Founder queue protocol recorded) before
      the detector references them.
- [ ] Detector fixture tests: fire / no-fire / missing-data (stream absent ⇒
      silence + coverage note), and a toggle-item fixture asserting the §A.1
      calibration is respected.
- [ ] `pnpm report:candidates` re-run; coaching-rate AND mechanism-rate
      deltas stated with denominators (covered vs corpus, the honest pair).
      The Done entry quotes both.
- [ ] `pnpm eval` green (narrative gates unaffected or improved).
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.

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
