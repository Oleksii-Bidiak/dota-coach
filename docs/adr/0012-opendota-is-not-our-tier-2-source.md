# 0012. OpenDota is not our tier-2 source; the call budget becomes per-vendor

- **Status:** accepted
- **Date:** 2026-07-28
- **Deciders:** Oleksii

## Context

P2 carried an item called "OpenDota time-series source": adopt OpenDota's
parsed-match payload (`lh_t`, `purchase_log`, `obs_log`, `teamfights`,
`lane_efficiency_pct`) and build tier-2 detectors on it. `docs/SKILL-CATALOG.md`
defines its 🟡 marker as "needs the OpenDota parsed-match flow" and 18 of its 55
rows carry it — a third of the catalog, all waiting on this one integration.

Those five fields were never live-verified. The catalog marks them `(verify)`
and says verification happens inside this item. It happened, and it failed.

**Probe, 2026-07-28, `pnpm --filter @dotacoach/dota-client probe:opendota`:**

```
PRO    8918052500  od_data: {"has_api":true,"has_gcdata":true, "has_parsed":false,"has_archive":false}
OURS   8879735392  od_data: {"has_api":true,"has_gcdata":false,"has_parsed":false,"has_archive":false}
RECENT 8918138342  od_data: {"has_api":true,"has_gcdata":false,"has_parsed":false,"has_archive":false}
```

On all three — including a match pulled straight from `/proMatches`, the class
OpenDota has always parsed automatically — every parsed-layer field is absent
from the response: no `version`, no `objectives`, no `teamfights`, no
`radiant_gold_adv`, and on the player no `lh_t`, `gold_t`, `xp_t`,
`purchase_log`, `obs_log`, `lane_role`, `lane_efficiency_pct`. What remains is
aggregates — `gold_per_min`, `last_hits`, `kda`, `benchmarks` — which STRATZ
already gives us. The pro match carries `replay_url` and `replay_salt`: the
replay exists, the parse does not.

Asking the question properly then made a second finding, which is the reason
this ADR is not simply "wait for OpenDota". `stats.lastHitsPerMinute`, which we
have cached for every match since day one, **is a per-minute series** — the
STRATZ equivalent of the `lh_t` this item was going to acquire. Measured on the
frozen case `8879735392`: length 51 for a 51-minute game, `sum(series) === 200
=== numLastHits`. Detectors read two points out of ~51. `stats.wards` carries a
timestamp per ward and the mapper reduces the array to a single count, and the
death events of all ten players are mapped but only the report player's are
read.

So the thing the item was going to buy is substantially already in Postgres,
unused, at zero vendor cost.

## Decision

**We will not build OpenDota as a tier-2 data source.** SPEC-0015 (the source)
and SPEC-0023 (the detectors on it) are withdrawn, unwritten.

**OpenDota stays for exactly one job: match-id discovery.** `/publicMatches` is
the only feed that spreads across rank bands, STRATZ publishes no equivalent,
and SPEC-0004 cohort (b) depends on it. It remains a corpus-ingest dependency
and is deliberately not wired into `ReportDeps`.

**The call budget becomes per-vendor.** Today both adapters in
`apps/api/src/budget/callBudget.ts` close over one scalar and both call sites
pass `STRATZ_DAILY_CALL_BUDGET`. The keying is already per-vendor; only the
limit is not. That is now a live defect rather than a tidy simplification:
OpenDota's free tier is **3000/day** against our STRATZ cap of 8000, so the
budget currently permits spending more than the vendor will serve.

**Tier-2 comes from what we already cache**, spec'd separately (CS series and
ward telemetry), and from a deeper STRATZ query once
`probe:stratz-stats` reports what `MatchPlayerStatsType` actually contains.

## Alternatives considered

- **Pay for OpenDota's premium tier** ($0.01/100 requests, no daily cap). It
  buys throughput, not parsed replays — `has_parsed:false` is a property of the
  match, not of our plan. Rejected: it does not address the finding.
- **Request parses via `POST /request/{id}`.** The mechanism is alive; the
  question is whether match age decides success, since `has_gcdata` is true on
  the fresh pro match and false on our July one, and Valve retires replays after
  roughly two weeks. Not rejected — **untested**, because it orders work on
  someone else's infrastructure and the cached-data route makes the answer
  non-blocking. If it is ever revisited, note what it would mean: tier-2 would
  require capturing matches while fresh, the 2398-match corpus could never be
  backfilled, and no tier-2 detector could be validated against the twelve
  frozen eval cases, which are all old.
