# Phase 1: A Sixth Teaching Source - Research

**Researched:** 2026-08-21
**Domain:** Internal analysis-engine extension (TypeScript, `packages/core` + `apps/api` operator CLIs) — no new external service, no new UI surface
**Confidence:** HIGH for code-surface/extension-point claims (all verified this session by reading the actual source); MEDIUM for the population-density claims the phase's own probe must still measure (explicitly out of this research's reach — D-13 says so)

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** The route is **`trade-outcome`** («розмін») — the sixth source is named by a **join**, not by a field. The `open` set in `docs/ANALYSIS-ROUTES.md` holds exactly 17 rows (independently re-counted this session, see Sources — confirmed still 17: 2 durable-cache + 8 replay-unbanked + 3 replay-banked-unread + 3 vendor + 1 content). Reversibility: **costly** — new `LessonSource` member, runtime mirror, validator, persisted reports.
- **D-02:** Claim shape fixed: **a fact without its consequence is a stat; the consequence is the mechanism.** All five existing sources are single-signal.
- **D-03:** **First consumer is `laning.deaths`** (`packages/core/src/analysis/detectors.ts:226-301`, verified this session — see §C below). Trigger has **zero inputs about consequence**; `laningDeaths <= 1` focus is actively harmful for position 4.
- **D-04:** Bar = **the join must beat its own best single ingredient.**
- **D-05:** Bar, kill rule, ≥1 control **written into the spec before any number exists** (`docs/specs/TEMPLATE.md`).
- **D-06:** Base-rate trap pre-named — «died while disabled» measured 69.7% and was dead because the base rate _is_ the game.
- **D-07:** **One swing plus a pre-authorised second, hard ceiling of TWO.** Swing 2 = level investment (skill build/talents), no new approval round.
- **D-08:** Even on a full kill, removing `laning.deaths`'s trade-blind causal claim is a correctness win.
- **D-09:** **A new factor on `EpisodeFacts` PLUS `trade-outcome` as the sixth `LessonSource` member.** Not another `episode-rule` (fails SOURCE-03), not a standalone detector (forfeits `partial`-on-missing-stream semantics, doesn't feed Phase C gate). Reversibility: costly — `episode_version` bump forces a visible re-bank; GDPR manifests must learn any new table/column.
- **D-10:** The new source must be **citable by any detector**, not only knowledge-base rules — `laning.deaths` is a plain `Detector`, not a KB-rule consumer.
- **D-11:** Episode-class is deliberate: ADR-0020 §9 rewrote Phase C gate clause 2 to require ≥1 NEW episode-class teaching source; Phase 5 (GATE-01) re-measures at execution time.
- **D-12:** **One pass: the intersection + a refresh of the populations table.** 0 vendor calls.
- **D-12a:** **The intersection pass produces a re-runnable coverage artifact**, modelled on `pnpm replay:reach` (one row per match, keyed, re-runnable, 0 vendor calls).
- **D-12b:** **The corpus is heterogeneous by parse date** — `hasDerived` was never extended for the newer streams; a coverage figure must separate "no such event" from "parsed before we banked that stream".
- **D-13:** **The intersection measurement runs BEFORE the bar is written.** Whether a per-player gold/XP series of sufficient density exists on the same matches as deaths is **explicitly not known and not guessed**. An empty intersection is a coverage kill (SPEC-0067 §B.2 shape).
- **D-14:** Experience/level layer present in the replay, banked by nobody — verified against `docs/generated/replay-schema.json` (replay 8916184747, patch 7.41e).
- **D-15:** The parser extracts none of it — `grep` over `services/replay-parser/**/*.go` for every D-14 name: zero hits (in the extraction path — see the one nuance found this session, §E below).
- **D-16:** `docs/ANALYSIS-ROUTES.md` has no row for experience/levels/talents/facets — an 18th route the index missed.
- **D-17:** **Talents cannot be NAMED from the datafeed today** — `data/mechanics-snapshot.json` (patch 7.41e) holds 734 abilities and zero `special_bonus_*` entries.
- **D-18:** The founder's «плюсики замість 3-го скіла» claim is **claim-to-verify with datafeed/lab provenance** (ADR-0021, Phase 3's ledger) — never asserted from recollection.

### Claude's Discretion

- Detector/probe file layout, the probe CLI's name and flags, which existing probe script to copy the one-payload-at-a-time pattern from (`damageEnumProbe.ts:498` is the named model).
- The exact spec number in `docs/specs/` and its section lettering.
- Which of the two reusable controls (placebo window vs shuffled assignment) best matches the final trigger shape, justified in the spec before numbers exist.

### Deferred Ideas (OUT OF SCOPE)

- The other 16 `open` routes — untouched this phase; D-12 refreshes their reach figures only.
- Level investment / skill build / talents / facets as a teaching source — **swing 2 only** (D-07).
- Dealt-vs-mitigated damage (resists/amplification) — separate `docs/BACKLOG.md` row, same thesis family.
- Raw `npc_dota_neutral_*` ids reaching report text — separate BACKLOG row.
- The deliberate suicide-to-creeps misread — tier-4 counterfactual candidate, gated behind ladder rung 4.
- `pnpm probe:attribution` heap fix — known defect, copy the safe pattern rather than fix the old script.
- `root-docs-triage.md` — explicitly declined this session, not folded in.

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID        | Description                                                                                                                                                               | Research Support                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SOURCE-01 | A route is chosen (JOIN, not a catalogue row); the intersection is measured at current numbers before the bar is written; populations table refreshed in the same pass    | §A below: exact tables/columns for every "deep"/"forward"/"disk" signal, the closest analog probe (`replayReach.ts`), the memory-safe read pattern, and a **newly verified, previously-undocumented candidate join ingredient** (`killEvents`/`stats.networthPerMinute` sitting unmapped in the raw STRATZ cache) that the intersection probe should measure alongside the routes already in `ANALYSIS-ROUTES.md` |
| SOURCE-02 | Spec carries pre-registered bar + kill rule + ≥1 control, written before any number exists                                                                                | §D below (kill-path mechanics, exact table schemas to fill) + `docs/specs/TEMPLATE.md`'s Verification Protocol section (already read, quoted in full) + the two reusable controls in `docs/DATA-VERDICTS.md`                                                                                                                                                                                                      |
| SOURCE-03 | Bar answered either way: sixth `LessonSource` member fires on real reports, OR `killed`-table row + next candidate named; `report:candidates` delta stated including zero | §B (every file:line the union touches — verified to be a 2-line, 2-file diff for the union itself, per the `episode-rule` precedent), §C (first-consumer detector + its fixtures), §F (`report:candidates` read line-by-line, exact cohort/denominator semantics)                                                                                                                                                 |

</phase_requirements>

## Summary

