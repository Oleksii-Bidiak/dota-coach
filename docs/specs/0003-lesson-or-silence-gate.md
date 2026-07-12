# Spec: 0003 — Quality gate «урок або мовчання» (report shape v2)

- **Status:** approved (founder, 2026-07-07) — ready to implement
- **Owner:** founder
- **Related:** SPEC-0001 (report contract this spec amends), ADR-0004
  (findings computed, LLM phrases), `.claude/rules/analysis-quality.md`
  (founder gate 2026-07-05), SPEC-0005 (the teaching sources that fill
  `lesson`), SPEC-0006 (consumes the structured focus)

## Problem / why

Founder verdict (2026-07-05) on the current output: "ти помер 3 рази до
10-ї хвилини — наступного разу помирай менше" → _"я б після такої відповіді
просто закрив сервіс"_. A prescription without a mechanism ("чому це
сталось") and a concrete lesson ("що саме вивчити/змінити") is worse than no
prescription: it reads as filler and destroys trust. The stats layer stays —
it is necessary — but it is never sufficient to justify advice.

This spec turns that verdict into a **machine-checkable contract**: every
insight is either a _coaching_ insight (fact → why → lesson, all grounded)
or an _observation_ (fact with numbers, zero advice). Nothing in between can
exist, ship, or pass eval.

## Scope

- **In:** `CoachInsight` shape change (kind + structured `lesson`),
  structured `nextGameFocus`, core validation function, template/LLM prompt
  updates, eval rubric hard-checks, minimal web rendering split
  (observation card vs coaching card).
- **Out:** generating the "why" content itself (SPEC-0005), progress
  tracking (SPEC-0006), replay-tier lessons, UI redesign beyond the card
  split.

## Behaviour (the contract)

### Type changes (`packages/core/src/domain/report.ts` — breaking, pre-beta)

```ts
export type InsightKind = "coaching" | "observation";

export type LessonSource =
  | "death-attribution" // SPEC-0005 §1
  | "matchup-knowledge" // SPEC-0005 §2
  | "bracket-comparison" // SPEC-0005 §3
  | "explicit-rule"; // a falsifiable rule stated in the detector itself

export interface Lesson {
  /** The mechanism: WHY this happened, citing its source's data. */
  why: string;
  /** What to learn/change. MUST contain a number, time window, or trigger. */
  action: string;
  source: LessonSource;
}

export interface CoachInsight {
  id: string;
  phase: Phase;
  severity: InsightSeverity;
  kind: InsightKind;
  title: string;
  evidence: string; // unchanged: real numbers/timestamps from THIS match
  metric?: MetricComparison;
  /** Present iff kind === "coaching". REPLACES the old `suggestion` field. */
  lesson?: Lesson;
  timestamps: number[];
}

export interface GameFocus {
  /** Human phrasing, e.g. "Наступна гра: ≤5 смертей". */
  text: string;
  /** Machine-checkable target so SPEC-0006 can verify follow-through. */
  metricId: string; // e.g. "deaths", "csAtTen"
  comparator: "<=" | ">=";
  target: number;
  /** The insight this focus came from. */
  insightId: string;
}
// Report.nextGameFocus: string  →  Report.focus: GameFocus
```

### Rules (enforced by `validateReportLessonGate(report)` in core)

1. `kind === "coaching"` ⇔ `lesson` is present and complete (non-empty
   `why`, `action`, valid `source`).
2. `lesson.action` must contain at least one digit, `mm:ss` timestamp, or a
   registered trigger phrase — "грай обережніше" class of actions fails.
3. **Observations carry zero advice.** `title`/`evidence` of an
   `observation` must not match the imperative/advice blacklist (uk + en,
   maintained next to `bannedGenericPhrases` in the eval rubric; seeded
   with: "помирай", "менше вмирай", "фарми краще", "варди більше",
   "play safer", "farm more", "die less", "try to").
4. A detector that cannot fill `lesson` **downgrades to observation or
   stays silent** — it never emits a bare prescription. (This is the
   "урок або мовчання" rule from `analysis-quality.md`, now typed.)
5. `severity: "strength"` insights are observations by default
   (recognition needs no prescription); they MAY carry a lesson
   ("продовжуй X, бо Y") when a source exists.
