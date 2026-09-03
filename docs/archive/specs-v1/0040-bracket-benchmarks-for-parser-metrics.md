> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: Bracket benchmarks for parser-only metrics — the duel becomes a comparison

- **Status:** implemented 2026-08-06. **Read the result before the design:
  the coaching-rate did NOT move — 381/1606 (23.7%), the same number
  SPEC-0039 left** — and the duel now fires on **4** of the founder's 149
  parsed reports where the constants fired on 8. This wave bought
  patch-resilience and bracket coverage, not reach: the trigger is now
  grounded in 2,464 duels across four bracket pairs instead of a hardcoded
  −6, and p10 is stricter than that constant was. Anyone reading this spec
  for "what did it gain" should read that sentence and not the tables.
- **Owner:** Oleksii
- **Related:** **ADR-0017** (our own corpus becomes a benchmark source — the
  decision this spec implements), SPEC-0039 (the duel this re-bases),
  SPEC-0037 (the parser), SPEC-0004 (the public rank-band cohorts this reads),
  ADR-0005 (benchmarks aggregate by bracket PAIR), ADR-0014 (benchmarks cannot
  be patch-scoped, so they are dated), ADR-0006 (caching),
  `.claude/rules/analysis-quality.md` (threshold categories — the whole reason
  this exists)

## Problem / why

SPEC-0039's trigger is a **calibrated threshold**: `DUEL_LOST_GAP = -6`,
`DUEL_LOST_DENY_RATE = 0.05`. Both carry their measured fire rates, so they are
honest — but `.claude/rules/analysis-quality.md` is explicit that a comparison
beats a threshold _"not because it is more accurate, but because it does not
rot"_: when a patch moves the game, both sides of a comparison move together
and the verdict stays true with nobody editing anything. A constant does not.

Until now there was nothing to compare against, because no vendor computes
this metric — it needs denies and per-second positions, and STRATZ `csEvents`
carry neither. The corpus does: **521 public-cohort matches are inside the
57-day replay window and unparsed**, sampled per rank band, with cohort names
that already match the bracket pairs vendor benchmarks use.

## What was measured before this spec (2026-08-06)

| fact                                                   | number                                           |
| ------------------------------------------------------ | ------------------------------------------------ |
| founder corpus / parsed                                | 1606 / 149                                       |
| his matches inside the window — **all already parsed** | 147 → nothing to acquire                         |
| older than 57 days: replays gone **forever**           | 1459                                             |
| **public cohorts in window and unparsed**              | **521**                                          |
| storage per parsed match                               | **923 kB** → 521 ≈ 481 MB against a 20 GB budget |
| OpenDota calls                                         | ~2/match ≈ 1042 against a 3000/day cap           |

Two operational facts the same measurement produced, both already fixed
(`719a5a2`, `5896062`): `--entitled` reads an **empty** subscriptions table and
was a documented weekly duty that did nothing, and a single CDN connect timeout
killed a four-hour run because `TypeError: fetch failed` travelled through
`stopOrThrow`.

## What the acquisition measured (2026-08-06) — region 2 is not downloadable

The first public-cohort run found a class of matches our URL scheme cannot
fetch, and the finding is clean enough to state as a fact rather than a
suspicion: **43 of 43 failures were region 2**, with 403 (31) and 418 (7)
from the CDN, while every other region downloaded normally alongside them —
79 China, 54, 26, 10, 3, 2, 1, 1. The first five samples suggested a
throttle; the larger sample refuted that, because a throttle would not sort
itself by region.

Region 2 is **91 of the 521** public-cohort matches (17.5%), so the usable
sample is **~430** — comfortably above what four bracket pairs need.

**Those 91 are NOT retired.** `.claude/rules` and SPEC-0037 hold 502 as the
only status measured to be permanent, and retiring a match on an unmeasured
one would throw away replays that may simply need a different host. The cost
of leaving them is one OpenDota salt call each per run (~91 against a
3000/day cap) — small, visible, and preferable to a guess. Revisit if the
same 403 is still there after the next window rolls, which would make it a
property of the region rather than of the moment.