This is a **probe-first internal-logic phase**: no new npm package, no new UI surface, no new vendor call. Everything the plan needs to build already has a close analog somewhere in this repo, and every analog was read this session, not recalled. The mechanical cost of adding a sixth `LessonSource` union member is genuinely tiny — the `episode-rule` precedent (SPEC-0069, commit `9523e3c`) shows it is a **2-line diff in one file** (`packages/core/src/domain/report.ts`), because `validateReportLessonGate` and `pnpm report:candidates`'s per-source breakdown both consume `LESSON_SOURCES`/`lesson.source` **generically** — neither has a hardcoded switch over source names, and `LESSON_SOURCES` has exactly two consumers in the whole codebase (its own declaration and the lesson-gate validator). The real cost is elsewhere: computing the new `EpisodeFacts` factor (`apps/api/src/corpus/episodeFacts.ts:157`, `computeMatchEpisodes`), bumping `EPISODE_FACTS_VERSION` (a visible re-bank), and — because `laning.deaths` is a plain `Detector`, not a knowledge-base-rule consumer (D-10) — adding a **new field to `DetectorContext`** that the analyzer (`analyze.ts:209-268`) populates, parallel to but separate from the existing `fireEpisodeRules`/`EPISODE_RULES` pipeline that services `episode-rule`.

The most consequential finding of this research session is **new**: the GraphQL query that fills the durable `matches` cache (`MATCH_FOR_REPORT_QUERY`, `packages/dota-client/src/stratz/queries.ts:231` and `:212-219`) already **requests** `killEvents` — all 14 fields, including `gold`, `xp`, `isSolo`, `isGank`, `isSmoke`, `isTpRecently` — and per-player `stats.networthPerMinute`/`deniesPerMinute`/`actionsPerMinute`/`campStack`. The raw response is stored **unmodified** in `matches.raw` jsonb (`fetchMatchRaw` → `cache.putMatch`, verified across all five ingest call sites), but `stratzMatchPlayerSchema.stats` (`packages/dota-client/src/stratz/schemas.ts:39-68`) only declares `lastHitsPerMinute`, `deathEvents`, `wards` — every other requested field is silently dropped at the zod boundary. This is the exact "field present, banked, unread" accident class `docs/ANALYSIS-ROUTES.md` exists to catch, and it is not yet a row in that file. `SPEC-0065`'s (killed) probe already read `killEvents` positions directly from the raw payload (`phaseLinkageProbe.ts:100-117`) but never touched its economic fields (`gold`/`xp`/`isGank`/`isSolo`) — so this is genuinely unexploited. Coverage (how many "deep" matches carry non-null values) is **unmeasured** and is exactly what D-13's intersection probe should determine before the bar is written — this research does not resolve D-13, it narrows what the probe needs to check.

**Primary recommendation:** Model the intersection/coverage probe on `apps/api/src/scripts/replayReach.ts` (one LEFT-JOIN query across `corpusLabels`/`matches`/`matchPlayback`/`matchReplayDerived`/`matchEpisodeFacts`, boolean/keyed columns only — no full-payload reads, so no OOM risk by construction), extended with `jsonb_exists`/`->>'stats'` existence checks for `killEvents`/`stats.*` the way `damageEnumProbe.ts:496-499` filters in SQL before touching JS memory. Wire the new `EpisodeFacts` factor through `computeMatchEpisodes`, add ONE new optional field to `DetectorContext` (populated in `analyze.ts`, mirroring how `attributedDeaths` is populated today), and extend `laningDeaths` to read it — the union/mirror addition itself is not the risk; the trigger design and its control are.

## Architectural Responsibility Map

| Capability                                                          | Primary Tier                                                  | Secondary Tier                                         | Rationale                                                                                                                                                                                                    |
| ------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Intersection/coverage probe (SOURCE-01)                             | API/Backend (`apps/api/src/scripts/*.ts`, operator CLI)       | Database (Postgres, read-only)                         | Same pattern as every existing probe — never a route, always a `pnpm probe:*`/`pnpm replay:*` script                                                                                                         |
| `EpisodeFacts` factor extraction                                    | API/Backend (`apps/api/src/corpus/episodeFacts.ts`)           | Database (`match_episode_facts` jsonb)                 | Extraction lives in `apps/api` per `packages/core`'s no-I/O rule; the computed shape is a `packages/core` type                                                                                               |
| `EpisodeFacts` type, `LessonSource` union, detector logic, KB rules | Domain/Core logic (`packages/core`, pure TS)                  | —                                                      | `.claude/rules/core-portability.md`: no Node/DOM/network; this is where the portability seam lives                                                                                                           |
| `laning.deaths` detector extension                                  | Domain/Core logic (`packages/core/src/analysis/detectors.ts`) | API/Backend (`analyze.ts` populates `DetectorContext`) | Detector is pure; its new input is assembled server-side from banked streams                                                                                                                                 |
| `report:candidates` metric re-run                                   | API/Backend (operator CLI)                                    | Database                                               | 0 vendor calls, reads corpus tables only                                                                                                                                                                     |
| Route/kill-table documentation                                      | Docs (`docs/ANALYSIS-ROUTES.md`, `docs/DATA-VERDICTS.md`)     | —                                                      | Not code; a maintenance-rule obligation in the same commit                                                                                                                                                   |
| Browser/Frontend (web UI)                                           | **Not touched this phase**                                    | —                                                      | `ReportEpisode`/episode rendering already shipped generically (SPEC-0070/0072); a new `LessonSource` value needs no UI change — the lesson-gate/renderer consume `lesson.source` structurally, not by switch |
| CDN/Static                                                          | **Not touched**                                               | —                                                      | No new asset                                                                                                                                                                                                 |

## Standard Stack

### This phase installs no new external package.

Everything needed is already a workspace dependency, already used by the exact analog scripts this research cites. **Version verification performed this session** (read from `package.json`, not training memory):

| Library       | Version (verified) | Purpose                                                                                                | Where read                                                   |
| ------------- | ------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `vitest`      | `^3.2.0`           | Test runner for `packages/core` and `apps/api`                                                         | `packages/core/package.json:18`, `apps/api/package.json:100` |
| `drizzle-orm` | `^0.44.0`          | Query builder for the intersection probe's LEFT JOINs                                                  | `apps/api/package.json:87`                                   |
| `zod`         | `^4.0.0`           | Boundary validation (relevant if the new `stats.*` fields get promoted from raw-read to a mapped type) | `apps/api/package.json:90`                                   |
| `tsx`         | `^4.20.0`          | Runs every `pnpm probe:*`/`pnpm replay:*` script directly from TS                                      | `apps/api/package.json:98`                                   |

No `npm install` / `pnpm add` step belongs in this phase's plan. If a task proposes adding a package, that is a scope violation to flag back to the founder.

## Package Legitimacy Audit

**Not applicable — no external package is installed by this phase.** Skipped per the protocol's own trigger condition ("whenever this phase installs external packages").

## Architecture Patterns

### System Architecture Diagram — the two new wiring paths

