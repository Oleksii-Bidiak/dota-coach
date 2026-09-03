> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The disable-duration probe — «active through the window», measured

- **Status:** implemented 2026-08-11 — the measurement IS the deliverable, as
  §C pre-committed. Presence framing dead (§B.2 = 75.4% at 5 s); the length
  tail (9.6% at ≥5 s) earned its own future spec; BKB closed on the real
  cooldown. No detector shipped. Approved — founder, 2026-08-11, in-chat
  («затверджую всі вісім»)
- **Owner:** founder
- **Related:** SPEC-0045 §C + its probe report (the kill-rule that fired),
  the Phase A step-3 backlog entry (reopeners ① and ②), SPEC-0047 (the BKB
  cooldown fact), review finding 2026-08-11 (the probe measured «began in
  window», not «active through it»).

## Problem / why

The death-state probe measured that a disabling modifier's `add` entry falls
inside a window before death — 69.7% at 5 s — and the review recorded that
this is a LOWER bound of the wrong quantity: a stun that began 8 s out and ran
through the window is not counted. The measurement that would carry a
detector — «how LONG was the victim disabled across their final seconds» —
has never been taken, although the stream banks everything it needs
(`modifierElapsedDuration` on all 5,277 remove entries; the probe reads only
`add` entries today, `deathStateProbe.ts:93-99`).

Second half: the BKB cooldown control swept 60/75/90 as guesses. SPEC-0047
banks the real cooldown; the control must be re-run against the fact.

**This spec's deliverable is the measurement.** Like SPEC-0045 §C, it commits
to the kill-rule BEFORE the numbers exist: if the re-framed rate is still so
high it describes «being in a fight», no detector ships from this data, and
the probe report is the deliverable.

## Scope

- **In scope:** extend `pnpm probe:death-state` (or a sibling flag) to
  measure active-disable INTERVALS; re-run the BKB control with the snapshot
  cooldown; append the probe report to this spec. 0 vendor calls, banked
  matches only.
- **Out of scope:** shipping any detector or insight — regardless of what the
  numbers show. A mechanism, if one appears, gets its own spec that cites
  this report.

## Behaviour (the contract)

### §A Interval construction

Per (bearer, modifier-instance): pair `add` with its `remove`; the remove
carries `modifierElapsedDuration` (the disable's REAL length, off the wire).
An `add` with no `remove` before death is open-ended and counted as running
until the death (stated in the report, with its count — not silently). Only
disabling kinds count (the probe's existing `disableKind` filter).

_[implemented as: the instance key is `(bearerHeroId, modifier)` with a FIFO
queue — the stream carries no instance id, so two sources applying the same
modifier to one hero are told apart by order alone. **The key is not asserted
to be right, it is measured:** the report prints
`|start + elapsed − removeTime|`, which a mis-paired remove would blow up.
The interval's end is `start + modifierElapsedDuration` (this §'s literal
reading); the remove's own timestamp is used only as that cross-check, and as
the end when `modifierElapsedDuration` is absent (0 cases). The kind is read
off the ADD entry, which is what lets §B.1's control reproduce from the same
index rather than from a second pass. `stack` entries are ignored and counted.
At an equal timestamp an `add` is ordered before a `remove`, so a modifier that
expires in the same tick pairs with its own `add` instead of the next one. An
unmatched `remove` counts as an ORPHAN only when it carries a disable flag
itself: almost every remove in the stream belongs to a modifier that is not a
disable, whose `add` was never queued, and counting those produced 82,306
«orphans» against a real 11 — a diagnostic that read as a catastrophic join
failure and was noise.
«No remove before death» is reported as BOTH readings — never seen at all
(open-ended), and paired but ending after the death (length known) — because
the two are different facts and the clipping makes them identical for §B.2/3.]_

### §B The quantities to print

1. **Control:** the old «began in window» rates at 3/5/10 s — must reproduce
   the existing report's numbers on the same rows (56.7 / 69.7 / 81.2), or
   the pairing is wrong. This is the instrument check, printed first.
2. **Active-in-window:** share of deaths where a disable was ACTIVE at any
   point in the window (the true upper measure the review named).
3. **Disabled-seconds distribution:** per death, total disabled seconds in
   the final 10 s (0 s, 0–2, 2–5, 5–10) — the reopener-② framing: length,
   not presence.
   _[implemented as: **two columns, union and sum** (founder decision,
   2026-08-11). «Total» is ambiguous when a stun and a silence overlap: the
   union counts that moment once — one second of being unable to act — and
   cannot exceed the 10 s window; the sum counts it twice and can. A `>10 s`
   row is printed for exactly that reason, so the double counting the union
   removes is visible instead of implied. All four disabling kinds together,
   per this spec's §A, with no stun-only split (founder decision, same
   sitting).]_