## The premise broke, and what replaced it (2026-08-06)

The 521 public replays were acquired — and produced **almost no duels**. STRATZ
resolves `position` for **1%** of public-cohort player-slots against 82.8% of
the founder's, so `laneOpponentOf` could not pair anybody: 448 parsed matches
yielded 686 duels, of which 658 were already the founder's own 149.

The data was there under different fields the query has fetched since
2026-07-29 and the zod schema silently dropped: `lane` (SAFE/MID/OFF) and
`role` (CORE/…) fill **89.5%** of public slots and **86.1%** of the founder's,
against `position`'s 82.8%.

**Founder decision (2026-08-06): adopt the vendor lane**, with the
role-derived one as fallback — reversing SPEC-0029's deliberate deferral of
exactly this field. What made it safe rather than a gamble is the agreement
measurement: where both exist they agree on **99.8% of 4,970 player-slots**,
so the change moves almost nothing that already worked. It lives behind one
seam, `laneOf` / `isLaneCore`, because SPEC-0029's reason for the deferral —
two rules silently disagreeing about who was in which lane — is still right.

**What it covers, and what it does not.** The seam feeds lane PAIRING:
`laneOpponentOf`, and through it `laning.lane-cs-diff` and the duel.
`attributeDeaths` (SPEC-0005 §1) and `rotationKills` (SPEC-0019) still read
`assignedLane` directly and deliberately — their thresholds were calibrated
against that rule, and a field agreeing 99.8% of the time is not a reason to
silently re-base a shipped calibration. Moving them is its own wave with its
own measurement.

Result: **504 parsed matches, 2,464 core duels, all four bracket pairs
admitted** (868 / 702 / 586 / 308) against 686 duels and two pairs before.

### Two findings that change how the result should be read

- **The gap distribution does not vary by bracket at all** — p10 −7, p25 −4,
  p50 0 in every one of the four pairs. So the bracket comparison buys
  patch-resilience, which is what the rule asked for, and **not**
  rank-discrimination. Only the deny half varies, and mildly (median 16.7% at
  Herald+Guardian against 20.0% elsewhere).
- **The trigger got tighter, not wider.** p10 fires on **19.9%** of the 2,464
  judged duels against **35.3%** at p25 and 22.2% for the old constants.

## Scope

- In scope: a generated per-bracket-pair table of the duel's distribution; the
  script that builds it; the duel's trigger becoming a comparison; the
  absolute constants demoted to a named fallback; en/uk copy that states the
  bracket and the sample size.
- Out of scope: any metric a vendor already serves (ADR-0017 rule 1); a
  per-account historical reference (a future addition, not a replacement);
  automatic regeneration of the table; patch-scoping, which ADR-0014 already
  settled as impossible.

## Behaviour (the contract)

### The table

`pnpm duel:benchmarks` recomputes, from **every** parsed match — not only the
public ones, since the founder's 149 are the same kind of evidence — the duel
for every core player with a resolvable lane opponent, grouped by the bracket
pair of **the match itself** (`match.bracket`), never by the cohort label. A
match's own bracket is the fact; how it entered the corpus is an accident of
sampling.

Per bracket pair it emits: gap percentiles (p10/p25/p50), deny-rate
percentiles (p25/p50/p75), and `sampleSize`. Written to a generated file in
`packages/core`, marked "GENERATED — do not edit by hand", with the build date
in the header (ADR-0014: our corpus spans patches too).

**A pair below the minimum sample is ABSENT from the table, never present with
zeros.** Absent means "we cannot answer this", which is true; zeros would be a
fabricated comparison, which `.claude/rules/analysis-quality.md` forbids
outright.

### The trigger

The duel is lost when the player sits **at or below their bracket's p10** on
either half. `ctx.bracket` already exists on `DetectorContext`.

