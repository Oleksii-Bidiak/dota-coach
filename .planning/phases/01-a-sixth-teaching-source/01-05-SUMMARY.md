---
phase: 01-a-sixth-teaching-source
plan: 05
subsystem: analysis
tags: [trade-outcome, ship-branch, superseded, no-execution, lesson-source]

# Dependency graph
requires:
  - phase: 01-a-sixth-teaching-source (plan 04)
    provides: "The `EpisodePayoffFactor` this plan's lesson producer would have read. Plan 04 was itself retired unexecuted by the same routing verdict."
provides:
  - "Nothing. This plan never executed. This file is a terminal disposition, not a record of work."
affects: []

# Actuals (#2632)
actuals:
  tokens: 0
  tasks: 0
  commits: 0

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified: []

key-decisions:
  - "Not executed. `01-03-SUMMARY.md` carries the founder's verdict `kill`; this plan's precondition names `ship`. Per `01-03-PLAN.md` Task 3's routing text: «KILL — … Next: Plan 06 only. Plans 04, 05 and 07 do not run.»"
  - "Closed as SUPERSEDED for the same mechanical reason as `01-04`: requirement SOURCE-03 is tagged here, and the shared-ID gate cannot resolve it while a tagged plan has no terminal disposition."
  - "**The sixth `LessonSource` member did not land, and after the post-close roadmap re-read it is no longer the thing being pursued.** `LessonSource` (`packages/core/src/domain/report.ts:29`) still holds exactly five members, last extended by `episode-rule` on 2026-08-15. Verified 2026-08-21, not assumed."
  - "The re-read that followed this kill established that no gate in the roadmap ever required a sixth union member: ADR-0020 §9 rewrote Phase C gate clause 2 to ask for «≥1 NEW teaching source of the EPISODE class … reaching readers on forward-covered reports», which `episode-rule` has satisfied since 2026-08-15. Phase 1's criterion 3 was stricter than the gate Phase 5 re-measures. Recorded in `.planning/ROADMAP.md` (commit `acac4d9`)."

patterns-established:
  - 'A phase can miss its own stated criterion and still have answered its real question. Criterion 3 asked for a union member; the measured finding is that the union member was never the lever — 18 of 18 shipped `EPISODE_RULES` moved the floor through `verifiedBy: "datafeed"` inside an EXISTING source, and zero through `etalon-corpus`. The criterion was retired by evidence, not by convenience, and the evidence is checkable.'

requirements-completed: []

coverage: []

duration: n/a (never executed)
completed: 2026-08-21
status: superseded
---

# Phase 1 Plan 05: Not executed — the sixth teaching source did not land, and stopped being the target

**This plan never ran.** It is the second half of the SHIP branch — the plan where a sixth `LessonSource` member would have landed and fired on `laning.deaths`. The phase took the KILL branch.

## Why it did not run

The route died at `01-03` on kill rule (v), power: `MDE_lift ≈ 0.193` against a pre-registered margin of `0.10`, on a population whose coverage passed comfortably (n1=257, n2=10,146). No lift was ever computed, so there was never a bar for a sixth source to have cleared.

## What replaced the goal

Phase 1's post-close re-read (founder instruction, `docs/BACKLOG.md` head row 13; answered 2026-08-21 in `.planning/ROADMAP.md`, commit `acac4d9`) asked whether the roadmap still wants new SOURCES or new RULES. Three verified findings retired this plan's target rather than deferring it:

1. **No gate required a sixth union member.** ADR-0020 §9's rewritten Phase C clause 2 asks for an episode-class teaching source reaching readers; `episode-rule` satisfies it. Phase 1's criterion 3 was stricter than anything downstream needed.
2. **The roadmap asked for new sources because one validation leg is dead.** ADR-0020 clause 4 gave knowledge-base rules two legs — the Valve datafeed / M3 demo lobby, and the Immortal etalon corpus. The etalon leg is a logged corpse (`docs/DATA-VERDICTS.md`: the etalon holds zero positional episodes, permanently). **18 of 18 shipped `EPISODE_RULES` carry `verifiedBy: "datafeed"`; zero carry `"etalon-corpus"`** (`packages/core/src/analysis/lessons/episode-rules/index.ts`, counted 2026-08-21).
3. **The ceiling is the condition vocabulary, not the source count.** `EpisodeRuleConditions` is a closed set of thirteen knobs, every one describing what HAPPENED and none describing what was AVAILABLE — no HP, no possession, no cooldown state. Eighteen rules is roughly what that dictionary carries; they took covered mechanism-rate 51.9% → 64.7%.

Phase 1.1 (INSERTED 2026-08-21) carries the successor work: widen the vocabulary, then write datafeed-refereed rules against it. That is not this plan renumbered — it targets a different mechanism through an existing source.

## Counting caveat

`has_summary: true` makes this count as complete to any tool reading file existence. It is retired, not complete. Phase 1's honest count is **4 of 7 executed** (01-01, 01-02, 01-03, 01-06); 01-04, 01-05 and 01-07 are retired unexecuted.
