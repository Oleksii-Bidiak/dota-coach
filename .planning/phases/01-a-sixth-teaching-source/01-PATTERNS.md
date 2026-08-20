# Phase 1: A Sixth Teaching Source - Pattern Map

**Mapped:** 2026-08-21
**Files analyzed:** 10 (6 code files touched/extended, 1 new probe script, 3 doc files)
**Analogs found:** 10 / 10 — every file has a same-repo analog; none needed a
RESEARCH.md-only fallback.

Every excerpt below was re-read this session (not copied verbatim from
RESEARCH.md) and checked against the actual file. Where a RESEARCH.md claim is
confirmed, it says "CONFIRMED" and cites the command/read that confirmed it.
Where something could not be verified this session, it says «не перевірено»
plus the exact command to run.

## File Classification

| New/Modified File                                                     | Role                                        | Data Flow                                 | Closest Analog                                                                                                                            | Match Quality                                                   |
| --------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `packages/core/src/domain/report.ts` (EXTEND)                         | domain/type (closed union)                  | transform                                 | itself, prior state (the `episode-rule` addition, commit `9523e3c`)                                                                       | exact — same file, same kind of edit, one precedent commit back |
| `packages/core/src/domain/episodeFacts.ts` (EXTEND)                   | domain/type (independently-optional factor) | transform                                 | `EpisodePriceFactor` in the same file (what a death cost)                                                                                 | exact — same file, sibling factor, same optionality contract    |
| `apps/api/src/corpus/episodeFacts.ts` (EXTEND)                        | service/extraction                          | batch/transform                           | `priceFactor()` + its wiring into `computeMatchEpisodes` in the same file                                                                 | exact — same file, sibling factor function                      |
| `packages/core/src/analysis/detectors.ts` (EXTEND)                    | detector (pure function)                    | request-response (per-player, in-process) | `laningDeaths` itself (first consumer) + `DetectorContext.attributedDeaths` field (wiring shape)                                          | exact                                                           |
| `packages/core/src/analysis/analyze.ts` (EXTEND)                      | service/orchestrator (context assembly)     | transform                                 | the `attributedDeaths: attributeDeaths(match, steamAccountId)` line in the same `ctx` object literal                                      | exact                                                           |
| `packages/core/src/analysis/detectors.test.ts` (EXTEND)               | test (fixture)                              | request-response                          | `describe("laningDeaths", …)` block, same file                                                                                            | exact                                                           |
| `apps/api/src/scripts/tradeOutcomeProbe.ts` (NEW, name at discretion) | operator CLI / probe                        | batch (0 vendor calls)                    | `replayReach.ts` (coverage-table shape) + `damageEnumProbe.ts` (memory-safe iteration) + `phaseLinkageProbe.ts` (raw-unmapped-field read) | role-match, composite — three analogs, each supplying one part  |
| `docs/ANALYSIS-ROUTES.md` (DOC EDIT)                                  | doc                                         | —                                         | its own `open`→`spec'd`/`killed` row-transition pattern (e.g. the four 2026-08-13 rows)                                                   | exact                                                           |
| `docs/DATA-VERDICTS.md` (DOC EDIT)                                    | doc                                         | —                                         | its own "Verified" / "Corpses" row format                                                                                                 | exact                                                           |
| `docs/specs/00NN-trade-outcome.md` (NEW)                              | doc/spec                                    | —                                         | `docs/specs/TEMPLATE.md` Verification Protocol section + `docs/specs/0067-died-with-full-pocket.md` (episode-class precedent)             | exact                                                           |

No file in this phase's scope lacks an analog — see "No Analog Found" below
for the one _sub-part_ that must be invented rather than copied (the trigger
logic itself), which is intentional: the pattern gives the SHAPE, not the
verdict.

---

## Pattern Assignments

### 1. `packages/core/src/domain/report.ts` — `LessonSource` union + `LESSON_SOURCES` mirror

**Analog:** the file's own prior state, one commit before the last addition.

**CONFIRMED via `git show 9523e3c -- packages/core/src/domain/report.ts`:**
the `episode-rule` addition really was a 2-hunk, 1-FILE diff (not 2 files as a
loose reading of RESEARCH.md's summary sentence might suggest — RESEARCH.md's
own commit-diff table also says 1 file; the ambiguity was only in the prose
summary, not the evidence):

```diff
--- a/packages/core/src/domain/report.ts
+++ b/packages/core/src/domain/report.ts
@@ -30,7 +30,8 @@ export type LessonSource =
   | "death-attribution" // SPEC-0005 §1
   | "matchup-knowledge" // SPEC-0005 §2
   | "bracket-comparison" // SPEC-0005 §3
-  | "explicit-rule"; // a falsifiable rule stated in the detector itself
+  | "explicit-rule" // a falsifiable rule stated in the detector itself
+  | "episode-rule"; // a validated knowledge-base rule firing on episode facts (SPEC-0069, ADR-0020)

 /**
  * Runtime mirror of `LessonSource` for validating deserialized payloads
@@ -42,6 +43,7 @@ export const LESSON_SOURCES: readonly LessonSource[] = [
   "matchup-knowledge",
   "bracket-comparison",
   "explicit-rule",
+  "episode-rule",
 ];
```

**Current file state** (`packages/core/src/domain/report.ts:28-47`, read in full this session):

```typescript
/** Where a lesson's mechanism comes from. Sources land with SPEC-0005. */
export type LessonSource =
  | "death-attribution" // SPEC-0005 §1
  | "matchup-knowledge" // SPEC-0005 §2
  | "bracket-comparison" // SPEC-0005 §3
  | "explicit-rule" // a falsifiable rule stated in the detector itself
  | "episode-rule"; // a validated knowledge-base rule firing on episode facts (SPEC-0069, ADR-0020)

/**
 * Runtime mirror of `LessonSource` for validating deserialized payloads
 * (persisted reports, eval fixtures) where the compiler can't help —
 * `validateReportLessonGate` checks membership as part of rule 1.
 */
export const LESSON_SOURCES: readonly LessonSource[] = [
  "death-attribution",
  "matchup-knowledge",
  "bracket-comparison",
  "explicit-rule",
  "episode-rule",
];
```

