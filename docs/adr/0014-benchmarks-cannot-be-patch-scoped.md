# 0014. Benchmarks cannot be patch-scoped, so we date them instead

- **Status:** accepted
- **Date:** 2026-07-29
- **Deciders:** founder

## Context

SPEC-0020 was allocated as "patch-aware benchmarks & content", on a premise
`docs/SKILL-CATALOG.md` states as a platform property rather than a feature: a
benchmark that silently spans a balance patch compares a player against a game
that no longer exists.

The premise assumed we could ask STRATZ for a patch-scoped aggregate. Round 5 of
`pnpm --filter @dotacoach/dota-client probe:stratz-stats` introspected field
**arguments** — the thing a filter question actually needs, and the thing the
probe could not read before — and settled it:

- `HeroStatsQuery.stats` accepts `heroIds`, `week`, `bracketBasicIds`,
  `positionIds`, the `groupBy*` family, and `minTime`/`maxTime`. **There is no
  patch argument.** `week` is the only time filter in the schema.
- `GameVersionType` (`id`, `name`, `asOfDateTime`) does exist, so a patch can be
  named and dated — and `gameVersionId` now rides along on all 2398 cached
  matches from the SPEC-0022 refetch.

So the vendor can tell us **which patch a match was played on** but not **what
the bracket average was during a patch**. Those are different capabilities, and
only the first one is ours.

Getting here cost four wrong type-name guesses. The probe now prints the
schema's own root name (`DotaQuery`, not `Query`; `heroStats` is a
`HeroStatsQuery`) on every run, so the next round starts by reading.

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
