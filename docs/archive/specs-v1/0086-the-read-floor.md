> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The read floor — eleven unread combat-log types, `heroDeath` widened, time-aware `ownedUnit`, mitigation's two floats

- **Status:** draft
- **Owner:** founder
- **Related:** ADR-0025 (the three-column read model), ADR-0019 (our parser as
  the single source, behind measured gates), ADR-0016 (Go/manta parser
  viable), ADR-0020 (episodes are the report's centre — why `heroDeath`'s
  widening reaches `match_episode_facts`), READ-07, READ-09

## Problem / why

`docs/REPLAY-INVENTORY.md` § "The READ GAP, measured 2026-08-23" measures the
gap, and its own counter-example removes the difficulty excuse: `damage`
emits 32 fields against `DAMAGE`'s 29 available, because that stream was
DESIGNED against a question — coverage is complete wherever a stream was
designed against one. The gap on the other twenty streams is not technical
difficulty; it is that most streams were never designed against a question at
all.

The cost story, so nobody re-derives it wrongly (CONTEXT.md D-13): all eleven
unread types together are **+16.0% of entries**, and `HEAL` alone is **83% of
that**. `ABILITY` is 1,459 entries per match, `PLAYERSTATS` 315, and the
remaining eight are **179 entries per match COMBINED**. Payload is driven by
`DAMAGE` (32,541 entries per match, 44% of what is already read) and by
per-tick entity samples, not by these eleven types. **The read gap is not a
cost problem.**

## Scope

- **In scope, four parts:**
  1. All eleven observed-but-unread combat-log types: `HEAL`, `ABILITY`,
     `ABILITY_TRIGGER`, `CRITICAL_DAMAGE`, `PLAYERSTATS`, `TEAM_BUILDING_KILL`,
     `KILLSTREAK`, `MULTIKILL`, `BUYBACK`, `FIRST_BLOOD`, `GAME_STATE`.
  2. `heroDeath` widened from 7 fields to 35.
  3. `ownedUnit` given TIME-AWARE attribution (a new `ownedUnitSample`
     stream), alongside the existing aggregate.
  4. `m_flPhysicalArmorValue` + `m_flMagicalResistanceValue` riding the
     existing `resourceSample` rows.
  - **Plus D-16's enforcement:** the QUESTION a field answers lives next to
    the field in `contract.json`, and both contract tests fail on an empty
    one.
- **Out of scope:**
  - Anything read from layer 3 (demo/net messages, game events) —
    `01.3-CONTEXT.md` § Deferred Ideas is explicit that this phase inventories
    layer 3 and banks nothing from it.
  - The mitigation DERIVATION itself. This spec banks the two floats it
    requires; it does not compute "ШКОДУ ЗНИЖЕНО" (expected-vs-landed damage).
    That derivation is a separate, future spec.
  - Any of the 25 declared-but-never-observed types (`01.3-CONTEXT.md` D-17)
    — those are SPEC-0088's, refereed by their own pre-registered
    universal/common/rare classification, not this spec's.

## Behaviour (the contract)

**Where the eleven land.** Each is a sibling
`if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_<TYPE>` branch in
the SAME single dispatcher (`creepCollector.register()`'s
`OnCMsgDOTACombatLogEntry` callback), or a structurally identical sibling
collector following the buffer → resolve → flush shape `items.go` and
`herodeaths.go` already establish. The inherited discipline is a REQUIREMENT,
not a suggestion:

- Buffer to a collector-owned slice, like every existing stream.
- **NEVER filter on `is_attacker_hero`/`is_target_hero`.** 76 hero-matches
  lost their summon last-hits to exactly that test on the `DEATH` type, and a
  `PURCHASE` entry has `is_target_hero` FALSE even though the target IS the
  buying hero. The same mistake is available on every one of these eleven
  types and the ban applies to all of them.
- Resolve names via `c.name(...)` / `combatLogName` and never a hand-written
  translation table — ADR-0015 bans hand-written class/name tables outright.

**Every field, no pre-filtering.** Each of the eleven banks every field the
entry carries for that type, following `DamageEvent`'s "every field, no
filtering" precedent. The flags each type carries (`is_attacker_hero`,
`is_target_hero`, `is_ultimate_ability`, etc.) are BANKED as data and never
consulted as a question at parse time — a consumer decides what a flag means
later, the parser does not pre-judge it.

