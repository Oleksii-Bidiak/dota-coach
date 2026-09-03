> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Whole-game rotation facts — v0

- **Status:** implemented 2026-07-29
- **Owner:** wave 4 track A, on `develop` (no worktree — `wt/cards` holds the
  second slot, and this spec bears no migration)
- **Related:** SPEC-0005 §1 (death attribution — this reuses its rule, it does
  not restate it), SPEC-0022 (the `isGank` corroboration this deliberately does
  without), SPEC-0025 (the all-or-nothing data gate this copies),
  `.claude/rules/analysis-quality.md` (the insight ladder)

## Problem / why

A solo player sees their own lane. What happened on the rest of the map in the
first fifteen minutes — who left their lane, how often, and where they landed —
is the single largest thing a report can add that the player genuinely cannot
reconstruct from memory. The founder's own words: he cannot "read" a game he
played.

The report today says nothing about it. Death attribution (SPEC-0005 §1) knows
that _the player_ died to a rotation, but only about the player, only before
10:00, and only when one hero did it twice.

## What the cache already holds (measured 2026-07-29, 0 vendor calls)

The backlog used to claim this was free because `killEvents.isGank` sat in the
payload. It does not, and never did. But the premise turned out to be true for
a better reason: `MATCH_FOR_REPORT_QUERY` selects `stats { deathEvents { time,
attacker } }` inside `players`, and `players` is **all ten**. A death event
names its killer, so ten players' death events are a near-complete kill log for
the whole game.

Verified over the 12 frozen eval payloads:

| Fact                                    | Result                       |
| --------------------------------------- | ---------------------------- |
| Players carrying `deathEvents`          | 10/10 in **all 12** cases    |
| Deaths with a known killer              | 1116 / 1134 (**98.4%**)      |
| Players with a resolved `position`      | 10/10 in all 12 cases        |
| Rotation kills ≤15:00 under the §1 rule | 87 (24% of all early deaths) |
| …per match                              | median ~7, range 1–14        |

So v0 costs **zero vendor calls** and needs no refetch. If v0 is enough, the
item retires without ever paying for one.

## The product risk, and the design that answers it

A finding that says "the enemy midlaner killed nine times outside his lane"
reads as an **excuse**. That is not hypothetical: the founder's self-assessment
across the 12 golden cases already leans on external causes, and a feature that
hands him a well-sourced one makes the product worse while looking smarter.

The measurement that resolves it: of 61 enemy rotation kills across the 12
cases, **32 (52%) landed in the report player's own lane**. So the fact can be
anchored to the player's own game rather than presented as weather. v0 fires on
the player's lane and uses the rest of the map only as the comparison — never
the other way round.

## Scope

- **In scope:** one observation-only detector, `macro.rotations`; one pure
  function in `packages/core` that builds the rotation-kill log from a cached
  `Match`; its `DetectorContext` field; uk + en strings; a redundancy rule
  against `laning.deaths`.
