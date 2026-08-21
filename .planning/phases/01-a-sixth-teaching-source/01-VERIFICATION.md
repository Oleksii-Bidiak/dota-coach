---
phase: 01-a-sixth-teaching-source
verified: 2026-08-21T19:15:00Z
status: passed
score: 5/5 must-haves verified
behavior_unverified: 0
overrides_applied: 0
---

# Phase 1: A Sixth Teaching Source — Verification Report

**Phase Goal:** The report can teach something it structurally cannot teach
today — a sixth `LessonSource` fires on real reports, **or** the chosen route
is killed on its own pre-registered evidence and the next candidate is named.
**Verified:** 2026-08-21T19:15:00Z
**Status:** passed
**Re-verification:** No — initial verification

## Summary of what actually happened, re-derived independently

This phase chose `trade-outcome` (a join of a death's `price` to its
`payoff`), pre-registered a bar for it (`docs/specs/0079-trade-outcome.md`),
ran the bar, and the route **died on kill rule (v) — power**, two gates
before the bar itself (no lift, sweep, tercile/bracket arm, or control was
ever computed). The founder routed the phase `kill`. The kill branch (Plan 06) banked the killed row, withdrew `laningDeaths`'s trade-blind causal claim
(title + focus), re-measured `pnpm report:candidates` at exactly the same
counts as the pre-change baseline, and scoped the pre-authorised second swing
(level investment) as its own future round — now Phase 1.1 in
`.planning/ROADMAP.md`. Three SHIP-branch plans (01-04, 01-05, 01-07) never
executed and carry terminal `status: superseded` SUMMARYs.

Per `.claude/rules/analysis-quality.md` and the phase's own criterion 3, a
kill is one of two legal outcomes here — **this phase is not graded down for
the route dying.** It is graded on whether the kill was reached honestly and
banked completely. It was.

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria, Criterion 3 verified against its amended text)

| #           | Truth                                                                                                                                                                                                    | Status     | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1           | A route is chosen — a JOIN across banked signals, measured at today's numbers before commitment                                                                                                          | ✓ VERIFIED | `docs/ANALYSIS-ROUTES.md` "Composite / join routes" table, `trade-outcome` row, dated 2026-08-21. Independently re-derived: `01-01-SUMMARY.md`'s corrected core-join figure (702/3,170) matches the numbers still cited in the killed row and in `docs/DATA-VERDICTS.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2           | A spec exists with a pre-registered bar, explicit kill rule, and ≥1 control matched to the claim's failure shape, all written before any number exists                                                   | ✓ VERIFIED | `docs/specs/0079-trade-outcome.md` — dual shuffle+placebo control (§Verification protocol), five ordered kill rules. Pre-registration integrity independently confirmed by git (see "Pre-registration integrity" below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 3 (amended) | The probe runs and the bar is answered — sixth `LessonSource` lands, **or** a `killed` row names what killed it and the next candidate; **the struck original clause is amended, not silently replaced** | ✓ VERIFIED | Probe ran (`f402c6d`), killed by power (`812d51b`, `docs/DATA-VERDICTS.md`, `docs/ANALYSIS-ROUTES.md` killed table). `LessonSource` independently confirmed still 5 members (`packages/core/src/domain/report.ts:29-34`), no `tradeOutcome.ts` lesson file exists (Plan 05 didn't run — confirmed by `find`). Amendment text is present in `.planning/ROADMAP.md` line 61 as a struck-through (`~~...~~`) original clause followed by "**Amended 2026-08-21 by founder ruling** at `01-06-PLAN.md` Task 3..." with the founder's verbatim quote — not silently applied. Next candidate (level investment) is named in `docs/ANALYSIS-ROUTES.md` as "**NAMED NEXT CANDIDATE**" and scoped as `.planning/ROADMAP.md` Phase 1.1 (0/TBD plans, correctly not-yet-planned). |
| 4           | `pnpm report:candidates` re-run, coaching-rate/mechanism-rate delta stated including a zero delta                                                                                                        | ✓ VERIFIED | Independently re-ran `pnpm report:candidates` myself at current HEAD (`68c0148`) — reproduced 428/1,633 (26.2%) coaching corpus, 139/195 (71.3%) covered, 258/1,633 (15.8%) mechanism corpus, 128/195 (65.6%) covered, §1 165 (10.1%) — **byte-for-byte identical** to `01-BASELINE.md`'s pre-change figures and to `01-06-SUMMARY.md`'s claimed post-change re-run. The zero delta is stated with both halves (corpus + covered) in `01-06-SUMMARY.md` and in `docs/BACKLOG.md`'s Done entry, not hidden.                                                                                                                                                                                                                                                             |
| 5           | Neither number moved because a threshold was loosened or an observation reclassified                                                                                                                     | ✓ VERIFIED | Direct diff of `945feda` (`packages/core/src/analysis/detectors.ts`, `packages/core/src/i18n/detectors.ts`) shows the `laningDeaths <= 1` focus **deleted entirely** (not recalibrated) and the causal title replaced with a count-only one — a strict withdrawal, never a loosening. No `kind`/`lesson.source` reclassification anywhere in the diff; the `attributedDeaths`-driven `deathAttributionLesson` path is untouched (confirmed unchanged in the diff). Consistent with the zero-delta measurement above — a reclassification or loosening would have moved a count.                                                                                                                                                                                        |