**The sixth-member edit is the same two hunks, one more line each** — add
`| "trade-outcome"; // <spec citation>` to the union (with a trailing comment
matching the existing style) and `"trade-outcome",` to the array, in the exact
same two spots.

**CONFIRMED — exactly two consumers of `LESSON_SOURCES` repo-wide**, via
`grep -rn "LESSON_SOURCES" packages apps --include="*.ts"`:

```
packages/core/src/analysis/lessonGate.ts:1:import { LESSON_SOURCES, type Report } from "../domain/report";
packages/core/src/analysis/lessonGate.ts:100:      if (!LESSON_SOURCES.includes(lesson.source)) {
packages/core/src/domain/report.ts:41:export const LESSON_SOURCES: readonly LessonSource[] = [
```

That is: the declaration itself (`report.ts`) and exactly one consumer
(`lessonGate.ts`, one import + one `.includes()` check). **No third file
references `LESSON_SOURCES`.**

**Full site inventory for a sixth member — every place it can matter, checked one by one:**

| Site                                                                              | Must change?                                                                                                                                                                                                                                                                                                                                                       | Evidence                                                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core/src/domain/report.ts` union + mirror                               | **YES** — the only mechanical requirement                                                                                                                                                                                                                                                                                                                          | shown above                                                                                                                                                                                  |
| `packages/core/src/analysis/lessonGate.ts:100` `validateReportLessonGate`         | **NO code change** — it calls `LESSON_SOURCES.includes(lesson.source)` generically; the new member is included automatically once the array above has it                                                                                                                                                                                                           | read in full, `packages/core/src/analysis/lessonGate.ts:77-131`                                                                                                                              |
| Any zod schema validating `lesson.source`                                         | **NONE EXISTS** — `Report`/`CoachInsight`/`Lesson` are plain TS interfaces, not zod-validated at this boundary; `validateReportLessonGate` (a hand-written function, not zod) is the only runtime check                                                                                                                                                            | confirmed by reading `lessonGate.ts` in full — no `z.enum`/`z.object` wraps `Report` anywhere in that file                                                                                   |
| Exhaustive test fixture over `LessonSource`                                       | **NONE FOUND** — RESEARCH.md's claim that `lessonGate.test.ts` uses one hardcoded string, not an exhaustive enumeration, is plausible but **не перевірено this session**; verify with `grep -n "LessonSource\|lesson.source\|explicit-rule\|episode-rule" packages/core/src/analysis/lessonGate.test.ts` before the plan finalizes this as "no other file touched" |
| `pnpm report:candidates` by-source classification (`reportCandidates.ts:162-172`) | **NO code change** — `mechSources` is computed as `[...new Set(insights.flatMap(i => i.lesson.source !== "bracket-comparison" ? [i.lesson.source] : []))]`; structurally generic, excludes only the one named literal                                                                                                                                              | read in full below (§ shared pattern "generic by-source metric")                                                                                                                             |
| `i18n` copy for the new lesson's `why`/`action` text                              | **YES, new** — every existing `LessonSource` has rendered copy behind `r("…")`/`a("…")` calls in `packages/core/src/i18n/analyze.ts` and the relevant `lessons/*.ts` module; the spec must add its own `RenderedLesson` producer, not a union-only change                                                                                                          | pattern confirmed by `laningDeaths`'s own use of `deathAttributionLesson` (see §2 below) — every lesson source needs a lesson-producing function, which is separate work from the union edit |

**Verdict on the "2-line diff" framing:** accurate for the union+mirror
mechanics alone (confirmed by git diff), and RESEARCH.md's own "no other file
touched for the mechanical part" claim holds for `validateReportLessonGate`
and `report:candidates` — but it is **not the same as "the whole feature is a
2-line diff"**: a sixth member with no lesson-producing function and no
detector wiring would type-check and pass the gate, but would never actually
appear in a report (nothing would ever construct a `Lesson` with
`source: "trade-outcome"`). The plan should not read "2-line diff" as
"trivial feature" — it is accurately "trivial UNION edit," and the real cost
sits in §2/§3 below, exactly as RESEARCH.md's own Summary paragraph already
says.

---

### 2. `packages/core/src/analysis/detectors.ts` — `laningDeaths`, the first consumer (D-03)

**Full current trigger** (`packages/core/src/analysis/detectors.ts:222-301`, read in full):

```typescript
export const LANING_DEATHS_INSIGHT_ID = "laning.deaths";

/** Deaths before 10:00, with timestamps — the classic "lane died to rotations". */
export const laningDeaths: Detector = (player, ctx) => {
  const r = refRenderer("detector", ctx.locale ?? "en");
  const times = player.deathTimes;
  if (times === undefined) return undefined;
  const laning = times.filter((t) => phaseOf(t) === "laning");
  if (laning.length === 0) {
    const focusText = r("deathlessLaningFocus");
    return {
      insight: insightWith(
        {
          id: LANING_DEATHS_INSIGHT_ID,
          phase: "laning",
          severity: "strength",
          kind: "observation",
          timestamps: [],
        },
        r("deathlessLaningTitle"),
        r("deathlessLaningEvidence"),
      ),
      // Hold-the-standard focus: the target is the player's own achieved 0.
      focus: {
        text: focusText.text,
        textRef: focusText.ref,
        metricId: "laningDeaths",
        comparator: "<=",
        target: 0,
      },
    };
  }
  if (laning.length < 2) return undefined; // one early death is unremarkable
  const clocks = laning.map(formatMatchClock).join(", ");

  // SPEC-0005 §1/§2: the lesson fires only on an unambiguous repeated-killer
  // pattern, and only when a source can explain it (the rotation rule, or a
  // matchup card for this enemy); otherwise the killer facts land in evidence
  // and the insight stays an observation.
  const lesson =
    ctx.attributedDeaths === undefined
      ? undefined
      : deathAttributionLesson(ctx.attributedDeaths, ctx.locale, {
          enemyHeroIds: ctx.enemyHeroIds ?? [],
          role: ctx.role,
        });
  const killers =
    ctx.attributedDeaths === undefined
      ? undefined
      : laningKillersSummary(ctx.attributedDeaths, ctx.locale);
  const evidence = r("laningDeathsEvidence", laning.length, clocks);
  const focusText = r("laningDeathsFocus");

  return {
    insight: insightWith(
      {
        id: LANING_DEATHS_INSIGHT_ID,
        phase: "laning",
        severity: laning.length >= 3 ? "major" : "minor", // COUNT ONLY — D-03's exact defect
        kind: lesson === undefined ? "observation" : "coaching",
        timestamps: laning,
      },
      laning.length >= 3
        ? r("laningDeathsTitleMajor")
        : r("laningDeathsTitleMinor"),
      lesson === undefined && killers !== undefined
        ? concatRendered(" ", [evidence, killers])
        : evidence,
      lesson,
    ),
    focus: {
      text: focusText.text,
      textRef: focusText.ref,
      metricId: "laningDeaths",
      comparator: "<=",
      target: 1, // D-03: "actively harmful for position 4"
    },
  };
};
```

**CONFIRMED** against D-03's citation: the severity keys ONLY on
`laning.length >= 3` (a count), and the ONLY consequence signal it already
reads is `ctx.attributedDeaths` — which answers "who killed me," never "what
did my death buy." This is exactly the gap `trade-outcome` fills.

**Fixture tests to extend** (`packages/core/src/analysis/detectors.test.ts:32-155`, read in full):

```typescript
function makeCtx(overrides: Partial<DetectorContext> = {}): DetectorContext {
  return {
    durationSeconds: 2700,
    bracket: "legend",
    role: "pos1",
    benchmark: makeBenchmark(),
    teamKills: 28,
    ...overrides,
  };
}