**The twelve `heroDeath` additions**, named individually — each with the
question it answers (the full list, all four parts, is below):
`event_location`, `networth`, `health`, `inflictor_name`,
`damage_source_name`, `long_range_kill`, `at_night_time`, `will_reincarnate`,
`neutral_camp_team`, `neutral_camp_type`, `is_ultimate_ability`,
`total_unit_death_count`. `classify()` stays a pure function over
already-populated fields and does not change shape — the widening adds data
to a `heroDeath` row, it does not touch how a death is classified.

**Time-aware `ownedUnit`.** A new `ownedUnitSample` stream, one row per owned
unit per emitted second, emitted from the SAME `maybeEmit` flush loop as
`positions`/`resourceSample`/`itemStates` — inheriting the corpse-rejection
guard by construction, the way `possession.go`'s comment already documents
for `ItemStateSample`. The existing aggregate `ownedUnit` stream is NOT
removed in this phase: consumers of the aggregate exist today, and removing a
stream is a separate, visible decision this spec does not make on its own.

**The two floats ride `resourceSample`.** Follow the
`2026-08-21.hero-level-investment` precedent verbatim: `m_flPhysicalArmorValue`
and `m_flMagicalResistanceValue` are per-hero, per-second hero-entity state
exactly like `m_iHealth`/`m_flMana` already banked on that same row. A new
stream for two floats would duplicate the `heroId`/`timeSeconds` keys the
existing `resourceSample` rows already carry — that duplication is the thing
this precedent exists to avoid.

**The QUESTION machinery (D-16).** `contract.json` gains, on every stream
entry, a `questions` object mapping EVERY name in that stream's `required` ∪
`optional` to a non-empty one-sentence question. Both
`cmd/replay-parser/contract_test.go` and
`apps/api/src/corpus/parserContract.test.ts` assert TOTALITY (every field has
a question) and NON-VACUITY (the map is not empty and no question is
whitespace-only). A question states why WE bank the field, not what the
field carries — the DESCRIPTION is SPEC-0090's job and the two are not
interchangeable.

### The questions, written here, for all four parts

This is the load-bearing half of the spec: selection is made BY QUESTION and
recorded as such, and a question invented at implementation time is a
question invented to justify a field that was already added.

