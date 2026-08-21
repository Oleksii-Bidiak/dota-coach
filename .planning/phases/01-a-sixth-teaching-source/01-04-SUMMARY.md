---
phase: 01-a-sixth-teaching-source
plan: 04
subsystem: analysis
tags: [trade-outcome, ship-branch, superseded, no-execution]

# Dependency graph
requires:
  - phase: 01-a-sixth-teaching-source (plan 03)
    provides: "The routing verdict. It resolved `kill`, which is this plan's halt condition rather than its precondition."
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
  - "Not executed. `01-03-SUMMARY.md` carries the founder's verdict `kill` on a line of its own, and this plan's own precondition names the opposite verdict. Per `01-03-PLAN.md` Task 3's routing text, verbatim: «KILL — … Next: Plan 06 only. Plans 04, 05 and 07 do not run.»"
  - "Closed as SUPERSEDED rather than left incomplete, because leaving it incomplete has a mechanical cost with no upside: requirement SOURCE-03 is tagged on this plan, and the shared-ID gate cannot read SOURCE-03 as Complete while a plan carrying that tag has no terminal disposition. The requirement's own text is satisfied by the kill branch (see `.planning/REQUIREMENTS.md` SOURCE-03: «a sixth member … **or** a `killed` row in `ANALYSIS-ROUTES.md` naming what killed it and the next candidate»), so the gate was blocking on bookkeeping, not on substance."
  - "The work this plan described — banking «what the death bought» as an independently-optional `EpisodePayoffFactor` at `EPISODE_FACTS_VERSION` 3 — is NOT deferred and NOT queued. It died with the route. `trade-outcome` was killed by kill rule (v) on its own pre-registered evidence (`docs/specs/0079-trade-outcome.md` §Results; `docs/DATA-VERDICTS.md` Corpses row), and a `payoff` factor exists only to feed a claim that no longer has a bar behind it. Reviving it requires reviving the route, which the spec licenses only through more coverage (≈2,600 pooled core-join matches against today's 702), never through a lower margin."

patterns-established:
  - "A branch plan that a routing decision retires needs a terminal disposition, not silence. `execute-phase` skips on `has_summary`, and a requirement tagged across both branches stays Pending forever otherwise — the phase looks stuck on work that can never happen."

requirements-completed: []

coverage: []

duration: n/a (never executed)
completed: 2026-08-21
status: superseded
---

# Phase 1 Plan 04: Not executed — retired by the `kill` routing verdict

**This plan never ran.** It is the first half of the SHIP branch, and the phase took the KILL branch on 2026-08-21 when the founder answered `kill` at `01-03-PLAN.md` Task 3.

## Why it did not run

`01-03` measured the pre-registered bar on the pooled `account:`+`public:` mechanism population. Coverage passed (n1=257, n2=10,146, floor 100 each); power failed at `MDE_lift ≈ 0.193` against the pre-registered margin `0.10`. **Kill rule (v).** No lift, sweep, tercile/bracket arm or control was ever computed — the spec's own checking order closed the route two gates before the bar itself.

`SHIP` was arithmetically unavailable, not merely unattractive: it means the bar was met, and no lift ever existed to meet it.

## Why this file exists at all

Requirement `SOURCE-03` is tagged on this plan, on `01-05`, on `01-07` and on the two plans that did run. The shared-ID gate reads a requirement as Complete only when every plan carrying its tag has a terminal disposition, so three never-running SHIP-branch plans would have pinned `SOURCE-03` at `Pending` permanently — with the phase's actual question answered and banked.

SOURCE-03's own text is satisfied by the kill branch. It asks for the bar to be answered and the outcome banked **either way**, naming the `killed` row and the next candidate as the second of two legal outcomes, plus a re-run of `pnpm report:candidates` with the delta stated including a zero delta. All of that shipped in `01-06` (`05fefa9`, `ec5048e`, and the measured zero delta against `01-BASELINE.md`).

## What is NOT true

This is not a deferral. Nothing here is queued anywhere. The `EpisodePayoffFactor` this plan would have banked has no consumer, because the claim it would have fed died on its own evidence. Phase 1.1 (`.planning/ROADMAP.md`, INSERTED 2026-08-21) widens the episode-rule condition vocabulary toward availability terms — that is a different vocabulary answering a different question, and it must not be read as this plan under a new number.

## Counting caveat

`has_summary: true` makes this plan count as complete in any plan-count arithmetic that reads file existence. It is not complete; it is retired. Phase 1's honest execution count is **4 of 7 plans executed** (01-01, 01-02, 01-03, 01-06), with three retired unexecuted (01-04, 01-05, 01-07). `.planning/ROADMAP.md` states the same count in prose so the two do not drift.