describe("laningDeaths", () => {
  it("flags 3+ laning deaths as major with real timestamps", () => {
    const finding = laningDeaths(makePlayer(), makeCtx());
    expect(finding?.insight.severity).toBe("major");
    // ...
  });

  it("becomes coaching when ≥2 laning deaths trace to the same rotating hero (SPEC-0005 §1)", () => {
    const finding = laningDeaths(
      makePlayer(),
      makeCtx({
        attributedDeaths: [
          { timeSeconds: 250, killerHeroId: 106, fromRotation: true },
          { timeSeconds: 380, killerHeroId: 106, fromRotation: true },
          { timeSeconds: 545, killerHeroId: 8 },
        ],
      }),
    );
    expect(finding?.insight.kind).toBe("coaching");
    expect(finding?.insight.lesson?.source).toBe("death-attribution");
    expect(finding?.insight.lesson?.why).toContain("Ember Spirit");
  });

  it("stays an observation with killer facts in evidence when the pattern is ambiguous", () => {
    /* … */
  });
  it("rewards a deathless laning phase", () => {
    /* … */
  });
  it("stays silent on one early death or missing death timings", () => {
    /* … */
  });
});
```

**The exact shape a `trade-outcome`-aware test suite copies**: build a
`makeCtx({ tradeOutcomes: [...] })` (or whatever field name the spec picks)
override the same way `attributedDeaths` is overridden above, and assert
`finding?.insight.lesson?.source` toBe `"trade-outcome"` the same way the
`death-attribution` test asserts its own source string. RESEARCH.md's Code
Examples section names five required cases (fires / silent-when-absent /
does-not-override-death-attribution / …) — **the precedence case (both
`attributedDeaths` and the new field resolve at once) has no existing analog
in this file**; every current `DetectorContext` field is read independently
with no priority ordering between two lesson-producing sources, so this is
genuinely new logic the spec must design, not copy. Flagged, not solved, per
RESEARCH.md's Open Question 2.

---

### 3. `DetectorContext` wiring — `attributedDeaths` end-to-end (the pattern to copy for D-10)

**Declaration** (`packages/core/src/analysis/detectors.ts:94-191`, `DetectorContext` interface, read in full):

```typescript
export interface DetectorContext {
  durationSeconds: number;
  bracket?: Bracket;
  role: Role;
  locale?: Locale;
  benchmark?: HeroBenchmark;
  teamKills: number;
  /** The player's deaths traced to killers (SPEC-0005 §1); absent = no killer data. */
  attributedDeaths?: AttributedDeath[];
  enemyHeroIds?: readonly number[];
  higherBenchmark?: HeroBenchmark;
  laneOpponent?: PlayerPerformance;
  rotationKills?: readonly RotationKill[];
  teamObserverTimes?: readonly number[];
  deadMapDeaths?: readonly DeadMapDeath[];
  rotationDeaths?: readonly RotationDeath[];
  spaceCreationRuns?: readonly SpaceCreationRun[];
  giftedSpaceWindows?: readonly GiftedSpaceWindow[];
  laneCreepDuel?: LaneCreepDuel;
  nonHeroDeaths?: NonHeroDeath[];
  tpDiscipline?: TpZeroFinding;
  // NEW FIELD GOES HERE, same optional-readonly shape, own doc comment
  // stating exactly which conditions make it `undefined` vs `[]` vs populated
  // (see the `nonHeroDeaths` vs `spaceCreationRuns` contrast below).
}
```

**Every field's doc comment states its own absence contract explicitly** —
this is the house style to copy verbatim for the new field, not an
afterthought. Two different absence contracts already coexist and the spec
must pick one on purpose:

- `nonHeroDeaths` (line 174-181): "Empty when the parse carries none; ABSENT
  is impossible — the finder returns `[]` for a match with no parse... That
  distinction is made by the finder, which has the stream, not by the
  detector, which does not."
- `spaceCreationRuns` (line 156-164): "Absent when there is no playback, or
  when the finder read it and could not judge it... empty = judged, none
  qualified."

**Population, in `analyze.ts`** (`packages/core/src/analysis/analyze.ts:209-268`, read in full):

```typescript
const ctx: DetectorContext = {
  durationSeconds: match.durationSeconds,
  bracket,
  role,
  locale,
  benchmark,
  teamKills: match.players
    .filter((p) => p.isRadiant === player.isRadiant)
    .reduce((sum, p) => sum + p.kills, 0),
  attributedDeaths: attributeDeaths(match, steamAccountId),
  enemyHeroIds: match.players
    .filter((p) => p.isRadiant !== player.isRadiant)
    .map((p) => p.heroId),
  higherBenchmark,
  laneOpponent: laneOpponentOf(player, match),
  teamObserverTimes,
  deadMapDeaths,
  rotationDeaths:
    input.playback === undefined ? undefined : findRotationDeaths({/* … */}),
  rotationKills: rotationKills(match, steamAccountId),
  spaceCreationRuns:
    input.playback === undefined ? undefined : findSpaceCreationRuns({/* … */}),
  giftedSpaceWindows:
    input.playback === undefined
      ? undefined
      : findGiftedSpaceWindows({/* … */}),
  laneCreepDuel: laneCreepDuelOf(input, player, match, role),
  tpDiscipline: tpDisciplineOf(input, player, match),
  nonHeroDeaths: findNonHeroDeaths(
    input.parsedReplay?.heroDeaths,
    player.heroId,
  ),
};
```

**Consumption, inside a detector** — exactly the `ctx.attributedDeaths`
read in `laningDeaths` (§2 above): `ctx.attributedDeaths === undefined ?
undefined : deathAttributionLesson(...)`. The new field follows the same
three-step shape: **declare optional on `DetectorContext`** → **compute it in
`analyze.ts`'s `ctx` object literal from `input`/`match`/`player`, one line,
same ternary-for-playback-absence idiom as `rotationDeaths`/`spaceCreationRuns`
if it needs playback, or the direct-call idiom of `attributedDeaths` if it
only needs `match`** → **read it inside `laningDeaths`, same
`ctx.field === undefined ? undefined : lessonProducer(...)` idiom**.

**D-09's episode-facts angle is a FOURTH step this pattern alone does not
cover**: `attributedDeaths` is computed directly from `match` inside
`analyze.ts`; the new source is supposed to be computed from `EpisodeFacts`
(banked separately, in `apps/api`, versioned). `analyze.ts`'s existing
`input.episodes?: readonly EpisodeFacts[]` field (line 108-113, "computed by
the api... before it reaches here") is the closest existing precedent for
"episode facts arriving as an already-computed `AnalyzeMatchInput` field" —
the new `DetectorContext` field's `analyze.ts` line should most likely read
`input.episodes` the way `fireEpisodeRules(input.episodes, ...)` already
does (`analyze.ts:282-287`), not recompute anything itself. This wiring
(episodes → new `DetectorContext` field, inside `analyze.ts`, alongside but
separate from `fireEpisodeRules`) has **no existing one-line analog** — it is
genuinely the first field to be derived from `input.episodes` for a
detector's direct consumption rather than for the KB-rule pipeline. Flagged,
not solved, matching RESEARCH.md's own Pitfall 6 / Open Question 1.

---

### 4. The new operator probe — three analogs, each supplying one part

**No file exists yet.** `apps/api/src/scripts/tradeOutcomeProbe.ts` (name at
discretion, per CONTEXT.md) is assembled from three read patterns, not
invented from scratch.

#### 4a. Coverage-table shape — `apps/api/src/scripts/replayReach.ts` (read in full, 210 lines)

```typescript
import { parseArgs } from "node:util";
import { and, eq, gte, like, sql, type SQL } from "drizzle-orm";
// …
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    cohort: { type: "string" },
    "since-days": { type: "string" },
  },
});
// …
loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail("DATABASE_URL is not set — reach is read from the corpus tables");
}
const db = createDb(env.DATABASE_URL!);
// …
try {
  const rows = await db
    .select({
      matchId: corpusLabels.matchId,
      cohort: corpusLabels.cohort,
      startEpochSeconds: sql<string>`(${matches.raw}->>'startDateTime')`,
      region: sql<string | null>`(${matches.raw}->>'regionId')`,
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

  log(formatReachTable(summarizeReach(rows.map(toReachRow))));
} finally {
  await db.$client.end();
}

/** Exactly one bucket per match, so the columns add up to the denominator. */
function bucketOf(row: {
  derivedId: number | null;
  completeParse: boolean | null;
  status: string | null;
}): ReachBucket {
  if (row.completeParse === true) return "parsed";
  if (row.derivedId !== null) return "stale-parse";
  switch (row.status) {
    case "unreachable":
      return "unreachable";
    // …
    default:
      return "never-tried";
  }
}
```

Copy: the `parseArgs` + `DATABASE_URL` guard preamble, the multi-`leftJoin`
one-row-per-match shape, the `try { … } finally { db.$client.end() }`
wrapper, and — most importantly — the **"exactly one bucket per match"**
discipline in `bucketOf`, extended per D-12b to a THREE-way bucket (present /
absent-but-checked / absent-because-pre-dates-the-stream) rather than
`replayReach.ts`'s two-way one. `summarizeReach`/`formatReachTable` live in
`apps/api/src/corpus/replayReach.ts:149-244` (grepped, not fully re-read this
session — CONFIRMED to exist at those line numbers via `grep -n
"^export function summarizeReach\|^export function formatReachTable"`).

**The extension the new probe needs, concretely** (per RESEARCH.md,
un-changed by this session's re-verification): add `.leftJoin(matchEpisodeFacts,
eq(matchEpisodeFacts.matchId, corpusLabels.matchId))` and a
`jsonb_exists`/`->` existence check against `matches.raw` for `killEvents`/
`stats` presence — same shape, more joins, same one-bucket-per-match rule.

#### 4b. Memory-safe iteration — `apps/api/src/scripts/damageEnumProbe.ts:483-527` (read in full)

```typescript
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { match: { type: "string" } },
});
const onlyMatch = values.match === undefined ? undefined : Number(values.match);

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);

