> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0041 — the parser names a hero's killer, including when the killer is not a hero

- **Status:** **shipped 2026-08-08** — parser stream, storage, finding and
  route test all landed (`4db31b0`, `2612093`, and the review fix below). The
  four questions were answered from measurement and the founder confirmed them
  before implementation started.
  - _[status corrected 2026-08-08 by a code review: this line still read
    "draft — needs founder approval" while the same file carried production
    numbers from an already-re-parsed corpus and BACKLOG marked the work DONE.
    That is the drift this session fixed in SPEC-0038 and then committed itself
    — noted rather than quietly edited, because catching it in someone else's
    spec and not your own is the whole failure mode.]_
- **Owner:** founder
- **Related:** SPEC-0037 (the parser and its combat-log pass; §F's decode
  discipline), SPEC-0005 §1 (death attribution) and §4 (modal-killer-role
  patterns), SPEC-0039 (the pattern this follows: one parser stream, one
  finding, a route test), ADR-0013 (replays expire — the stream must be banked
  when the replay is acquired, not later), ADR-0015 (unverified enums stay
  banned), ADR-0017 (our corpus is a benchmark source)

## Problem / why

`DeathEvent.killerHeroId` is **absent** whenever a hero was not killed by a
hero. `attributeDeaths` therefore cannot tell _"killed by the jungle"_ from
_"killer unknown"_ and does the correct thing for both: it stays silent. SPEC-
0005 §4's modal-killer-role patterns drop every such death on the floor.

**No vendor can close this.** STRATZ playback carries
`deathTimeRemainingSeconds` on position samples and no death events at all;
OpenDota serves no parsed layer (ADR-0012). This is a fact only our own parse
of the replay holds.

**Measured, not assumed** (2026-08-05, SPEC-0037 «Neutral-creep report»): every
combat-log DEATH entry whose target is a hero names its attacker and carries
`is_attacker_hero` and `attacker_team`. In one match a hero died to a **team-2
`npc_dota_neutral_mud_golem`** — Enchantress's dominated creep — and two heroes
died to **team-3 Wraith King skeletons**.

The product argument is the founder's: a neutral creep has actives and auras,
and **dying to one is a different lesson from dying to a hero**. Dying to a
_dominated_ neutral is a third lesson again, and today all three are the same
silence.

## Scope

- **In scope:** a second event stream from the SAME manta pass — one row per
  hero death with its killer, classified; the core type that carries it; the
  death-attribution lesson learning to speak about a non-hero killer.
- **Out of scope:**
  - **Whether a kill by a WILD neutral pays anybody.** Open in BACKLOG;
    `gold_reason`/`xp_reason` are **0 on every death entry, hero kills
    included** (measured), so the payout travels as its own combat-log entry
    and is a separate §F-style decode. Until it is answered **no finding may
    say or imply that the enemy gained anything** from such a death.
  - `eventLocation` / `neutralCampType` — still opaque ints under the ADR-0015
    ban; the killer's **name** is the identification, exactly as SPEC-0039 reads
    `npc_dota_creep_*_ranged` by name rather than by decoded `npcId`.
  - Re-parsing the banked corpus. New rows get the stream; old ones do not, and
    `parser_version` already records which is which.

## Behaviour (the contract)

### A. The parser stream

One JSONL line per hero death, from the `IsTargetHero` branch the creep
collector currently skips (`creeps.go`), emitted through a third `--deaths-out`
sink.

- **Inputs:** the same combat-log DEATH entries, plus the ownership census
  `attributeOwned` already builds.
