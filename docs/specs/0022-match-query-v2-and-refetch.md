# Spec: STRATZ match query v2 + one corpus refetch

- **Status:** allocated — not yet written. **Scope grew ~10× on 2026-07-28**;
  see below before planning around the old estimate.
- **Owner:** `develop` — no worktree may be live during the refetch
- **Related:** ADR-0012 + its addendum (why this now carries most of tier-2),
  ADR-0006 (immutable match cache), ADR-0007 (call budget), SPEC-0019,
  SPEC-0024, SPEC-0025, `docs/RUNBOOK.md` §4a (rollout precedent)

## Problem / why

Adding one per-player field to `MATCH_FOR_REPORT_QUERY` leaves every cached
`matches` row incomplete, and ADR-0006 never re-fetches a finished match. Paying
that per feature means paying it repeatedly, so this is the single batch where
every wanted field lands at once and the refetch runs exactly once.

**What changed on 2026-07-28.** The first introspection of
`MatchPlayerStatsType` found **37 fields where we select 3**. This spec was
drafted as a four-field top-up; it is in fact the spec that carries most of
tier-2, because almost everything P2 wanted from OpenDota is sitting in a STRATZ
query we never widened. Full inventory:
`.claude/skills/stratz-graphql/references/query-patterns.md` (2026-07-28
section).

## Candidate fields, and what each unblocks

Everything here is **schema-confirmed by introspection**, not assumed. What is
not yet known is which carry data on OUR matches — a shallow parse can leave any
of them empty, which is the degradation every detector must survive.

| Field                                                                    | Unblocks                                        | Note                                                                  |
| ------------------------------------------------------------------------ | ----------------------------------------------- | --------------------------------------------------------------------- |
| `killEvents` (`isGank`, `isSolo`, `isSmoke`, `positionX/Y`)              | rotation facts v1 (SPEC-0019)                   | the flag SPEC-0005 §1 deliberately built without                      |
| `itemPurchases`                                                          | item timings, starting buy, TP/smoke discipline | the `purchase_log` cluster, recorded as sourceless one commit earlier |
| `goldPerMinute`, `networthPerMinute` (series)                            | farm/economy curves beyond CS                   | pairs with SPEC-0024                                                  |
| `experiencePerMinute` (series)                                           | self- or opponent-relative XP                   | **not** vs bracket — `heroStats` has no XP                            |
| `deniesPerMinute`                                                        | denies / lane control                           |                                                                       |
| `campStack` (series)                                                     | camp stacking, per player at last               |                                                                       |
| `wardDestruction`                                                        | the "enemy obs killed" half of dewarding        | pairs with SPEC-0025                                                  |
| `actionsPerMinute`, `abilityCastReport`                                  | APM / ability usage                             |                                                                       |
| `deathEvents.{assist,positionX,positionY}`                               | richer death attribution                        | 9/9 populated on the WK case                                          |
| `heroDamageReport`, `farmDistributionReport`, `inventoryReport`, `runes` | unclaimed by any row yet                        | do not fetch without a consumer                                       |

⚠️ **Two corrections this spec owes its own earlier drafts.** Draft 1 listed
`campsStacked`/`buybackCount`/`stunDuration` as known per-player fields; only
the `heroStats` **aggregate** `campsStacked` had ever been verified, a different
type. Draft 2 said the introspection might find nothing. It found 37 fields, and
the real per-player equivalent is `campStack` — a series, not a scalar.
`buybackCount` and `stunDuration` do **not** appear on either type under those
names.

## The discipline this spec must not lose

Quota discipline is a written rule (`.claude/rules/dota-data.md`): request
exactly the fields you need. A 37-field menu is an invitation to break it. **A
field enters the query when a spec consumes it, not because it exists** — the
`HERO_BENCHMARK_QUERY` precedent is instructive, where `kills`/`assists` were
mapped for months and read by nothing until SPEC-0009 dropped them.

The counter-pressure is real and has to be weighed openly: the refetch is the
expensive part, so a field left out today costs another full refetch tomorrow.
The spec must state which fields it takes and why each has a consumer, rather
than silently splitting the difference.

## The tension this spec has to resolve, not paper over

`eval/cases/README.md` says **"Never delete or re-fetch"** the frozen case
payloads, because comparability across runs depends on them. A detector reading
a new field will stay silent on all 12 frozen cases, so the golden set cannot
see it — and ADR-0004 makes that golden set how quality is measured.

Both honest options are open; the spec must pick one **explicitly**:

1. Re-freeze the 12 cases and amend that rule in the same commit, accepting that
   judged scores before the re-freeze are not comparable (precedent and exact
   wording: the SPEC-0009 benchmark re-freeze).
2. Ship the detectors and state plainly that they are not covered by the golden
   set, and why.

What is not acceptable is re-freezing quietly and leaving the rule standing.

## Cost

Refetching the cached corpus at one call per match, against measured STRATZ
limits of 15 000/day, 1 500/hour, 150/minute, 8/second. Sequential, budgeted,
resumable — the `corpus:ingest` discipline (SPEC-0004), not a burst.