**Score:** 5/5 truths verified (0 present-but-behavior-unverified)

### Requirements Coverage

| Requirement | Source Plans                            | Description (abridged)                                                                                                 | Status      | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SOURCE-01   | 01-01                                   | Route chosen as a JOIN, measured at current numbers                                                                    | ✓ SATISFIED | `docs/ANALYSIS-ROUTES.md` populations table + `trade-outcome` row, dated 2026-08-21; `01-BASELINE.md` captured before any analysis code changed                                                                                                                                                                                                                                                                                                                                      |
| SOURCE-02   | 01-02, 01-03, 01-06                     | Spec with pre-registered bar/kill-rule/control before any number exists                                                | ✓ SATISFIED | `docs/specs/0079-trade-outcome.md`; integrity independently re-verified via `git log` (below)                                                                                                                                                                                                                                                                                                                                                                                        |
| SOURCE-03   | 01-03, 01-04\*, 01-05\*, 01-06, 01-07\* | Bar answered, outcome banked either way (sixth member **or** killed row + next candidate), delta stated including zero | ✓ SATISFIED | Killed row + next candidate in `docs/ANALYSIS-ROUTES.md`; zero delta independently reproduced above. \*01-04/05/07 never executed (SHIP branch); their `status: superseded` terminal SUMMARYs correctly explain SOURCE-03 is satisfied by the KILL branch instead — verified this is not a bookkeeping trick: the requirement's own REQUIREMENTS.md text explicitly names "a `killed` row... naming what killed it and the next candidate" as the second of two legal satisfactions. |

No orphaned requirements: `grep "Phase 1\b" .planning/REQUIREMENTS.md` returns exactly SOURCE-01/02/03, all three claimed by at least one plan's `requirements:` frontmatter.

### Pre-registration integrity — independently re-derived from git

```
git log --oneline --reverse -- docs/specs/0079-trade-outcome.md apps/api/src/corpus/tradeOutcomeBar.ts apps/api/src/scripts/tradeOutcomeProbe.ts
62926d4  original pre-registration
e48f863  1st amendment
02513d6  2nd amendment
320b7ff  3rd amendment
3e0e0a7  4th amendment           }  all land BEFORE f402c6d, the first commit
28033c7  5th amendment           }  that computes any signal number
f402c6d  feat(01-03): implement and run the bar   <- first number ever computed
812d51b  docs(01-03): bank the result             <- Results appended below the freeze line
```

`git diff 28033c7 HEAD -- docs/specs/0079-trade-outcome.md` shows the **only**
change between the last pre-run amendment and HEAD is the appended `##
Results` section — nothing above it moved. `grep -cE
"lift|placebo|shuffle|delta|seed" apps/api/src/scripts/tradeOutcomeProbe.ts`
independently returns 0 matches that reference an actual computed signal (the
two hits are CLI flag declarations `--shuffle-seed`/`--placebo-seed`, never
invoked with a signal value before `f402c6d`). **The load-bearing property —
no threshold changed after any number existed — holds and is independently
provable from commit timestamps** (all six spec-editing commits between
12:19 and 14:26; `f402c6d` at 15:00; `812d51b` at 15:04).

