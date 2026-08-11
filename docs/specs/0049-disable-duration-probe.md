# Spec: The disable-duration probe — «active through the window», measured

- **Status:** approved — founder, 2026-08-11, in-chat («затверджую всі вісім»)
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

### §B The quantities to print

1. **Control:** the old «began in window» rates at 3/5/10 s — must reproduce
   the existing report's numbers on the same rows (56.7 / 69.7 / 81.2), or
   the pairing is wrong. This is the instrument check, printed first.
2. **Active-in-window:** share of deaths where a disable was ACTIVE at any
   point in the window (the true upper measure the review named).
3. **Disabled-seconds distribution:** per death, total disabled seconds in
   the final 10 s (0 s, 0–2, 2–5, 5–10) — the reopener-② framing: length,
   not presence.
4. **BKB control re-run:** the 75-owner table with the REAL cooldown from
   `data/mechanics-snapshot.json` (SPEC-0047) replacing the 60/75/90 sweep —
   one row, not three, plus the surviving-residue count.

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

## Acceptance criteria (testable)

- [ ] Control rates reproduce the SPEC-0045 §C report on the same banked
      rows before any new number is quoted.
- [ ] The probe prints §B 2–4 with denominators; open-ended add-entries are
      counted and stated separately.
- [ ] Probe report appended to this spec with the §C verdicts applied
      explicitly (which rule fired, what closed, what — if anything — earned
      a spec).
- [ ] No detector, insight id, or i18n key is added by this spec's
      implementation; `pnpm report:candidates` delta ZERO by construction.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.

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
