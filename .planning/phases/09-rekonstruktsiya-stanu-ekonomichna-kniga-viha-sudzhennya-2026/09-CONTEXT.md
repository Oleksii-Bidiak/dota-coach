# Phase 9: Реконструкція стану + економічна книга - Context

**Gathered:** 2026-09-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Two things, both facts:

1. **A per-second state function over the ten players** — position, resources,
   cooldown state, items, level, alive — as a pure function in `packages/core`
   over streams that are ALREADY banked.
2. **The gold ledger read off the wire and decomposed by source**, so the
   product can say where each player's gold in a window actually came from.

**Deliberately NOT here:** the economy planner — reachable gold, exposure
modelling, "a better route at equal risk". That is **Phase 9.1**, split out by
founder ruling on 2026-09-11 and still committed. See the roadmap entry for the
split's reasoning; do not re-litigate it here and do not smuggle a
counterfactual into this phase's finders.

</domain>

<decisions>
## Implementation Decisions

### The shape of the phase

- **D-01: Phase 9 splits into 9 (facts) and 9.1 (the planner).** Founder
  ruling, 2026-09-11, on the explicit question. The two halves were under two
  different rules — extraction+computation vs a tier-4 counterfactual — and
  both stay committed. Recorded in `.planning/ROADMAP.md`, which is the one
  home for numbered phases. — **Reversibility:** costly — undoing it re-opens a
  founder ruling and re-points Phase 1.6's Order note and dependency line,
  which were both edited in the same commit.

- **D-02: This phase is NAMED by the gold sentence, and verified by it.**
  Roadmap rule 1 says a phase is named by what the product can SAY, and "read
  stream X" is not such a sentence. The substrate stays criterion 1; the
  sentence that makes this a legal phase is criterion 3 — «між 12:00 і 18:00
  Doom узяв X золота: з лісу A, з лінії B, за вбивства C; Drow за те саме
  вікно — Y». Founder chose BOTH halves rather than either alone.

### What gets read, and from which matches

- **D-03: One parser pass banks the gold ledger AND the planner's inputs.**
  The ledger (~36 keys per player off `m_vecDataTeam`) plus the hero properties
  9.1 will need: `m_iMoveSpeed`, `m_flBaseAttackTime`, `m_iDamageMin/Max`,
  `m_iBaseDamageMin/Max`, `m_iDamageBonus`, `m_flRespawnTime`,
  `m_bCanRespawn`, `m_iDayTimeVisionRange`, `m_iNightTimeVisionRange`,
  `m_flHealthRegen`, `m_flManaRegen`, `m_iGoldBountyMin/Max`, `m_iXPBounty`.
  **The reason is the clock, not the scope:** replays die in under 57 days
  (ADR-0013) and a skipped window is corpus lost permanently. 9.1 must not
  depend on whether a replay is still reachable when it is planned.
  — **Reversibility:** one-way — a key not banked while the replay lived cannot
  be banked later; the `.dem` is gone.

- **D-04: The measurement cuts the scope, not a guess.** The first plan is a
  MEASUREMENT — row size and parse time for the candidate key set on one match
  — and it is what says which keys do not fit. Agreed with the founder before
  this discussion; it is the move that paid off twice this week (the damage
  stream and the heal stream both had their form changed by measuring first).

- **D-05: It runs over every `.dem` already on disk, through the local re-parse door.** Zero vendor calls — the command is `pnpm replay:reparse-local`, the door Phase 1.4 opened.

  **Open number:** how many `.dem` are on disk right now. This session could not count them (`data/` is
  outside its Bash permissions and Glob does not see the directory), and the
  founder did not state it. **Verify before planning:**
  `pnpm replay:inventory` or a direct listing of `data/replays`.

