---
phase: 01-a-sixth-teaching-source
plan: 07
subsystem: analysis
tags:
  [
    trade-outcome,
    ship-branch,
    option-b,
    superseded,
    no-execution,
    episode-rules,
  ]

# Dependency graph
requires:
  - phase: 01-a-sixth-teaching-source (plan 05)
    provides: "The shipped sixth `LessonSource` member this plan's knowledge-base rule would have fired through. Plan 05 was itself retired unexecuted by the same routing verdict."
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
  - "**Branch entry gate resolved to NOT-RUN**, on the row this plan's own table names: `01-02-SUMMARY.md` Task 1 = `detector-plus-kb-rule`, `01-03-SUMMARY.md` routing = `kill` → «HALT. Plan 06 is the branch; Plans 04, 05 and 07 do not execute.» Both tokens were read off disk, not inferred: each sits on a line of its own in its own SUMMARY."
  - "Option B was the FOUNDER'S choice and it remains recorded as such — `detector-plus-kb-rule`, answered at `01-02-PLAN.md` Task 1, bare token, unconditioned. Option B did not lose an argument; the route it was attached to died two plans later, before the option could ever be exercised. That distinction is kept because a future reader would otherwise read a NOT-RUN Option-B plan as Option A having won."
  - "Closed as SUPERSEDED rather than left incomplete: requirement SOURCE-03 is tagged here, and the shared-ID gate cannot resolve it while a tagged plan carries no terminal disposition. SOURCE-03's own text is satisfied by the kill branch."
  - "**`docs/specs/0079-trade-outcome.md`'s `## Rule id (Option B, filled by Plan 07)` section stays EMPTY, permanently, and that is the correct terminal state.** Plan 02 left it as an explicitly marked marker rather than a guess — the same discipline this codebase applies to replay fields it has not measured. No rule id will ever fill it, because the route that would have carried the rule is a banked corpse. The spec is frozen and this file does not edit it; the emptiness is documented here instead."
  - "ADR-0020 §9's «an episode verdict on measured tier-3 factors **plus a knowledge-base rule**» clause is NOT left unsatisfied by this non-execution. It was already satisfied — `EPISODE_RULES` holds 18 shipped rules against the existing `episode-rule` source (verified 2026-08-21). This plan would have added a nineteenth over a `payoff` factor; it was never the clause's only route."

patterns-established:
  - "«Superseded» and «succeeded by» are different claims and the difference is worth writing down. This plan would have widened `EpisodeRuleConditions` to `payoff` terms; Phase 1.1 widens it to AVAILABILITY terms. Same mechanism — a closed vocabulary gaining keys — but different keys answering a different question. Calling 1.1 «this plan renumbered» would smuggle a dead route back in under a live phase's budget."

requirements-completed: []

coverage: []

duration: n/a (never executed)
completed: 2026-08-21
status: superseded
---

# Phase 1 Plan 07: Not executed — gate resolved NOT-RUN; the vocabulary widening survives, its subject does not

**This plan never ran.** Its branch entry gate resolves on exactly one combination of two prior decisions, and the combination it got was the halt row.

## The gate, resolved from disk

| input                            | value                   | source                |
| -------------------------------- | ----------------------- | --------------------- |
| `01-02-SUMMARY.md` Task-1 answer | `detector-plus-kb-rule` | bare token, line 191  |
| `01-03-SUMMARY.md` routing       | `kill`                  | bare token, line 136  |
| **Gate resolves to**             | **NOT-RUN**             | this plan's own table |

The table's instruction on that row, verbatim: «HALT. Plan 06 is the branch; Plans 04, 05 and 07 do not execute. Report the halt and the file that decided it.» The file that decided it is `01-03-SUMMARY.md`.

## Option B did not lose — its subject died

The founder chose `detector-plus-kb-rule` (Option B) at `01-02` Task 1 as a bare, unconditioned token, and that choice is untouched by this disposition. Option B enabled this plan; it did not depend on it. The route the option was attached to — `trade-outcome` — died at `01-03` on kill rule (v) (power: `MDE_lift ≈ 0.193` against a `0.10` margin, on a population whose coverage passed comfortably at n1=257 / n2=10,146). The option never got to be exercised.

Recorded explicitly because the alternative reading is available and wrong: a NOT-RUN Option-B plan looks, at a glance, like Option A having won. It did not. `docs/adr/0020-episodes-are-the-reports-center.md` remains untouched, which is the correct state for Option B and would have been incorrect for Option A.

## The empty `## Rule id` section is now permanent

`docs/specs/0079-trade-outcome.md` carries an explicitly marked, empty `## Rule id (Option B, filled by Plan 07)` section. Plan 02 left it as a **marker, not a guess** — the same discipline this repo applies to replay fields nobody has measured. It will never be filled: the rule it awaited has no route behind it. The spec is frozen (`.continue-here.md` anti-pattern 1), so this file records the terminal state rather than editing the spec to say so.

## What does and does not survive into Phase 1.1

This plan's _mechanism_ survives; its _subject_ does not, and the two must not be conflated.

- **Survives:** the act of widening `EpisodeRuleConditions` — a closed vocabulary gaining new keys, with the constraint that a rule stays data rather than code, and with `rules.test.ts:142-148`'s key-name grep (`/clock|minute|time/i`) still policing what may be named. Phase 1.1 does exactly this.
- **Does not survive:** the `payoff` factor those keys would have described. It has no producer (Plan 04 retired) and no claim to feed (route killed).

Phase 1.1 widens the same vocabulary toward **availability** terms — HP, possession, cooldown state — answering «could he have gotten out», not «what did the death buy». Calling Phase 1.1 this plan under a new number would smuggle a banked corpse back in under a live phase's budget.

## Counting caveat

`has_summary: true` makes this count as complete to any tool reading file existence. It is retired, not complete. Phase 1's honest count is **4 of 7 executed** (01-01, 01-02, 01-03, 01-06); 01-04, 01-05 and 01-07 are retired unexecuted, and `.planning/ROADMAP.md` states the same split in prose so the two cannot drift apart silently.