- **Out of scope:** any prescription ("you should have pulled back", "your
  supports should have rotated"), any focus, any vendor call, any DB change,
  any web change (the report screen renders insights generically).

## Behaviour (the contract)

### A. The rotation-kill log (`packages/core/src/analysis/rotations.ts`)

`rotationKills(match, steamAccountId): RotationKill[] | undefined`

A **rotation kill** is a kill that satisfies the SPEC-0005 §1 rule exactly:

- the death is at or before `ROTATION_CUTOFF_SECONDS` (15:00);
- the killer's hero is resolved to a player with a resolved position;
- the killer's role is pos2 or pos3;
- the killer's assigned lane differs from the victim's assigned lane.

Both lanes come from `assignedLane` in `lessons/deathAttribution.ts`. The
rotator-role test is **extracted from `attributeDeaths` into one exported
predicate** and used by both — that file already warns that a second copy of the
lane table is how two rules silently disagree, and the same is true of the role
test.

```ts
export interface RotationKill {
  timeSeconds: number;
  killerHeroId: number;
  victimHeroId: number;
  /** The lane the rotation landed in — the victim's assigned lane. */
  lane: "top" | "mid" | "bottom";
  /** Killer is on the report player's team. */
  byPlayerTeam: boolean;
  /** Victim is the report player themselves. */
  victimIsPlayer: boolean;
}
```

_[implemented as: `lane: "top" | "mid" | "bottom"` became
`inPlayerLane: boolean`. The detector needs the comparison with the player's
lane, never the lane's name — evidence does not print it — so the field as
drafted would have shipped unread.]_

Returns `undefined` — never an empty array — when **any** of the ten players is
missing `deathEvents`, and when the report player's role is unresolved. Both are
all-or-nothing for the same reason SPEC-0025 gates the ward gap on all five
teammates: the finding states a **count**, and a payload missing one player
understates it silently. An understated count is a wrong number, not a partial
one. (Measured cost so far: zero — 12/12 frozen cases carry all ten.)

### B. The detector (`macro.rotations`)

Fires when **at least two enemy rotation kills landed in the report player's own
lane**. Always `kind: "observation"`, always `severity: "minor"`, **never a
focus** — being observation-only is also what keeps this wave safe beside
SPEC-0017, since the two then never contend for `pickFocus`.

Severity `minor` here means "worth reading", not "your fault". The report schema
has three severities and context has no home of its own; a fourth is a schema
change that waits for a second context finding to justify it (rule of three).

**Context is selected last, never displaces, and never counts toward the floor.**
`CONTEXT_INSIGHT_IDS` in `detectors.ts` names the finding, and `selectInsights`
appends context after the real selection, so it can neither push a finding out
nor shrink the strength budget. `analyzeMatch` judges the 4-insight floor on
substance only — a context finding filling the fourth slot would silence the
coverage note that explains why a report is short, which is padding by another
route.

_[added during implementation, not drafted: without this rule a clean won game
lost its "73% kill participation" strength, because the strength budget is
`max(2, MIN_INSIGHTS − majors − minors)` and one more minor shrinks it. The
corpus fire-rate counters could not see it; the golden set failed on it.]_

**The narrator never receives it.** `narratableInsights` withholds context the
way it already withholds IMP: handed the enemy's rotations, a model writes the
causal sentence that explains the player's game by someone else's — the tier-4
counterfactual this spec bans, arriving through the phrasing layer instead of
the detector. The template narrative skips it as a subject for the same reason.

_[added during implementation, not drafted. The judge average moved 3.35 → 3.46
across the change, which is inside the documented ±1.5-per-case noise and is
NOT offered as evidence for it — the argument stands on its own.]_

Evidence states, in this order:

1. how many enemy rotation kills landed in the player's lane, **with clocks**;
2. the hero that produced most of them, when one hero produced ≥2, by name;
3. the whole-map comparison: enemy rotation kills vs the player's team's.

It states nothing else. No cause, no counterfactual, no advice — tier-2 data
does not license "you should have" (the ladder), and an observation is permitted
to be facts and numbers alone («урок або мовчання»: facts are the base layer,
necessary and never sufficient).

The word used is **kills from rotations**, never "rotations". A rotation that
produced no kill is invisible to death events and always will be without a
replay parser. The count can therefore only **under**state — never overstate —
which is the direction an honest number is allowed to be wrong in.
_[The "always will be" clause is obsolete for playback-covered matches since
SPEC-0029 (2026-08-01) — captured positions corroborate rotations without a
parser; the amended non-goal below records the same. This detector's own copy
and rule are unchanged.]_

### C. The redundancy rule

`macro.rotations` is dropped only when all three hold:

1. every rotation kill in the player's lane is the player's **own** death;
2. every one of them falls **before 10:00**;
3. `laning.deaths` fired as `coaching`.

Then the player has just read those clocks under a heading that also taught them
something. Implemented in `dropRedundantRotationFinding` beside
`dropRedundantFarmFinding` in `detectors.ts` — the analyzer is the only place
that sees the other findings.

**Condition 2 is not decoration: the two windows differ.** `laning.deaths`
reports the laning phase (<10:00) and a rotation kill counts to 15:00, so a
death at 12:00 never appeared in the list the player read and cannot be a repeat
of it.

_[caught by the `docs-sync-reviewer` after the spec said "implemented": the code
tested only conditions 1 and 3, so a 12:00 rotation kill was dropped as "already
said" when it had not been said at all. Condition 3 also reads "a rotation
lesson" in the drafted wording — the code accepts any coaching `laning.deaths`,
and that is correct, because the rationale is the CLOCKS being printed (which
happens whenever it fires) rather than the lesson's source.]_

When a teammate is among the victims the finding survives, because "your lane
was the map's focus" is not the same fact as "you died twice".

### Errors / failure modes

- No player has `deathEvents` (pre-SPEC-0005 cache, unparsed match) →
  `rotationKills` returns `undefined` → the detector is silent. The
  data-coverage note already reports the gap; nothing new is needed.
- A death with `attacker: null` (1.6% measured) contributes nothing and is not
  counted anywhere.
- Positions unresolved for the killer or the victim → that kill is skipped. Both
  lanes must be known or the comparison is meaningless.

### Edge cases

- **A rotation kill in a lane, by a hero whose own lane is unresolved** — skipped.
  Silence beats a guessed lane.
- **The player themselves is the rotator** (they are pos2/pos3 and killed
  elsewhere) — counted in the team's number, exactly like any teammate. The
  finding is about the map, and pretending the player was not part of it would
  be a second, quieter lie.
- **A game shorter than 15:00** — the cutoff simply clips; no special case.
- **Both teams rotated equally** — still fires if two landed in the player's
  lane. The trigger is the player's lane, not the asymmetry.

## Acceptance criteria (testable)

- [x] `rotationKills` returns `undefined` when any of the ten players lacks
      `deathEvents`, and when the report player's role is unresolved.
- [x] `rotationKills` returns `[]` (not `undefined`) for a match where every
      player has death events and no kill meets the rule.
- [x] A kill by a pos2 in a lane that is not theirs, at 14:59, counts; the same
      kill at 15:01 does not.
- [x] A kill by a pos4 in a foreign lane does **not** count in v0.
- [x] A kill by a pos2 inside their own lane does not count.
- [x] A death with `attacker: null` never appears in the log.
- [x] `victimIsPlayer` and `byPlayerTeam` are set from the report player, and a
      teammate's death in the player's lane sets `victimIsPlayer: false`.
- [x] The detector is silent at one enemy rotation kill in the player's lane and
      fires at two.
- [x] The finding's insight has `kind: "observation"`, `severity: "minor"` and
      the finding carries **no** `focus`.
- [x] Evidence contains the count, every clock, and both whole-map numbers.
- [x] Evidence names the dominant rotator when one hero has ≥2 of the kills, and
      omits the name when no hero does.
- [x] The finding is dropped when all its kills are the player's own deaths and
      `laning.deaths` fired with a rotation lesson; it survives when a teammate
      is among the victims.
- [x] Both locales render; no string falls back to the other language.
- [x] `validateReportLessonGate` passes on a report containing the finding
      (an observation needs no `Lesson`).
- [x] Fixture tests cover fire / no-fire / missing-data, per the detector rule.
- [x] Adding the finding to a clean game removes none of its other insights and
      none of its strengths.
- [x] The 4-insight floor is judged without it, so a short report still gets its
      coverage note.
- [x] `narratableInsights` withholds it, exactly as it withholds IMP.

## Measured (2026-07-29, `pnpm report:candidates`, 1549 reports, 0 vendor calls)

| Question                                          | Answer                                                                                                                                                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fire rate of `macro.rotations`                    | **434 / 1549 (28.0%)**                                                                                                                                                                                                     |
| Reports carrying it that sit at the 7-insight cap | 37                                                                                                                                                                                                                         |
| Other detectors' counts, with this one shipped    | §1 111, §3 210, farm 163, cs@10 538, flatline 407, lane cs 329, vision gap 20 — **identical to SPEC-0024's independent measurement of the same corpus the day before this detector existed**, so it displaces none of them |
| Golden-set fire rate                              | 7 / 12 — a biased set, not a rate                                                                                                                                                                                          |

28.0% sits inside this codebase's normal band (cs@10 34.7%, flatline 26.3%,
lane cs 21.2%), so the trigger stays as drafted.

**Read this before quoting a number from this script.** Three earlier runs
during implementation reported farm 153 and lane cs 313 — for detectors this
change does not touch — while the two runs above, taken with
`dota-coach-postgres-1` up and warm, agree with each other and with SPEC-0024.
The corpus size (1549) and the benchmark line were identical in every run, so
the discrepancy is invisible in the output. **A single run of this script is not
a measurement**; run it twice and check the untouched detectors against a prior
spec before quoting anything.

**A lesson worth keeping, paid for twice.** The corpus counters said "displaces
nothing" and were believed for about ten minutes. They only track seven
detectors, and the finding was quietly costing a clean game its
kill-participation strength — caught by `pnpm eval`, not by the corpus. A
fire-rate table answers "how often", never "at whose expense"; the golden set is
what answers the second question. The second time was the numbers above.

## Fair-play check

Green, trivially. Post-match only; reads a Postgres-cached payload of a finished
match; zero vendor calls; no GSI, no game process, no files, no automation. The
data is the public match record both teams can already see on any stats site.

## Data & dependencies

- STRATZ `match.players.stats.deathEvents { time, attacker }` — **already
  selected** by `MATCH_FOR_REPORT_QUERY` and already cached. No query change, so
  no benchmark or cache warm-up is needed.
- `match.players.position` for role resolution — already selected.
- `assignedLane` and `ROTATION_CUTOFF_SECONDS` from
  `packages/core/src/analysis/lessons/deathAttribution.ts`, imported, not copied.
- New: `packages/core/src/analysis/rotations.ts`, one `DetectorContext` field,
  one detector, one entry in `packages/core/src/i18n/detectors.ts`.
  _[implemented as: also `CONTEXT_INSIGHT_IDS` + its handling in
  `selectInsights`, `analyzeMatch`'s floor check, `buildNarrative` and
  `narratableInsights` — see §B. And a `rotations` column in
  `apps/api/src/scripts/reportCandidates.ts`, without which the fire rate could
  not be measured at all.]_
- **No DB change, no migration** — which is why this item is safe in a wave
  alongside another track.

## The direction this is a first step toward (founder, 2026-07-29)

Stated during the handoff walkthrough, and recorded here because v0's
excuse-guard reads, on its own, as "the rest of the map is not our business" —
which is the opposite of the intent:

> **The aim is the whole map's activity. Sometimes the loss genuinely does not
> depend on the player, and a coach that can never say so is lying by omission.**

The guard and the aim are compatible, but only on one condition, and it is the
condition a future version must not lose:

- **Allowed:** stating what happened on the map, with numbers and timestamps,
  as facts about the GAME.
- **Banned:** offering those facts as the explanation of the player's own
  result. "You died three times because their mid camped your lane" is a
  tier-4 causal claim on tier-2 data, and it is also the sentence that turns a
  report into an alibi.

The difference is not tone, it is who the sentence is about. v0 leads with the
player's lane because that is the version of "the map was busy" the player can
still act on. A later version may widen the frame — SPEC-0021 freeze-frames and
the Phase-2 replay parser are what would earn it — but the ban on causal
attribution survives every widening.

## Non-goals / future

- **`isGank` corroboration** — belongs to the SPEC-0022 refetch batch, not here.
- **Rotations arriving by TP or the corner Twin Gates** (founder, 2026-07-29).
  Not a gap: the rule keys on the killer's assigned lane differing from the
  victim's, never on how they travelled, so a Twin Gate rotation already counts.
  What genuinely excludes those cases is the ROLE restriction below — a support
  save-TPing into a fight is exactly the pos4/pos5 hole.
- **pos4/pos5 rotators.** Measured: widening the rotator roles finds 114 kills
  instead of 87 (**+31%**), and a roaming pos4 is the archetypal rotation. It
  stays out of v0 only because the rule must have exactly one definition, and
  changing it changes death attribution too. That is a deliberate decision with
  a measured price, not an oversight — it is the first thing v1 should revisit.
  _[partially delivered by another route: SPEC-0029's positional rotation rule
  (2026-08-01) has no role clause at all — pos1/4/5 killers are 26% of its
  measured rotation deaths. The ROLE table here stays untouched.]_
- **Rotations that produced no kill** — invisible without a replay parser
  (ADR-0013). Permanently out of v0's reach, and the reason the count is named
  as kills. _[obsolete for playback-covered matches since SPEC-0029: captured
  positions make a kill-less rotation visible in principle — what is still
  missing is a report format with an anchor event for it (SPEC-0029 non-goal),
  so the count here rightly stays kills.]_
- **Any counterfactual** — "you didn't use the space", "you should have rotated
  back" — stays banned on tier-2 data by the insight ladder, at any version.