```
                    ┌─────────────────────────────────────────────┐
                    │  matches.raw (jsonb, "deep"/"cache" pop.)    │
                    │  MATCH_FOR_REPORT_QUERY response, VERBATIM   │
                    │  — includes killEvents{gold,xp,isGank,...}   │
                    │    and stats.networthPerMinute/campStack     │
                    │    TODAY, already, silently zod-dropped      │
                    └───────────────┬───────────────────────────────┘
                                    │ (candidate join ingredient — UNMEASURED coverage)
                                    ▼
  match_replay_derived ──┐   ┌─────────────────────┐   ┌──────────────────────┐
  (goldLostSteps,        ├──▶│ computeMatchEpisodes │──▶│  match_episode_facts │
   heroDeaths, "forward")│   │ apps/api/src/corpus/  │   │  (episode_version    │
  match_playback ────────┘   │ episodeFacts.ts:157   │   │   bump = visible     │
  (positions, "playback")    └──────────┬────────────┘   │   re-bank)           │
                                         │ EpisodeFacts[]  └──────────────────────┘
                                         ▼
                         ┌───────────────────────────────┐
                         │  packages/core (pure TS)       │
                         │                                 │
                         │  PATH 1 — existing (episode-rule)
                         │  fireEpisodeRules(EPISODE_RULES) │  KB-authored rules only
                         │  → verdictFindings() → insights  │  (analyze.ts:358-431)
                         │                                 │
                         │  PATH 2 — NEW, needed for D-10   │
                         │  analyze.ts DetectorContext gets │  any Detector can read it
                         │  a new field (mirrors            │  (laningDeaths included)
                         │  attributedDeaths wiring,         │
                         │  analyze.ts:209-268)              │
                         │       ↓                           │
                         │  laningDeaths (detectors.ts:226)  │  first consumer, D-03
                         └───────────────┬───────────────────┘
                                         ▼
                         Report.insights[].lesson.source = "trade-outcome"
                         (packages/core/src/domain/report.ts:29-47 — 2-line diff)
                                         ▼
                         pnpm report:candidates — mechSources computed
                         GENERICALLY (excludes only "bracket-comparison"),
                         so the new source needs NO change here either
```

### Recommended Project Structure (additions only — no new top-level folders)

```
apps/api/src/scripts/
├── tradeOutcomeProbe.ts        # NEW — intersection + bar/control probe (name at Claude's discretion, D-note)
apps/api/src/corpus/
├── episodeFacts.ts             # EXTEND — computeMatchEpisodes gains one new optional factor
packages/core/src/domain/
├── episodeFacts.ts             # EXTEND — new EpisodeXxxFactor interface, EPISODE_FACTS_VERSION bump
├── report.ts                   # EXTEND — LessonSource union +1 member, LESSON_SOURCES +1 entry (2 lines)
packages/core/src/analysis/
├── detectors.ts                # EXTEND — laningDeaths reads the new DetectorContext field
├── analyze.ts                  # EXTEND — DetectorContext assembly gains the new field
├── i18n/analyze.ts             # EXTEND if new lesson copy is needed (touched by SPEC-0070 too)
docs/
├── ANALYSIS-ROUTES.md          # UPDATE — trade-outcome row (either killed or spec'd), +18th row for D-16
├── DATA-VERDICTS.md            # UPDATE — new verified/corpse row for killEvents/stats.* coverage
├── specs/00NN-trade-outcome.md # NEW — the pre-registered bar+kill-rule+control spec
```

### Pattern 1: Memory-safe corpus iteration (match-ids-first, one payload at a time)

**What:** Never `SELECT raw FROM <table>` for the whole corpus in one query. Filter to matching ids in SQL first (using `jsonb_exists` or a joined boolean column), then loop and fetch one row's `raw` at a time.
**When to use:** Any probe touching `matches`/`match_replay_derived`/`match_playback`/`match_episode_facts` — the payloads run 3.9 MB (derived) to ~28,000 damage entries per match.
**Example (verified, read this session):**

```typescript
// Source: apps/api/src/scripts/episodesProbe.ts:40-43 (doc comment) + damageEnumProbe.ts:496-508
// "Memory-safe by construction: match ids first, then ONE payload at a time —
//  probe:attribution OOMed on the default heap by selecting every `raw` in one
//  query (BACKLOG, 2026-08-15), and damage-bearing rows carry ~28,000 entries each."

const damagePresent = sql`jsonb_exists(${matchReplayDerived.raw}, 'damage')`;
const ids = await db
  .select({ matchId: matchReplayDerived.matchId })
  .from(matchReplayDerived)
  .where(
    onlyMatch === undefined
      ? damagePresent
      : and(damagePresent, eq(matchReplayDerived.matchId, onlyMatch)),
  );
// ... then loop `ids` and SELECT raw ... WHERE match_id = ${matchId} LIMIT 1, one at a time
```

### Pattern 2: One-row-per-match keyed coverage table (the D-12a precedent)

**What:** LEFT JOIN every candidate source table on `matchId`, select only lightweight/boolean columns (never full jsonb), bucket into exactly one category per match so columns sum to the denominator.
**When to use:** Exactly the SOURCE-01 intersection probe.
**Example (verified, read this session, `apps/api/src/scripts/replayReach.ts:73-145`):**

```typescript
// Source: apps/api/src/scripts/replayReach.ts
const rows = await db
  .select({
    matchId: corpusLabels.matchId,
    cohort: corpusLabels.cohort,
    startEpochSeconds: sql<string>`(${matches.raw}->>'startDateTime')`,
    derivedId: matchReplayDerived.matchId, // left-joined: null = no row
    completeParse: derivedIsComplete() as SQL<boolean | null>,
    status: replayAcquisitionAttempts.status,
    cluster: replayReachObservations.cluster,
  })
  .from(corpusLabels)
  .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
  .leftJoin(
    matchReplayDerived,
    eq(matchReplayDerived.matchId, corpusLabels.matchId),
  )
  .leftJoin(
    replayAcquisitionAttempts,
    eq(replayAcquisitionAttempts.matchId, corpusLabels.matchId),
  )
  .leftJoin(
    replayReachObservations,
    eq(replayReachObservations.matchId, corpusLabels.matchId),
  )
  .where(/* window + optional cohort prefix */);
// bucketOf(row) assigns EXACTLY one bucket — "the columns add up to the denominator"
```

**Extension needed for the intersection probe:** add a `leftJoin(matchEpisodeFacts, ...)` and `leftJoin(matchPlayback, ...)`, plus `jsonb_exists`/`->` checks against `matches.raw` for `killEvents`/`stats` presence — same shape, more joins.

### Pattern 3: Reading a field the zod mapper drops (raw-but-cached)

**What:** Define a narrow local TS interface for only the fields the probe reads, cast the jsonb, and read it directly — bypassing `mapStratzMatch` entirely (which would silently omit the field).
**When to use:** Reading `killEvents.gold/xp/isGank/isSolo/isSmoke/isTpRecently` or `stats.networthPerMinute/deniesPerMinute/actionsPerMinute/campStack` — all requested by the query, all present in `matches.raw`, all absent from `stratzMatchPlayerSchema`.
**Example (verified, read this session, `apps/api/src/scripts/phaseLinkageProbe.ts:99-130`):**

```typescript
// Source: apps/api/src/scripts/phaseLinkageProbe.ts (SPEC-0065, killed route —
// but this raw-read PATTERN survives the kill; only its trigger died)
// "Only the fields this probe reads. Three of them (`*LaneOutcome`,
//  `killEvents`, the death positions) are cached but never mapped and
//  never zod-validated, which is exactly why §A.0 exists."
interface RawPositionedEvent {
  time?: number | null;
  positionX?: number | null;
  positionY?: number | null;
}
interface RawPlayer {
  steamAccountId?: number | null;
  isRadiant?: boolean | null;
  lane?: string | null;
  stats?: {
    deathEvents?: RawPositionedEvent[] | null;
    killEvents?: RawPositionedEvent[] | null;
  } | null;
}
```

