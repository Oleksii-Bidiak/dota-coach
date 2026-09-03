> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the 9.6% disable tail against the big-fight confound — measure who it blames

- **Status:** implemented 2026-08-13 — the measurement IS the deliverable, as
  §Scope pre-committed. §D fired **(iii) «не розділилось»** (3+ co-present
  66.2% against the 70% rule), and §C answered its own question with a NO in
  the opposite direction — the tail does not shrink as bracket rises, it grows
  (9.1% → 12.8%), which by §C's own sentence forbids a detector regardless of
  §B. No detector shipped, no follow-up spec licensed. Approved — founder,
  2026-08-12 (shortlist top-3)
- **Owner:** founder
- **Related:** SPEC-0049 (the length measurement that found the tail and
  named its own debt: «конфаунд "велика бійка" НЕ міряний»), the 2026-08-12
  sitting protocol (Q1 of the SPEC-0049 block — the confound explained),
  `.claude/rules/analysis-quality.md` (conservative triggers; relative
  beats absolute), `docs/PRODUCT.md` story W1.

## Problem / why

SPEC-0049 measured: 9.6% of deaths carry ≥5 s of disable in their last 10 s
(median 2.0 s) and called the tail «можна вчити». The claim is unproven
until the confound is controlled: a chain of control from three heroes
measures the ENEMY TEAM's coordination and the draft's disable weight, not
the victim's mistake. A detector built on the uncontrolled tail would blame
players for being focused — the confidently-wrong counterfactual
analysis-quality exists to prevent. This spec buys the verdict, not a
detector.

## Scope

- **In scope:** the conditioned re-measurement (§B), the bracket-relative
  read (§C), and a written verdict against pre-registered outcomes (§D).
- **Out of scope:** any detector, any insight, any UI — a follow-up spec is
  licensed ONLY by outcome (ii) of §D.

## Behaviour (the contract)

### §A Facts already measured — do not re-derive

1. SPEC-0049's published numbers: presence 75.4%; tail 9.6% of deaths with
   ≥5 s disable in the last 10 s; median 2.0 s; add→remove pairing proven
   by the 0.000 s identity on 8,469 intervals; BKB residue 21 deaths = 1.4%
   of 1,474. Its denominators are the ones to reuse — a changed denominator
   is a changed question.
2. Positions are banked at 1 Hz per alive hero on the SAME parses that
   carry the modifier stream (one `ParsedReplay`, one door).
3. The corpus now spans four public rank bands plus the account cohort
   (SPEC-0052 wave), so a per-band read has data.

### §B Crowd, measured without a new constant

For every death in SPEC-0049's tail population (and, as the control group,
every non-tail death with modifier coverage): count ENEMY heroes co-present
with the victim at the death-time position sample.

- Primary crowd measure — **region co-presence**: enemies whose sample at
  death time falls in the SAME `regionAt` region as the victim. This reuses
  the shipped region vocabulary and introduces NO new threshold (the
  analysis-quality category-3 obligation is paid by construction).
- Sensitivity check — radius 16 grid units (the proximity model SPEC-0030
  measured and REJECTED for gifted-space; used here ONLY as a sensitivity
  column, labeled as the rejected model, never as the primary).
- A death whose position sample is missing at death time is COUNTED and
  excluded honestly (the SPEC-0027 completeness rule), never imputed.

Report, for tail vs non-tail deaths: the crowd distribution {0–1, 2, 3+}
co-present enemies, plus disable-seconds by crowd bucket.

### §C The relative read

Tail share (≥5 s in last 10 s) **per rank band**, with sample sizes beside
every cell (windows rule). The question it answers: does the tail shrink as
bracket rises? A tail that is flat across brackets is a property of Dota's
fights, not of skill — and no detector may be built on it regardless of §B.

### §D Pre-registered outcomes — decided before the numbers exist

- **(i) Teamfight verdict.** ≥70% of tail deaths sit in the 3+ bucket AND
  the ≤1 bucket holds <15% → the tail measures enemy coordination. Verdict:
  no detector, ever, from this framing; EVENT-SOURCES and the SPEC-0049
  report get the closure note.
- **(ii) Solo-catch candidate.** ≥30% of tail deaths sit in the ≤1 bucket →
  «пійманий соло під повний ланцюг» exists as a population. A FOLLOW-UP
  spec may then design a teaching source, bracket-relative, with its own
  gates — this spec still ships nothing.
- **(iii) Neither.** The middle ground is a recorded «не розділилось» —
  named, numbered, and left; not massaged toward (i) or (ii).

The thresholds above are pre-registered decision rules (the kill-rule
discipline of SPEC-0045 §C), fixed here so the data cannot pick them.

