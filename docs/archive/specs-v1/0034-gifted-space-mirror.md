> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0034 — «Подарований простір»: the mirror of space creation

- **Status:** approved — founder sitting 2026-08-03, as written; the open
  question below was answered **«ship»** at approval, so Stage B is
  unconditional. Unblocks v2.2 and v2.3. (Authored 2026-08-03.)
  **Stage A COMPLETE 2026-08-10** (wave v2.2, probe report at the end).
  **Stage B SHIPPED 2026-08-10 with a TIGHTENED trigger** — Stage A's rate came
  back 2.5–3× the deferral note's, the founder chose to tighten rather than ship
  or park, and the chosen rung fires on **34 of 141 matches (24.1%)**. All five
  queued decisions are answered inline in §Stage B. **The spec is COMPLETE.**
  Reach is smaller than rate and both are printed: the finding is trimmed by the
  7-insight cap on 8 reports, so it reaches the reader on 26 of 145 covered
  (17.9%).
- **Owner:** founder
- **Related:** SPEC-0030 (the direct detector this mirrors; §D4 recorded the
  deferral), SPEC-0029 (regions), SPEC-0021 (honesty rules inherited),
  ADR-0013 (playback coverage cap). ROADMAP: tier-3 track v2.

## Problem / why

SPEC-0030 taught the report to SEE the player creating space: holding a lane
alone while several enemies answer. The mirror — an ENEMY holding a lane
alone while several of US answer and nobody converts the numbers advantage —
was measured at **16.8% of the 131 playback-covered matches** and deferred
(SPEC-0030 §D4: «needs its own no-kill honesty work and has no coaching
mechanism yet»). That 16.8% is a sixth of covered games where the team paid
attention and got nothing for it — a real, positionally grounded pattern the
report currently cannot name.

## The measurement debt this spec settles first

The 16.8% came from the PROXIMITY probe (`findMirrorWindows` in
`apps/api/src/scripts/spaceProbe.ts:540-609`: radius/iso around the holder).
The direct detector REJECTED the proximity model with numbers — 57.7% of its
windows were the laning assignment, not a decision; attention is a
region-level phenomenon (SPEC-0030 probe findings). The mirror inherits that
rejection argument in full, so **the 16.8% may not be quoted as the mirror's
rate** — it is the proximity artifact's rate. Stage A re-measures on the
region model before any detector is written.

_[ANSWERED 2026-08-10 — see «Probe report — Stage A» at the end of this file.
The region model puts the mirror at **41.8–51.8%** of covered matches, 2.5–3×
the number above, which revises the «a sixth of covered games» framing in
§Problem rather than confirming it. Read that paragraph as history from here
on, and quote 41.8/51.8 anywhere the spec asks for the chosen-and-rejected
pair.]_

## Scope

- In scope: Stage A — the region-model re-measurement (offline, 0 vendor
  calls); Stage B — the `macro.gifted-space` observation, IF the founder's
  answer to the open question below is «ship».
- Out of scope: any coaching/prescriptive form (no mechanism exists — a
  fight/objective timeline would be needed to say what the right answer WAS);
  proximity-model anything; non-covered matches (playback-gated, same cap as
  every tier-3 detector).

## Behaviour (the contract)

### Stage A — region-model re-measurement (extends `spaceProbe.ts`, the kept probe)

Mirror the shipped run-finder with the sides swapped, reusing its constants
by import (never re-declared): an enemy hero is the HOLDER of a lane region
when they dwell there ≥ `SPACE_DWELL_MIN_SECONDS` (60) with their own allies
≥ `ISOLATION_MIN_DISTANCE` (20) away or absent for ≥ `SPACE_SOLO_MIN_SHARE`
(80%) of the window; OUR side's attention = viewer-team heroes' seconds in
that same region during the window, qualifying at
≥ `SPACE_ATTENTION_MIN_ENEMY_SECONDS` (45) from ≥2 of our heroes.

- **Conversion cut (the no-kill honesty core):** a window where the holder
  DIES to our side within the window or ≤15 s after it is a CONVERSION —
  excluded from «подарований» (we answered and it worked; that needs no
  lesson). Mirrors SPEC-0030 D1, where a died run is no strength.