try {
  // Filtered in SQL: reading every raw payload to discover which carry a damage
  // stream is what exhausted the heap on SPEC-0055's first run.
  const damagePresent = sql`jsonb_exists(${matchReplayDerived.raw}, 'damage')`;
  const ids = await db
    .select({ matchId: matchReplayDerived.matchId })
    .from(matchReplayDerived)
    .where(
      onlyMatch === undefined
        ? damagePresent
        : and(damagePresent, eq(matchReplayDerived.matchId, onlyMatch)),
    );
  // ONE raw row in memory at a time — a stored damage row is ~28,000 entries
  // beside its modifier and position streams, and sixteen at once exhausts a
  // 4 GB heap (measured twice, SPEC-0055).
  // … loop `ids`, SELECT raw ... WHERE match_id = ${matchId} LIMIT 1, one at a time …
} finally {
  // …
}
```

Copy: **filter to matching ids in SQL first** (`jsonb_exists` predicate),
**then loop and fetch one row's `raw` at a time** — never
`.select({ raw: table.raw }).from(table)` with no narrowing `.where()`. This
is the exact fix `probe:attribution`/`duel:benchmarks` are missing (BACKLOG,
2026-08-15/2026-08-20 OOMs), and RESEARCH.md's naming of this file as the
"model" is CONFIRMED accurate by this read.

#### 4c. Reading a field the zod mapper drops — `apps/api/src/scripts/phaseLinkageProbe.ts:1-146` (read in full)

```typescript
import { parseArgs } from "node:util";
import { eq, inArray } from "drizzle-orm";
import { mapStratzMatch } from "@dotacoach/dota-client";
import {} from /* … */ "@dotacoach/core";
import { corpusLabels, matches } from "../db/schema";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

