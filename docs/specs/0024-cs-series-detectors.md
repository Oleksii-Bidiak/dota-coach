# Spec: Farm flatline + lane-opponent CS difference

- **Status:** draft — awaiting founder approval
- **Owner:** wave 2, sole owner of the detector catalog for that wave
- **Related:** SPEC-0009 (minute-bucket benchmarks), ADR-0012 (why this exists
  instead of an OpenDota integration), ADR-0004 + `.claude/rules/analysis-quality.md`
  (the insight ladder and «урок або мовчання»)

## Problem / why

`stats.lastHitsPerMinute` is a per-minute CS series, cached for every match
since day one — 51 entries on a 51-minute game, increments not cumulative,
`sum(series) === numLastHits` on the frozen WK case. **Two detectors read two
values out of it:** `laningLastHits` takes cs@10, `farmSpeed` takes one later
minute. Everything between is discarded.

The report can therefore say "you finished 22% below the bracket" but never
_when_ it went wrong. Tier-2 data exists precisely to localize in time
(`.claude/rules/analysis-quality.md` rung 2), and we are not using it for that.

A second, cheaper gap: **every player's series is already mapped** onto
`PlayerPerformance`, and only the report player's is read. The direct lane
opponent is a stronger reference than a bracket average — it is the actual game,
same patch, same draft, same lane — and it costs nothing.

## Scope

- **In:** two new detectors over cached data, zero vendor calls; their i18n
  strings; a corpus measurement of both fire rates.
- **Out:** anything needing `playbackData` (perishable, ~20% corpus coverage —
  ADR-0013); gold/XP series (SPEC-0022 must widen the query first); any
  prescription about _why_ farm stalled; a focus/`GameFocus` for either detector
  (see Non-goals).

## Behaviour (the contract)

### A. Farm flatline (`mid.farm-flatline`)

Finds the worst window where the player's CS accrual fell far behind the
bracket's over the same minutes.

**Inputs:** `player.lastHitsByMinute` (cumulative, `[t]` = CS at `t:00`),
`ctx.benchmark.minutes[].lastHits` (cumulative bracket average),
`ctx.durationSeconds`, `ctx.role`.

**Trigger — all must hold:**

| condition                   | value                                                   | why                                                                |
| --------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------ |
| role is a core              | `isCore(ctx.role)`                                      | a support at 1 cs/min is not stalling; same guard `farmSpeed` uses |
| window length               | ≥ 4 consecutive minutes                                 | 3 minutes is one lost teamfight                                    |
| window ends by              | `comparisonMinute(durationSeconds)`, capped at 35       | benchmark has no bucket past 35                                    |
| bracket is actually farming | bracket gain ≥ 3 cs/min across the window               | otherwise everyone is fighting and a "stall" is meaningless        |
| player fell behind          | player gain ≤ **35%** of bracket gain across the window | a hard deficit, not a wobble                                       |

Both series must have a bucket at **both** window edges — `benchmarkAtMinute`
returns the exact minute or nothing, never the nearest (SPEC-0009).

**Output:** the single longest qualifying window; ties break toward the larger
deficit. `kind: "observation"`, `severity: "minor" | "major"` (major at ≤ 15% of
bracket gain). Evidence names the window as a clock range, the player's CS in
it, and the bracket's — e.g. «12:00–16:00: 6 cs, у бракеті ~28».

**Dead time is reported when it is known and material.** If `player.deathTimes`
exists and the player was dead for ≥ 25% of the window, the evidence appends the
dead time. This is a fact from the same payload, not an inference — and it is
the difference between "your farm stalled" and "your farm stalled because you
spent 2:10 of it dead", which the player can verify.

**It stays an observation either way.** Tier-2 localizes; it does not license
"die less" or "farm better" — the canonical banned defect. A prescription needs
tier-3 (where you were, what the lane looked like), which is `playbackData` and
out of scope here.

**Relationship to `farmSpeed` — the more specific wins.** Both may qualify on
one match and would say the same thing twice. When flatline fires, `farmSpeed`
is suppressed: flatline carries the same deficit plus a timestamp. If flatline
does not fire, `farmSpeed` is unchanged. (Same principle as §2 matchup cards
beating the generic §1 action.)

### B. Lane-opponent CS difference (`laning.lane-cs-diff`)

**Inputs:** `player.lastHitsAtTen`, `match.players[]` with `role` and
`isRadiant`, both sides' `lastHitsAtTen`.