**The eleven types** (base sharpened from `REPLAY-INVENTORY.md`'s own "what it
would answer" column):

| Type                 | Question this bank answers                                                                                                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HEAL`               | Which heal SOURCE — lifesteal, regen, an active — kept this hero alive, and how much did each contribute? (The stream separates `heal_from_lifesteal` from `heal_from_regen` as distinct fields — the healing matrix Dota Plus sells, done finer.)                                     |
| `ABILITY`            | What did this hero actually DO with an ability or item — which one, at what level, toggled on or off, spending a charge — as distinct from what they merely bought? The foundation for microcontrol and for "how items and abilities were used" rather than only "how much was spent". |
| `ABILITY_TRIGGER`    | Which passive or triggered effect fired, and when — the procs a build's real power depends on, which a cast list alone never shows?                                                                                                                                                    |
| `CRITICAL_DAMAGE`    | How much of this hero's damage output came from crits, and from which source (`damage_source_name`)?                                                                                                                                                                                   |
| `PLAYERSTATS`        | How long was this hero disabled — stunned, slowed — and how many observer wards did they place? The raw source behind Dota Plus's ЕФЕКТИ tab, presently unread anywhere in this codebase.                                                                                              |
| `TEAM_BUILDING_KILL` | Which objective fell, when, and how many units died taking it (`total_unit_death_count`) — the scale of the fight around an objective, not just its outcome?                                                                                                                           |
| `KILLSTREAK`         | Did this hero go on, or break, a kill streak, and when — a momentum signal `DEATH` alone does not carry?                                                                                                                                                                               |
| `MULTIKILL`          | Did this hero score a multikill, and how many kills did it carry — a teamfight-execution signal distinct from a raw kill count?                                                                                                                                                        |
| `BUYBACK`            | When did this hero buy back, and at what timing cost — a real macro decision with a real gold and tempo cost, currently invisible?                                                                                                                                                     |
| `FIRST_BLOOD`        | Who drew first blood and when — the one opening tempo swing every game has exactly once?                                                                                                                                                                                               |
| `GAME_STATE`         | What phase transition did the game just make, and when — the clock anchor every other stream's timestamp needs to be read against correctly?                                                                                                                                           |

**The twelve widened `heroDeath` fields:**

| Field                                     | Question this bank answers                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `event_location`                          | WHERE on the map did this death happen — from the combat log itself, not a positional reconstruction?                                      |
| `networth`                                | How far behind or ahead was the victim in net worth at the moment they died?                                                               |
| `health`                                  | Did the victim die at 1 HP to a lucky proc, or was the death inevitable well before it landed?                                             |
| `inflictor_name`                          | What specific ability or item delivered the killing blow?                                                                                  |
| `damage_source_name`                      | Which unit's damage — a hero, a summon, a building — actually killed this hero?                                                            |
| `long_range_kill`                         | Was this a long-range kill, a positioning-failure signature distinct from a close-range trade?                                             |
| `at_night_time`                           | Did night vision plausibly play a role in this death?                                                                                      |
| `will_reincarnate`                        | Does this death actually end the hero's presence, or will Aegis/Reincarnation bring them back — without this, a death counter over-counts? |
| `neutral_camp_team` / `neutral_camp_type` | Did this death happen at a specific neutral camp — the camp-identity a jungle-focused analysis needs?                                      |
| `is_ultimate_ability`                     | Was the kill secured by an ultimate — a burst-vs-sustain distinction relevant to build and matchup analysis?                               |
| `total_unit_death_count`                  | How many units, not just the hero, died in this same event — a teamfight-scale signal a single hero-death row cannot show alone?           |

**Time-aware `ownedUnit`:** At any given second, which specific
dominated/summoned unit did this hero control, and where — the per-tick
attribution the existing aggregate census cannot answer, and precisely why
"the impact of dominated creeps" has no answer today (`01.3-CONTEXT.md`
Post-01.2 note: "критично необхідно").

**The two hero-entity floats:** What was this hero's armor and magic
resistance at the moment damage landed — the two missing inputs for the
mitigation view ("ШКОДУ ЗНИЖЕНО") that no combat-log field can answer
directly, and the exact pair `01.2-04` deferred on the founder's own `defer`
ruling.

Where a field's honest question would be "we do not yet know what this would
answer", the honest move is to NOT bank it and say so in `## Non-goals` —
which is exactly what D-16's gate exists to force, and no field in this
spec's four parts is in that position.

## Acceptance criteria (testable)

- [ ] Given `contract.json`, when either `contract_test.go` or
      `parserContract.test.ts` runs, then a stream field with no `questions`
      entry fails that test.
- [ ] Given a `.dem` on disk, when re-parsed, then each of the eleven types
      produces a non-empty stream on at least one of the sixteen replays, OR
      this spec's Results section (below) records which produced none and on
      how many replays.
- [ ] Given the widened `heroDeath`, when `episodeFacts` recomputes, then
      `episode_version` is bumped and the re-bank is visible (not silent).

## Fair-play check

Post-match reading of `.dem` files already on disk, under the founder's own
2026-08-11 test ("could any player get this from the replay or Valve's own
API?"). One live-adjacent family named explicitly: `is_visible_radiant` /
`is_visible_dire` appear on several of the eleven types' entries.
`.claude/rules/fair-play.md` makes their post-match use Green and any live or
real-time-inferred form permanently Red. Nothing in this spec reaches a
request path — ADR-0019 keeps the parser operator-CLI-only, and no plan in
this phase adds a route.

## Data & dependencies

The sixteen `.dem` files on disk (ADR-0013's <57-day window), `pnpm
replay:reparse-local`, a `PARSER_VERSION` bump for every output change, and an
`episode_version` bump where `heroDeath`'s widening reaches
`match_episode_facts`. 0 vendor calls.

## Verification protocol (required for any new insight source / detector)

This spec ships no new insight source and no detector — it widens what the
parser reads, not what the report claims — so no fire-rate bar or kill rule
applies in this section's usual sense; stated explicitly rather than left
implicit. The obligations that DO apply: the contract-test pair (Go + TS)
green; the measured payload delta of the eleven types stated in the Results
section (below) against the +16.0% total / 83% `HEAL`-share prediction above,
so the prediction is falsifiable rather than merely asserted; and `pnpm
report:candidates` unchanged, because this spec ships no `LessonSource`
member and therefore cannot move the coaching-rate or mechanism-rate.

## Non-goals / future

- The mitigation derivation itself (expected-vs-landed damage using the two
  banked floats) — a separate future spec.
- Layer 3 (demo/net messages, game events) — inventoried elsewhere in this
  phase, read nowhere.
- The 25 declared-but-never-observed types — SPEC-0088's, refereed by their
  own pre-registered classification.
- Removing the existing aggregate `ownedUnit` stream — a separate, visible
  decision, not made here.
- Any consumer of the new streams this spec adds — "і тільки після цього
  планувати наступний крок" is the whole reason consumers are out of scope
  for this phase.

## Results

_Empty at approval, by design. Every verdict this spec's implementing plans
produce is appended below this line, under a per-section heading, by the plan
that measured it. Nothing above this line moves after approval._

### Part 1: the eleven observed-but-unread combat-log types (01.3-08)

**Measured 2026-08-24, 0 vendor calls.** Method, re-runnable: `pnpm
replay:reparse-local` over the sixteen `.dem` files still on disk (ADR-0013's
<57-day window), banking all eleven streams at `PARSER_VERSION =
"2026-08-24.combatlog-floor-eleven"` (16 re-parsed, 0 failed, 0 deleted).
Per-stream entry counts read one row at a time via `jsonb_array_length(<stream
column>)` against the decomposed per-stream columns (SPEC-0085, 01.3-07) —
never a bulk select of every payload, per the `damageEnumProbe.ts` doctrine.
`pnpm replay:reparse-local -- --dry-run` reproduces the same sixteen files.

**The prediction, restated verbatim from this spec's `## Problem / why` and
CONTEXT.md D-13:** all eleven unread types together are **+16.0% of entries**,
and `HEAL` alone is **83% of that**. `ABILITY` is 1,459 entries per match,
`PLAYERSTATS` 315, and the remaining eight are **179 entries per match
COMBINED**.

**Measured, on the probe replay (8916184747) alone**
(`docs/generated/replay-schema.json`, the same source the prediction was
computed from):

- Eleven-type sum: **11,708** entries.
- Total already-read (the nine types read before this plan): **73,369**
  entries. Total across ALL observed combat-log types: 85,077.
- Eleven as a share of the nine already read: 11,708 / 73,369 = **15.96% ≈
  +16.0%** — **the prediction HOLDS**, to the first decimal.
- `HEAL` share of the eleven: 9,755 / 11,708 = **83.32% ≈ 83%** — **the
  prediction HOLDS**.
- `ABILITY` 1,459, `PLAYERSTATS` 315, and the remaining eight
  (`ABILITY_TRIGGER` 12 + `CRITICAL_DAMAGE` 71 + `TEAM_BUILDING_KILL` 26 +
  `KILLSTREAK` 42 + `MULTIKILL` 14 + `BUYBACK` 3 + `FIRST_BLOOD` 1 +
  `GAME_STATE` 10 = **179**) — every one of these figures matches the
  prediction EXACTLY, because D-13's own numbers were themselves measured on
  this identical probe replay. No divergence to report on the probe replay.

**Per-type entry counts, summed across all sixteen re-parsed replays** (read
from the database, one stream at a time, never the run's own log), with
D-22's coverage pair — every one of the eleven reaches all sixteen reachable
rows and none of the other 1,162 permanently-frozen rows, so `banked` and
`bankedAny` coincide for every one of them:

| Type                 | Entries (16 replays) | D-22 coverage pair                                                  |
| -------------------- | -------------------- | ------------------------------------------------------------------- |
| `HEAL`               | 129,236              | 16 of 1,178 rows banked heals / 1,178 of 1,178 in total             |
| `ABILITY`            | 27,320               | 16 of 1,178 rows banked abilityCasts / 1,178 of 1,178 in total      |
| `ABILITY_TRIGGER`    | 1,432                | 16 of 1,178 rows banked abilityTriggers / 1,178 of 1,178 in total   |
| `CRITICAL_DAMAGE`    | 643                  | 16 of 1,178 rows banked criticalDamage / 1,178 of 1,178 in total    |
| `PLAYERSTATS`        | 5,962                | 16 of 1,178 rows banked playerStats / 1,178 of 1,178 in total       |
| `TEAM_BUILDING_KILL` | 416                  | 16 of 1,178 rows banked teamBuildingKills / 1,178 of 1,178 in total |
| `KILLSTREAK`         | 495                  | 16 of 1,178 rows banked killStreaks / 1,178 of 1,178 in total       |
| `MULTIKILL`          | 215                  | 16 of 1,178 rows banked multiKills / 1,178 of 1,178 in total        |
| `BUYBACK`            | 49                   | 16 of 1,178 rows banked buybacks / 1,178 of 1,178 in total          |
| `FIRST_BLOOD`        | 16                   | 16 of 1,178 rows banked firstBloods / 1,178 of 1,178 in total       |
| `GAME_STATE`         | 139                  | 16 of 1,178 rows banked gameStates / 1,178 of 1,178 in total        |

Grand total across all eleven, all sixteen replays: **165,923 entries**.

**Zero-entry types, recorded rather than hidden** (SPEC-0086's own acceptance
criteria ask for exactly this): no type produced zero entries on ALL sixteen
replays — every one of the eleven fired on at least 10 of the 16. On a
per-replay basis: `criticalDamage` produced 0 entries on 2 of 16 replays
(8916184791, 8916185426); `abilityTriggers` produced 0 on 6 of 16
(8916184798, 8916184904, 8916185088, 8916185131, 8916185367, 8916185554);
`buybacks` produced 0 on 2 of 16 (8916184791, 8916184908). The remaining
eight types produced at least one entry on every one of the sixteen.

**A finding, not a divergence:** the per-replay entry counts vary far more
than the probe replay alone would suggest — `heals` ranges 3,414 to 13,454
across the sixteen (a ~4x spread), and `abilityTriggers` ranges 0 to 468. The
+16.0% / 83% prediction was computed from ONE match and this section
confirms it holds on that one match; it says nothing about the SPREAD across
matches, which this table now makes visible for the first time.

**What Plan 09 still owes this section:** the `heroDeath` widening (7 → 35
fields) and the time-aware `ownedUnit` (`ownedUnitSample`) half of
SPEC-0086's four-part scope (parts 2–4). This plan (08) closes only part 1 —
the eleven combat-log types — and parts 2–4 remain unwritten below this line
until Plan 09 measures them.

### Part 2: `heroDeath` widened 7 → 38 tags, all 35 `DOTA_COMBATLOG_DEATH` fields read (01.3-09)

**Measured 2026-08-24, 0 vendor calls.** Method, re-runnable: `pnpm
replay:reparse-local` over the same sixteen `.dem` files (16 re-parsed, 0
failed, 0 deleted), banked at `PARSER_VERSION =
"2026-08-24.death-fields-and-owned-units"`.

**The arithmetic.** `docs/generated/replay-schema.json`'s
`DOTA_COMBATLOG_DEATH` entry carries exactly **35 field names** across 4,265
entries. 34 map to a `heroDeath` json tag one-for-one; the 35th, `type`, is
the stream's own discriminator (the `is_target_hero` branch that routes an
entry into this stream in the first place) and is named, not tagged. Plus
the four tags that were already derived rather than literal (`timeSeconds`,
`victimHeroId`, `killerKind`, `killerHeroId`) makes **38 tags total** — 27
required, 11 optional (the 10 fields the dump shows on a SUBSET of entries,
plus `killerHeroId`). `classify()` is asserted byte-identical from source:
same four parameters, same six cases in the same order.

**The coverage pair, read from the database, never a scan of a payload.**
A bare `hero_deaths is not null` count answers a DIFFERENT, older question
— which rows carry ANY shape of the stream, decomposed column or legacy
`raw` residue, a fact this plan did not change: **1,110 of 1,178**. The
question this plan's widening actually asks — how many rows carry the NEW
fields — is answered by testing for one of the 31 added tags
(`jsonb_path_exists(hero_deaths, '$[*].victimUnit')`) against the
DECOMPOSED column, rendered through `formatCoveragePair`:

```
16 of 1,178 rows banked heroDeaths (widened) / 1,178 of 1,178 in total
```

Exactly the sixteen rows this plan's own re-parse touched — the finding this
section's own `## Behaviour` predicted («Sixteen of 1,178 is what this plan
expects»), reached by a DIFFERENT query than the mechanical stream-presence
one every other pair in Part 1 renders, because `heroDeaths` is a WIDENED
existing stream and not a new one. Recorded here as a deviation from the
plan's own embedded verify script, which asked for the mechanical query and
would have reported 1,110 — a finding about instrument choice, not about the
widening.

**Legacy rows still read.** A `heroDeaths` row banked in the original 7-tag
shape parses without throwing and yields `undefined` for every one of the 31
new fields — pinned by a vitest case in `parserContract.test.ts` (Task 3) —
so the 1,094 rows this plan's re-parse cannot reach (1,110 minus the 16
freshly widened) keep reading exactly as they did before this plan.

### Part 3: time-aware ownership — `ownedUnitSample`, and `EPISODE_FACTS_VERSION` (01.3-09)

**`ownedUnitSample` is a NEW per-second stream**, registered once in
`DERIVED_STREAMS` (the aggregate `ownedUnit` stream, its `goType`, and its
`owned-units: ` stdout marker are unchanged, asserted from the contract
rather than assumed). Measured on the probe replay (8916184747), through the
built binary directly, before any database row was touched: **43,336 rows,
4.36 MB of JSONL** — against `positions`' **1.74 MB over 25,778 samples** on
the SAME replay, measured the SAME way (`fs.statSync` on the raw JSONL file,
not a database column). Both numbers are fresh, not carried over from this
spec's earlier draft: the plan text's own "positions 2.01 MB / 19,675
samples" figure is a different replay's reading and is not the comparison
this section makes.

Summed across all sixteen re-parsed replays (read from the parser's own
per-replay entry counts, printed by `pnpm replay:reparse-local`, never
estimated): **399,196 `ownedUnitSample` rows** — from 11,990 on the smallest
replay (8916185070) to 43,336 on the probe replay.

**The coverage pair**, rendered through `formatCoveragePair`:

```
16 of 1,178 rows banked ownedUnitSamples / 1,178 of 1,178 in total
```

**The `alreadyParsed` control** (step 7), six cohorts, dry-run before the
migration/re-parse and again after — IDENTICAL both times:
`account:1088267496` 141/141 (queued 0), `public:CRUSADER_ARCHON` 261/261
(queued 0), `public:DIVINE` 247/247 (queued 1, unchanged), `public:HERALD_
GUARDIAN` 257/257 (queued 0), `public:LEGEND_ANCIENT` 237/237 (queued 0),
`high-mmr` 0/0. `derivedIsComplete()` still recognises the re-banked rows;
no row is re-queued for a download it does not need.

**`episode_version` (`EPISODE_FACTS_VERSION`) stays 3 — measured, not
assumed.** The primary
evidence is a proof by exhaustion over the closed `EpisodeFacts` type: every
one of the 31 new `heroDeath` field names and `ownedUnitSamples` was
searched for in both `packages/core/src/domain/episodeFacts.ts` and
`apps/api/src/corpus/episodeFacts.ts`. A naive substring search over the
COMMENT-STRIPPED source reports **7 hits** (a raw, unstripped search reports
9 — two of those are inside prose comments, not code, and disappear once
comments are stripped), and every one of the 7 is a FALSE POSITIVE, verified
by reading each in context: `targetIsSelf`, `damageSource`,
`visibleToRadiant` and `visibleToDire` are read off
`DerivedDamageEvent`/`DerivedModifierEvent` (pre-existing reads, unrelated
to this plan's widening, in `groupIncoming`/`groupInvolved`); `value` is
inside a prose comment even in the "stripped" pass (`packages/core`'s module
doc); `health` is a substring of `healthFraction`, itself read off
`DerivedResourceSample.health` in `resourceFactor`, never off
`DerivedHeroDeath`. `DerivedHeroDeath` itself is touched in exactly one
place, `collectAnchors`, reading only the six ORIGINAL fields
(`victimHeroId`, `timeSeconds`, `clockSeconds`, `killerKind`, `killerUnit`,
`killerHeroId`) plus its own identity as a `Map` key in `pairGold` — never
any of the 31 new ones. `ownedUnitSamples` has zero occurrences anywhere in
either file. **Zero genuine hits ⇒ the version stays 3**, and
`packages/core/src/domain/episodeFacts.ts` is not edited — which is also the
reading that avoids re-banking `match_episode_facts` for nothing: D-22 names
1,082 of its 1,134 rows as computed from derived rows that can never be
regenerated from a replay, and a version bump those rows cannot possibly
justify would have re-stamped all 1,134 as "recomputed under new rules" that
1,082 of them structurally cannot carry.

**A third instrument finding in this plan's own verify scripts.** The
plan's own embedded Step 5 node script, run literally (even after fixing an
unrelated `\b`-regex/bash-escaping issue on this machine by switching to
`.includes()`), reports these same 7 hits and its own stated logic —
`hits.length>0 && version!==4 → throw` — cannot tell a field name that
merely APPEARS in the file from one that is READ OFF `DerivedHeroDeath`
specifically: `targetIsSelf`/`damageSource`/`value`/`health`/
`visibleToRadiant`/`visibleToDire` are all field names SHARED with
`DerivedDamageEvent`/`DerivedModifierEvent`/`DerivedResourceSample`, streams
this file has read since long before this plan. A string-presence check
cannot distinguish the two without reading which TYPE the access is on —
exactly what the paragraph above did by hand. Recorded as a deviation from
the plan's own script rather than silently patched: the gate as WRITTEN
would have forced an unwarranted version bump on any stream sharing a field
name with an already-read one, which every stream in this file does.

Corroborated: `pnpm probe:episodes -- --match <id>` captured before and
after the re-parse for match 8916184791 (48 episodes, `deathSource:
"derived"`, `episodeVersion: 3` both times) — **byte-identical**, diffed
with `diff(1)`.

**Step ordering could not follow the plan's literal text, on the identical
shape Plan 07's (01.3-07) own Task 5 hit and resolved.** "BEFORE any DDL,
capture the episode reading" is not executable once `derivedPayload()`
references the new `owned_unit_samples` column (a Postgres `42703 column …
does not exist` error on the composed query) — the column has to exist
before ANY composed read of it can run, regardless of implementation
approach. Resolved the same way Plan 07 resolved its own version: the
BEFORE capture was taken immediately AFTER the migration (a bare nullable
`ADD COLUMN`, proven metadata-only by direct query — `count(*) filter
(where owned_unit_samples is not null)` returned 0 immediately after) but
BEFORE the re-parse, which is the substance the "before" in "before/after"
actually needs to mean here: the migration itself moves zero row data, so
a capture taken right after it reads identically to one taken strictly
before.

**A second, more serious instrument finding, deferred rather than fixed
here.** `apps/api/src/scripts/episodesProbe.ts` (the `--match`/`--coverage`
CLI this corroboration was meant to run unmodified) reads
`match_replay_derived` via a bare `select raw ...` — pre-dating SPEC-0085's
(01.3-07) storage decomposition, and never updated when every other read
site moved to `derivedPayload()`. Since the decomposition, `raw` alone holds
only the non-stream residue, so this script silently reads every decomposed
row as `no-positions`. Attempting the direct fix (swap to
`derivedPayload()`, the pattern `postgresReplayStore.ts`/
`reportCandidates.ts` already use) surfaced something worse: `derivedPayload
()`'s single giant `||`-concatenated `jsonb_build_object` expression across
all 25 stream columns **OOM-killed the Postgres container** (`signal 9`,
three times in a row, on three different match ids, on a container with a
5.788 GiB limit) — an auto-recovering crash (WAL replay each time, zero data
lost) but a real one. Both issues predate this plan (introduced by 01.3-07)
and are OUT OF SCOPE to fix here per this plan's own file list; this
plan's own corroboration capture used a SAFE per-column read (N separate
column projections, no SQL-side concatenation) in a throwaway script,
never committed. Logged to `.planning/phases/01.3-the-complete-read-inserted-2026-08-23/01.3-09-deferred-items.md`
and to `.planning/WINDOWS.md`.