// --- the raw payload, as cached ---------------------------------------------
// Only the fields this probe reads. Three of them (`*LaneOutcome`,
// `killEvents`, the death positions) are cached but never mapped and never
// zod-validated, which is exactly why §A.0 exists.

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
interface RawMatch {
  id?: number | null;
  rank?: number | null;
  durationSeconds?: number | null;
  didRadiantWin?: boolean | null;
  radiantNetworthLeads?: number[] | null;
  topLaneOutcome?: unknown;
  midLaneOutcome?: unknown;
  bottomLaneOutcome?: unknown;
  players?: RawPlayer[] | null;
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — this probe reads the corpus cache");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);
```

Copy: a **narrow local interface naming only the fields the probe reads**
(not a full re-typing of the vendor shape), all fields `?: T | null`
(matching how GraphQL nullability actually arrives), a comment explaining
WHY these specific fields are unmapped. **The widening the new probe needs**
(per RESEARCH.md, re-verified in §5 below): add `gold`, `xp`, `isSolo`,
`isGank`, `isSmoke`, `isTpRecently` to `RawPositionedEvent`/a renamed
`RawKillEvent`, and add `stats.networthPerMinute`/`deniesPerMinute`/
`actionsPerMinute`/`campStack` (all `number[] | null`, matching
`lastHitsPerMinute`'s shape in the real schema) to `RawPlayer.stats`.

**The query pattern this file uses to fetch the raw jsonb** — не
перевірено in full this session (only lines 1-146 were re-read; the actual
`db.select` against `matches.raw` for a specific match/account sits later in
the file, per RESEARCH.md's own line citation "80-210"). Verify with:
`sed -n '146,210p' apps/api/src/scripts/phaseLinkageProbe.ts` before treating
the SQL-fetch shape as fully confirmed — the interface/parseArgs/
DATABASE_URL parts above ARE confirmed; the exact `db.select` call for the
raw column past line 146 is not re-read this session.

---

### 5. The zod mapper that drops fields — `packages/dota-client`

**CONFIRMED — the query requests all 14 `killEvents` fields and the four
extra `stats.*` series.** `packages/dota-client/src/stratz/queries.ts:212-246`
(`MATCH_FOR_REPORT_QUERY`, read in full):

```graphql
stats {
  lastHitsPerMinute
  deniesPerMinute
  goldPerMinute
  networthPerMinute
  experiencePerMinute
  actionsPerMinute
  campStack
  # attacker = killer heroId, nullable (live-verified 2026-07-13,
  # query-patterns.md) — feeds death attribution (SPEC-0005 §1).
  deathEvents {
    time
    attacker
    assist
    positionX
    positionY
  }
  # 14 fields, not the four SPEC-0022 first assumed. positionX/Y on a
  # kill is tier-3 information arriving without a replay parser.
  killEvents {
    time
    target
    byAbility
    byItem
    gold
    xp
    positionX
    positionY
    assist
    isSolo
    isGank
    isInvisible
    isSmoke
    isTpRecently
  }
  itemPurchases { time itemId }
  wards { time type }
  wardDestruction { time gold experience isWard }
}
```

**CONFIRMED — the schema keeps only three of those.**
`packages/dota-client/src/stratz/schemas.ts:39-68` (`stratzMatchPlayerSchema`, read in full):

```typescript
stats: z
  .object({
    lastHitsPerMinute: z.array(z.number()).nullish(),
    deathEvents: z
      .array(
        z.object({
          time: z.number(),
          attacker: z.number().nullish(),
          positionX: z.number().nullish(),
          positionY: z.number().nullish(),
        }),
      )
      .nullish(),
    wards: z
      .array(z.object({ time: z.number(), type: z.number() }))
      .nullish(),
  })
  .nullish(),
```

**Dropped at the zod boundary, present in `matches.raw` today, 0 vendor
calls needed to read them:** `deniesPerMinute`, `goldPerMinute` (stats-level
dup), `networthPerMinute`, `experiencePerMinute` (stats-level dup),
`actionsPerMinute`, `campStack`, `itemPurchases`, `wardDestruction`, and the
**entire `killEvents` array** (all 14 sub-fields, including `gold`/`xp`/
`isSolo`/`isGank`/`isSmoke`/`isTpRecently`).

**The `fetch*Raw` / `mapStratz*` split (`.claude/rules/dota-data.md`'s
sanctioned exception), CONFIRMED end-to-end this session:**

```typescript
// packages/dota-client/src/stratz/client.ts:193-205
async fetchMatchRaw(matchId) {
  const data = await execute(MATCH_FOR_REPORT_QUERY, { matchId });
  const match = (data as Record<string, unknown> | null | undefined)?.["match"];
  if (match == null) {
    throw new DotaClientError("NOT_FOUND", /* … */);
  }
  return match;   // RAW — unmapped, unvalidated, goes straight to the cache
},
```

```typescript
// packages/dota-client/src/stratz/map.ts:210-244
export function mapStratzMatch(raw: unknown): Match {
  const parsed = stratzMatchSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError("VENDOR_ERROR" /* … */);
  }
  const match = parsed.data;
  return {
    matchId: match.id,
    // … only fields the zod schema kept ever reach here
    players: match.players.map((p) => mapPlayer(p, match.durationSeconds)),
  };
}
```

**Where a widening lands, concretely:** `matches.raw` (the jsonb cache) is
already correct and needs NO change — the raw payload is stored verbatim
(CONFIRMED across every `putMatch` call site RESEARCH.md names; not
re-verified individually this session, but the shape of `fetchMatchRaw`
above — returning `match` completely unmodified — makes the claim
structurally obvious: nothing between `fetchMatchRaw` and `cache.putMatch`
touches the payload). A widening happens ONLY in
`packages/dota-client/src/stratz/schemas.ts` (add the fields to
`stratzMatchPlayerSchema.stats`) and `packages/dota-client/src/stratz/map.ts`
(map them into a new/extended domain field on `PlayerPerformance`) — **and
this phase's probe should NOT do that widening**. Per Pattern 3 in RESEARCH.md
and CONTEXT.md's own scope, the probe reads the raw jsonb directly with a
narrow local interface (§4c above), exactly the way `phaseLinkageProbe.ts`
already reads `killEvents` positions without ever touching
`stratzMatchPlayerSchema`. Promoting these fields to the mapped domain type
is explicitly NOT this phase's job — it happens only if/when `trade-outcome`
survives its own bar and a later spec commits to shipping on this ingredient.

---

### 6. Doc-edit targets — one real neighbouring row each

#### 6a. `docs/ANALYSIS-ROUTES.md` — `open` table (three sub-tables) and `killed` table

Full structure CONFIRMED by reading the file in full (334 lines). The `open`
set is split into five sub-tables by store
("On the durable cache", "On the replay, banked but unread", "On the replay,
available but not banked", "On the vendors", "Content, not a field"); the
`trade-outcome` row is a JOIN across several of these stores at once
(deaths × episodes × per-player series × `laneReport`), so it does not fit
cleanly under one sub-table header — the plan should decide whether it gets
its own row under a NEW heading ("Composite / join routes") or sits under
"On the durable cache" (its `killEvents`/`stats.*` ingredient) with a note
that it also reaches into **derived**/**forward**. Precedent row format
(from "On the durable cache", `stats.itemPurchases`):

```
| **`stats.itemPurchases`**         | durable `matches` (**cache** key, **deep** data) — ~420,400 events, 275 distinct items, and **no detector at all: not even mapped into `core`**                                                                                                                               | the item DECISION — what was bought against what the game needed                                                                | the teachable thing is never the timestamp (Dotabuff ships those, and `analysis-quality` opens by calling stat recitation a dead product)           | 2    | **deep**; the comparison AXIS is the constraint, not the reach — see the caveat below                         | `open` |
```

Columns, in order: **route** (bold name) · **source (store)** (which
population(s), bold-keyed to the populations table) · **candidate analysis**
· **what the lesson could honestly say** · **tier** (1-4, per the insight
ladder) · **reach + growth law** · **status** (`open`/`spec'd`/`killed`/`gated`).