- Dead-mask rule inherited verbatim: seconds where any counted hero is dead
  are excluded; a window with an interior viewer-death is dropped whole.
  _[widened at the 2026-08-10 sitting: the drop covers anyone of ours PRESENT
  in the region, not the viewer alone — see «The trigger AS SHIPPED» below,
  which is the list to implement against. This §Stage A text describes the
  MEASUREMENT's base trigger and is kept as the record of what was measured.]_
- Output table: rate over the covered corpus (matches with ≥1 unconverted
  mirror window / 131), per-window dwell + our-attention seconds + our
  farm-loss proxy (viewer-team csEvents in OTHER regions during the window,
  vs the match's own per-minute baseline), and the golden-capture examples
  named case by case (the «say which» rule).
- Both numbers — the new region rate AND the old 16.8% proximity rate — go
  into the Stage-B constant's comment (category-3 obligation: the chosen and
  the rejected value, measured).

### Stage B — the `macro.gifted-space` observation (conditional)

_[TRIGGER AMENDED 2026-08-10 by the founder, at the Stage A sitting — this is a
spec change, not an implementation detail, so it is written here before any code.
Stage A measured the trigger this section assumed at **51.8%** of covered
matches, and the «ship» answer of 2026-08-03 had been given against 16.8%. The
founder chose to TIGHTEN, then chose the rung, against a measured ladder where
each rung adds exactly one clause:_

| rung                                           | matches (of 141) |
| ---------------------------------------------- | ---------------- |
| any second counts, drop on the viewer's death  | 73 — 51.8%       |
| + a hero counts only at ≥15 s                  | 59 — 41.8%       |
| + drop on the interior death of anyone present | 45 — 31.9%       |
| **+ the viewer was actually THERE (≥1 s)**     | **34 — 24.1%**   |
| + holder dwell ≥90 s                           | 13 — 9.2%        |
| + our seconds ≥90                              | 12 — 8.5%        |

_**Chosen: 24.1%, 43 windows.** The two rungs below it were rejected for a
stated reason rather than for their size: 90 and 90 are fresh constants with no
corpus behind them, which `.claude/rules/analysis-quality.md` calls a guess
wearing a number. Every clause in the chosen rung was argued in the sitting —
and «the viewer was there» is a category (0 vs not-0), not a calibrated
threshold, so it spends none of the patch-resilience budget._

_So the trigger below gains three clauses: **(1)** a hero counts toward «≥2 of
ours» only with ≥ `SPACE_RESPONDER_MIN_SECONDS` in the region; **(2)** a window
is dropped when **anyone PRESENT** died inside it, not only the viewer;
**(3)** the viewer must have spent ≥1 s in the region — a finding about an
episode the player was not in is a different product from the strength it
mirrors, which is what Q5 of the walkthrough established._

_**Clause (2) means «anyone with a second in the region», NOT «any attender»,
and the difference is a measured 3 matches rather than a wording preference.**
«Attender» is this spec's word for the NAMED heroes of clause (1) — the ≥15 s
list that reaches the copy — so reading (2) through that vocabulary is the
natural mistake, and it is the mistake the implementation made: the finder then
fires on **37 of 141** matches where the founder took the decision on **34**.
The rung was chosen against the probe's semantics, so the probe's semantics is
the contract. Pinned by a fixture that spells this out
(`giftedSpace.test.ts`, «drops the window when someone PRESENT died, even below
the naming floor») and cross-checked in `spaceProbe.ts`, which now calls the
shipped finder so the two cannot drift again._

### The trigger AS SHIPPED, in one place

The clauses above extend §Stage A rather than replace it, and reconstructing
them from three sections was hard enough that a reader deserves the whole rule
in one list. A window qualifies when ALL of these hold:

1. An enemy dwells in a **lane region** for ≥ `SPACE_DWELL_MIN_SECONDS` (60),
   clipped to `t ≥ LANING_END_SECONDS` and **truncated at that enemy's own
   first death inside it** (`regionRuns` has no time-continuity check while the
   position stream pauses during death).
2. That holder is SOLO — nearest own LIVING teammate ≥ `ISOLATION_MIN_DISTANCE`
   (20) — for ≥ `SPACE_SOLO_MIN_SHARE` (80%) of the window.
3. Our side's living seconds inside that same region total
   ≥ `SPACE_ATTENTION_MIN_ENEMY_SECONDS` (45).
4. **≥ `GIFTED_MIN_ATTENDERS` (2)** of ours each have
   ≥ `SPACE_RESPONDER_MIN_SECONDS` (15) there.
5. The **viewer** has ≥1 s there.
6. NOT converted: the holder did not die **to us** inside the window or within
   `GIFTED_CONVERSION_GRACE_SECONDS` (15) after it. An unattributed holder
   death is not a conversion — decision (3) below.
7. Nobody of ours who was **present at all** died inside the window.

Fires on **34 of 141** matches complete by the finder rule (24.1%).

_**Founder decision (3), same sitting: the unattributed holder death is CLOSED
as moot, not answered.** The code keeps today's behaviour (no attribution ⇒ not
a conversion) and this is recorded as an absence of cases rather than a
judgement: 59 holder deaths land inside a window + grace and **0** of them lack
a killer. It reopens by itself on a source with weaker attribution._

_**Founder decision (4): the farm-loss denominator does not block Stage B**, and
the reason is that the evidence copy drafted below never carried a farm number —
it states presence and seconds. The denominator stays open for whoever wants to
add one; Stage A's ingredients are in the probe report.]_

- Fires on playback-covered matches with ≥1 unconverted mirror window;
  reports at most the single longest window.
- `kind: "observation"`, phase `macro`, severity `minor` always (a pattern to
  notice, not a verdict) — and it NEVER counts toward the coaching-rate
  (wave-8 rule; this is not a teaching source until a mechanism exists).
- Evidence carries only presence and numbers, never intent (SPEC-0021 rule,
  inherited by SPEC-0030): «{hero} сам тримав {лінію} {N} с; {A} і {B} з
  вашої команди провели там {M} с; розміну не сталося» — no «злякалися», no
  «мали вбити», no counterfactual. The uk/en templates land in the SPEC-0031
  catalog like every other insight.
- The narrator does not receive it (context-insight precedent, SPEC-0019 —
  handing a model the enemy's holding pattern invites the causal excuse the
  ladder bans). _[implemented as: the id joins `CONTEXT_INSIGHT_IDS`, which is
  what `narratableInsights` filters on. Consequence worth writing down because
  SPEC-0019 §B was authored when that list had ONE entry: when the 7-insight
  cap leaves room for only one context insight, `selectInsights` appends them
  in `DETECTORS` order, so `rotations` wins. Deterministic, and the rule a
  third context insight will meet.]_
- Missing playback ⇒ silent, counted in the data-coverage note exactly as
  the direct detector is.

### ⚠ The open question FOR THE FOUNDER at approval (both branches written)

> **ANSWERED at approval (2026-08-03): «ship».** Stage B proceeds as the
> observation below once Stage A's re-measurement lands. The branch text is
> kept for the record.

An unconverted mirror window is a fact without a lesson: we cannot say what
the right play was, only that numbers went one way and nothing came back.

- **Branch «ship» (recommendation):** ship Stage B as the observation above —
  it is honest, positionally grounded, and symmetric with the strength the
  product already leads with; the player sees both sides of the same coin.
- **Branch «park»:** accept Stage A's numbers into the spec, mark Stage B
  deferred until a fight/objective timeline gives a mechanism, and the spec
  stays approved-but-dormant. No third option; loosening the observation
  into advice is forbidden by the ladder either way.

## Acceptance criteria (testable)

- [x] Stage A report exists (committed, spaceProbe extension) with the
      region-model rate, the conversion-cut count, and per-golden-capture
      verdicts; the proximity 16.8% is quoted next to it as the rejected
      model's number.
- [x] Every constant in Stage A is IMPORTED from `spaceCreation.ts` /
      `regions.ts` / `rotationDeath.ts` (`ISOLATION_MIN_DISTANCE` lives in
      the last one — `spaceCreation.ts` imports it without re-exporting) —
      a re-declared threshold fails review by rule. _[implemented as: the
      MIRROR imports all five; the pre-existing candidate-B sweep in the same
      file keeps its parameterised copy, which the file's own header explains
      is the harness those constants' calibration comments cite — it must be
      able to run values the shipped code refuses. Two constants Stage A
      needed and the shipped finder does not have are declared locally and
      named as open: `MIRROR_CONVERSION_GRACE_SECONDS` (15, this spec's own
      number, measured beside the shipped 5) and `MIRROR_MIN_ATTENDERS` (2,
      this spec's own number).]_
- [x] (Stage B) Given a covered match with an unconverted mirror window, when
      the report is composed, then `macro.gifted-space` appears as
      observation/minor with both timestamps and all three numbers, in both
      locales, and the narrator prompt does not contain it.
- [x] (Stage B) Given the window's holder died to our side inside/≤15 s after
      it, then the detector is silent — pinned by fixture both ways.
- [x] (Stage B) Given an uncovered match, then silence + the data-coverage
      note — pinned.
- [x] `pnpm report:candidates` gains a `gifted` column; coaching-rate
      unchanged (stated in the Done entry with the printed pair).
- [x] Fair-play wording sweep covers the new templates (no intent verbs).

## Fair-play check

Green. Post-match analysis of captured playback of finished matches; no live
data path exists (capture is the weekly operator CLI). Nothing here can
advise during a game.

## Data & dependencies

`match_playback` (SPEC-0026) via `mapStratzPlayback`; region geometry from
SPEC-0029 (`packages/core/src/analysis/regions.ts`); constants from
`packages/core/src/analysis/spaceCreation.ts`; csEvents attacker semantics
(settled, SPEC-0030) for the farm-loss proxy — `npcId` stays banned
(SPEC-0035 is its probe). No vendor calls anywhere; no DB changes.

## Non-goals / future

A coaching form («треба було розміняти/відступити») — requires a
fight/objective timeline mechanism that does not exist; explicitly deferred,
not designed around. Multi-window listing (one longest window only — the
SPEC-0030 `MAX_LISTED` restraint precedent). Cross-match «ти часто дариш
простір» aggregation — cross-match rules (SPEC-0002 hygiene) would apply and
nothing licenses it yet.

## Probe report — Stage A, the region-model re-measurement (2026-08-10)

`pnpm probe:space -- --account 1088267496`, 0 vendor calls, offline over the
banked corpus. **145 playback-covered matches**, of which **141 are complete
by the FINDER's rule** (positions AND death data for all ten) — that strict
denominator is the headline's, because Stage B ships on the finder; the loose
one is printed beside every rate. 259 windows pass the imported trigger before
any cut.

_[corrected before the report was used, by `code-reviewer`: the first run of
this measurement did not end a window at the HOLDER's own death. `regionRuns`
has no time-continuity check and the position stream pauses while a hero is
dead, so a holder who died mid-lane and respawned into the same lane produced
ONE window spanning the gap — counting our presence as attention denied to an
enemy who was not on the map. The window is now truncated at the holder's first
death inside it, the same treatment `findPressureRuns` gives the viewer and the
same shape as the shipped D1. **36 of 259 windows are cut short by it** and 3
fell below the dwell minimum entirely (262 → 259). Every per-window number
below is the corrected one — and the headline did not move at all, which is
worth stating plainly: the defect was real, and it was not what produced the
rate.]_

### The number the spec was waiting for, and it is not the one it assumed

| model                                           | rate                            |
| ----------------------------------------------- | ------------------------------- |
| region model, a hero counts with any second     | **73/141 — 51.8%**              |
| region model, a hero counts with ≥15 s          | **59/141 — 41.8%**              |
| region model with no ≥2-attender clause (bound) | 84/141 — 59.6%                  |
| REJECTED proximity model (`findMirrorWindows`)  | 16.8% — never the mirror's rate |

**The mirror is 2.5–3× more common than the deferral note assumed**, and that
changes the premise of this spec rather than confirming it. The problem
statement reads «a sixth of covered games where the team paid attention and got
nothing for it». On the model this spec itself mandates it is **two in five at
best, one in two at worst** — and SPEC-0030's own calibration comments treat
that band as the place a finding stops being a fact (47.3% was rejected there
as «a wave and a half — starts to outrun the fact»).

Nothing here decides what follows: whether Stage B still ships as written,
ships on a tightened trigger, or parks, is a founder call and is queued. What
Stage A does settle is that **16.8% may not be quoted anywhere**, including in
the Stage-B constant's comment the spec asked for — the pair to carry there is
41.8/51.8 against the rejected 16.8.

### The cuts, each measured on its own

- **Cut short by the holder's own death** (before any cut below): 36 of 259.
- **Converted** (holder died to us ≤15 s): 58 of 259 windows. At the shipped
  `SPACE_DEATH_AFTER_RUN_SECONDS` (5) it would be 50 — so this spec's own 15 s
  grace is worth 8 windows, and it is a second local constant with no corpus
  behind it (flagged, not resolved).
- **Interior VIEWER death** (the spec's rule): 77 of 259.
- **Interior death of anyone PRESENT** (the wider reading, OPEN RULE 2, and the
  one that shipped): 100 of 259 — it would additionally drop **39 of the 124**
  windows that survive today. «Present» is any second in the region, not the
  ≥15 s naming floor; the ladder above was measured that way.

### The three rules Stage A was required to RAISE — measured, not decided

1. **How a hero qualifies toward «≥2 of ours».** Any second → 51.8% of
   matches; ≥ `SPACE_RESPONDER_MIN_SECONDS` (15 s) → 41.8%. The clause is
   load-bearing either way: without it the rate is 59.6%, and the golden
   captures show why — several surviving windows had a single one of our
   heroes in the lane, which is not a mirror of anything.
2. **Scope of the interior-death drop.** Viewer-only is the spec's text and
   the number above; any-attender costs 39 further windows (−31%).
3. **Does an unattributed holder death count as a conversion?** **Moot on this
   corpus**: 59 holder deaths fall inside a window + grace and **0 of them are
   unattributed**. The rule can be written either way today without moving a
   single number; it becomes real only on a source with weaker attribution.
4. **The farm-loss denominator** (raised by the queue alongside the three).
   Stage A ships INGREDIENTS, not a normalised proxy — see below.

### The farm-loss proxy: ingredients only, deliberately

Per unconverted window (any-second reading, n=124; the viewer-team cs stream
is complete on **124 of 124**, so nothing is omitted here today):

| ingredient                    | p25 | p50 | p75 | p90 |
| ----------------------------- | --- | --- | --- | --- |
| our cs in OTHER regions       | 20  | 29  | 44  | 58  |
| our cs INSIDE the held region | 7   | 12  | 19  | 26  |
| window length (s)             | 67  | 79  | 99  | 130 |

Normalising these against «the match's own per-minute baseline» is the
denominator question above, and picking one here would be the same defect the
wave immediately before this one spent a commit removing: a number that looks
measured and is chosen.

### Anatomy, and one fact Stage B has to answer for

Dwell p50 79 s (p90 130); our seconds in the region p50 87 (p90 185); our
attenders p50 3. By lane: bottom 54, top 38, mid 32.

**The viewer personally spent 0 s in the region in more than a quarter of these
windows** (viewer seconds p25 = 0, p50 = 10). The copy this spec drafted is
already team-shaped («{A} і {B} з вашої команди провели там {M} с»), so it does
not lie — but a finding shown to a player who was not there is a different
product decision from the strength it mirrors, and it is queued with the rest.

### The golden captures, case by case (any-second reading)

| match          | windows | unconverted | note                                                                                 |
| -------------- | ------- | ----------- | ------------------------------------------------------------------------------------ |
| 8842816425     | 2       | 1           | Night Stalker mid 17:15–18:20, 4 attenders                                           |
| 8865035960     | 2       | 1           | Snapfire bot 42:46–44:34                                                             |
| **8879735392** | 2       | **2**       | **the WK case** — Ember Spirit mid 17:38, Ursa bot 41:16, viewer present 36 s / 34 s |
| 8890274107     | 0       | 0           | —                                                                                    |
| 8898385147     | 5       | 2           | Dawnbreaker twice                                                                    |
| 8900814909     | 3       | 2           | viewer 0 s in both                                                                   |
| 8900951296     | 2       | 2           | Lina top, Rubick bot                                                                 |
| 8901170402     | 0       | 0           | —                                                                                    |
| 8901261840     | 1       | 0           | converted                                                                            |

The WK case fires twice with the viewer actually in the lane, which is the one
capture where the mirror reads as the founder's own experience rather than as a
team statistic.
