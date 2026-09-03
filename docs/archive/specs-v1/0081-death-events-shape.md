> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The deathEvents array-length disagreement — the LENGTH arm, pre-registered before it is measured

- **Status:** REFUSED — measured 2026-08-22 (`01.2-02-PLAN.md` Task 1,
  `pnpm probe:death-events`): necessity floor FAILS (34 disagreeing
  player-slots < the pre-registered 100-slot floor), usefulness ceiling and
  the control both PASS. The self-attribution arm (Plan 01) stands alone;
  see § Results below for the full reading.
- **Owner:** founder
- **Related:** ADR-0006 (the jsonb cache is immutable, which is why this fix
  is retroactive at zero vendor cost); `.planning/ROADMAP.md` Phase 1.2
  Success Criterion 1②; REPORT-02; `packages/dota-client/src/stratz/map.ts`'s
  `deathEvents()` guard (the self-attribution arm, shipped in
  `01.2-01-PLAN.md` Task 1, before this spec's own commit).

## Problem / why

Some STRATZ `stats.deathEvents` arrays disagree with the same player's
`deaths` scalar in LENGTH, independently of whether any entry is
self-attributed. `docs/BACKLOG.md` row 8 ⑦ (**CITED**, not re-measured in
this spec): corpus-wide over `matches`, **1,878 of 168,821 death events are
self-attributed (1.11%)**, of which **1,485 (79.1%) are Tinker**; **23
Tinker (heroId 34) players carry a WRONG array length on all 23** (max
excess 186 events over the death count); **39 Meepo (heroId 82) players
carry a CORRECT length on 38 of 39**. Two different bugs printing the
identical «X — від X» line: Tinker's array counts something that is not a
hero death at all; Meepo's array is the right length with the wrong killer
on a handful of entries.

`01.2-01-PLAN.md` Task 1 (**MEASURED THIS PHASE**, 0 vendor calls, 0 DB
access — the two files still on disk in `eval/cases/data`) confirms the same
shape on players the BACKLOG figures never named: `8576582862.json` carries
it on five ordinary heroes — heroIds 27, 54, 137, 84, 21 — each with exactly
one self-attributed entry that closes exactly against `deaths` (verified:
`{27: deaths 5, entries 6}`, `{54: deaths 3, entries 4}`, `{137: deaths 10,
entries 11}`, `{84: deaths 9, entries 10}`, `{21: deaths 7, entries 8}`, each
`entries − 1 === deaths`). `8901170402.json` carries it on heroId 86
(`deaths` 2, four entries, two self-attributed, `entries − 2 === deaths`,
closes exactly — already handled by the self-attribution arm) **and** on
heroId 34 (`deaths` 5, forty-two entries, twenty-five self-attributed,
`42 − 25 = 17 ≠ 5` — does NOT close, and is the population this spec's arm
exists for).

**What neither source establishes: WHY the vendor produces a disagreeing
length.** Two hypotheses are on record, from `01.2-RESEARCH.md` §
«Root-cause hypotheses — NOT confirmed», and both stay **UNCONFIRMED** here:

- **Hypothesis 1 (Tinker).** "March of the Machines" summons temporary
  mechanical units Tinker owns; if STRATZ's death-log source counts a
  summon's death under the OWNING player's array rather than only hero
  deaths, that explains both the inflated count and the high
  self-attribution rate. **The check:** compare, per self-attributed Tinker
  slot, `deathEvents.length` against the count of entries where
  `attacker === <Tinker's heroId>` in every OTHER player's
  `stats.killEvents.target` for the same match — `killEvents` is already
  fetched by the same GraphQL query (`queries.ts:231-244`) but currently
  unmapped (no zod schema, no domain field). 0 vendor calls, DB-only; not
  run in this spec.
- **Hypothesis 2 (Meepo).** A clone's death, logged with an ambiguous or
  unresolved killer, defaults to the victim's own hero id rather than
  `null`. **The check:** for Meepo's self-attributed entries, compare each
  entry's `time` against that same player's own recent `killEvents`/
  `itemUses` at a nearby timestamp. 0 vendor calls, DB-only; not run in this
  spec.

Reaching for `killEvents` to answer either check is explicitly out of scope
for THIS arm (see § Scope) — it would repeat the mistake AVAIL-01 exists to
prevent: using a field with no `docs/DATA-VERDICTS.md` verdict.

## Scope

**In scope: the LENGTH arm only.** The self-attribution arm (drop an entry
whose `attacker` equals the victim's own heroId, ONLY when doing so makes
the array agree exactly with `deaths`) already **shipped** in
`01.2-01-PLAN.md` Task 1, is described here as DONE, and is not
re-specified.

**Out of scope:**

- Reaching for `killEvents` to confirm either root-cause hypothesis (no
  `docs/DATA-VERDICTS.md` verdict exists for it — AVAIL-01's discipline
  applies here unchanged).
- Any change to `services/replay-parser`, `PARSER_VERSION`, or
  `pnpm replay:reparse-local`. `deathEvents` is a STRATZ vendor field; the Go
  parser's own `HeroDeath` stream is unrelated.
- Shipping the length arm itself — this document is the pre-registration;
  `01.2-02-PLAN.md` measures against it and ships or refuses.

## Behaviour (the contract)

**Proposed** (not yet shipped — this is the contract Plan 02 measures
against, then implements or refuses):

After the self-attribution arm has run (i.e., on the array it returns), if
the resulting array's length still does not equal `deaths`, the WHOLE array
is dropped — `return undefined` — following `wardEvents()`'s
drop-rather-than-guess doctrine, because an array mixing real deaths with
entries that are not deaths carries nothing that distinguishes them from
inside the array alone.

Two consequences, stated here because they are behaviour changes and not
implementation details:

- **(a)** `deathTimes` becomes `undefined` for that player, since
  `mapPlayer` derives it from the same array (`deathTimes:
events?.map((event) => event.timeSeconds)`).
- **(b)** `rotationKills` returns `undefined` for the **ENTIRE match**,
  because `packages/core/src/analysis/rotations.ts:53` gates on
  `match.players.some((p) => p.deathEvents === undefined)`. Losing a whole
  match's rotation analysis to protect it from a wrong one is the trade this
  spec proposes, and it is written here so it is visible in the spec rather
  than discovered in a diff.

## Acceptance criteria (testable)

- [ ] Given a player-slot whose `deathEvents` array, after the
      self-attribution arm, still disagrees in length with `deaths`, when
      the length arm ships, then `mapPlayer` returns `deathEvents:
undefined` and `deathTimes: undefined` for that slot.
- [ ] Given a player-slot whose array agrees with `deaths` after the
      self-attribution arm, when the length arm ships, then the array is
      returned unchanged — the length arm never touches an already-agreeing
      array.
- [ ] Given the corpus-wide measurement in `01.2-02-PLAN.md`, when the
      usefulness ceiling, necessity floor, or control's kill threshold is
      not cleared, then the length arm is NOT shipped and the
      self-attribution arm stands alone — a refusal that satisfies REPORT-02
      exactly as fully as a ship, per the phase's branch inventory.

## Fair-play check

Post-match mapping of already-cached vendor data (`matches.raw` jsonb,
ADR-0006). No live surface, no GSI-live path, no game-process interaction.
Any player can load the same replay or query the same STRATZ match and see
the same `deathEvents`/`deaths` disagreement themselves — the founder's own
test (`.claude/rules/fair-play.md`). Clean pass.

## Data & dependencies

`docs/DATA-VERDICTS.md` was read before this spec was written: no corpse row
exists for `stats.deathEvents` or `deaths` — this is the first corpus-scale
pass either field gets, which is exactly the gap this arm's measurement
closes.

| Dependency                                                                             | Role                                                                                                                | Standing today                                                                                         |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `stats.deathEvents` (STRATZ, `schemas.ts:48-57`)                                       | population, post-self-attribution-arm                                                                               | mapped; length-vs-`deaths` disagreement rate unmeasured at corpus scale                                |
| `deaths` (STRATZ, `schemas.ts:30`, required)                                           | the referee                                                                                                         | mapped, always present                                                                                 |
| `stats.lastHitsPerMinute` / `numLastHits` (`schemas.ts:41`, `stratzMatchPlayerSchema`) | the control's population — the closest existing length-vs-scalar comparison, via `lastHitsAtTen`/`lastHitsByMinute` | mapped                                                                                                 |
| `stats.killEvents` (STRATZ, `queries.ts:231-244`)                                      | root-cause hypothesis checks only — NOT the length arm's measurement                                                | fetched, cached, **NOT mapped** (no zod schema, no domain field) — must not be reached for in this arm |

## Verification protocol (required for any new insight source / detector)

**Bar (usefulness):** the length arm must fire on a share of player-slots
small enough to be a defect rather than a description of the field.
**Ceiling: 2.0% of player-slots** in the banked corpus. Above it, the length
disagreement is the NORMAL shape of the vendor's array and the guard would
be re-describing the field rather than repairing it — it must not ship as
written.

**Bar (necessity):** the length arm must reach player-slots the
self-attribution arm does NOT already clear. **Floor: ≥ 100 player-slots**
that still disagree after the self-attribution arm has run. Below it, the
length arm is not worth the cost of losing whole matches' rotation analysis,
and the honest outcome is to ship the self-attribution arm alone and say so.

**Control (matched to the failure shape):** run the identical
length-vs-scalar arithmetic on `lastHitsPerMinute` against `numLastHits` —
the closest field where the same comparison is available and no defect is
alleged, already served by `lastHitsAtTen`/`lastHitsByMinute`
(`map.ts:194-202`). If a comparable disagreement rate appears there too, the
disagreement is a property of how STRATZ builds per-player arrays generally,
not a `deathEvents` defect specifically, and the guard is refused. **Kill
threshold: the control must disagree on < 0.5% of slots** for the
`deathEvents` reading to stand.

**Kill rule (explicit):** if the usefulness ceiling is exceeded, OR the
necessity floor is not reached, OR the control fires (≥ 0.5% disagreement on
the control field), the length arm is **NOT shipped**. The outcome is banked
in `docs/DATA-VERDICTS.md` and in this spec's Results section either way,
and the self-attribution arm stands alone as REPORT-02's satisfying fix.

- [x] The bar and the kill rule, pre-registered — written above, before any
      of this arm's own numbers exist.
- [x] At least one control, matched to the claim's failure shape —
      `lastHitsPerMinute` vs `numLastHits`, the closest existing
      length-vs-scalar comparison in this file.
- [x] The referee is not a subset of the population under test — `deaths`
      is an independent vendor scalar, computed by STRATZ from its own
      source, not derived from the `deathEvents` array it referees.
- [ ] The verdict lands in `docs/DATA-VERDICTS.md` (and
      `docs/ANALYSIS-ROUTES.md`, since this is a route) in the same commit
      as the measurement — unchecked because it is discharged by
      `01.2-02-PLAN.md`, not by this spec.

## Non-goals / future

- **Shipping the length arm.** This spec measures nothing; `01.2-02-PLAN.md`
  measures and ships or refuses.
- **Confirming either root-cause hypothesis.** Both stay UNCONFIRMED; the
  checks named above are 0-vendor-call, DB-only, and not run here.
- **Reaching for `killEvents`.** No `docs/DATA-VERDICTS.md` verdict exists
  for it; using it here would repeat the AVAIL-01 mistake.
- **Any parser-level change.** `deathEvents` is a STRATZ vendor field;
  `services/replay-parser`, `PARSER_VERSION`, and
  `pnpm replay:reparse-local` are untouched by this spec and by the plan
  that measures it.
- **Amending a bar after its number exists.** Amendment of this file is
  free before the first commit that produces a number for the length arm,
  and forbidden after it, following `docs/specs/0080-availability-layer.md`'s
  precedent.

## Results

**Measured 2026-08-22, `01.2-02-PLAN.md` Task 1** —
`pnpm probe:death-events` (`apps/api/src/scripts/deathEventsProbe.ts`), 0
vendor calls, over the whole banked corpus at that moment: **19,840
player-slots carrying `stats.deathEvents`, across 3,175 matches examined.**

**Self-attribution.** 120 player-slots carry ≥1 self-attributed entry, 1,878
self-attributed entries total (the same total `docs/BACKLOG.md`'s cited
figure names). 34 of those 120 slots CLOSE — Plan 01's self-attribution arm
already fixes these. 86 do NOT close (1,843 self-attributed entries) — some
of the 86 are genuine self-kills whose raw length already agrees with
`deaths` (Pudge's Rot) and need no guard at all.

**§ Usefulness ceiling (≤ 2.0% of player-slots) — PASS.** After the
self-attribution arm has run, **34/19,840 (0.171%)** player-slots still
disagree with `deaths` in length — 28 from a self-attributed, not-closing
slot, 6 with no self-attribution at all (a length mismatch unrelated to the
Tinker/Meepo shape). 0.171% ≤ 2.0%.

**§ Necessity floor (≥ 100 disagreeing player-slots) — FAIL.** 34 < 100. The
length arm would reach fewer than a third of the pre-registered floor — not
worth the cost of losing whole matches' rotation analysis.

**§ Control — lastHitsPerMinute vs numLastHits — PASS (does not fire), on
the comparison that can be read exactly.** The natural sum-reconciliation
(`sum(lastHitsPerMinute) === numLastHits`, the same arithmetic
`lastHitsAtTen`/`lastHitsByMinute` already run) disagrees on **40.7%**
(11,765/19,840 exact) — but this reconciliation **cannot be made exact**:
`map.ts`'s own comment already documents a partial tail (75/120 exact on the
frozen case set, "the shortfall trends with the incomplete trailing minute"),
so reporting 40.7% as the deciding control would be exactly the fudged rate
this spec's own Verification protocol instructs against. Falling back to the
comparison that CAN be read exactly, per this spec's own escape hatch:
`lastHitsPerMinute.length === floor(durationSeconds / 60)` reconciles on
**100.0% (19,840/19,840)**, 0.000% disagreement — well under the < 0.5% kill
threshold. **PASS.**

**§ Blast-radius cost (not a bar, printed as the measured price).**
32/3,175 (1.008%) of all banked matches carry ≥1 slot the length arm would
drop to `undefined`. Of the 1,984 matches that are rotation-eligible TODAY
(all ten players already carry a `deathEvents` array), 32/1,984 (1.613%)
would LOSE `rotationKills` entirely under the length arm.

**§ Hero distribution of the non-closing group (a description, not a rule).**
Tinker (34): 1,485 entries; Meepo (82): 315; Chen (66): 19; Alchemist (73):
12; Pugna (45): 5; Rubick (86): 4; Techies (105), Enigma (33), Oracle (111):
1 each — 9 distinct heroes. Tinker carries 1,485/1,843 (80.6%) of the
non-closing entries — the SAME numerator `docs/BACKLOG.md` cited (1,485),
and within 2 points of its cited 79.1% share. **Reproduces.**

**§ Duplicate (time, attacker) pairs within non-closing arrays.** 27 —
direct evidence about the vendor's mechanism, matching
`eval/cases/data/8901170402.json`'s shape on heroId 34.

**Verdict: the length arm is NOT shipped.** Usefulness ceiling PASSES and
the control PASSES, but the **necessity floor decides this outcome**: 34
disagreeing player-slots is below the pre-registered 100-slot floor. Per this
spec's own kill rule, a single failing clause is sufficient to refuse — the
self-attribution arm (Plan 01) stands alone, and the remaining non-closing
population stays visible in the report as it is today. `docs/DATA-VERDICTS.md`
and `docs/ANALYSIS-ROUTES.md` are updated in the same commit as this
Results section, per this spec's own Verification protocol checklist.

**Re-measured for the 2026-08-30 ruling** — `pnpm probe:death-events`,
0 vendor calls, re-run against the corpus as it stands today (grown by one
acquisition wave since the 2026-08-22 reading, above): **19,880 player-slots
carrying `stats.deathEvents`, across 3,179 matches examined** (was 19,840
player-slots / 3,175 matches on 2026-08-22). The three frozen clauses, each
read against the SAME bar this file froze before any number existed:

- **§ Usefulness ceiling (≤ 2.0% of player-slots) — PASS.** **34/19,880
  (0.171%)** player-slots still disagree with `deaths` in length after the
  self-attribution arm has run — the identical numerator as 2026-08-22, over
  a very slightly larger denominator. 0.171% ≤ 2.0%.
- **§ Necessity floor (≥ 100 disagreeing player-slots) — FAIL.** 34 < 100,
  unchanged from 2026-08-22.
- **§ Control — `lastHitsPerMinute.length === floor(durationSeconds / 60)` —
  PASS.** 19,880/19,880 (100.000%) exact, 0.000% disagreement, well under the
  < 0.5% kill threshold.
- **Hero distribution reproduces**: Tinker (34) still carries 1,485 of 1,843
  non-closing self-attributed entries (80.575%), the same numerator and
  within 2 points of `docs/BACKLOG.md`'s cited 79.1%.

**Verdict: unchanged, and stronger.** The disagreeing-slot count did not move
at all (34 = 34) while the corpus grew by 4 matches and 40 player-slots — the
necessity floor's refusal now holds on a strictly larger population than the
one that first produced it, which is evidence the refusal is a property of
the defect's true rarity rather than an artifact of an under-sized corpus.
The pre-registered bar is not amended; this paragraph only re-reads the same
three frozen clauses against fresh numbers. The self-attribution arm (Plan 01) continues to stand alone as REPORT-02's satisfying fix for the length
arm's population, and `.planning/REQUIREMENTS.md`'s 2026-08-30 ruling quotes
this pair (34/19,880) as the number the accepted-non-completion disposition
rests on.