**Killed-table row format** (from "Phase linkage", the nearest precedent —
a window/join-shaped kill with a placebo control, structurally closest to
what a `trade-outcome` kill would look like):

```
| **Phase linkage — the lane result's consequence**     | `docs/specs/0065-phase-linkage.md` §A, 2026-08-15, 0 vendor calls over 895 bucketed account matches. The deaths-in-window lift T-vs-C is **1.28×** against a pre-registered 1.5× — and the **placebo window (same length, random offset, same match) reproduces it at 1.30×**, so the lift is about how often the player dies in that game at all, not about the flip window. Rule (ii). […] | **A window defined by the net-worth curve is nearly a restatement of the match result**: […] Any later spec that localises a window this way inherits the confound and must place a same-length placebo beside it. What is NOT killed: the census this probe printed […] |
```

Two columns: **direction** (bold name) · **what killed it** (numbers, bar,
control, verdict, all in prose) · **the rule it leaves behind** (the
transferable lesson, separate from the specific numbers).

**Maintenance rules that bind this edit** (quoted from the file, lines 36-53):
rule 1 — a new spec adds/updates its row in the SAME commit; rule 3 — a
`killed` row is **never deleted**, only added; rule 4 — re-measure before
quoting any number (this is D-12/D-12a's own populations-table refresh
obligation, same file, lines 73-90).