_[corrected 2026-08-08: this paragraph and AC 1 below said **p25** while the
status header, the findings and the shipped code all said p10
(`laneCreepDuel.ts` reads `bench.gapP10`). The percentile was swept like any
other threshold and p10 won — it fires on 19.9% of 2,464 judged duels against
35.3% at p25, i.e. p25 would have been LOOSER than the constant it replaced.
The spec text was never updated from the draft. Recorded rather than silently
edited, because `.claude/rules/documentation.md` makes the doc the source of
truth: a contract that disagreed with the code for two days is the failure
mode that rule exists to prevent, and the code was the correct half here.]_

**The zero-sum trap, stated so it cannot be implemented wrongly:** the
last-hit gap is zero-sum _within a match_ — both sides of every pair are in
the pool — so the bracket MEDIAN gap is 0 by construction and comparing
against it would say nothing. The informative statistic for that half is the
player's **position in the distribution**. The deny rate is not zero-sum (both
players may deny), so its median is a real reference.

When the bracket is unknown, or its pair is missing from the table, the
detector falls back to the SPEC-0039 constants, which keep their calibration
comments. The rules call a fallback ladder "category 3 in disguise", so it is
named as one in the code rather than treated as a neutral default.

### Output

Unchanged in shape from SPEC-0039 — same insight id, same `Lesson`, same
mechanism split. What changes is what the copy may say: it names the bracket
and the sample size, which is the half a threshold could never state.

### AMENDED 2026-08-08 — the copy reports a STANDING, and never says "at your rank"

_[founder decision, asked with the flat table in front of him: report the
player's own position in the distribution rather than a pass/fail against a
bar.]_

**What forced it.** The shipped table says `gapP10 −7, gapP25 −4, gapP50 0` in
**all four** bracket pairs, and `denyRateP10 0.0000` in all four. The mechanism
is right and stays (ADR-0014: a comparison does not rot), but the sentence it
produces — _"Міряно проти ліній Legend+Ancient… 702 дуелей на **твоєму
ранзі**"_ — implies a rank-specific standard that this measurement says does
not exist. Naming the bracket is accurate; implying the bar moved with it is
not.

**The trap in "just report the percentile".** The trigger fires only at or
below p10, so for every insight that fires the standing is *by definition* the
bottom tenth — a number that never varies is not a report of position. The tail
therefore needs one more point, and exactly one: **p05**. At 308–868 duels per
pair that is 15–43 samples below the bar, which is thin but real; p02 would be
6–17 and is refused for the same reason `DUEL_MIN_SAMPLE = 100` exists.

**The contract:**

- The table gains `gapP05` and `denyRateP05`. Percentiles only — never a mean,
  for the zero-sum reason above.
- The finding gains a `standing` of `"tenth"` (at or below p10) or
  `"twentieth"` (at or below p05), computed per firing half and reported for
  the worse of the two.
- **The trigger does NOT move.** It still reads p10, so the fire rate stays
  19.9% of judged duels. `.claude/rules/analysis-quality.md` forbids buying a
  higher coaching-rate with a weaker gate; this wave changes the FORM of the
  evidence, not the bar, and the before/after rate is stated in the Done entry.
- **The word "percentile" never reaches the player, in either locale.** The
  founder — the target user — asked what one is. A term the reader has to be
  taught is a term the copy cannot use: it says _"з десяти таких ліній у твоєму
  бракеті ти відіграв гірше за дев'ять"_, and for the deeper band _"гірше за
  дев'ятнадцять із двадцяти"_.
- The sample size stays (ADR-0017: a comparison without one is not one), and
  the bracket pair is still named — as the POOL the standing is measured in,
  which is what it honestly is.

**⚠ Superseded by `9ce8cc5` the same day** — the corpus was re-parsed for
SPEC-0041 and the table rebuilt on 471 matches / 2,280 duels
(868 / 582 / 314 / 516). All four pairs still clear the 100-duel minimum, so
nothing dropped, but the sample sizes below are a dated snapshot and must not
be quoted as current.