- **D-06: Cadence is DELTAS — value plus the tick it changed on.** Gold-by-source
  rises in steps; `m_iMoveSpeed` and the damage fields change on an item or a
  level. A per-second row for each set would add ~24 000 rows per match on top of
  what `positionSample` and `resourceSample` already carry, to restate a value
  that did not move. Any second is recoverable from deltas without loss, which is
  what D-09 formalises. — **Reversibility:** costly — a consumer written against
  per-second rows reads differently from one written against deltas.

  **PRECEDENT CORRECTED 2026-09-11, after research.** This decision originally
  cited `itemStateDelta`, and that citation was WRONG. `itemStateDelta` is
  emitted every second for every occupied slot from the same flush loop as
  `itemState` (`services/replay-parser/internal/parse/positions.go`, the
  `emitItemState` call sites) — "Delta" there names the STATIC/VOLATILE split
  against `itemStateDescriptor`, which the `ref` field joins, not a temporal
  delta. Verified in this session by reading the emit site and the contract:
  `itemStateDescriptor` is keyed `ref, heroId, kind, slot, className, level,
manaCost, cooldownLength, playerOwnerId` — a description, written once.

  The real precedent is **`goldLostStep`**, and it is a better one than the
  wrong citation was: `{slot, heroId, timeSeconds, clockSeconds, from, to}` —
  it fires WHEN THE VALUE CHANGES and carries both sides of the step. It is
  already produced off `m_vecDataTeam`, the very array criterion 2 extends,
  by `services/replay-parser/internal/parse/goldlost.go`. The decision is
  unchanged; the shape to copy is `goldLostStep`, not `itemStateDelta`.

### The pin that blocks the substrate

- **D-07: `resourceSampleHasNoConsumer.test.ts` is REWRITTEN into a condition plus a fallback, not deleted and not narrowed.** The test survives; what it
  asserts changes from «this field may not be read» to «the state says, per
  match and per second, whether it is available». This is what
  `.claude/rules/analysis-quality.md` has required since 2026-09-03: never
  write "X may not be used" — write the condition under which X is usable and
  the fallback for when it is not.

  **The finding that forced this, measured 2026-09-11.** The pin's own
  justification reads «`m_flMana` is a banked CORPSE for the referee job (B4,
  **64.8%** against a 0.75 bar)». That is the same 64.8% the rules file names
  as the canonical pooling defect — four clean anchors read 71–88%, and one
  anchor with a demonstrably wrong referee supplied 41% of the denominator. The
  pin was last touched **2026-09-04**, one day after the ruling that named the
  number broken, and it still carries it. A gate on the substrate of this phase
  therefore rests on a measurement the project's own rules disown.
  **Verify:** `grep -n "64.8" apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts`
  and `grep -n "64.8" .claude/rules/analysis-quality.md`.

  This does NOT re-open whether mana is a good referee. It says the pin may not
  state a global prohibition. Whether `m_flMana` earns a verdict is a separate
  measurement that belongs in `docs/generated/`.

### Where the state lives, and what it says about a gap

- **D-08: The state is a PURE FUNCTION in `packages/core`, materialised nowhere.** It composes from banked streams at read time. Nothing new is
  written to Postgres, the derived payload does not grow, and the logic is
  unit-testable with no database — `.claude/rules/core-portability.md` already
  requires exactly this shape. The cost accepted is CPU per request. The
  history this avoids is explicit: the derived payload went 0.5 → 21 MB per row
  in two weeks, and `derivedPayload()` may still never be selected composed.
  — **Reversibility:** reversible — a cache can be added later behind the same
  pure function without changing its signature.

- **D-09: Three causes of absence, three different answers.** A second with no
  row is not one thing:
  - **dead** — the state is DEFINED, not unknown. `resourceSample` emits no row
    for a corpse by construction (the `!seen || !alive || heroId <= 0` guard in
    the shared `maybeEmit` flush loop), so absence here MEANS dead and the
    state says so;
  - **between deltas** — carry the last value forward. This is what makes D-06
    lossless; without it a delta stream is unreadable between two changes;
  - **never observed** — `unavailable` WITH its reason. Never a zero, never a
    carried value.

  This continues Phase 7's D-15 («`—` means not read; `0` means a real zero»)
  rather than inventing a second convention beside it. The ladder is written
  before the code, per criterion 1.

### What research changed (full text in the Addendum below)

- **D-10: The point lookup is EXTRACTED into `packages/core`, and `lastKnownAt` becomes its caller.** Two partial implementations already exist — generic `lastRowAtOrBefore` in `apps/api/src/corpus/disableCrowd.ts` and position-typed `lastKnownAt` in `packages/core/src/analysis/positions.ts` — so Phase 9 is the third use and the rule of three is satisfied by fact, not predicted. **The two carry DIFFERENT staleness semantics** (`maxAgeSeconds` defaults to 1 in one, unbounded in the other), so the merged helper pins both and a naive merge would silently truncate every position consumer since SPEC-0021. Full text in the Addendum. — **Reversibility:** reversible — a moved pure function with its call sites updated in the same commit.