**The 18th route (D-16, experience/levels/talents/facets) needs its own NEW
row** regardless of which way `trade-outcome` goes — likely under "On the
replay, available but not banked" (its own sub-table, since D-15 confirms the
parser extracts none of it), copying the row shape of e.g. `ABILITY entries +
ability_level` in that same sub-table (`docs/ANALYSIS-ROUTES.md:193`) as the
nearest existing analog (also a per-level, per-ability, unbanked replay
signal).

#### 6b. `docs/DATA-VERDICTS.md` — Verified / Corpses row format

Full structure CONFIRMED (79 lines, read in full). Precedent "Verified" row
(nearest in shape — a stream-pairing verdict with a percentage and a swap
control, closest to what a `killEvents`/`EpisodeFacts` coverage verdict would
look like):

```
| `m_iGoldLostToDeath`                   | steps pair with hero deaths of the same hero; seating proven by swap (9.4%)                                                                                  | 99.2% (1,289/1,299), residual 0.000 s p50                                 | 2026-08-15 | SPEC-0067 §A report                |
```

Five columns: **field / source** · **verdict** (one sentence, what it IS) ·
**number** (the measurement) · **date** · **record** (spec/probe that
produced it). The "Controls that transfer" table (lines 59-68) is the one to
add a row to IF the spec invents a new control shape; the placebo-window and
shuffled-assignment rows already there are the two D-05/CONTEXT.md names as
reusable — no new control row is needed unless the final trigger design
genuinely needs a third kind.

#### 6c. `docs/specs/TEMPLATE.md` — Verification Protocol section (the spec itself)

Full section CONFIRMED (lines 44-68, read in full, quoted exactly — this is
what SOURCE-02 requires the new spec to satisfy):

```markdown
## Verification protocol (required for any new insight source / detector)

Procedure, not heroism — this section made SPEC-0053/0055/0065/0066 die at
probe price instead of shipping a plausible falsehood. A spec that proposes a
new teaching source, detector, or data-derived claim states, BEFORE any
number exists:

- [ ] **The bar and the kill rule, pre-registered** — the threshold that must
      be cleared and the outcome that closes the direction, written into this
      spec before the probe runs. A kill rule written after the numbers is
      not a kill rule.
- [ ] **At least one control** matched to the claim's failure shape: …
- [ ] **The referee is not a subset** of the population under test …
- [ ] **The verdict lands in `docs/DATA-VERDICTS.md`** (and, for a route, in
      `docs/ANALYSIS-ROUTES.md`) in the same commit as the probe report —
      pass or fail.
```