4. **BKB control re-run:** the 75-owner table with the REAL cooldown from
   `data/mechanics-snapshot.json` (SPEC-0047) replacing the 60/75/90 sweep —
   one row, not three, plus the surviving-residue count.
   _[implemented as: the residue prints in BOTH denominators — of BKB-owner
   deaths and of all deaths — because §C's threshold names one and the number
   it contrasts against («a 2%-tail») is the other. Which one votes was a
   founder decision, recorded in the report below.]_

### §C The kill-rule, pre-committed

- If active-in-window at 5 s is ≥ the old 69.7% (it must be — it is an upper
  bound of the same event), the presence-framing stays dead; only the LENGTH
  distribution can carry anything, and only if it separates a small tail
  (≲15% of deaths) from the base rate. No separation → measurement is the
  deliverable, entry closes as measured-negative.
- The BKB residue stays a 2%-tail counterfactual unless the real cooldown
  moves it above ~5% of BKB-owner deaths — below that, it stays closed and
  the cooldown-control rule (any «owned X, did not use it» must check
  cooldown) remains the reusable output.

  _[implemented as: **this bullet names two denominators and they disagree** —
  «a 2%-tail» is the previous report's share of ALL deaths, «~5%» is attached
  to BKB-owner deaths. Measured: the residue is 1.4% of all deaths and 18.8%
  of BKB-owner deaths, so read literally the second half REOPENS the branch
  while the first half closes it. **Founder ruling 2026-08-11: all deaths is
  the denominator that votes** → 1.4% < ~5%, branch closed. His reasoning is
  in the report below: on the owner denominator the OLD sweep was already
  23–31%, so that reading could never have produced the «closed» the SPEC-0045
  §C report recorded. Recorded here rather than only in the report, so this
  pre-committed rule and the rule actually applied read the same on their own —
  a reader who computes 18.8% > 5% off this bullet alone would otherwise
  reasonably expect the opposite verdict.]_

## Acceptance criteria (testable)

- [x] Control rates reproduce the SPEC-0045 §C report on the same banked
      rows before any new number is quoted. — 56.7 / 69.7 / 81.2 exactly (and
      the same integers: 836 / 1,027 / 1,197), printed first in the same run,
      rebuilt from the new interval index rather than from a second pass. What
      that does and does not prove is stated in the report — it catches a
      dropped or duplicated `add`, NOT a mis-paired `remove`.
- [x] The probe prints §B 2–4 with denominators; open-ended add-entries are
      counted and stated separately. — 0 open-ended (the §A fallback never had
      to fire), 331 deaths with a disable outliving them, 11 orphan removes
      naming the exact size of the remaining lower bound.
- [x] Probe report appended to this spec with the §C verdicts applied
      explicitly (which rule fired, what closed, what — if anything — earned
      a spec).
- [x] No detector, insight id, or i18n key is added by this spec's
      implementation; `pnpm report:candidates` delta ZERO by construction. —
      the diff is one probe script plus docs; nothing under
      `packages/core/src/analysis`, no `detectors.ts`, no locale file.
- [x] `pnpm lint && pnpm typecheck && pnpm test` green. — `lint` 12/12 turbo
      tasks, `typecheck` and `test` 6/6 each (484 api tests, 0 failures).

## Fair-play check

Green. Post-match measurement over banked replay streams; nothing reaches a
user surface at all.

## Data & dependencies

`apps/api/src/scripts/deathStateProbe.ts`; `modifiers` stream fields
(`modifierElapsedDuration`, add/remove pairing); `data/mechanics-snapshot.json`
via SPEC-0047 (BKB cooldown). Depends on SPEC-0047 landing first; coverage
grows with SPEC-0052's wave but 16 matches suffice to run.

## Non-goals / future

