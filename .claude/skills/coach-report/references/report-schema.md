# Coach report schema (reference)

Load this only when generating a report. Types mirror `packages/core`
(`domain/report.ts`). Report shape v2 per SPEC-0003 — «урок або мовчання».

## CoachInsight

| field        | type                                                  | meaning                                                           |
| ------------ | ----------------------------------------------------- | ----------------------------------------------------------------- |
| `id`         | string                                                | stable id (e.g. `laning.last-hits`); referenced by `focus`        |
| `phase`      | `"laning" \| "mid" \| "late" \| "draft" \| "macro"`   | which part of the game                                            |
| `severity`   | `"strength" \| "minor" \| "major"`                    | strength = did well; major = biggest fix                          |
| `kind`       | `"coaching" \| "observation"`                         | coaching ⇔ complete `lesson`; observation = facts, zero advice    |
| `title`      | string                                                | one line, plain language; observations carry NO imperatives       |
| `evidence`   | string                                                | concrete moment/number from THIS match                            |
| `metric`     | `{ value: number; benchmark: number; unit: string }?` | optional, bracket+role benchmark                                  |
| `lesson`     | `Lesson?`                                             | present iff `kind === "coaching"` (replaces the old `suggestion`) |
| `timestamps` | number[]                                              | match seconds the insight refers to (for replay UI)               |

## Lesson

```ts
interface Lesson {
  why: string; // the mechanism: WHY it happened, citing its source's data
  action: string; // what to change; MUST contain a number, time window, or trigger
  source:
    // where the mechanism comes from (SPEC-0005 fills these)
    | "death-attribution" // SPEC-0005 §1
    | "matchup-knowledge" // SPEC-0005 §2
    | "bracket-comparison" // SPEC-0005 §3
    | "explicit-rule"; // a falsifiable rule stated in the detector itself
}
```

## GameFocus

```ts
interface GameFocus {
  text: string; // human phrasing, e.g. "Finish with at most 5 deaths next game."
  metricId: string; // see vocabulary below
  comparator: "<=" | ">=";
  target: number; // always from real numbers — benchmark, threshold, or achieved standard
  insightId: string; // must reference an insight IN the report (rule 6)
}
```

`metricId` vocabulary (extend deliberately): `deaths` · `csAtTen` ·
`killParticipation` · `gpm` · `laningDeaths` (deaths before 10:00) ·
`wardsPer10`.

`xpm` left the vocabulary on 2026-07-28 (SPEC-0009): STRATZ publishes no XPM
field and no player-side XP series exists, so nothing could ever emit or track
it. `gpm` stays although no detector emits it any more — reports saved before
that date carry it and must keep tracking.

What SPEC-0006 does with each (two different mechanisms — don't conflate them):

| Mechanism            | Metrics                                    | Source                                                                                                                                                           |
| -------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stat deltas          | `deaths` · `csAtTen` · `killParticipation` | Whatever is already stored — a metric without data is omitted.                                                                                                   |
| Focus follow-through | the above + `laningDeaths` · `gpm`         | `deaths`/`gpm` sit on the summary row; the other three need the deep match payload, which is fetched for the games the focus is judged on (cap 20, cache-first). |

`wardsPer10` is **not derivable from stored history yet**: a focus on it reports
`insufficient-data` indefinitely, with the reason in `dataCoverage`. Adding it
means giving it a derivation first.

## Report

```ts
interface Report {
  matchId: number; // Dota match ids are < 2^53 — safe as a JS number
  role: Role;
  bracket?: Bracket; // absent for an uncalibrated player (SPEC-0054) — the
  // report then carries every non-comparison finding and
  // states «no rank on record» instead of a bracket
  narrative: string; // 3–5 sentences; leads with the episode verdict when one exists (SPEC-0070), else a strength
  narrativeSource: "llm" | "template"; // who phrased it — findings identical either way
  insights: CoachInsight[]; // ordered: strengths first, then major → minor
  focus?: GameFocus; // at most ONE measurable goal; absent when nothing measurable exists
  focusProgress?: FocusProgress; // follow-through on the PREVIOUS report's focus (SPEC-0006)
}
```

## FocusProgress (SPEC-0006)

Cross-match status, not a statement about this match — which is exactly why it
is a `Report` field and **not** an entry in `insights` (those are grounded in
THIS match and carry timestamps).

```ts
interface FocusProgress {
  focus: GameFocus; // the focus the PREVIOUS report set
  gamesConsidered: number; // games since that report THAT CARRY the metric
  gamesHit: number; // of those, the ones where comparator vs target held
  medianValue?: number; // absent when no game carried the metric — never 0-as-a-guess
  verdict: "holding" | "not-holding" | "insufficient-data"; // <5 games ⇒ insufficient-data
  dataCoverage?: string; // games left out, or "metric not derivable"
}
```

A game with no data can neither hit nor miss: it is left out of
`gamesConsidered` and named in `dataCoverage`, never counted as a failure.

## Rules (enforced by `validateReportLessonGate` in core)

- 3–7 insights total. More than that and nothing gets actioned; fewer than
  three and there is nothing to read. The floor was 4 until 2026-07-28 —
  role-aware minute benchmarks made three-insight reports a normal outcome for
  an average game, and a third honest insight beats a fourth invented one
  (SPEC-0001 amendment).
- Strengths only when EARNED (SPEC-0070, founder decision 2026-08-15 — «похвала
  має заробити місце», ADR-0020 §7): the `fallbackStrength`
  (`macro.victory`/`macro.persistence`) is REMOVED, and a report may honestly
  carry none. (History: until 2026-08-12 the old ≥1-strength rule carried a
  `macro.imp` carve-out; SPEC-0051 removed that insight, SPEC-0070 removed the
  rule.) Strengths default to observations (recognition needs no
  prescription); they MAY carry a lesson when a source exists.
- **«Урок або мовчання»:** `coaching` ⇔ complete lesson (why + action +
  source); `lesson.action` needs a digit/timestamp/trigger; observations
  carry ZERO advice (uk+en blacklist: `OBSERVATION_ADVICE_BLACKLIST` in
  core). A detector that can't fill a lesson downgrades to observation or
  stays silent — never a bare prescription.
- There is **no minimum number of coaching insights** — a fully-observational
  report is valid. Honesty beats volume.
- Focus (when present) references an existing insight and is measurable.
  The honest-focus ladder: worst problem → hold-the-standard from a strength
  → NO focus at all. Never an unmeasurable goal.
- `evidence` must reference real data; never fabricate timestamps or metrics.