- **Outputs**, per death: `timeSeconds`, `clockSeconds`, `victimHeroId`,
  `killerIsHero`, `killerTeam`, `killerUnit` (Valve's own key), and
  `killerHeroId` — **the hero when the killer IS one, and the OWNER when the
  killer is a unit a hero controls**. The second is the whole point: the
  Enchantress case is only attributable because the census already resolves
  `npc_dota_neutral_mud_golem` on team 2 to its owner.
- **Classification** is derived at the edge, never in `core`, into a closed set:
  `hero | dominated-neutral | summon | wild-neutral | lane-creep | tower |
other` (see Q1 — `hero-owned` splits in two, on two discriminators the parser
  already reads). Anything the parser cannot place lands in `other` **with its
  name kept**, so an unhandled case is a visible row rather than a silent one.
- **Errors:** the same partial-vs-failed posture as the creep stream. A death
  whose killer cannot be resolved does **not** fail the match and does **not**
  fail the stream — it is emitted as `other`. Withholding is reserved for the
  case the creep collector already defines: an ambiguous OWNER, where two
  candidates survive `counterAdmits`.
- **Edge cases:** a hero denied by their own team (`killerTeam` equals the
  victim's) is classified and kept, not dropped — it is a real and teachable
  event. Deaths after the game ends are kept, matching the positions stream's
  post-horn tail.

### B. The core type

`DeathEvent` gains an optional `killer: { kind, heroId?, unit? }`. `killerHeroId`
**stays exactly as it is** — a vendor-shaped field with vendor-shaped absence —
so nothing that reads it today changes behaviour. A detector reading the new
field must handle its absence: 90.7% of the corpus has no parse at all.

### C. The finding

`attributeDeaths` learns one new case and no more: **a death to a non-hero
killer is reported with what killed you, and stays an `observation` unless the
parse also places the victim.** Per «урок або мовчання», the prescription needs
its mechanism — knowing THAT a mud golem killed you is a fact; the lesson needs
where you were and what else was on the map.

**Whole-game, and a single death is the unit** (see Q3, which measured this
rather than assumed it). The existing modal-killer rule requires ≥2 deaths from
one killer in laning; on this population that fires on **1** parsed report, so
it cannot be reused. At most **2** such deaths are reported per report — a bad
game must become a lesson and not a list.

## Acceptance criteria (testable)

- [x] Given a replay where a hero is killed by a hero, the stream names that
      hero and `killerIsHero` is true.
- [ ] _(needs a real replay — `dominated-neutral` did not occur once in 79
      re-parsed matches, so this stayed unverified)_ Given the measured Enchantress match, the death to the team-2
      `npc_dota_neutral_mud_golem` is classified `hero-owned` and
      `killerHeroId` is the **Enchantress**, not the golem.
- [x] Given a death to a Wraith King skeleton on team 3, the class is `summon`
      and the owner resolves — distinct from the golem's `dominated-neutral`,
      via `attacker_team` and the `npc_dota_neutral_` prefix, never a unit list.
- [x] Given a hero killed by a WILD neutral (team 4), the class is
      `wild-neutral` and no owner is claimed.
- [x] Given three killer-less deaths in one match, at most two are reported.
- [x] Given a killer-less death after 10:00, it is reported — the finding is
      whole-game, and restricting it to laning was measured to cost more than
      half the reach.
- [x] Given a killer the census cannot place, the row is emitted as `other`
      with its name, and neither the stream nor the match fails.
- [ ] _(not asserted by a test; the single `Extract` call is visible in
      `positions.go` but nothing pins it)_ The parser emits the stream from the SAME manta pass — asserted by a test
      that the parse count per match does not change.
- [x] `contract.json` names the new stream and both the Go test and the TS test
      read it (the SPEC-0037 pattern).
- [x] The stored row is validated on write, and a row without the stream reads
      back as absence, not as an empty list.
- [x] A **route test** proves the finding reaches a real request — SPEC-0039
      learned this the hard way (`deps.replays` was `undefined` on every live
      request while every unit test stayed green).
- [x] No finding claims a gold or XP consequence for a wild-neutral kill.
- [x] `pnpm report:candidates` is re-run and the **coaching-rate delta is stated
      in the Done entry**, per `.claude/rules/analysis-quality.md`.
- [x] 0 vendor calls for everything above — it reads banked rows and replays we
      already hold.

## Fair-play check

**Green, and structurally so.** This reads a `.dem` of a FINISHED match that
`pnpm replay:acquire` already downloaded. No game-client contact, no memory
read, no input automation, no file modification, no live component. Acquisition
stays an operator CLI that no HTTP route may reach — pinned by
`replayAcquisitionBoundary.test.ts`, which this spec must not weaken.

## Data & dependencies

- **Parser:** `internal/parse/creeps.go` (the `IsTargetHero` branch),
  `ownership.go` (already resolves owners), a third `jsonlSink` in
  `cmd/replay-parser`.
- **Vendors:** none. Zero calls.
- **DB:** no new table — the stream joins the existing
  `match_replay_derived.raw` jsonb, the way `creepDeaths` did.
  `parser_version` must be bumped: the output changes.
- **Core:** `DeathEvent` (`domain/match.ts`), `lessons/deathAttribution.ts`.

## Non-goals / future

- The gold/XP payout question (its own decode, its own spec).
- SPEC-0005 §4's modal-killer-role patterns learning the new classes — a
  follow-up, because it is a cross-match aggregate and this is a per-match fact.
- Anything about the _enemy's_ decisions. A per-match observation about an
  opponent is one thing; a persistent profile of a named person who never
  signed up is another product with another legal shape (BACKLOG says so
  already, and it applies here too).

## Measured on the first re-parse (2026-08-08), including two defects

The corpus was re-acquired the same day the stream shipped. What the first 79
re-parsed founder matches say, over the founder's own deaths:

| killer kind           | deaths | matches |
| --------------------- | -----: | ------: |
| hero                  |    782 |      78 |
| **summon**            |     12 |       9 |
| tower                 |      9 |       8 |
| lane-creep            |      7 |       7 |
| **wild-neutral**      |      4 |       4 |
| other                 |      3 |       2 |
| **dominated-neutral** |  **0** |       0 |

**Q2's "40 reports" was an upper bound and is corrected here to ~24.** That
figure counted every death the VENDOR left without a killer, which includes
towers and lane creeps — deaths this finding deliberately stays silent about.
The finding itself would fire on **13 of 79 (16.5%)**, i.e. roughly 24 of the
143-match cohort. Recorded rather than quietly restated, because the estimate
was used to justify the work.

**`dominated-neutral` did not occur once.** The class is real — measured on
match 8919981737 — but rare, and the case the spec was written from is not the
case the corpus mostly holds. The summon is.

### Two classification defects the `other` bucket surfaced

Keeping an unplaceable killer visible with its name was the design; this is it
working.

1. **`npc_dota_witch_doctor_death_ward` lands in `other` and is plainly a
   summon** — 2 of the 16 teachable deaths, 12.5%, lost. The cause is the one
   this spec's own code comment predicted: the owner comes from
   `attributeOwned`, which resolves a unit through Valve's last-hit counter,
   and a death ward never last-hits anything. So it is absent from the owner
   map and falls past the `owner != 0` arm.
   - **Not fixed by guessing.** The fix worth measuring is a join the §F decode
     already demonstrated: the combat-log name and the entity class share a
     tail once their prefixes are stripped
     (`npc_dota_witch_doctor_death_ward` ↔
     `CDOTA_BaseNPC_Witch_Doctor_Death_Ward` → `witchdoctordeathward`). That is
     a measurement, not an assumption, and it belongs in its own wave.
   - **MEASURED 2026-08-08, and the join does NOT reach it — see the section
     below.** The class named above is not the class in the replay.
2. **`dota_fountain` lands in `other`** — `isStructure` looks for `_tower`,
   `_fort`, `_rax`, `_barracks`, and the fountain carries none of them and does
   not even start with `npc_dota_`. Behaviourally harmless today (both `other`
   and `tower` are silent) but wrong, and a name nobody will recognise as
   deliberate later.
   - **Fixed** (`5e5ddd4`) — and it changed parser OUTPUT without bumping
     `PARSER_VERSION`, which the section below had to clean up.

## The `other` bucket, measured across the whole corpus (2026-08-08)

`pnpm probe:killer-join`, 0 vendor calls, 474 rows carrying the stream, 41,083
hero deaths. The bucket was designed to be the instrument that finds the next
defect; this is the run that read it, and it refuted defect 1's prescribed fix
while finding a larger defect the spec had not seen.

### The join is correct and nearly useless, and it cannot reach the death ward

The control is the half that matters: run the same join on deaths ALREADY
classified `summon`, where Valve's last-hit counter has named the owner. Two
sources that never speak to each other.

| rule       |    agree | disagree | join silent |
| ---------- | -------: | -------: | ----------: |
| exact tail | 105 100% |    **0** |         766 |
| contains   | 345 100% |    **0** |         526 |

So the join never lies. It also never fires where it is needed. **The class
this spec named does not exist**: the death ward's entity class is
`CDOTA_NPC_WitchDoctor_Ward` with an EMPTY `m_szUnitLabel`, so the tails are
`witchdoctordeathward` against `witchdoctorward`. Valve writes "death ward" in
the combat log and "Ward" on the entity — two independent naming systems that
coincide only by luck, which is the ADR-0015 failure wearing a join.

The rest of the bucket says the same. The Wraith King's skeletons carry the
generic class `CDOTA_BaseNPC_Creep_Neutral`; the necronomicon warrior carries
`CDOTA_BaseNPC_Creep` with label `necrowarrior` **and two owners in one match**;
Shadow Shaman's `ward_2` is `ShadowShaman_SerpentWard`. Across all 68 `other`
deaths the join would have moved **3** (`invoker_forged_spirit`, exact) or 4
(adding `unit_undying_zombie`, contains only).

**Founder decision, 2026-08-08: the join is NOT shipped.** Three deaths in
41,083 does not buy a rule that holds by name coincidence and would rot silently
on a patch that renames a class. The probe stays as the evidence, and
`herodeaths_test.go` pins the death ward's `other` as a measured limit rather
than an oversight.

### What the bucket actually held — and the defect that was hiding in it

| what it is                    | deaths | reachable by a name join? |
| ----------------------------- | -----: | ------------------------- |
| `dota_fountain`               |     28 | already fixed, stale rows |
| siege catapult, 4 spellings   | **25** | it is a LANE CREEP        |
| real summons the join reaches |      4 | not shipped               |
| real summons it cannot reach  |     11 | no                        |

**The siege catapult was the real defect, and it is five times the death ward.**
Valve spells the lane wave in two families and only one carries the `creep_`
infix, so `npc_dota_goodguys_siege` and its three siblings fell past the
lane-creep arm. That they belong to the wave is measured, not assumed: in the
creep stream the siege unit dies alongside the lane creeps it walks with.

**And one version defect that made all of this unverifiable.** `5e5ddd4`
changed `dota_fountain` from `other` to `tower` without bumping
`PARSER_VERSION`, so the corpus held that one name under BOTH classifications —
83 `tower` and 28 `other` — with a single version string over them and nothing
in a row saying which parser wrote it.

### The fix, and why it is a read-time repair rather than a re-parse

- The parser learns the siege family (`isLaneCreep`), and `PARSER_VERSION`
  becomes `2026-08-08.lane-siege`, covering the fountain change that shipped
  without one.
- Rows already banked are repaired **on read** by `repairKillerKind`
  (`packages/core`), which touches `other` and nothing else. A re-parse is the
  wrong price: replays die inside 57 days, the last corpus re-parse cost 78 rows
  their creep stream outright, and every correction here is silent.
- The rule is now implemented twice, in Go and TypeScript, so
  `contract.json` gained a `nameClassification` fixture that both test suites
  read — the same anti-drift seam the field names already use.

**Measured effect on reports: none, by construction and by test.** `other`,
`lane-creep` and `tower` are all outside `TEACHABLE_KILLERS`, pinned by
`nonHeroDeaths.test.ts`. The bucket fell 68 → 15, `tower` 650 → 678 and
`lane-creep` 379 → 404 — exactly the 53 the measurement named, and nothing else
moved.

## The four questions, answered (2026-08-08)

_[The founder delegated these. They are answered from measurement, not
preference — every number below is 0 vendor calls against the banked corpus,
and the queries are reproducible. Two of the four came back differently from
the way the question assumed, which is why they were worth measuring.]_

### Q1 — Is `hero-owned` one class or two? → **Two, and the rule already exists twice over**

Neither form is a hardcoded unit list, which was the objection in the question.

- **Wild vs dominated is `attacker_team`.** Neutral team is 4; a dominated
  creep joins its owner's. Measured on match `8919981737`, where the collision
  is real rather than theoretical — the same names appear on both sides inside
  one replay: `neutral_enraged_wildkin` team 4 ×1 / team 2 ×8,
  `neutral_mud_golem_split` 2/1, `polar_furbolg_ursa_warrior` 3/2. **The
  collector already reads this field** — it is what `IsDeny` is computed from.
- **Dominated-neutral vs summon is Valve's own name prefix**,
  `npc_dota_neutral_`. Already in the codebase as `looksNeutral`
  (`creepDecodeTable.ts`), and already cross-checked against STRATZ's own
  `isNeutral` during the §F decode.

So the closed set becomes
`hero | dominated-neutral | summon | wild-neutral | lane-creep | tower | other`
and costs nothing beyond the split, because both discriminators are fields the
parser reads today.

### Q2 — Does this outrank the dominated-creep hole? → **Yes, by about an order of magnitude**

|                                                              |                                |
| ------------------------------------------------------------ | -----------------------------: |
| Corpus deaths with **no killer**                             |    **3,532 / 121,087 (2.92%)** |
| Founder matches carrying ≥1 killer-less death **of his own** |        **245 / 1,119 (21.9%)** |
| …of those, already parsed ⇒ **today's reach**                |                 **40 reports** |
| For comparison: the lane duel's reach                        |                      4 reports |
| The dominated-creep hole                                     | 10 / 1,259 hero-matches (0.8%) |

And the two are not the same kind of thing: the dominated-creep hole is
last-hit **correctness**, which moves no coaching-rate at all, while this is a
mechanism. 40 reports is ten times the duel and the first parser finding that
could plausibly move the floor metric rather than round to it.

### Q3 — How many deaths per report may speak? → **The repeat rule cannot be reused; ONE death must speak, and the finding must be whole-game**

The question assumed `attributeDeaths` has a cap. It does not — it groups
laning deaths by killer and reports the modal killer with **≥2** deaths. Applied
to non-hero killers that rule is dead on arrival:

|                                     |    matches |
| ----------------------------------- | ---------: |
| ≥1 killer-less death **in laning**  | 84 / 1,119 |
| **≥2** killer-less deaths in laning |      **4** |
| …≥1 in laning **and parsed**        |         19 |
| …**≥2** in laning and parsed        |      **1** |

One report. The same nothing SPEC-0039 delivered. Two consequences, both
binding on the contract above:

- **Whole-game, not laning-only.** Restricting to the laning phase costs more
  than half the reach: 19 parsed matches against 40.
- **A single death is the unit.** Dying once to a dominated ancient is the
  event; requiring a repeat is requiring a pattern this population does not
  contain. The cap is on the OUTPUT instead — at most **2** such deaths per
  report, so a bad game becomes a lesson and not a list.

### Q4 — Coverage is 9.3%: ship, or widen acquisition first? → **Ship. Widening is not an available option for the past**

- **1,459 of the founder's replays are past the 57-day window and are gone
  forever** (SPEC-0040). No acquisition run can ever reach them, so no amount
  of widening improves a single existing report.
- **Coverage on NEW matches is ~100%** while the weekly run keeps up. 9.3% is a
  whole-history figure that decays on its own as the corpus turns over.

So the choice is not "now vs after widening" — it is "at 9.3%-and-rising, or
not at all". Ship it, and state the reach in the Done entry the way the duel
did, so the number is honest on the day it lands.

**Still the founder's to confirm**, since these were answered on his behalf: the
implementation should not start until he says the four above read right.
