# 0014. Benchmarks cannot be patch-scoped, so we date them instead

- **Status:** accepted
- **Date:** 2026-07-29
- **Deciders:** founder

## Context

SPEC-0020 was allocated as "patch-aware benchmarks & content", on a premise
`docs/SKILL-CATALOG.md` states as a platform property rather than a feature: a
benchmark that silently spans a balance patch compares a player against a game
that no longer exists.

The premise assumed we could ask STRATZ for a patch-scoped aggregate. It was
already answered by an introspection run for SPEC-0009 on **2026-07-28**, and
the answer is recorded verbatim in
`.claude/skills/stratz-graphql/references/query-patterns.md` §"Live findings
(2026-07-28)":

> `heroStats.stats` accepts `heroIds: [Short], week: Long, bracketBasicIds:
[RankBracketBasicEnum], positionIds: [MatchPlayerPositionType], groupByTime:
Boolean, groupByPosition: Boolean, groupByBracket: Boolean, minTime: Int,
maxTime: Int`

**There is no patch argument in that list.** `week` is the only time filter the
field takes. Nothing in the later probe rounds changed it.

`GameVersionType` (`id`, `name`, `asOfDateTime`) does exist — added to the probe
in round 5, 2026-07-29 — so a patch can be named and dated. And `gameVersionId`
now rides along on all 2398 cached matches from the SPEC-0022 refetch.

**A correction about where this evidence lives**, because it nearly became a
claim nobody could re-check: the first draft of this ADR credited the argument
list to round 5 of `pnpm --filter @dotacoach/dota-client probe:stratz-stats`.
That is wrong. Round 5 added `GameVersionType` to the probe's type list and
wrote the argument-list finding into a source comment
(`packages/dota-client/scripts/probe-stratz-stats.ts`), but `HeroStatsQuery` is
not in that list and never has been — re-running the probe today does not
reproduce it. The fact is real and was introspected properly; only the citation
was careless. Cite `query-patterns.md` above, not the probe.

So the vendor can tell us **which patch a match was played on** but not **what
the bracket average was during a patch**. Those are different capabilities, and
only the first one is ours.

Getting here cost four wrong type-name guesses across the probe rounds. The
probe now prints the schema's own root name (`DotaQuery`, not `Query`) on every
run, so the next round starts by reading instead of guessing.

## Decision

**We will not build a patch dimension on benchmarks.** Benchmarks stay what
STRATZ makes them: a rolling recent-games aggregate with no patch boundary,
refreshed on the existing 7-day staleness window (ADR-0006).

**We will date every benchmark instead of scoping it.** A benchmark row already
carries `fetched_at`; that timestamp, read against `GameVersionType.asOfDateTime`,
is enough to say "this comparison was measured N days after the patch landed" —
which is the honest version of the claim we wanted to make.

The half of SPEC-0020 that survives — patch-aware **content** — is real, costs
zero vendor calls, and is respecified on its own.

## Alternatives considered

- **Reconstruct patch-scoped benchmarks from our own corpus.** We hold 2398
  matches with `gameVersionId`, so we could aggregate per patch ourselves. Not
  now: 2398 matches spread across brackets, heroes and roles is far below what a
  per-hero-per-bracket-per-role minute curve needs (SPEC-0009 already sets
  `ROLE_MIN_SAMPLE = 100` for a single pool), and slicing further by patch makes
  it worse, not better. Revisit only if the corpus grows by an order of
  magnitude — and the trigger is the sample count, not the desire.
- **Use `week` as a patch proxy.** Rejected: patches do not land on week
  boundaries, so a week window straddling a patch has exactly the defect we set
  out to fix, now with a number attached that looks precise.
- **Ask STRATZ to add the argument.** Out of our control and not on any
  timeline we can plan around.

## Consequences

- **Positive.** The spec stops promising something the data cannot support.
  The content half — the half that actually rots, because it is knowledge we
  hardcoded rather than numbers we measured — gets its own spec and its own
  mechanism.
- **Positive.** The comparison layer was already the patch-resilient part of the
  product by construction: we compare a player against _their own bracket right
  now_, so when a patch moves the game, both sides of every comparison move
  together and the verdict stays meaningful without anyone editing anything.
  This ADR records that as a property we rely on, not an accident.
- **Negative.** For roughly the first week after a balance patch, a benchmark
  blends pre- and post-patch games, and we cannot tell a user which. The window
  is bounded by the 7-day staleness refresh and by STRATZ's own aggregation
  window, and we do not currently surface it at all.
- **Follow-up, with its trigger.** If a user-visible "measured N days after
  patch X" label is wanted, the data is already in hand (`benchmarks.fetched_at`
  - `GameVersionType.asOfDateTime`) and it costs one cached lookup. The trigger
    is a beta tester asking why a comparison looks wrong right after a patch —
    not a schedule.