6. `Report.focus` must reference an existing insight (`insightId`) and be
   measurable per the `GameFocus` shape. A report with only observations
   still has a focus (a measurable target derived from the top `major`
   observation is a goal, not advice — allowed).
7. Report floor stays per SPEC-0001 (4–7 insights, ≥1 strength), but there
   is **no minimum number of coaching insights** — a fully-observational
   report is valid. Honesty beats volume.

### Migration of existing detectors (v1a set)

| Detector           | Today                             | After this spec                                                                   |
| ------------------ | --------------------------------- | --------------------------------------------------------------------------------- |
| deaths vs bracket  | fact + "die less" suggestion      | `observation` (fact + numbers only) until SPEC-0005 attribution lands             |
| laning survival    | fact + generic care advice        | `observation` with timestamps                                                     |
| cs@10 strength     | strength + praise                 | `observation` strength                                                            |
| kill participation | strength + praise                 | `observation` strength                                                            |
| ward rate          | fact + "ward more"-ish suggestion | `observation`; becomes `coaching` only via `explicit-rule` with a concrete number |

The visible effect of THIS spec alone: reports get **quieter** (advice
disappears where we can't back it). SPEC-0005 then re-adds advice with
substance. That ordering is deliberate — approved by the founder.

### Prompts / narrative

- Template + LLM prompt builders consume `kind`/`lesson`; the narrative may
  only phrase lessons that exist in findings (ADR-0004 unchanged).
- Groundedness gate extends: a narrative sentence with advice semantics must
  trace to a `coaching` insight; otherwise fallback to template.

### Eval / release gate

- Rubric hard-checks (fail, not warn): rules 1–3 and 6 above on every
  generated report; plus the existing banned-phrases and invented-numbers
  checks.
- **Show gate:** the product is shown to nobody outside the founder until
  `pnpm eval` passes on the full golden set (15–20 cases) with these checks
  on. The show date is a metric, not a calendar date (founder decision
  2026-07-05). _[amended 2026-07-12 per ADR-0008: the gate is narrowed to
  per-insight enforcement — «урок або мовчання» stays machine-checked on
  every report, but external showing (closed beta, 5–10 testers) is
  unblocked by 0003 + 0005(§1,§3) + 0006 shipped + eval green on the
  current frozen set (≥10 cases target), not by the full 15–20.]_

## Acceptance criteria (testable)

- [ ] `validateReportLessonGate` rejects: coaching insight without lesson;
      lesson with empty why/action; action without digit/timestamp/trigger;
      observation whose text matches the advice blacklist; focus pointing to
      a missing insight.
- [ ] The v1a deaths detector, run on the frozen WK case (8879735392),
      emits an `observation` — its output contains 9, the bracket average,
      and timestamps, and contains NO imperative advice string.
- [ ] A fixture detector with a complete lesson emits `coaching` and passes
      the gate; the same fixture with `lesson.source` removed fails
      typecheck/validation.
- [ ] `Report.focus` on the WK case is machine-checkable (e.g.
      `{ metricId: "deaths", comparator: "<=", target: 5 }`) and references
      a real insight id.
- [ ] Eval run over the golden set fails (non-zero exit) when any case's
      report violates rules 1–3/6; passes on the migrated v1a detectors.
- [ ] Web renders observation and coaching cards distinctly; coaching card
      shows "Чому це сталось" (`lesson.why`) and "Що змінити"
      (`lesson.action`) blocks. (Component test.)
- [ ] Docs synced in the same commit: SPEC-0001 report contract note,
      `report-schema.md` reference, `coach-report` skill.

## Fair-play check

Post-match only; shape change to an existing post-match report. No live
data, no memory/automation/file-mod, no GSI.

## Data & dependencies

No new vendor data. Touches: `packages/core` domain + analysis + llm
(prompt/groundedness), eval rubric, `apps/api` response shape (zod),
`apps/web` report view, `.claude/skills/coach-report/references/report-schema.md`.

## Non-goals / future

Authoring the why/lesson content (SPEC-0005); scenario quizzes; persisted
reports and follow-through (SPEC-0006); localization of report text.