- The bracket-above comparison (reopener ①) — needs SPEC-0052 coverage in
  more than one bracket; it cites this report when it comes.
- Any use of `is_visible_*` fog fields — untouched here.

## Probe report — how long the disable ran (2026-08-11)

`pnpm probe:death-state`, **0 vendor calls**, over the same 16 banked matches
and the same **1,474 hero deaths** as the SPEC-0045 §C report. No detector,
insight id or i18n key was added; nothing under `packages/core/src/analysis`
was touched, so the coaching-rate delta is ZERO by construction.

### §B.1 The instrument check — it reproduces, exactly

| window | disable BEGAN in it | share | SPEC-0045 §C report |
| ------ | ------------------: | ----: | ------------------- |
| 3 s    |                 836 | 56.7% | 56.7% ✓             |
| 5 s    |               1,027 | 69.7% | 69.7% ✓             |
| 10 s   |               1,197 | 81.2% | 81.2% ✓             |

Printed first, and rebuilt from the SAME interval index the duration numbers
come from rather than from a second pass over the `add` entries — so a refactor
that dropped or duplicated an `add` would show up here as a drifting control.

**That is the exact strength of this check, and it is weaker than it first
reads** (narrowed after review, 2026-08-11): the index is filled at add-time,
before any `remove` is matched, so the control never exercises the pairing.
What carries the pairing is the residual in §A below. The control's
reproduction must never be cited as evidence that the pairing is right.

By kind in the 5 s window, also unchanged: stun 1,510, motion 413, silence 314,
root 3.

### §A The pairing, audited — and it is sound

- **8,469 disable intervals** closed by a `remove`.
- **0 open-ended** — every disabling `add` in the corpus has a `remove`. The
  §A rule «counted as running until the death» therefore never had to fire,
  and 0 deaths depend on it.
- **331 deaths (22.5%) had a disable that outlived them** — paired, length
  known, clipped at the death. This is the other reading of §A's sentence and
  it is a real population, not a rounding note.
- **0 pairs missing `modifierElapsedDuration`** — the SPEC-0045 census
  (5,277/5,277) holds on every banked match, not just the referee one.
- **11 removes carry a disable flag with no `add` to pair to.** The duration
  measure is a lower bound by exactly those 11 intervals out of 8,480 (0.13%).
- **The residual `|start + elapsed − removeTime|` is 0.000 s at both the
  median and p95**, 99.0% within 0.5 s. So `modifierElapsedDuration` IS the
  add→remove wall time, and the FIFO key reconstructs the right pairs — the
  durations below are off the wire, not out of a join.
- 135,981 `stack` entries ignored by this construction, stated because a
  modifier can be re-upped without an add/remove pair.

_A defect found by this audit and fixed before the numbers were read:_ the
first run reported **82,306** unmatched removes, which reads as a catastrophic
join failure and was noise — almost every modifier in the stream is not a
disable (buffs, auras, slows), its `add` was never queued, and its `remove`
was being counted as an orphan. Only a remove that itself carries a disable
flag is evidence of a disable we failed to open; that is the 11 above.

### §B.2 Active in the window — the true upper measure

| window | a disable was ACTIVE | share | control («began») | extra deaths |
| ------ | -------------------: | ----: | ----------------- | -----------: |
| 3 s    |                1,038 | 70.4% | 56.7%             |         +202 |
| 5 s    |                1,112 | 75.4% | 69.7%             |          +85 |
| 10 s   |                1,223 | 83.0% | 81.2%             |          +26 |

The review's re-framing is now measured rather than argued: at 3 s the
presence test missed **202 deaths** where a disable was running but had begun
earlier, and the gap narrows as the window widens, exactly as a lower bound of
this quantity should.

### §B.3 Disabled SECONDS in the final 10 s — length, not presence

| bucket | union |    share |   sum | share |
| ------ | ----: | -------: | ----: | ----: |
| 0 s    |   262 |    17.8% |   262 | 17.8% |
| 0–2 s  |   492 |    33.4% |   428 | 29.0% |
| 2–5 s  |   578 |    39.2% |   500 | 33.9% |
| 5–10 s |   142 | **9.6%** |   237 | 16.1% |
| >10 s  |     0 |     0.0% |    47 |  3.2% |
| median | 2.0 s |          | 2.2 s |       |