- **D-11: The `m_vecDataTeam` slot seating is re-checked on the exemplar match `8978267656`.** `goldlost.go` calls the Radiant-0-4 / Dire-5-9 seating a HYPOTHESIS, validated on `8916184747` and the aggregate corpus — not on the match criterion 3 produces its sentence for. A ledger seated on the wrong team is wrong about who earned what and looks entirely plausible. Full text in the Addendum. — **Reversibility:** reversible — a check, not a structure.

### Claude's Discretion

- **Stream shape.** Whether the new keys ride a new stream or widen an existing
  one is not a founder question. Two constraints already settle most of it:
  `positionSample` may NOT be widened (it is the vendor-comparable shape
  SPEC-0033 pinned against STRATZ playback, P95 1.20 grid units, and
  `pnpm replay:compare` still diffs it), while `resourceSample` was widened
  once already on the stated grounds that a parallel stream would duplicate
  25 778 rows of key to carry four columns. The gold ledger is keyed by PLAYER
  and the hero properties by HERO — two different keys, which argues for not
  fusing them.
- **Naming of the new domain types** in `packages/core`, and where the state
  function's module boundary falls.
- **How the availability line is reported** per match — it is a computed
  number, not a screen decision.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The rulings that bound this phase

- `.planning/ROADMAP.md` — the block under «Two structural rules»: rule 3
  (a phase is chosen by what it lets the product COMPUTE) and the paragraph
  «What the product may build TODAY». Added 2026-09-11 because a session that
  did not read it recommended against a live ruling.
- `docs/PRODUCT.md` § «Шар уроку на екрані матчу (знято з фази 07.1 —
  2026-09-10)» — the advice layer is a HORIZON with a Verify command, not a
  phase. Read before proposing anything lesson-shaped.
- `CLAUDE.md` § How we work here — the orientation ruling and the explicit
  instruction that a UI/UX look is never a gate and is not brought to the
  founder.

### Rules this phase is judged against

- `.claude/rules/analysis-quality.md` — the insight ladder, «coverage is per
  match, never a global prohibition», the pooled-denominator case that D-07
  turns on, and the three categories of hardcoded number.
- `.claude/rules/core-portability.md` — why D-08's pure function belongs in
  `packages/core` and what it may not import.
- `.claude/rules/documentation.md` — a blocking sentence carries a Verify
  command; measurements live in `docs/generated/`, never hand-written.
- `.claude/rules/fair-play.md` — post-match use of vision and fog fields is
  Green by the founder's own test; the live form of the same data stays Red.
  Relevant because 9.1's exposure model will want vision ranges.

### What the record already holds

- `services/replay-parser/contract.json` — the 28 banked streams and the
  question each field answers. `resourceSample`, `positionSample`, `itemState`,
  `itemStateDelta`, `ownedUnitSample`, `gameState`, `heroDeath`, `buyback` are
  the substrate's inputs.
- `services/replay-parser/internal/parse/resources.go` — the per-second entity
  stream, its emission gate, and why absent ⇒ omit rather than zero.
- `services/replay-parser/internal/parse/goldlost.go` — the accessor that
  already reaches `m_vecDataTeam.%04d.m_iGoldLostToDeath`. The ledger in
  criterion 2 is the same array through the same accessor.
- `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` — the pin D-07
  rewrites.
- `docs/generated/replay-inventory-entities.json` — `sampling.keyUnion` records
  272; the union of `propertyNames` across the 101 `CDOTA_Unit_Hero_*` classes
  in the same file is **293**, of which the parser reads **25**. State both
  numbers rather than picking one; they count different things.
- `docs/REPLAY-INVENTORY.md` + `docs/generated/replay-inventory-{combatlog,entities}.json`
  — field questions are `grep`, never recall.

### Prior phase context that still binds

- `.planning/phases/07-povniy-zapis-matchu-viha-baza-2026-09-03/07-CONTEXT.md`
  — D-10 (the client's own net-worth series is the record, `resourceSamples` is
  the fallback and never a competing number), D-14 (a match page's coverage
  denominator is TEN PLAYERS), D-15 (`—` vs `0`), D-17 (the record carries NO
  background; comparison arrives with «Судження» carrying a consequence).
- `.planning/phases/07.1-zapis-nazivaye-kogo-i-chim/07.1-CONTEXT.md` — criterion
  8: the window is a FILTER, not a fixed whole-match total, and it was built in
  7.1 explicitly to be the control this phase's «між 12:00 і 18:00» uses.
- `docs/adr/` — ADR-0013 (playback is perishable; a skipped window is corpus
  lost permanently — the reason behind D-03), ADR-0006 (Postgres jsonb cache),
  ADR-0019 (own parser as intended source of truth behind measured gates).