The new `docs/specs/00NN-trade-outcome.md` uses this section verbatim as its
own checklist, filled in per D-04 (bar = "the join must beat its own best
single ingredient") / D-05 (control choice justified before numbers exist) /
D-06 (base-rate stated against the same population).

---

## Shared Patterns

### A. Closed-union extension (report.ts)

**Source:** `packages/core/src/domain/report.ts:28-47` (§1 above)
**Apply to:** the `LessonSource` edit only — a two-hunk, one-file diff. Do
not let this pattern's simplicity imply the whole phase is simple; the
lesson-producing function and detector wiring are separate, larger pieces
(§2/§3).

### B. `DetectorContext` field: declare → populate → consume

**Source:** `attributedDeaths` across `detectors.ts:110` (declare),
`analyze.ts:218` (populate), `detectors.ts:262-268` (consume) — §3 above.
**Apply to:** the new field feeding `laningDeaths`. Every field on
`DetectorContext` states its own absence contract in its doc comment
(`undefined` vs `[]` mean different things per field — see the
`nonHeroDeaths`/`spaceCreationRuns` contrast in §3); the spec must pick and
state one for the new field, not default to whichever is easiest to type.

### C. `EpisodeFacts` factor: independently-optional, `partial`-safe

**Source:** `EpisodePriceFactor` (`packages/core/src/domain/episodeFacts.ts:149-165`)

- `priceFactor()` (`apps/api/src/corpus/episodeFacts.ts:649-690`) + its
  wiring into `computeMatchEpisodes` (`apps/api/src/corpus/episodeFacts.ts:298-304`).
  **Apply to:** the new episode factor. Copy the "absent = cannot be
  answered, never a fabricated zero" contract stated in the module's own
  top-of-file doc comment (`packages/core/src/domain/episodeFacts.ts:9-13`):
  _"Every factor is independently optional, and absence is a claim. A missing
  stream produces an ABSENT factor, never a fabricated value."_ The
  `EPISODE_FACTS_VERSION` bump (currently `2`) is required the moment the
  factor shape changes — `packages/core/src/domain/episodeFacts.ts:24-30`
  states why: _"facts computed under different rules must never sit in one
  table looking interchangeable."_

### D. Memory-safe corpus iteration

**Source:** `apps/api/src/scripts/damageEnumProbe.ts:498-508` — §4b above.
**Apply to:** `tradeOutcomeProbe.ts`, unconditionally. Filter to matching ids
in SQL (`jsonb_exists`) before touching any `raw` payload in JS memory.

### E. One-row-per-match coverage table with an exhaustive bucket function

**Source:** `apps/api/src/scripts/replayReach.ts`'s `bucketOf()` — §4a above.
**Apply to:** `tradeOutcomeProbe.ts`'s intersection pass (D-12/D-12a). D-12b
requires a THREE-way bucket, not `replayReach.ts`'s two-way one: present /
absent-but-checked / absent-because-pre-dates-the-stream.

### F. Narrow local interface for a raw-but-unmapped vendor field

**Source:** `apps/api/src/scripts/phaseLinkageProbe.ts:99-130` — §4c above.
**Apply to:** reading `killEvents.gold/xp/isGank/isSolo/isSmoke/isTpRecently`
and `stats.networthPerMinute/deniesPerMinute/actionsPerMinute/campStack`
inside the new probe, WITHOUT touching `stratzMatchPlayerSchema` (§5's
"where a widening lands" — not in this phase).

### G. `pnpm report:candidates` — generic by-source metric, no code change needed

**Source:** `apps/api/src/scripts/reportCandidates.ts:162-172` (read in full this session):

```typescript
const mechSources = [
  ...new Set(
    report.insights.flatMap((i) =>
      i.kind === "coaching" &&
      i.lesson !== undefined &&
      i.lesson.source !== "bracket-comparison"
        ? [i.lesson.source]
        : [],
    ),
  ),
];
```

**CONFIRMED:** this excludes only the one literal `"bracket-comparison"` and
is otherwise generic over whatever `LessonSource` values actually appear —
the sixth member needs zero changes here, only real report data carrying
`lesson.source === "trade-outcome"` for the number to move.

### H. GDPR manifest — CONFIRMED no new-table obligation for this phase

**Source:** `apps/api/src/services/accountDeletion.ts:90-116` (`RETAINED_TABLES`, read in full):

```typescript
// Episode facts recomputed from the two rows above (SPEC-0068): keyed by
// match, all ten players, no account column — the same call as its sources.
"match_episode_facts",
```

**CONFIRMED — `match_episode_facts` is already listed in `RETAINED_TABLES`**
(not `DELETED_TABLES`), because it is keyed by `matchId` with no account
column (`apps/api/src/db/schema.ts:106-113`: `matchId` primary key, `raw`
jsonb, `episodeVersion` integer — no `steamAccountId` column at all). **This
narrows CONTEXT.md's D-09 reversibility note**: a new factor added inside the
same table's `raw` jsonb, with an `episodeVersion` bump, requires NO GDPR
manifest edit — the table itself is already correctly classified. The
manifest test that would catch a genuinely NEW table
(referenced in the comment at `accountDeletion.ts:76-78`, "Caught by the
manifest test on the day the table was added") is не перевірено by name this
session; find it with `grep -rln "DELETED_TABLES\|RETAINED_TABLES" apps/api/src --include="*.test.ts"`
if the plan adds a genuinely new table (it should not, per this finding).

---

## No Analog Found

Every FILE in this phase's scope has an analog (see File Classification
above). The one thing genuinely new, with no copyable shape in the repo:

| Sub-part                                                                                                                           | Role                               | Data Flow | Reason no analog exists                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The `trade-outcome` trigger logic itself (what counts as "the death bought something")                                             | detector logic                     | transform | Every existing `LessonSource` (`death-attribution`, `matchup-knowledge`, `bracket-comparison`, `explicit-rule`, `episode-rule`) answers WHO or WHAT-THRESHOLD; none answers "did this cost buy an ally something." This is the actual research question the probe (§4) exists to inform, not a pattern to copy — per D-04/D-05 it must be designed and pre-registered in the spec, not lifted from a neighbor. |
| The precedence rule between `attributedDeaths` and the new field when both resolve on the same death (RESEARCH.md Open Question 2) | detector logic                     | transform | No existing `DetectorContext` field has a stated priority over another when both fire on the same finding; every current field is read independently. Genuinely new design surface, named in §2 above.                                                                                                                                                                                                         |
| The episode-class-vs-detector-citable ambiguity (RESEARCH.md Open Question 1 / Pitfall 6, ADR-0020 §9)                             | spec-writing / gate interpretation | —         | Not a code pattern at all — a documentation/interpretation decision the spec must state explicitly so Phase 5 (GATE-01) doesn't discover an ambiguity later.                                                                                                                                                                                                                                                   |

---

## Metadata

**Analog search scope:** `packages/core/src/domain/report.ts`,
`packages/core/src/domain/episodeFacts.ts`, `packages/core/src/analysis/{detectors,analyze}.ts`
(+ their `.test.ts` siblings), `packages/core/src/analysis/lessonGate.ts`,
`apps/api/src/corpus/episodeFacts.ts` (+ `.test.ts`),
`apps/api/src/scripts/{replayReach,damageEnumProbe,phaseLinkageProbe,reportCandidates,episodesProbe}.ts`,
`apps/api/src/services/accountDeletion.ts`, `apps/api/src/db/schema.ts`,
`packages/dota-client/src/stratz/{queries,schemas,map,client}.ts`,
`docs/ANALYSIS-ROUTES.md`, `docs/DATA-VERDICTS.md`, `docs/specs/TEMPLATE.md`,
plus `git show 9523e3c` and `grep -rn "LESSON_SOURCES"`.

**Files scanned (Read/Grep, full or targeted):** 22.

**Pattern extraction date:** 2026-08-21 (same session as RESEARCH.md; all
excerpts re-read from source, not copied from RESEARCH.md's own quotes).

**Claims left as «не перевірено» for the planner/executor to close:**

1. Whether `lessonGate.test.ts` contains any exhaustive enumeration of
   `LessonSource` members (RESEARCH.md asserts it uses one hardcoded string
   only) — verify: `grep -n "LessonSource\|lesson.source\|explicit-rule\|episode-rule" packages/core/src/analysis/lessonGate.test.ts`
2. The exact `db.select` call fetching `matches.raw` inside
   `phaseLinkageProbe.ts` past line 146 (interface/arg-parsing confirmed;
   the query invocation itself was not re-read this session) — verify:
   `sed -n '146,210p' apps/api/src/scripts/phaseLinkageProbe.ts`
3. The name of the test that would catch a genuinely new table missing from
   `DELETED_TABLES`/`RETAINED_TABLES` (referenced but not located this
   session; likely moot per Shared Pattern H's finding that no new table is
   needed) — verify: `grep -rln "DELETED_TABLES\|RETAINED_TABLES" apps/api/src --include="*.test.ts"`