**Measured after implementing (2026-08-08, `pnpm duel:benchmarks`,
`pnpm report:candidates`, 0 vendor calls both):**

| pair | duels | gap p05 | p10 | deny p05 | p10 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Crusader+Archon | 868 | **−9** | −7 | 0.0000 | 0.0000 |
| Divine+Immortal | 586 | **−10** | −7 | 0.0000 | 0.0000 |
| Herald+Guardian | 308 | **−9** | −7 | 0.0000 | 0.0000 |
| Legend+Ancient | 702 | **−9** | −7 | 0.0000 | 0.0000 |

- **p05 is the first number in this table that varies by bracket at all** —
  Divine+Immortal's deep tail is one creep worse than everyone else's. One
  creep on 586 duels is not a finding to build copy on, and it is recorded
  because the flatness of every other row is what this amendment exists for.
- **The deny half has no tail resolution**: p05 and p10 are both 0.0000 in
  every pair, so `standingOf` refuses the deeper band whenever the two bars are
  equal rather than reporting a precision the sample does not contain.
- **Fire rate unchanged, as required**: `lane-duel: 4` of the 149 parsed
  reports, coaching-rate **381/1606 (23.7%)** — identical before and after.
  The gate did not move; only the sentence did.

## Acceptance criteria (testable)

- [x] Given a match whose bracket pair is in the table and a player at or
      below its p10 gap, the insight fires; given a player above it, nothing.
- [x] Given a bracket pair absent from the table, the detector uses the
      SPEC-0039 constants and the copy does not claim a bracket comparison.
- [x] Given an unknown `ctx.bracket`, same fallback, no throw.
- [x] The generated table omits any pair below the minimum sample size, and
      the script prints what it omitted and why.
- [x] The table's every row carries `sampleSize`, and the rendered copy states
      it — a comparison without its `n` fails review.
- [x] `pnpm duel:benchmarks` is deterministic: two runs over one corpus
      produce byte-identical output.
- [x] Every emitted insight passes `validateReportLessonGate` and carries a
      digit in its action, in both locales (the SPEC-0039 regression).
- [x] `pnpm probe:lane-duel` and `pnpm report:candidates` are re-run and the
      new fire rate and coaching-rate delta are stated.

## Fair-play check

**Green, and worth stating because the data is other people's.** Every input
is a FINISHED public match, downloaded from Valve's own replay service after
the game ended and parsed locally — the same read-only post-match activity as
our own replays. No game memory, no injection, no input automation, no game
files. Nothing here runs during a live match; a bracket aggregate cannot even
be about a match in progress.

**Privacy contract unchanged.** These rows land in `match_replay_derived`,
which is keyed by match and retained (matches are events, not user data —
BACKLOG 2026-08-05), and which the GDPR export already excludes. Nothing
per-account is stored, and the shipped artefact is an aggregate of hundreds of
duels, not a record about any person.

## Data & dependencies

- Reads: `match_replay_derived`, `matches`, `corpus_labels`. Writes: one
  generated file in `packages/core`. **0 vendor calls.**
- Reused: `findLaneCreepDuel`, `laneOpponentOf`/`assignedLane`, `regionAt`,
  `bracketPairUp`, `readDerivedCreepDeaths`/`readDerivedPlayback`, and the
  generate-with-`--write` shape of `creepDecodeTable.ts`.
- Acquisition uses `pnpm replay:acquire -- --cohort <name>` (`719a5a2`).

## Non-goals / future

- A per-account historical reference ("you, last month") — allowed by the
  rules and genuinely useful, but it answers a different question and does not
  replace a bracket.
- Automatic regeneration. The table is a snapshot; the trigger to rebuild it
  is an operator's, and the header's date is what makes staleness visible.
- Extending the same treatment to melee/siege creeps or neutral camps, which
  need either more streams or a decode the ADR-0015 ban still blocks.