**The opponent is derived, never guessed.** Reuse the lane assignment that
SPEC-0005 §1 already relies on — pos2 → mid, pos1/pos5 → safe, pos3/pos4 → off,
by side. The counterpart is the enemy player in the **same physical lane** whose
role is a core. That yields pos1↔pos3 and pos2↔pos2 without a hand-written
pairing table.

**Trigger — all must hold:** the player is a core; exactly one enemy core shares
the lane; both have `lastHitsAtTen`; `|Δ|` ≥ **15 cs**.

Zero or two matching enemy cores ⇒ **silence**. A role swap or an unresolved
role is exactly the ambiguity the rotation rule refuses to guess through, and
the same conservatism applies.

**Output:** `kind: "observation"`, `severity: "minor" | "major" | "strength"`
(strength when the player leads by ≥ 15). Evidence carries both numbers, the
opponent's hero name, and 10:00.

### Errors / failure modes

Neither detector throws. Missing series, missing benchmark bucket, unresolved
role, ambiguous lane ⇒ the detector returns `undefined` and the gap is already
covered by the existing data-coverage note. **Numbers are never estimated to
fill a hole** (SPEC-0009 §B).

### Edge cases

- Series shorter than the match (it covers whole minutes only) — a window may
  not extend past `lastHitsByMinute.length - 1`.
- `lastHitsByMinute` is `undefined` when the series could not be reconciled with
  `numLastHits` (1 of 120 frozen-case players). Detector stays silent.
- Pre-horn entries and minute 0 are legal; the window arithmetic uses cumulative
  differences, so a `[0]` of 0 is harmless.

## Acceptance criteria (testable)

- [ ] Given a series where CS is flat from 12:00–16:00 while the bracket gains
      22, when analyzed as a core, then `mid.farm-flatline` fires with severity
      `major` and evidence containing "12:00" and "16:00".
- [ ] Given the same series but a 3-minute flat stretch, then it does **not**
      fire.
- [ ] Given a flat window where the bracket also gains < 3 cs/min, then it does
      **not** fire.
- [ ] Given no benchmark bucket at a window edge, then it does **not** fire.
- [ ] Given a support role, then it does **not** fire.
- [ ] Given the player dead for ≥ 25% of a qualifying window, then the evidence
      states the dead time; given < 25%, it does not.
- [ ] Given both `farmSpeed` and `mid.farm-flatline` qualifying, then only
      `mid.farm-flatline` appears in `report.insights`.
- [ ] Given a pos1 with 30 cs@10 and a single enemy pos3 with 52, then
      `laning.lane-cs-diff` fires with both numbers in the evidence.
- [ ] Given two enemy cores assigned to the same lane, then it does **not** fire.
- [ ] Given either side missing `lastHitsAtTen`, then it does **not** fire.
- [ ] Both detectors pass `validateReportLessonGate` in **both locales**.
- [ ] **Fire rates measured over the corpus before merge**, reported as
      SPEC-0009 reported farm's `0% → 29.6%`. A detector without a measured fire
      rate is not done, and thresholds above are provisional until that run —
      they are starting points chosen to be conservative, not calibrated values.
- [ ] `pnpm eval` — 12/12 hard ok, and the insight-selection effect stated
      explicitly: how many reports gained an insight, and whether anything was
      displaced at the 7-insight cap.

## Fair-play check

Post-match only. Both detectors read a cached, finished match from Postgres and
produce text after the game. No live component, no GSI, no game files, no
process access. Nothing here can reach a running match.

## Data & dependencies

- `packages/core/src/analysis/detectors.ts` — two detectors + the `DETECTORS`
  array + the `farmSpeed` suppression.
- `packages/core/src/i18n/detectors.ts` — interface + `en` + `uk` (three edit
  sites; this wave's sole owner of the file).
- `packages/core/src/analysis/benchmark.ts` — reuse `comparisonMinute`,
  `benchmarkAtMinute`; no shape change.
- **`assignedLane` must move.** It is private in
  `analysis/lessons/deathAttribution.ts` and detector B needs the same rule.
  Export it from there rather than copying it — a second copy of the lane rule
  is how the two drift, and this repo has already paid for that class of bug
  once (`87d4526`).
- No DB change, no migration, no vendor call, no new dependency.

## Non-goals / future

- **No `GameFocus` from either detector.** "Reach N last hits" depends on game
  length, and "beat your lane opponent" is not in the player's sole control —
  neither is a fair goal to hold someone to. cs@10 remains the trackable one
  (`farmSpeed` already documents this reasoning).
- **No causal claim.** Why the farm stalled needs positions. When `playbackData`
  work lands, the flatline window is the natural place to attach it — the
  detector is written so that upgrade is additive.
- Gold/XP flatlines wait on SPEC-0022 widening the query.