**One discrepancy worth flagging loudly, not reconciling quietly:**
`01-03-SUMMARY.md`'s key-decision text states "every threshold, population,
control and definition above §Results is byte-identical to its Plan 02
commit (`320b7ff`)". This is **imprecise as literally stated** — `git diff
320b7ff HEAD -- docs/specs/0079-trade-outcome.md` shows real content changes
in `§Behaviour` (the `price` fallback construction was inverted-then-fixed)
and `§The bar sweep` (the window sweep points changed twice, `30/60/90/120`
→ `60/90/120` → `60/120/180`) — two further amendments (the 4th and 5th)
landed strictly _after_ `320b7ff` and _before_ Plan 03's own implementation
commit. The correct byte-identical reference point is `28033c7`, not
`320b7ff`. This does **not** undermine the phase's honesty claim — both
extra amendments are attributed in the spec's own Status block to "the Plan
03 executor during Task 1's mandatory read... before any code was written
and before any number was computed," and the commit-timestamp evidence above
independently confirms that attribution. It is a factual imprecision in one
SUMMARY's self-citation of its own supporting commit hash, not a violation of
pre-registration integrity. Recorded here rather than silently corrected, per
this phase's own stated discipline for exactly this kind of discrepancy.

### No signal number was ever computed — independently confirmed in code

`apps/api/src/corpus/tradeOutcomeBar.ts:648-702` (`computeVerdict`) computes
coverage and power **first**, from bucket sizes and the population base rate
alone, and returns (`report.gate = "v"`) at line 699-702 **before** line 710
ever computes `voting = axisResultAt(...)` (the lift/sweep/tercile
computation). Read directly — confirmed the kill fires structurally before
any lift, delta, sweep, tercile, or bracket arm can be reached. No mock or
stub bypasses this; the function has no other return path.

### The floor delta — independently re-run, not merely re-read

```
pnpm report:candidates  (run live during this verification, HEAD = 68c0148)
coaching-rate: 428/1633 (26.2%)   covered 139/195 (71.3%)
mechanism:     258/1633 (15.8%)   covered 128/195 (65.6%)
  by source: matchup-knowledge 150, explicit-rule 82, episode-rule 78, death-attribution 15
§1 lesson:     165 (10.1%)
```

Matches `01-BASELINE.md` (pre-change, sha `d00ed43`) and `01-06-SUMMARY.md`'s
claimed post-change re-run **exactly**, on every one of the five figures. The
delta is genuinely zero, and it is zero for the reason the phase states: the
withdrawal touched only title copy and a `focus` object, neither of which
`coaching-rate`/`mechanism-rate` reads (they classify on `insight.kind` and
`lesson.source` only).

### Criterion 5 — nothing bought by a weaker gate

`git show 945feda -- packages/core/src/analysis/detectors.ts
packages/core/src/i18n/detectors.ts` confirms:

- The `focus: { metricId: "laningDeaths", comparator: "<=", target: 1 }`
  object is **deleted outright** — not recalibrated to a bracket/history
  comparator. A deletion cannot raise a rate; it can only lower or hold one.
- Both locale titles (`en`/`uk`) change from a causal claim ("left the lane
  playing without you" / "лінія грала без тебе") to a count-only statement.
- `laningDeathsFocus`'s i18n key is **kept** in both catalogs (verified: both
  `en`/`uk` blocks in `packages/core/src/i18n/detectors.ts` still declare
  it, text unchanged, comment marks it LEGACY/render-only) — required by
  ADR-0011 for already-persisted reports. `accountExport.corpus.test.ts`
  (which renders real persisted corpus reports through the current catalog)
  was independently re-run during this verification and passes (1/1,
  1.73 s) — confirming the legacy-key claim is load-bearing and correct, not
  merely asserted.
- The `attributedDeaths`-driven death-attribution path is untouched in the
  diff — confirmed by direct read, no lines inside that branch changed.

### The three retired plans (01-04, 01-05, 01-07)

Directly confirmed, not merely read from their own SUMMARYs:

- `find packages/core/src/analysis/lessons -iname "*tradeOutcome*"` → no
  results. Plan 05's lesson producer was never created.
- `grep -rn "EpisodePayoffFactor" packages/core/src/domain/episodeFacts.ts` →
  no results. Plan 04's factor was never banked.
- `LessonSource` union (`packages/core/src/domain/report.ts:29-34`) still
  holds exactly 5 members; `LESSON_SOURCES` mirror matches.
- `docs/specs/0079-trade-outcome.md`'s `## Rule id (Option B, filled by Plan
07)` section (line 1454) is present and confirmed empty — the marker Plan
  02 left, never filled, as Plan 07's own terminal SUMMARY states.
- Each retired plan's precondition genuinely resolves to a halt given the
  recorded `kill` token: `01-03-SUMMARY.md` line 136-138 carries `kill` on
  its own line and the routing text "Plans 04, 05 and 07 do not run,"
  matching what 01-04/05/07's own entry-gate tables read. No work needed by
  any later criterion is silently dropped — SOURCE-03's own REQUIREMENTS.md
  text explicitly names the killed-row path as a legal, complete
  satisfaction, and it is the one that shipped.

### Criterion 3's amendment — recorded, not silently applied

`.planning/ROADMAP.md` line 61 carries the original clause struck through
with `~~...~~` markup, immediately followed by "**Amended 2026-08-21 by
founder ruling** at `01-06-PLAN.md` Task 3 (`checkpoint:decision`,
`blocking-human`, resolved `shape-b-own-round`)" and the founder's verbatim
quote («приймаю твою рекомендацію»), plus an explicit note that he accepted
a recommendation rather than independently naming a shape. This satisfies
both the "amendment recorded" requirement and the honesty standard the
struck-clause convention exists for elsewhere in this phase's own docs
(`docs/ANALYSIS-ROUTES.md` uses the identical strike-through-in-place
convention for superseded figures).

### Anti-Patterns Found

| File                                                          | Line    | Pattern                                                                                                    | Severity | Impact                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/corpus/tradeOutcomeBar.ts`                      | 854-866 | `placeboOffset`'s short-match fallback silently returns the unshifted real row (WR-01, per `01-REVIEW.md`) | ℹ️ Info  | **Dormant in this phase's own run** — the kill fired at the power gate (line 699-702) before the control was ever invoked; this branch was never executed. It matters only for a future "deductive retry" that reuses this module, which `docs/DATA-VERDICTS.md`'s own killed row explicitly does not foreclose. Not a blocker for this phase's goal. |
| `packages/core/src/analysis/lessons/deathAttribution.test.ts` | 203     | Unrelated fixture still quotes the withdrawn causal title as example text (IN-01, per `01-REVIEW.md`)      | ℹ️ Info  | Cosmetic; does not affect test correctness or product output.                                                                                                                                                                                                                                                                                         |