### Skills to use

- `replay-analysis` — before any question answered by looking at match data.
- `analysis-design` — before writing the computation.
- `dota-domain` — role/lane/phase vocabulary.
- Subagent `data-reviewer` — run it on the measurement in D-04 before the
  number changes a decision.

### Not a source

- `docs/archive/` — HISTORICAL. May be read for history; may never be cited to
  justify or refuse work.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- **The substrate is already banked.** `positionSample` (x, y per alive hero
  per integer second), `resourceSample` (health/maxHealth/mana/maxMana/level/
  xp/abilityPoints/facetKey on the same cadence, from the same flush loop),
  `itemState` (timeSeconds, heroId, slots) + `itemStateDelta` (cooldown,
  frozenCooldown, indefiniteCooldown), `ownedUnitSample`, `gameState`,
  `heroDeath`, `buyback`. Criterion 1's list — position, resources, cooldown
  state, items, level, alive — is close to fully covered already. **Task 1 is a
  JOIN, not a parser change.** Verify this per match rather than assuming it.
- `packages/core/src/analysis/matchWindow.ts` — the window control from Phase
  7.1; criterion 3's «між 12:00 і 18:00» is the same control, not a new one.
- `packages/core/src/analysis/coveragePair.ts` — the pair-with-denominator
  shape, and its contract that there is no division in it.
- `packages/core/src/analysis/positions.ts`, `episodeReconstruction.ts`,
  `rotations.ts` — existing consumers of the position stream; read them before
  designing a second way to walk the same data.

### Established Patterns

- **Corpse rejection is free on the entity streams** and must NOT be
  re-derived. `resourceSample` and `positionSample` are emitted behind the same
  `!seen || !alive || heroId <= 0` guard, so a dead hero never reaches the emit
  line. The combat-log streams DO need a staleness rule
  (`apps/api/src/corpus/disableCrowd.ts` is that pattern) — do not copy it onto
  the entity streams.
- **Absent ⇒ omit, never invent.** No field on `ResourceSample` carries
  `omitempty`, deliberately: a hero at 0 health is a real reading, and a
  dropped key arrives on the TypeScript side as «never on the wire», a
  different statement about a corpus nobody can re-parse.
- **A wire `uint64` is banked as a decimal STRING.** `facetKey` records the
  precedent and the reason (SPEC-0066 §A already paid for a 32-bit overflow
  once). Any new wide key follows it.
- **Read a field's meaning before trusting its name.** This parser has twice
  read a field as the thing its name suggested and been wrong. The ledger's
  source keys must be checked against a known case — the sources summing to
  `m_iTotalEarnedGold` is that check, and it is criterion 2.

### Integration Points

- `services/replay-parser/internal/parse/goldlost.go` — the ledger extends an
  accessor that already works on this exact array.
- `services/replay-parser/contract.json` — any new stream declares its fields
  and the QUESTION each one answers; the contract test enforces it.
- `packages/core/src/analysis/` — where the state function and the ledger
  aggregation live, pure, with vitest coverage on all new logic.
- `apps/api/src/db/derivedPayload.ts` — never select it composed; take columns
  one at a time.

</code_context>

<specifics>
## Specific Ideas

- **The exemplar match is `8978267656`** — the founder's own Doom pos3 game,
  the farm complaint, and the match every number in Phase 7.1 was measured on.
  Criterion 3's sentence is produced for it.
- **The sentence is about all ten**, not about the requesting player. «Не лише
  про себе» is a scope requirement in `.claude/rules/analysis-quality.md`, and
  the comparison in the sentence (Doom against Drow over the same window) is
  what makes the fact readable without any judgement attached to it.
- **The founder's own framing of what a fact may do here:** «зараз треба тільки
  факти і статистика» (2026-09-10). Gold-by-source is a fact from the wire.
  Nothing in this phase says whether a number is good.

</specifics>

<deferred>
## Deferred Ideas

- **The economy planner** — reachable gold and XP, exposure at equal risk, the
  better route. Moved to **Phase 9.1**, committed, with its own criterion 1
  carrying the Premise and Verify for the camp/wave source it does not yet
  have.
- **A source for camp and wave timings.** Measured 2026-09-11:
  `data/mechanics-snapshot.json` (patch 7.41e, taken 2026-07-30) holds 734
  abilities and 544 items and **zero** camps or waves. Either a new datafeed
  source is named, or the timings become category-2 game constants under
  `.claude/rules/analysis-quality.md` with an authority and a patch stamp.
  Belongs to 9.1's planning, not here.