The same interface, widened with `gold`/`xp`/`isGank`/`isSolo`/`isSmoke`/`isTpRecently` (all 14 fields are already selected by the query — `packages/dota-client/src/stratz/queries.ts:231-244`, verified this session), is the cheapest way to measure whether this candidate ingredient is real before committing a mapper/schema change to it.

### Anti-Patterns to Avoid

- **Concluding a field "doesn't exist" from `PlayerPerformance`/`Match` (the mapped domain types) alone.** `radiantNetworthLeads` is team-level only (`packages/core/src/domain/match.ts:149`) and there is genuinely no per-player gold/XP series in any _mapped_ type — but the RAW cache carries `killEvents`/`stats.networthPerMinute` unmapped. Check the query (`queries.ts`) and the raw cache, not just the domain type, before declaring D-13's population empty.
- **Writing a NEW probe file that selects full `raw` payloads for the whole corpus.** This is the `probe:attribution`/`duel:benchmarks` OOM class, still open in `docs/BACKLOG.md` as of 2026-08-20 (`duel:benchmarks` OOM'd again at the weekly rebuild, needed `--max-old-space-size=12288`).
- **Building a KB-rule-only trigger for `trade-outcome`.** D-09 explicitly rejects this ("Not another `episode-rule` ... that adds no union member and so fails SOURCE-03").

## Don't Hand-Roll

| Problem                                 | Don't Build                                       | Use Instead                                                                                                                                        | Why                                                                                                                                                                                     |
| --------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Statistical control for a join claim    | A bespoke significance test                       | The placebo-window control (SPEC-0065) or shuffled/swapped-assignment control (SPEC-0055/0067) — both indexed in `docs/DATA-VERDICTS.md` §Controls | Both are pre-registered, reproducible, and already matched to the two failure shapes ("we localised something" vs "a join scores high by construction") most likely for `trade-outcome` |
| Memory-safe corpus scan                 | A naive `SELECT raw FROM matches`                 | Pattern 1 above (`jsonb_exists` filter + one-payload-at-a-time)                                                                                    | `probe:attribution` and `duel:benchmarks` both OOM'd on the naive form; the fix is already a named, working pattern in three other scripts                                              |
| Coverage/reach reporting shape          | A new ad hoc printout                             | Pattern 2 above (`replayReach.ts`'s `summarizeReach`/`formatReachTable`)                                                                           | D-12a explicitly names this as the precedent to copy                                                                                                                                    |
| Episode fact versioning                 | Silent in-place mutation of `match_episode_facts` | `EPISODE_FACTS_VERSION` bump (`packages/core/src/domain/episodeFacts.ts:30`) + `pnpm probe:episodes -- --coverage --write`                         | "facts computed under different rules must never sit in one table looking interchangeable" — the module's own doc comment                                                               |
| Reading a raw-but-unmapped STRATZ field | Loose `as any` casts scattered through the probe  | Pattern 3 above (narrow local `RawMatch`/`RawPlayer` interface)                                                                                    | Already the house style (`phaseLinkageProbe.ts`), keeps the unmapped-field read auditable and scoped to exactly what's needed                                                           |

**Key insight:** every piece of infrastructure D-12a asks for ("methods of collecting, processing, analysing data") already exists in this repo as a _pattern_, just never assembled for a JOIN across sources — this phase's SOURCE-01 work is assembly, not invention.

## Common Pitfalls

### Pitfall 1: The heap-OOM class

**What goes wrong:** A probe selects every `raw` jsonb payload for the whole corpus in one query; Node's default heap (~2 GB effective) cannot hold it.
**Why it happens:** `match_replay_derived` rows carry ~28,000 damage entries each (~3.9 MB/row); `probe:attribution` and `duel:benchmarks` both hit this (BACKLOG, `docs/RUNBOOK.md:314-324`, `docs/BACKLOG.md:159/2240/2622`).
**How to avoid:** Pattern 1 above. If a genuine bulk read is unavoidable, the documented stopgap is `NODE_OPTIONS=--max-old-space-size=12288` (verified in `docs/RUNBOOK.md:320-321`) — a workaround, not a fix, per the RUNBOOK's own words.
**Warning signs:** A script that does `.select({ raw: table.raw }).from(table)` with no `.where()` narrowing first.

### Pitfall 2: Treating the mapped domain type as the full inventory of what's cached

**What goes wrong:** Concluding "no per-player gold/XP series exists" from `PlayerPerformance`/`Match` alone, when the raw STRATZ payload actually carries `killEvents.gold/xp` and `stats.networthPerMinute` — requested by the query, stored verbatim, silently dropped only at the zod boundary (`stratzMatchPlayerSchema`, `packages/dota-client/src/stratz/schemas.ts:39-68`).
**Why it happens:** The `ANALYSIS-ROUTES.md`/`REPLAY-INVENTORY.md`/`VENDOR-INVENTORY.md` census documents were each written after a field was found "by accident" — this is the same accident class, just not yet swept into a row.
**How to avoid:** Before declaring a signal absent, check the GraphQL query text (`packages/dota-client/src/stratz/queries.ts`) AND the zod schema (`schemas.ts`) separately — a field selected in the query but absent from the schema is present in `matches.raw` today, at 0 vendor calls.
**Warning signs:** A conclusion sourced only from a `packages/core` domain-type file, with no corresponding query/schema check.

### Pitfall 3: Counting "forward" coverage without excluding pre-stream rows

**What goes wrong:** A coverage percentage that conflates "this match has no such event" with "this match was parsed before we banked that stream" (`hasDerived` was never extended when DAMAGE/MODIFIER/goldLostSteps/playerRanks landed — D-12b, confirmed against `docs/ANALYSIS-ROUTES.md`'s own `forward` population row).
**Why it happens:** `match_replay_derived.parserVersion` is nullable and NOT a re-parse trigger by design (`apps/api/src/db/schema.ts:67-88`, read this session) — an old row simply lacks the newer fields forever unless `pnpm replay:reparse-local` is run.
**How to avoid:** The intersection probe must report three states per candidate stream, not two: present / absent-but-checked / absent-because-pre-dates-the-stream. `replayReach.ts`'s own closing log line already states this discipline explicitly.
**Warning signs:** A coverage percentage with no denominator note about parse date.

### Pitfall 4: The base-rate trap (D-06, pre-named by the founder)

**What goes wrong:** A trigger fires so often that it restates "the game", not a mistake — «died while disabled» measured 69.7% and 75.4% across three separate specs before being killed as a claim (`docs/ANALYSIS-ROUTES.md` killed table, "Modifier presence" row).
**How to avoid:** State the fire rate against the SAME-POPULATION base rate before the trigger is allowed to mean anything (D-06's own wording) — build the base-rate comparison into the spec's acceptance criteria, not as an afterthought.

### Pitfall 5: The referee-is-a-subset trap

**What goes wrong:** Narrowing the population under test to a "cleaner" subset that happens to exclude exactly the cases that break the claim (`docs/specs/0056-damage-type-enum-decode.md` — referee 2 cleared its bar and "named nothing" because it was a subset of referee 1).
**How to avoid:** `docs/specs/TEMPLATE.md`'s own checklist item: "The referee is not a subset of the population under test."

### Pitfall 6: The GATE-01 "episode class" wording tension (found this session — see Open Questions)

**What goes wrong:** ADR-0020 §9 defines the episode-class gate clause as "an episode verdict on measured tier-3 factors **plus a knowledge-base rule**" — the literal KB-rule pipeline (`fireEpisodeRules`/`EPISODE_RULES`). D-09/D-10 deliberately route `trade-outcome` through a NEW `DetectorContext` field so ANY detector (starting with `laningDeaths`, itself not a KB-rule consumer) can cite it — which may not literally satisfy the ADR's "plus a knowledge-base rule" clause unless a KB rule ALSO consumes the new factor.
**How to avoid:** The spec (SOURCE-02) should state explicitly which reading it satisfies, so Phase 5 (GATE-01) doesn't discover an ambiguity at the worst possible time. See Open Questions below.

## Code Examples

### The `LessonSource` union + runtime mirror — the entire mechanical diff for adding a member

```typescript
// Source: packages/core/src/domain/report.ts (verified via `git show 9523e3c`,
// the SPEC-0069 commit that added "episode-rule" — the most recent precedent)
export type LessonSource =
  | "death-attribution" // SPEC-0005 §1
  | "matchup-knowledge" // SPEC-0005 §2
  | "bracket-comparison" // SPEC-0005 §3
  | "explicit-rule" // a falsifiable rule stated in the detector itself
  | "episode-rule" // a validated knowledge-base rule firing on episode facts (SPEC-0069, ADR-0020)
  | "trade-outcome"; // ADD — the sixth member (name at spec-writer's discretion)

export const LESSON_SOURCES: readonly LessonSource[] = [
  "death-attribution",
  "matchup-knowledge",
  "bracket-comparison",
  "explicit-rule",
  "episode-rule",
  "trade-outcome", // ADD — must mirror the union exactly, LESSON_SOURCES.includes() is what validateReportLessonGate checks
];
```

**Verified this session:** `LESSON_SOURCES` has exactly two consumers repo-wide (`grep -rln "LESSON_SOURCES" packages apps` → `report.ts`, `lessonGate.ts` only) and `lessonGate.test.ts` uses a single hardcoded example string (`"explicit-rule"`), not an exhaustive enumeration — so the union/mirror addition needs **no other file touched** for the mechanical part.

### `DetectorContext` — the wiring pattern the new source must follow (D-10)

```typescript
// Source: packages/core/src/analysis/analyze.ts:209-268 (verified, read in full)
// Every tier-3 context field follows this shape: computed by the analyzer from
// `input`/`match`/`player`, attached onto DetectorContext, read by name inside
// a Detector. attributedDeaths (SPEC-0005 §1) is the nearest existing example
// of "a discrete event's consequence" reaching a plain Detector this way:
const ctx: DetectorContext = {
  // ... existing fields ...
  attributedDeaths: attributeDeaths(match, steamAccountId),
  // NEW FIELD GOES HERE — e.g. tradeOutcomes: computed from EpisodeFacts +
  // whatever ally-benefit signal the spec settles on, mirroring this shape.
};
```

### `laning.deaths` — the first consumer, current trigger (verified in full, D-03's citation confirmed)

```typescript
// Source: packages/core/src/analysis/detectors.ts:226-301
export const laningDeaths: Detector = (player, ctx) => {
  const times = player.deathTimes;
  if (times === undefined) return undefined;
  const laning = times.filter((t) => phaseOf(t) === "laning");
  if (laning.length === 0) {
    /* strength: deathless laning */
  }
  if (laning.length < 2) return undefined; // one early death is unremarkable
  // ...
  const lesson =
    ctx.attributedDeaths === undefined
      ? undefined
      : deathAttributionLesson(ctx.attributedDeaths, ctx.locale, {
          enemyHeroIds: ctx.enemyHeroIds ?? [],
          role: ctx.role,
        });
  return {
    insight: insightWith(
      {
        id: LANING_DEATHS_INSIGHT_ID,
        phase: "laning",
        severity: laning.length >= 3 ? "major" : "minor", // COUNT ONLY — D-03's exact defect
        kind: lesson === undefined ? "observation" : "coaching",
        timestamps: laning,
      },
      /* title */ laning.length >= 3 ? "..." : "...",
      /* evidence */ lesson === undefined && killers !== undefined
        ? "..."
        : evidence,
      lesson,
    ),
    focus: {/* laningDeaths <= 1 — D-03: "actively harmful for position 4" */},
  };
};
```

**Existing fixture tests to extend** (`packages/core/src/analysis/detectors.test.ts:93-155`, read in full): major-severity + real timestamps; coaching-via-`attributedDeaths` (SPEC-0005 §1 precedent — the pattern `trade-outcome` should follow for a NEW lesson source); ambiguous-pattern-stays-observation; deathless-laning-strength; silent-on-one-death-or-missing-data. A `trade-outcome`-aware version needs the equivalent five: fires as trade-outcome-coaching when the join resolves; stays silent/observation when the join is absent (no consequence data); does NOT override the existing death-attribution path when both are present (needs a stated precedence rule — not yet decided, flag for the spec).

## State of the Art

| Old Approach                                             | Current Approach                                                                                                             | When Changed                     | Impact                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Single-signal detectors, one banked stream → one insight | Episode-class joins: `EpisodeFacts` combines independently-optional factors from multiple streams, `partial` flag on any gap | ADR-0020, SPEC-0068 (2026-08-15) | `trade-outcome` continues this shift rather than starting it — D-09 explicitly frames it as "the combination frame is already in the code"                                                                                                                                                                                                                                                                                                                             |
| KB-rule-only lesson sources (`episode-rule`)             | A source citable by ANY detector, not gated behind the KB registry                                                           | This phase (D-10)                | New: no prior `LessonSource` member has had this requirement: `bracket-comparison`/`death-attribution`/`matchup-knowledge` are all wired directly into specific detectors already; `episode-rule` is the ONLY one gated behind a registry (`fireEpisodeRules`). `trade-outcome` is the first source designed to be BOTH detector-citable and (per D-11's episode-class framing) potentially KB-rule-eligible — an unprecedented combination worth flagging in the spec |

**Not deprecated, just newly relevant:** `killEvents`/`stats.networthPerMinute` are not "old" — they were simply never read. There is no migration here, only a first read.

## Assumptions Log

| #   | Claim                                                                                                                                                                                                                                                                                           | Section                                              | Risk if Wrong                                                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | The naming `tradeOutcomeProbe.ts`/probe CLI shape is a suggestion, not a verified requirement — file layout and CLI name are explicitly Claude's Discretion per CONTEXT.md                                                                                                                      | Architecture Patterns, Recommended Project Structure | None if the planner picks a different name; flagged only so the plan doesn't treat this filename as locked                                                                                                                                                                                 |
| A2  | `report:candidates`'s actual wall-clock runtime was not measured this session (method constraint: do not run long probes) — only the script was read                                                                                                                                            | Validation Architecture                              | The planner should time one run before setting it as a hard per-wave gate; if it runs long, the sampling-rate cadence below may need adjustment                                                                                                                                            |
| A3  | Coverage of `killEvents`/`stats.networthPerMinute` non-null values across the "deep" population is UNMEASURED this session — the query/schema/cache-write chain is fully verified, but how MANY matches actually carry non-null values is exactly what D-13's intersection probe must determine | Summary, §A, Common Pitfalls #2                      | If coverage turns out near-zero (STRATZ may only fill `stats` on matches it deep-parsed, same ~1,137/2,436 "deep" population as `laneReport`/`itemPurchases`), this ingredient doesn't materially widen the join beyond what `ANALYSIS-ROUTES.md` already prices for the "deep" population |

**Everything else in this document is `[VERIFIED]` (read directly this session — file:line cited) or `[CITED]` (quoted from an existing spec/doc/ADR already in the repo).** No package name, field name, or file path here came from training-data recall without a same-session Read/Grep confirming it.

## Open Questions

> **All three are RESOLVED at plan time (2026-08-21), each by a named plan and task** — the
> resolution is annotated under each question's Recommendation line. They are kept here rather
> than deleted, because the question is what a later reader needs in order to judge whether the
> answer was a good one. None of the three is resolved by an assumption: two are resolved by a
> `blocking-human` checkpoint and one by a measurement.

1. **Does a `DetectorContext`-only wiring (no KB rule) satisfy ADR-0020 §9's literal "plus a knowledge-base rule" clause for GATE-01?**
   - What we know: D-09/D-11 assert `trade-outcome` is episode-class and DOES count toward GATE-01 clause 2; D-10 mandates it be citable by any detector (not gated behind `fireEpisodeRules`); ADR-0020 §9's own text says the gate wants "an episode verdict on measured tier-3 factors plus a knowledge-base rule."
   - What's unclear: whether "any detector" wiring alone (e.g., only `laning.deaths` reading a new `DetectorContext` field) satisfies the literal wording, or whether the spec must ALSO ship at least one `EPISODE_RULES` entry consuming the new factor.
   - Recommendation: state this explicitly in the SOURCE-02 spec — either argue the detector-wiring path satisfies "an episode verdict on measured tier-3 factors" on its own terms, or scope in one KB rule alongside the detector wiring so GATE-01 (Phase 5) has an unambiguous answer.
   - **RESOLVED at plan time, 2026-08-21 — Plan 02 Task 1** (`checkpoint:decision`, `gate="blocking-human"`) puts the fork to the founder as Option A (detector wiring, reading argued in the spec) versus Option B (detector wiring plus one KB rule). Whichever he picks is written into `docs/specs/0079-trade-outcome.md` as a named section by Plan 02 Task 2. Both answers are executable: Option A costs only an appended note on `docs/adr/0020-episodes-are-the-reports-center.md`; Option B is `01-07-PLAN.md`, which extends the closed `EpisodeRuleConditions` vocabulary to the `payoff` factor, ships one `EPISODE_RULES` entry against it, and writes the rule id back into that same spec section. The recommendation is pinned to a number rather than a preference: Option B only when the Plan 01 intersection is large enough for the rule to have a population to fire on.

2. **What precedence rule applies when both `death-attribution` (SPEC-0005 §1) and `trade-outcome` could explain the same `laning.deaths` finding?**
   - What we know: `laningDeaths` today computes its lesson from `ctx.attributedDeaths` alone (rotation-killer pattern). `trade-outcome` adds a second, independent signal (what the death bought).
   - What's unclear: whether they compose (a death can be BOTH a rotation kill AND a paid trade), conflict, or one should take priority when both resolve.
   - Recommendation: the spec should state this explicitly as part of the trigger design, before the probe runs (it affects what "the join must beat its own best single ingredient", D-04, is measured against).
   - **RESOLVED at plan time, 2026-08-21 — Plan 02 Task 2** writes a named **Precedence** section into `docs/specs/0079-trade-outcome.md`, deciding whether the two sources compose, whether one wins, or whether the detector emits at most one lesson and names which — authored before Plan 03 measures anything, because it changes what D-04’s bar is measured against. **Plan 05 Task 2** then pins the chosen rule with a fixture test named for the precedence case, so it is enforced by a test rather than by prose.

3. **Is `stats.killEvents`/`networthPerMinute` coverage bounded by the same "deep" population as `laneReport`/`itemPurchases`, or independently gated?**
   - What we know: both live under the same `MatchType`/`MatchPlayerStatsType` GraphQL types STRATZ only fills when it parsed the match itself.
   - What's unclear: whether STRATZ fills `stats` on a DIFFERENT (possibly smaller, possibly larger) subset than the "deep" 1,137/2,436 figure quoted for `laneReport`.
   - Recommendation: the intersection probe (D-12a) should measure this as its own bucket, not assume it inherits the existing "deep" figure.
   - **RESOLVED at plan time, 2026-08-21 — Plan 01 Task 1** measures `killEvents` and `networthSeries` as their OWN buckets in `CANDIDATE_STREAMS` (streams 3 and 4 of six), with the plan text stating outright that neither may inherit the `deep` figure quoted for `laneReport` — that inheritance is the assumption the probe exists to test. **Plan 01 Task 3** writes the measured figures into `docs/ANALYSIS-ROUTES.md` with their own denominators, and its acceptance criteria forbid restating the `deep` figure for them unless the probe measured them equal, in which case the row says the probe measured them equal.
   - **MEASURED 2026-08-21 — corrected.** Task 3's first pass reported `killEvents`/`networthPerMinute` at effectively 100% (3,170/3,170), which read as "NOT bounded by `laneReport`'s deep population" — the opposite of the true answer, and caused by a LAX-mode `jsonb_path_exists` predicate that counted a JSON `null` as present (fixed same day, `apps/api/src/corpus/jsonbArrayPresence.ts`). The corrected, re-run figures: `killEvents` and `networthSeries` are each present on **1,979 of 3,170 (62.5%)**, and `networthSeries` present WITHOUT `laneReport` present is **0** (confirmed by a direct query) — i.e. `killEvents`/`networthPerMinute` are a **strict subset** of `laneReport`'s 1,980-match deep population, never a superset. This is exactly the risk this section's own "What's unclear" bullet named ("possibly smaller... than the deep... figure") and exactly the risk Assumptions Log row A3 pre-registered — it materialised. **STRATZ's deep-parse coverage is the ceiling on the `trade-outcome` route**, not an independently-gated population. See `docs/ANALYSIS-ROUTES.md`'s `trade-outcome` row for the full corrected figures and the superseded ones it replaces.

## Environment Availability

This phase introduces no NEW external dependency — everything below is an existing, continuously-used project dependency (verified via the package.json entries already cited in Standard Stack, and via every `pnpm probe:*`/`pnpm replay:*` script's own `DATABASE_URL` check at startup, e.g. `apps/api/src/scripts/replayReach.ts:64-67`).

| Dependency                  | Required By                                     | Available                                                                                                                            | Version       | Fallback                           |
| --------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ---------------------------------- |
| PostgreSQL (`DATABASE_URL`) | Every probe/CLI this phase touches              | Presumed ✓ (existing project infra; every current operator script already depends on it and this repo's other phases run against it) | —             | None needed — not a new dependency |
| Node.js + `tsx`             | Running `pnpm probe:*` scripts                  | ✓                                                                                                                                    | tsx `^4.20.0` | —                                  |
| `pnpm`/`turbo`              | Workspace scripts (`pnpm test`, `pnpm probe:*`) | ✓                                                                                                                                    | —             | —                                  |

**Missing dependencies with no fallback:** none — no new dependency introduced.

## Validation Architecture

### Test Framework

| Property           | Value                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework          | vitest `^3.2.0` (existing, `packages/core` and `apps/api`)                                                                                                                                                                           |
| Config file        | package-level `vitest run` scripts (`packages/core/package.json:12`, `apps/api/package.json:12`) — no dedicated `vitest.config.ts` found in `packages/core` this session; root/turbo orchestrates via `pnpm test` → `turbo run test` |
| Quick run command  | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts` (or the equivalent new test file the plan creates)                                                                                                    |
| Full suite command | `pnpm test` (turbo run test, whole workspace) + `pnpm lint`                                                                                                                                                                          |

### Phase Requirements → Test Map

| Req ID                | Behavior                                                                                                                | Test Type                        | Automated Command                                                                              | File Exists?                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SOURCE-01             | Intersection/coverage numbers are measured before the bar is written                                                    | script (offline, 0 vendor calls) | `pnpm probe:trade-outcome -- --coverage` (name at discretion)                                  | ❌ Wave 0 — new script, model on `replayReach.ts` + `damageEnumProbe.ts`                                                                                            |
| SOURCE-01             | Populations table in `ANALYSIS-ROUTES.md` refreshed in the same pass                                                    | manual/doc                       | grep-diff against the file's own maintenance rule 4                                            | N/A — a doc edit, not code                                                                                                                                          |
| SOURCE-02             | Spec carries pre-registered bar + kill rule + ≥1 control, all before any number exists                                  | manual/doc-review                | Checklist match against `docs/specs/TEMPLATE.md` §Verification protocol (already quoted above) | N/A — process gate, not a vitest test                                                                                                                               |
| SOURCE-03 (ship path) | New `EpisodeXxxFactor` computed correctly, `partial` derives correctly                                                  | unit                             | `pnpm --filter @dotacoach/core exec vitest run src/domain/episodeFacts.test.ts`                | ❌ Wave 0 if a new factor type needs its own fixtures (or extend an existing episodeFacts test file if one exists — not found this session; verify before planning) |
| SOURCE-03 (ship path) | `laningDeaths` fires trade-outcome-coaching / stays silent / stays observation per the five-case shape in Code Examples | unit                             | `pnpm --filter @dotacoach/core exec vitest run src/analysis/detectors.test.ts`                 | ✅ exists — extend `describe("laningDeaths", ...)`                                                                                                                  |
| SOURCE-03 (ship path) | Sixth union member fires on real corpus reports; coaching/mechanism-rate delta stated                                   | integration/script               | `pnpm report:candidates` (compare before/after)                                                | ✅ exists (`apps/api/src/scripts/reportCandidates.ts`)                                                                                                              |
| SOURCE-03 (kill path) | `killed`-table row added, next candidate named                                                                          | manual/doc                       | grep-diff against `docs/ANALYSIS-ROUTES.md`'s `killed` table format (§D below)                 | N/A — a doc edit                                                                                                                                                    |
| SOURCE-03 (kill path) | `docs/DATA-VERDICTS.md` verdict row added in the same commit                                                            | manual/doc                       | grep-diff against the file's own row format                                                    | N/A                                                                                                                                                                 |

### Sampling Rate

- **Per task commit:** `pnpm --filter @dotacoach/core exec vitest run <touched test file>` — seconds.
- **Per wave merge:** `pnpm test && pnpm lint` (full workspace) + one `pnpm report:candidates` run to confirm no accidental delta before the intended one lands.
- **Phase gate:** `pnpm report:candidates` full re-run, delta stated in the Done entry per Criterion 4 — including a zero delta (A2 above: time this once, its runtime was not measured this session).

### Wave 0 Gaps

- [ ] `apps/api/src/scripts/tradeOutcomeProbe.ts` (or chosen name) — the intersection/coverage probe, does not exist yet; model on `replayReach.ts` (Pattern 2) + `damageEnumProbe.ts` (Pattern 1) + `phaseLinkageProbe.ts` (Pattern 3, for reading `killEvents`/`stats.*`).
- [ ] A fixture-test file for whatever new `packages/core/src/domain/episodeFacts.ts` factor gets added — check first whether `episodeFacts.test.ts` already exists in `packages/core` (not confirmed either way this session; the only episode-fact test files directly observed live under `apps/api/src/scripts/*rules.test.ts`/`episodeRulesProbe`-adjacent paths, which test the API-side extraction, not a `packages/core` domain fixture file).
- [ ] The `docs/specs/00NN-trade-outcome.md` file itself, per `docs/specs/TEMPLATE.md`'s Verification Protocol section — this IS the SOURCE-02 requirement, not incidental scaffolding.

## Security Domain

`security_enforcement` was not found set to `false` anywhere in this repo (`.planning/config.json` does not exist — confirmed via `ls`/`find` this session — so the key is absent, which per this agent's own instructions means "treat as enabled"). This phase, however, adds no new user-facing input surface, no new endpoint, and no new auth boundary — it is an internal analysis-engine extension plus an operator-only CLI probe (same trust boundary as every existing `pnpm probe:*`/`pnpm replay:*` script, which already run with direct `DATABASE_URL` access and no external network exposure).

### Applicable ASVS Categories

| ASVS Category         | Applies                                   | Standard Control                                                                                                                                                                                                                                                                   |
| --------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V2 Authentication     | No                                        | No new endpoint; the probe is a local operator CLI, same trust class as `replayReach.ts`/`episodesProbe.ts`                                                                                                                                                                        |
| V3 Session Management | No                                        | Not touched                                                                                                                                                                                                                                                                        |
| V4 Access Control     | No                                        | Not touched — no new route; if the plan later needs an operator-console surface for this (unlikely — D-12a asks for a re-runnable artifact, not a UI), it would inherit the existing `OPERATOR_TOKEN` gate (`.claude/rules/api.md`, `docs/BACKLOG.md`'s admin-console description) |
| V5 Input Validation   | Marginal — yes for the new CLI's own args | `parseArgs` (Node built-in), the pattern every existing probe script already uses (`replayReach.ts:47-53`, `episodesProbe.ts:46-53`) — no new validation library needed                                                                                                            |
| V6 Cryptography       | No                                        | Not touched                                                                                                                                                                                                                                                                        |

### Known Threat Patterns for this stack

| Pattern                                                                 | STRIDE                           | Standard Mitigation                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A probe/CLI given attacker-controlled `--match`/`--account` args        | Tampering                        | N/A here — these are operator-run scripts against `DATABASE_URL`, not request-path handlers; the existing pattern (`Number(...)` + `Number.isInteger` guard, e.g. `reportCandidates.ts:216-220`) is sufficient and already the house style                                                                                     |
| Reading raw-but-unmapped vendor JSON (Pattern 3) without bounding trust | Tampering/Information Disclosure | The raw payload originates from STRATZ (a trusted vendor already the source of every mapped field in this product) and is read only inside operator-only scripts, never surfaced to a report/UI without going through the same lesson-gate/groundedness-gate pipeline every other insight does — no new trust boundary crossed |

No new attack surface is introduced by this phase; the above is included for completeness per the required-section rule, not because a material risk was found.

## Sources

### Primary (HIGH confidence — read directly this session, file:line cited throughout)

- `packages/core/src/domain/report.ts` — `LessonSource` union, `LESSON_SOURCES` mirror, `Report`/`ReportEpisode`/`CoachInsight` types (full read)
- `packages/core/src/analysis/lessonGate.ts` — `validateReportLessonGate`, `sanitizeReportLessons` (full read)
- `packages/core/src/analysis/detectors.ts` — `laningDeaths` (lines 222-317, full read), `DetectorContext` (94-190+, full read)
- `packages/core/src/analysis/analyze.ts` — `DetectorContext` assembly (190-268), `fireVerdicts`/`verdictFindings`/`reportEpisodesOf` (350-470), `AnalyzeMatchInput.episodes` (95-114)
- `packages/core/src/domain/episodeFacts.ts` — full read, `EpisodeFacts`, `EPISODE_FACTS_VERSION`, every factor interface
- `packages/core/src/domain/match.ts` — full `Match`/`PlayerPerformance` read (confirms no per-player gold/XP series in mapped types)
- `packages/core/src/domain/replayDerived.ts` — `ParsedReplay` (550-598), stream inventory
- `packages/core/src/analysis/giftedSpace.ts` — full read (adjacent asset, not directly reused but informs the "ally benefit" join shape)
- `packages/core/src/analysis/detectors.test.ts` — `laningDeaths` fixtures (93-155)
- `packages/dota-client/src/stratz/queries.ts` — `MATCH_FOR_REPORT_QUERY` (57-284), `killEvents` block (231-244), `stats` block (212-220)
- `packages/dota-client/src/stratz/schemas.ts` — `stratzMatchPlayerSchema`/`stratzMatchSchema` (1-89)
- `packages/dota-client/src/stratz/map.ts` — `mapStratzMatch` (210-244)
- `packages/dota-client/src/stratz/client.ts` — `fetchMatchRaw` implementation (193-205)
- `apps/api/src/corpus/ingest.ts` (85-124), `highMmrIngest.ts:94-96`, `publicIngest.ts:157-159`, `services/history.ts:151-152`, `services/reportService.ts:169-170` — every `putMatch` call site, confirms raw-verbatim storage
- `apps/api/src/cache/postgresVendorCache.ts` — `getMatch`/`putMatch` (37-51)
- `apps/api/src/db/schema.ts` — full table definitions read (matches, matchPlayback, matchReplayDerived, matchEpisodeFacts, replayAcquisitionAttempts, corpusLabels)
- `apps/api/src/scripts/replayReach.ts` — full read (D-12a's named precedent)
- `apps/api/src/scripts/episodesProbe.ts` — lines 1-100 (memory-safe pattern doc comment, `assembleMatch`)
- `apps/api/src/scripts/damageEnumProbe.ts` — lines 470-520 (`jsonb_exists` filter pattern)
- `apps/api/src/scripts/phaseLinkageProbe.ts` — lines 80-210 (raw-unmapped-field read pattern, the killed route's own probe)
- `apps/api/src/scripts/reportCandidates.ts` — full read (629 lines) — exact metric semantics, cohort default, mechSources computation
- `apps/api/src/corpus/episodeFacts.ts` — export list (`computeMatchEpisodes:157` and others)
- `apps/api/src/services/accountDeletion.ts` — lines 1-100 (`DELETED_TABLES`/`RETAINED_TABLES`)
- `docs/generated/replay-schema.json` — grepped for every D-14 field name individually (all confirmed present), counted `CDOTA_Ability_*` (170) and `CDOTA_Ability_Special_Bonus_*` (12) classes directly
- `services/replay-parser/internal/parse/units.go` — grepped for every D-14 field name (only `DOTA_COMBATLOG_XP` found, inside a diagnostic `DumpUnits` census function, not the extraction path)
- `data/mechanics-snapshot.json` — grepped, confirmed 0 `special_bonus` matches, 734 top-level ability keys
- `docs/ANALYSIS-ROUTES.md` — full read (all tables: `open`/`killed`/`gated`, populations table, standing rules); independently re-counted the 17 `open` rows
- `docs/DATA-VERDICTS.md` — full read (verified/corpses/controls/open-questions tables)
- `docs/specs/TEMPLATE.md` — full read (Verification Protocol section quoted verbatim)
- `docs/adr/0020-episodes-are-the-reports-center.md` — Decision section (38-108) read in full
- `docs/adr/0021-mechanics-verification-industrialised.md` — Context section (1-40) read
- `docs/specs/0069-knowledge-base-v1.md` (referenced via commit), `docs/specs/0070-composition-v2-episodes.md` — full read
- `docs/RUNBOOK.md` lines 295-333, `docs/BACKLOG.md` (OOM references at lines 159, 2240, 2622, and the head-row filler entry) — OOM landmine evidence
- `.planning/ROADMAP.md` Phase 1 section (cross-checked against CONTEXT.md/REQUIREMENTS.md — byte-identical)
- `.planning/config.json` — confirmed absent (`ls`/`find`, no output)
- git history: `git show 9523e3c` (SPEC-0069, the `episode-rule` union diff), `git show 01c9f19` (SPEC-0070, `ReportEpisode` addition), `git log --oneline -S'"episode-rule"'` (confirms the exact commit)

### Secondary (MEDIUM confidence)

- `docs/VENDOR-INVENTORY.md` lines 410-459 — `MatchPlayerStatsType`/`MatchPlayerStatsKillEventType` selection counts, cross-confirms the `killEvents`/`stats.*` selected-but-unmapped finding independently of the query-file read

### Tertiary (LOW confidence)

- None used — every claim in this document traces to a same-session Read/Grep/git command or an already-approved repo doc.

## Metadata

**Confidence breakdown:**

- Union/mirror extension mechanics (§B): HIGH — verified via the actual `episode-rule` commit diff, not inferred
- Intersection-probe design (§A): HIGH for the pattern/precedent choice, MEDIUM for the actual population numbers (unmeasured by design — that's the probe's job, per D-13)
- First-consumer detector (§C): HIGH — full file + full fixture-test read
- Kill-path mechanics (§D): HIGH — exact table format quoted from real rows
- Swing-2 field verification (§E): HIGH — every D-14/D-15/D-17 claim independently re-verified this session against the actual generated schema, parser source, and mechanics snapshot
- `report:candidates` semantics (§F): HIGH — full 629-line script read
- Validation Architecture: MEDIUM — commands are real and copied from existing scripts, but runtime/timing was not measured this session (A2)

**Research date:** 2026-08-21
**Valid until:** ~2026-09-04 (30 days is too long for this repo's pace — `docs/ANALYSIS-ROUTES.md`'s own maintenance rule 4 treats anything not re-measured within days as stale; the population/coverage claims here should be treated as directional, not current, the moment the intersection probe actually runs)