No `TBD`/`FIXME`/`XXX` debt markers found in any file this phase modified
(checked directly: `detectors.ts`, `i18n/detectors.ts`,
`tradeOutcomeBar.ts`, `tradeOutcomeCoverage.ts`, `jsonbArrayPresence.ts`,
`tradeOutcomeProbe.ts`, `docs/specs/0079-trade-outcome.md`,
`docs/ANALYSIS-ROUTES.md`, `docs/DATA-VERDICTS.md`, `docs/BACKLOG.md`, both
test fixture files touched).

### Independently-run verification commands (this session)

| Command                                                                                  | Result                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm report:candidates`                                                                 | 428/1633 coaching (26.2%), 139/195 covered (71.3%); 258/1633 mechanism (15.8%), 128/195 covered (65.6%); §1 165 (10.1%) — exact match to baseline and to the claimed re-run |
| `pnpm test` (full workspace, run once)                                                   | 6/6 tasks green (includes `@dotacoach/core` and `@dotacoach/api` suites this phase touched)                                                                                 |
| `pnpm lint` (full workspace, run once)                                                   | 12/12 tasks green (lint + typecheck)                                                                                                                                        |
| `pnpm docs:field-audit`                                                                  | 123 docs, 395 claims, 0 invented fields — exact match to `01-06-SUMMARY.md`'s D1 claim                                                                                      |
| `pnpm --filter @dotacoach/api exec vitest run src/services/accountExport.corpus.test.ts` | 1/1 pass — confirms the retained `laningDeathsFocus` legacy key still renders real persisted corpus reports                                                                 |
| `git log`/`git diff` on `docs/specs/0079-trade-outcome.md` and `tradeOutcomeBar.ts`      | Pre-registration ordering and the "no signal number computed" claim both independently confirmed (see sections above)                                                       |

### Requirements/Success-Criteria not re-litigated here

Criterion 2 ("a spec exists... plus at least one control matched to the
claim's failure shape") is about the spec **carrying** a control design, not
about the control being **executed** — the spec text (shuffle + placebo, each
with a numeric pass condition) satisfies this on its own terms; the kill
firing before either control ran does not un-satisfy it, since nothing in
Criterion 2's text or SOURCE-02's text requires the control to fire.

## Human Verification Required

None. Every truth in this phase resolves to a static artifact (a document, a
banked row, a code diff, a re-run report) checkable directly against the
repository — there is no runtime/UI/real-time behavior in this phase's scope
to defer to a human.

## Gaps Summary

No gaps. All five ROADMAP Success Criteria (including the amended Criterion 3) and all three REQUIREMENTS (SOURCE-01/02/03) are independently verified
against the repository, not merely read off SUMMARY claims. The one
discrepancy found (a SUMMARY citing the wrong pre-registration-freeze commit
hash, `320b7ff` instead of `28033c7`) does not affect the phase's actual
honesty property, which is independently provable from commit-timestamp
ordering and is documented above rather than quietly reconciled.

---

_Verified: 2026-08-21T19:15:00Z_
_Verifier: Claude (gsd-verifier)_