- **Phase 8 «Драфт і мета»** stands before Phase 9 in the «База» milestone and
  is unplanned. Surfaced to the founder 2026-09-11; not a blocker for this
  phase, and the ordering is his call.
- **Whether `m_flMana` earns a referee verdict.** D-07 removes the global
  prohibition; it does not settle the field. A verdict belongs in
  `docs/generated/`, computed from the current corpus by the current parser,
  split by anchor rather than pooled.

</deferred>

---

## Addendum 2026-09-11 — what research changed, before any plan was written

`09-RESEARCH.md` raised four open questions. Two were factual and are closed
here; two are engineering choices recorded so the planner does not stall on
them. Nothing in D-01 … D-09 was re-opened.

### Closed: D-06's precedent was wrong, and the right one is stronger

See D-06's own CORRECTED block above. `itemStateDelta` is per-second;
`goldLostStep` is the genuine value-plus-tick shape, and it already runs off
`m_vecDataTeam` — the same array criterion 2 extends. Verified in this session
at the emit site and in `contract.json`, not taken on the agent's word.

### Closed: what criterion 2 reconciles against

Sharpened in `.planning/ROADMAP.md` in the same sitting. Two checks, because
they are two different quantities:

- the gold sources sum to `m_iTotalEarnedGold` **on the same array** — an exact
  identity;
- `m_iLastHitCount` / `m_iDenyCount` match «Табло»'s own `lastHits` / `denies`
  (`packages/core/src/analysis/matchRecord.ts` lines 40-41, 167-168, read this
  session) — the same quantity from two independent reads.

«Табло» carries `networth` (CURRENT net worth) and `goldPerMinute`, and neither
is total-earned gold. A check of earnings against net worth would compare two
different things and call the difference a defect.

### D-10: the point-lookup helper RELOCATES into `packages/core`

**Two partial implementations already exist, and Phase 9 is the third use — so
the rule of three is satisfied, not anticipated.** Grepped 2026-09-11:

- `lastRowAtOrBefore<T extends { timeSeconds: number }>` —
  `apps/api/src/corpus/disableCrowd.ts:74`, generic, binary-searched, with an
  optional `maxAgeSeconds`; called from `disableCrowd.ts:109` and twice in
  `apps/api/src/corpus/episodeFacts.ts` (lines 491, 539);
- `lastKnownAt(positions, timeSeconds)` —
  `packages/core/src/analysis/positions.ts:32`, already IN core but
  position-TYPED (returns `{x, y}`) and a linear backward scan, not the
  generic row lookup.

The research reported only the first and framed this as relocate-vs-
reimplement. It is neither: the generic helper moves into `packages/core`, and
`lastKnownAt` becomes a thin caller of it rather than a fourth scan. D-08 puts
the state function in core and core may not import from an app, so leaving the
generic one in `apps/api` guarantees a third copy.

The first task checks `disableCrowd.ts`'s other callers and whether any test
asserts the helper's location BEFORE the move; if that check finds an
`apps/api`-only dependency, the plan says so and reimplements instead.
`.claude/rules/code-quality.md` is what licenses the extraction — the third
real duplication is here, not predicted. — **Reversibility:** reversible — a
moved pure function with its call sites updated in the same commit.

### D-11: the slot seating is re-checked on the exemplar match

`goldlost.go`'s own comments call the Radiant-0-4 / Dire-5-9 seating of
`m_vecDataTeam` a HYPOTHESIS, validated by `pnpm probe:gold-lost`'s
pairing-rate-under-both-orderings check — and that validation ran on
`8916184747` and the aggregate corpus, not on `8978267656`. Criterion 3's
sentence is produced for `8978267656`, so the measurement task re-runs the
seating check on THAT match. A ledger seated on the wrong team would produce a
sentence that is wrong about which player earned what, and it would look
entirely plausible.

### Correction to the research, recorded so it is not inherited

`09-RESEARCH.md` reports that `goldLostStep`'s «no consumer» comment is STALE —
four production modules already read it (`matchRecordService.ts`,
`matchRecordLedger.ts`, `episodeFacts.ts`, `tradeOutcomeCoverage.ts`). The plan
must NOT add a fresh no-consumer pin for the gold ledger on the belief that
this is house style. D-07 rewrites the one pin that exists; it does not
multiply it.

---

_Phase: 9-Реконструкція стану + економічна книга_
_Context gathered: 2026-09-11_
_Addendum after research: 2026-09-11_