## Acceptance criteria (testable)

- [x] Offline probe, 0 vendor calls, over the SPEC-0049 population with its
      denominators reproduced first (the control that must match before
      anything new is claimed: 9.6% and 1,474 reprint or the run stops).
      _[`pnpm probe:disable-crowd`. The control reprints **1,474 deaths,
      9.6% tail and 75.4% active-at-5 s** and the run refuses to print
      anything else if it does not — `process.exit(1)` before the first new
      number. **This spec had to say which population, because the corpus
      moved under it**: SPEC-0049 ran on 16 matches on 2026-08-11 and the
      SPEC-0052 wave took the modifier stream to 192 the next day. Founder
      decision 2026-08-13: **control on 16, measurement on 192** — so §B and
      §C stand on one denominator (§A.1) and §C's per-band read exists at all
      (§A.3). The 16 are selected by `fetched_at` before the wave and their
      ids are printed.]_
- [x] Crowd distributions printed for tail and non-tail, both crowd
      measures, missing-sample count stated. _[3 deaths of 16,304 excluded
      for a stale victim sample, 0 for a missing enemy stream.]_
- [x] Per-band tail table with sample sizes (§C). _[All four bands, 41–54
      matches each — every cell above the windows rule.]_
- [x] §D verdict stated against the pre-registered numbers, one of
      (i)/(ii)/(iii), in the spec and in BACKLOG. _[**(iii)**, computed by
      `verdictOf` from constants rather than argued in prose.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` delta ZERO (nothing user-facing changed).
      _[`lint` 12/12 turbo tasks, `test` 6/6 (547 api tests). The
      coaching-rate delta is ZERO **by construction**: the diff is two
      `apps/api/src/corpus` modules with their tests, one probe script, two
      `package.json` lines and docs — nothing under
      `packages/core/src/analysis`, no `detectors.ts`, no locale file.]_

## Fair-play check

Green — post-match banked replay data; measurement only.

## Data & dependencies

Banked modifiers + positions (same parses); `regionAt` from
`packages/core`. No migration, no new banking.

## Non-goals / future

The detector itself (outcome (ii)'s follow-up spec, if earned); death
attribution beyond disables; any live surface.

---

## Probe report — the tail is crowded, and it does not shrink with skill (2026-08-13)

`pnpm probe:disable-crowd`, **0 vendor calls**, over the 192 banked matches
that carry the modifier stream. No detector, insight id or i18n key was added
and nothing under `packages/core/src/analysis` was touched, so the
coaching-rate delta is **ZERO by construction**.

**The headline, stated before the tables that produce it: §D's pre-registered
rule came back (iii) «не розділилось», and §C closed the direction anyway.**
66.2% of tail deaths have three or more enemies in the victim's own region —
four points short of the 70% rule (i) needed, while (i)'s other half passed
and (ii) was never close. But §C asked whether the tail shrinks as bracket
rises and the answer is the opposite: it **grows**, 9.1% in Herald+Guardian
against 12.8% in Legend+Ancient. §C's own sentence — «a tail that is flat
across brackets is a property of Dota's fights, not of skill — and no detector
may be built on it regardless of §B» — therefore fires. Nothing is licensed
here, and (ii)'s follow-up spec is not earned.

### The two populations, and why this spec needed a founder decision

SPEC-0049 measured on **16 matches / 1,474 deaths** on 2026-08-11. The
SPEC-0052 wave landed on 2026-08-12 and took the modifier stream to **192
matches / 16,304 deaths**. §A.1 says reuse SPEC-0049's denominators; §A.3 and
§C need the wave's bands; §B's control group is «every non-tail death **with
modifier coverage**». Those cannot all be one population.

**Founder decision 2026-08-13: control on 16, measurement on 192.** The
reference rows are selected by `fetched_at` before the wave — a rule, not a
list, with the reprint below as the proof it selected the right rows — and
their ids are printed by the run.

A consequence worth recording where the next reader will hit it: **`pnpm
probe:death-state` no longer reproduces the SPEC-0049 report on its own.** Its
query is «every row carrying modifiers», which is now 192 rows, so it prints
16,304 deaths and marks its own control `DIFFERS`. That is the population
changing, not the instrument, and the reference subset is the only place those
numbers still live.

### The control — SPEC-0049's population, reprinted first

| quantity                         | measured | SPEC-0049 |
| -------------------------------- | -------: | --------- |
| hero deaths                      |    1,474 | 1,474 ✓   |
| tail (>5 s union in the last 10) |     9.6% | 9.6% ✓    |
| a disable ACTIVE within 5 s      |    75.4% | 75.4% ✓   |

| window | began |       | active |       |
| ------ | ----: | ----: | -----: | ----: |
| 3 s    |   836 | 56.7% |  1,038 | 70.4% |
| 5 s    | 1,027 | 69.7% |  1,112 | 75.4% |
| 10 s   | 1,197 | 81.2% |  1,223 | 83.0% |

Pairing on the reference rows: **8,469 intervals · 0 open-ended · 11 orphan
removes · 0 missing `modifierElapsedDuration` · residual 0.000 s at median and
p95** — every figure of SPEC-0049 §A, unchanged.

The run **exits before printing anything else** if any of the three top rows
drifts — the death count exactly, the two shares by more than 0.05 pp. That is
acceptance criterion 1 implemented rather than promised.

_The tail is compared with `> 5 s`, not `≥ 5 s`, and this is not a rounding
preference:_ SPEC-0049's 9.6% is the population of its `5–10 s` BUCKET, whose
edges are inclusive upper bounds, so a death carrying exactly 5.000 s sits in
`2–5 s` there. This spec's «≥5 s» prose names those same rows; using the
bucket's own edge is what makes the 142 reprint.

### The measurement population — the same control, widened

| quantity                         |                    value |
| -------------------------------- | -----------------------: |
| matches read                     |          192 (0 skipped) |
| hero deaths                      |               **16,304** |
| tail                             |        **1,781 — 10.9%** |
| union disabled seconds           | median 2.0 s · p90 5.2 s |
| intervals · open-ended · orphans |        105,728 · 3 · 163 |
| residual median / p95            |        0.000 s / 0.000 s |

The widening moved the tail by **1.3 pp** (9.6% → 10.9%), and both readings sit
inside SPEC-0049 §C's «≲15% of deaths» bound. The pairing properties survive
12× the corpus: 3 open-ended adds in 105,728 intervals, and the duration
measure remains a lower bound by exactly the 163 orphan removes (0.15%).

**The 1 Hz grid was measured rather than assumed: 100.0% of 4,338,567 position
samples fall on a whole second.** That matters because the whole crowd measure
rests on it — see below.

### §B — the crowd at the death

Judged **16,301 of 16,304** deaths. Excluded and counted: **3** with no fresh
victim sample, **0** where an enemy hero has no position stream at all.

**The one judgement call in this run, and a review caught it being half
right.** Our parser emits one sample per **ALIVE** hero per whole second, so a
dead hero's last-known position is their corpse — and `lastKnownAt`, whose
documented contract is «a gap means the hero stood still», would have counted
corpses as co-present enemies. The first version answered that with sample
AGE alone: fresher than one second (the emission period) ⇒ alive. **That is
correct for a hero killed minutes ago and wrong for one killed a fraction of a
second before the victim** — samples land on whole seconds, so an enemy killed
at 99.6 s still holds a 99.0 s sample, which is 0.9 s old at a victim dying at
99.9 s. The error therefore concentrated in multi-kill teamfights, which is
precisely the population this spec exists to interrogate.

Fixed before the numbers below were quoted anywhere: a hero counts as living
only if the hero-death stream shows no death of theirs between their last
sample and the moment. **369 enemy-slots were rejected as corpses that
freshness alone would have counted**, and every one of them could only ever
have ADDED to a crowd count — so the first reading was biased upward by
roughly a point, in the direction that flatters rule (i).

Enemies alive AND sampled at the death, printed because a `0–1` cell has to be
read against how many enemies were even available:

| half     | median | p10 | all five alive |
| -------- | -----: | --: | -------------: |
| tail     |      4 |   3 |          47.2% |
| non-tail |      5 |   3 |          50.1% |

**PRIMARY — region co-presence** (`regionAt`, shipped vocabulary, no new
threshold):

| co-present |     tail (>5 s) |    non-tail | tail disable-s p50/p90 |
| ---------- | --------------: | ----------: | ---------------------- |
| 0–1        |   232 **13.0%** | 3,160 21.8% | 6.1 s / 7.5 s          |
| 2          |       370 20.8% | 4,505 31.0% | 6.0 s / 8.0 s          |
| 3+         | 1,179 **66.2%** | 6,855 47.2% | 6.1 s / 8.2 s          |
| total      |           1,781 |      14,520 |                        |

**SENSITIVITY — within 16 units.** The proximity model SPEC-0030 measured and
**REJECTED** for gifted-space, printed to show whether the reading flips and
never allowed to vote:

| co-present |     tail (>5 s) |    non-tail |
| ---------- | --------------: | ----------: |
| 0–1        |    119 **6.7%** | 2,597 17.9% |
| 2          |       348 19.5% | 4,651 32.0% |
| 3+         | 1,314 **73.8%** | 7,272 50.1% |

**The two models agree on the direction and disagree on the verdict, and that
is worth stating rather than burying.** Both say a tail death is markedly more
crowded than an ordinary one — the tail's solo bucket sits well under the
non-tail's on either measure (13.0% against 21.8% by region, 6.7% against
17.9% by radius). But on the rejected radius model the numbers are 73.8% and
6.7%, which would have satisfied **both halves of rule (i)**. §B names the
region measure as the primary and this report obeys that; the honest summary
is that at this margin the verdict is model-dependent, and the model that
votes was chosen before the numbers existed.

Two further readings the tables support:

- Tail deaths have **fewer** enemies alive than ordinary ones (median 4 vs 5,
  all five alive 47.2% against 50.1%) and **more** of them on the victim. The
  crowding is not an artefact of more enemies being available.
- Disable seconds barely move across crowd buckets (6.0–6.1 s median in all
  three). A long chain is not noticeably longer when three enemies deliver it
  than when one does — so «how long you were disabled» does not encode «how
  many were on you», and the two measures are genuinely independent.

### §C — the relative read, and the answer that closes the direction

| band            | matches | deaths | tail |     share | median disable-s |
| --------------- | ------: | -----: | ---: | --------: | ---------------: |
| Herald+Guardian |      54 |  4,923 |  449 |  **9.1%** |            1.7 s |
| Crusader+Archon |      52 |  4,656 |  513 |     11.0% |            2.0 s |
| Legend+Ancient  |      45 |  3,584 |  458 | **12.8%** |            2.2 s |
| Divine+Immortal |      41 |  3,141 |  361 |     11.5% |            2.2 s |

Every cell is above the windows rule (41–54 matches, 3,141–4,923 deaths). Band
is the match's own bracket PAIR from STRATZ's lobby average; the replay's
per-player rank tiers are **not** read — ADR-0019 gate 2 is closed.

**The tail does not shrink as bracket rises.** It is lowest in the lowest band
and highest in the third, and the top band sits above the bottom two. Stated as
a correlate rather than a cause (`analysis-quality.md`): the players who are
supposed to be better at not dying to chains carry MORE of these deaths, not
fewer — which is what one would expect if the quantity measures the enemy
team's ability to deliver a chain rather than the victim's mistake.

§C's own rule was written for a flat tail and its consequence applies to a
rising one with more force: **no detector may be built on it regardless of §B.**

### §D applied — which rule fired

| rule            | needs | measured  |
| --------------- | ----- | --------- |
| (i) 3+ bucket   | ≥ 70% | **66.2%** |
| (i) 0–1 bucket  | < 15% | 13.0% ✓   |
| (ii) 0–1 bucket | ≥ 30% | 13.0%     |

**(iii) NEITHER — «не розділилось», recorded and left there.** (i) failed by
one of its two halves and by four points; 1,247 of the 1,781 tail deaths
would have had to sit in the `3+` bucket and 1,179 do. The middle ground is
not massaged toward either side, which is the entire purpose of writing the
numbers down before the data existed — a threshold of 65% would have produced
a confident «teamfight» verdict from the same table, and nobody would have
been able to see that it had been chosen afterwards.

**What is NOT written, deliberately:** §D gives the closure note — «no
detector, ever, from this framing» — to outcome **(i)**, and (i) did not fire,
so that sentence appears nowhere. What EVENT-SOURCES and the SPEC-0049 report
DID get is the outcome that actually happened, because both of them stood on a
forward reference this run resolves: EVENT-SOURCES said the tail «earned a
future spec rather than a detector here», and SPEC-0049 told whoever opened it
to «kill that confound first». Leaving those pointing at nothing would be
drift, not restraint.

**What is closed anyway, and by which clause:** §C. A detector on this tail is
forbidden by the bracket read, independently of the crowd numbers. Outcome
(ii) — the only thing that could have licensed a follow-up spec — needed 30% in
the solo bucket and measured 13.0%, which is well under the ordinary death rate
of 21.8%. **«Пійманий соло під повний ланцюг» is not a population this corpus
has**: a long chain is something a team does to you, and the higher the
bracket, the more often it happens.

The reusable output is the shape of the question, not the answer: a duration
that looks like a mistake should be cross-tabbed against how many opponents
delivered it AND against bracket, before anybody writes the sentence «you
should have played that differently».

**And one about instruments.** The corpse defect above was found by review, not
by the run — every internal check the probe makes was passing, because a
corpse and a living enemy are the same row to a position stream. What would
have caught it earlier is the question this repo already asks of joins and
asked here only of the pairing: _what does this construction do at the edge it
was built for?_ The freshness rule was designed against «killed minutes ago»
and never tested against «killed half a second ago», which is the case a
teamfight is made of.