Denominator 1,474 deaths on every row. The `>10 s` sum column is the double
counting the union removes: 47 deaths carried more overlapping disable than
the window is long.

### §C applied — which rule fired, what closed, what earned a spec

**§C first branch — the presence framing stays dead, as pre-committed.**
Active-in-window at 5 s is **75.4% ≥ 69.7%**, which §C said it must be. «You
died while disabled» is now measured correctly and is still the game rather
than a finding: 82.2% of deaths carry some disable time at all.

**§C second branch — the LENGTH distribution separates a tail, and the tail
earns its own spec (founder decision, 2026-08-11).** 9.6% of deaths carry
**≥5 s** of union disable in their final 10 s, against a corpus median of
2.0 s: inside §C's «≲15% of deaths» bound and separated from the base rate.
This spec ships nothing from it — §Scope forbids that regardless of the
numbers — and the follow-up spec inherits one explicit debt: **the confound
«5–10 s of disable just means a big teamfight» is NOT measured here.** A
cross-tab of the tail against distinct attackers would have been a new
quantity outside §B, so it was deliberately not run. Whoever opens that spec
kills that confound first, or ships the same «you were in a fight» in a
longer costume.

_[**That spec ran — SPEC-0057, 2026-08-13 — and the costume is what it
found.** Over 192 matches / 16,304 deaths: the tail's «0–1 enemies co-present»
bucket is **13.0%** against **21.8%** for an ordinary death, so a tail death is
markedly LESS solo than a normal one, and 66.2% of them carry three or more
enemies in the victim's own map region. Its §D rule wanted ≥70% for the
teamfight verdict, so the pre-registered outcome is (iii) «не розділилось» —
but §C closed the direction outright, because the tail GROWS with bracket
(9.1% Herald+Guardian → 12.8% Legend+Ancient) instead of shrinking. No
detector was licensed and no follow-up spec was earned.
**The numbers above are still reproducible, but not by this probe any more:**
`pnpm probe:death-state` reads every row carrying modifiers, which the
SPEC-0052 wave took from 16 to 192, so it now prints 16,304 deaths and marks
its own control `DIFFERS`. `pnpm probe:disable-crowd` reprints 1,474 / 9.6% /
75.4% on the pre-wave subset and refuses to print anything else if they
drift.]_

**§C BKB branch — closed, and the fact was harsher than all three guesses.**

| assumed cooldown                         | of the 75, had used BKB within it | left standing |
| ---------------------------------------- | --------------------------------: | ------------: |
| 60 s (old guess)                         |                        40 (53.3%) |            35 |
| 75 s (old guess)                         |                        45 (60.0%) |            30 |
| 90 s (old guess)                         |                        49 (65.3%) |            26 |
| **95 s — Valve's datafeed, patch 7.41e** |                    **54 (72.0%)** |        **21** |

Owner counts unchanged (112 bought a BKB; 75 had not used it in the last
10 s), so this is the same table with its guess replaced by a fact. The real
cooldown removes MORE of the population than any of the three guesses:
**the BKB direction is weaker than the sweep implied, not stronger.**

The residue is 21 deaths — **1.4% of all 1,474 deaths**, and 18.8% of the 112
BKB-owner deaths. §C's threshold names one denominator and the «2%-tail» it
contrasts against is the other; **the founder ruled that all deaths vote
(2026-08-11), so the branch reads 1.4% < ~5% and the direction stays
closed.** The reasoning he took: on the BKB-owner denominator the old sweep
was already 23–31%, so that reading could never have produced the «closed»
the previous report recorded — while on all deaths the rule is coherent and
the re-run tightened the number from 1.8–2.4% to 1.4%.

**And the size was never the load-bearing argument.** Those 21 deaths are
still not shown to be mistakes: BKB does not stop physical damage, the victim
may have been bursted before they could react, and some disables pierce it.
Nothing in this run touched that. What would change it is reopener ① — the
bracket-above comparison on SPEC-0052 coverage.

**The reusable output is still the control, not the result:** any future
finding shaped «owned X and did not use it» must ask whether X was on
cooldown, and must ask it against the datafeed rather than against a guess —
on the first item we tried, the guesses were wrong by 5–35 s and every one of
them understated how much of the population the control removes.