- **Build the replay parser now** (`services/replay-parser`, Go/manta).
  Rejected as a substitute, because it is not one: OpenDota blocked 18 tier-2
  rows; the parser addresses the 12 tier-3 rows, a different rung of the ladder
  in `.claude/rules/analysis-quality.md`. `docs/ARCHITECTURE.md` gates it on
  "when we need data STRATZ doesn't expose", and we have just learned we are not
  yet reading what STRATZ does expose. Replay acquisition is scoped separately
  (ADR-0013).
- **Drop OpenDota entirely.** Rejected: cohort (b) loses its only id source, and
  `/publicMatches` costs almost nothing.

## Consequences

- Positive: no second request-serving vendor, no new cache table, no parse-job
  pipeline, no paid plan. The tier-2 work that remains reads data we already
  hold and costs zero vendor calls, which also means it can be measured over the
  whole 2398-match corpus offline, the way SPEC-0009 was.
- Positive: the budget defect gets fixed for a real reason rather than a
  hypothetical second vendor.
- Negative: the genuinely OpenDota-shaped rows stay blocked — item timings,
  starting buy, TP/smoke discipline, teamfight cohesion, `lane_efficiency_pct`.
  These need either a STRATZ equivalent (unknown until the introspection probe
  reports) or the parser. The catalog must stop implying they are one
  integration away.
- Negative: `docs/SKILL-CATALOG.md`'s 🟡 legend now points at a flow that does
  not exist, and four rows it blocks are in fact reachable from cache today.
  Corrected in the same commit as this ADR.

**Correction to ADR-0005 (append-only, so recorded here).** Its 2026-07-28
addendum states "STRATZ publishes no XPM field at all … a match payload carries
no XP series", and the `xpDevelopment` detector was deleted on that basis. Every
probe behind that sentence queried `heroStats` — the aggregate side. Nobody has
introspected `MatchPlayerStatsType`, so the claim is unproven for the match
payload. The deletion may still have been right; the stated justification is
broader than the evidence. `probe:stratz-stats` settles it.

**Follow-ups and their triggers.** Revisit OpenDota if `od_data.has_parsed`
starts returning true for ranked matches at scale. Revisit the parser per
ADR-0013. Revisit the per-vendor budget if a third vendor appears, or if
worktree-local databases stop being the reason the counters can disagree with
the vendor's own count.

---

## Addendum, 2026-07-28 (same day): the STRATZ introspection landed

The decision above stands and gets stronger. One line in its Consequences does
not, and it is corrected here rather than edited away.

`pnpm --filter @dotacoach/dota-client probe:stratz-stats` enumerated
`MatchPlayerStatsType` for the first time. **It has 37 fields; we select 3.**
Full inventory in `.claude/skills/stratz-graphql/references/query-patterns.md`.

**What this overturns above.** The Consequences said the OpenDota-shaped rows —
item timings, starting buy, TP/smoke discipline, teamfight cohesion — "need
either a STRATZ equivalent (unknown until the introspection probe reports) or
the parser". The probe reported. STRATZ carries `itemPurchases`,
`wardDestruction`, `campStack`, `deniesPerMinute`, `actionsPerMinute` and
`abilityCastReport`, none of them fetched. Those rows are not blocked on a
missing source; they are blocked on a query we never widened.

**And it refines the ADR-0005 correction recorded above**, which was directionally
right and imprecise. `experiencePerMinute: [Int]` and `goldPerMinute: [Int]`
exist as per-minute series on match player stats, so "a match payload carries no
XP series" is false. But the addendum's _conclusion_ survives on the other side
of the comparison: `heroStats` publishes no XP, so an XP-**vs-bracket** finding
is still not expressible, and deleting `xpDevelopment` — which compared against a
bracket — was still correct. What is newly possible is a self-relative or
lane-opponent-relative XP finding, which is a different detector, not a
restoration.

**What does not change.** OpenDota is still not our tier-2 source; that rests on
`has_parsed:false`, which the introspection has no bearing on. The three
withdrawals stand. What changes is the size of the opportunity on the STRATZ
side, which turns SPEC-0022 from a four-field batch into the spec that carries
most of tier-2 — and makes the corpus refetch it schedules considerably more
valuable, since one refetch would land all of it at once.

**Open, and load-bearing beyond this ADR:** `locationReport` and `playbackData`
are positional. If they carry usable per-player positions, tier-3 on the insight
ladder — the rung reserved for a replay parser — may be reachable from a vendor
query. That would change ADR-0013's premise before it is written, so round 2 of
the probe is a prerequisite to it.
