> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0003 — Quality gate «урок або мовчання» (report shape v2)

- **Status:** implemented (2026-07-12) — approved by founder 2026-07-07;
  deviations recorded inline as `_[implemented as: …]_`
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
  id: string; // _[implemented as: id already existed since v1a ("phase.slug"), no change]_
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

_[implemented as: `Report.focus?: GameFocus` — OPTIONAL (founder decision
2026-07-12). The honest-focus ladder: worst problem (major → minor) → a
hold-the-standard goal from a strength's real numbers (e.g. deathless laning
→ `laningDeaths <= 0`) → NO focus when nothing measurable exists (thin-data
reports). Silence beats a fake goal; the old unmeasurable fallback string
died. `pickFocus` walks the SELECTED insights in their report order (majors
sorted by metric gap), so the focus comes from the same insight the report
ranks as the biggest problem, and it only considers insights that survived
selection — `focus.insightId` always resolves (rule 6 by construction).
`NarrativeRequest.nextGameFocus: string` became `focus?: GameFocus`.
metricId vocabulary: deaths · csAtTen · killParticipation (SPEC-0006 ids) +
gpm · xpm · laningDeaths · wardsPer10.]_

### Rules (enforced by `validateReportLessonGate(report)` in core)

1. `kind === "coaching"` ⇔ `lesson` is present and complete (non-empty
   `why`, `action`, valid `source`).
2. `lesson.action` must contain at least one digit, `mm:ss` timestamp, or a
   registered trigger phrase — "грай обережніше" class of actions fails.
   _[implemented as: the trigger registry is `LESSON_ACTION_TRIGGERS` in
   `packages/core/src/analysis/lessonGate.ts`, deliberately EMPTY until
   SPEC-0005 registers real triggers — every action needs a number for now.]_
3. **Observations carry zero advice.** `title`/`evidence` of an
   `observation` must not match the imperative/advice blacklist (uk + en,
   maintained next to `bannedGenericPhrases` in the eval rubric; seeded
   with: "помирай", "менше вмирай", "фарми краще", "варди більше",
   "play safer", "farm more", "die less", "try to").
   _[implemented as: the blacklist (`OBSERVATION_ADVICE_BLACKLIST`) lives in
   core `lessonGate.ts` — the runtime validator needs it and core cannot
   import from eval; eval enforces rule 3 through the core
   `validateReportLessonGate`, so no rubric re-export exists. Matching
   refuses a letter immediately before the phrase ("sentry to" never trips
   "try to"); rule 1 also validates `lesson.source` membership at runtime
   for deserialized payloads.]_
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
7. Report floor stays per SPEC-0001 (4–7 insights, ≥1 strength — **3–7 since
   2026-07-28**, see that spec's amendment), but there is **no minimum number
   of coaching insights** — a fully-observational report is valid. Honesty
   beats volume.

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

_[implemented as: the migration covers ALL ten emitters, not only the five
in the table — farmSpeed (mid.gpm), xpDevelopment (mid.xpm), impHeadline
(macro.imp), fallbackStrength (macro.victory/macro.persistence) and
coverageNote (macro.data-coverage) also became observations with their
suggestion texts deleted (rule 4 is universal). supportVision's explicit-rule
coaching conversion is deferred to SPEC-0005 as the table implies.
Additionally, per founder decision 2026-07-12, production degrades instead
of failing: `composeReport` runs `sanitizeReportLessons` — a gate-violating
coaching insight is downgraded to a fact-only observation (a rule-3
observation is dropped, a dangling focus is dropped) with a loud warn, and
the template narrative is REBUILT from the sanitized insights so stripped
lesson text never survives in the prose; a violation in prod is a code bug,
but the user never sees a broken report or an unbacked prescription.
Accepted trade-off: dropping insights can leave the report below the
SPEC-0001 floor — honesty beats padding.]_
_[two of those ten emitters are gone since 2026-07-28 (SPEC-0009): `mid.gpm`
is now `mid.farm` and compares last hits at a match minute, and `mid.xpm`
(xpDevelopment) was deleted — neither GPM nor XPM exists in the benchmark
payload, so both had been silent since the day they were written. Ten
emitters, eight today.]_

### Prompts / narrative

- Template + LLM prompt builders consume `kind`/`lesson`; the narrative may
  only phrase lessons that exist in findings (ADR-0004 unchanged).
- Groundedness gate extends: a narrative sentence with advice semantics must
  trace to a `coaching` insight; otherwise fallback to template.
  _[implemented as: new violation kind `unbacked-advice` in
  `verifyNarrativeGrounded` — a number-aware sentence splitter scans the
  narrative; any sentence matching the advice markers (the observation
  blacklist + a small imperative list: "you should", "you need to", "make
  sure to", "remember to", "next time", …) must carry ≥1 numeric token
  traceable to a COACHING lesson's why/action, else the gate fails and the
  report falls back to the template. With zero coaching insights the token
  set is empty, so every advice sentence fails. The original report-wide
  KNOWN GAP (one coaching insight anywhere disabled the check for the
  whole narrative) was closed per-sentence on 2026-07-13, the moment
  SPEC-0005 made it reachable — the eval judge caught the LLM inventing a
  rotation claim the same day. Conservative cost accepted per ADR-0004: a
  numberless rephrase of a real lesson also degrades to the template.]_

### Eval / release gate

- Rubric hard-checks (fail, not warn): rules 1–3 and 6 above on every
  generated report; plus the existing banned-phrases and invented-numbers
  checks.
  _[implemented as: `eval/hardChecks.ts` calls the core
  `validateReportLessonGate` (one home for the rules) and maps violations to
  hard failures; the pre-0003 digit-escape for banal suggestions is gone —
  banal text fails regardless of digits, swept over title/evidence AND
  lesson text of every insight. Because production DEGRADES violations
  before eval can see them (`sanitizeReportLessons`), `composeReport`
  exposes `onLessonGateViolations` and `eval/run.ts` turns every degraded
  violation into a hard failure — a violating detector fails `pnpm eval`,
  it never silently ships a quieter report. Per-case machine expectations
  landed as an optional `expect` block in `*.case.json` (`insightKinds` +
  `focus`), checked as hard failures; the WK case records the migration
  outcome there. Negative-path coverage (rule rejections) lives in
  `packages/core/src/analysis/lessonGate.test.ts` — frozen real matches
  can't violate rules post-migration, synthetic fixtures can.]_
- **Show gate:** the product is shown to nobody outside the founder until
  `pnpm eval` passes on the full golden set (15–20 cases) with these checks
  on. The show date is a metric, not a calendar date (founder decision
  2026-07-05). _[amended 2026-07-12 per ADR-0008: the gate is narrowed to
  per-insight enforcement — «урок або мовчання» stays machine-checked on
  every report, but external showing (closed beta, 5–10 testers) is
  unblocked by 0003 + 0005(§1,§3) + 0006 shipped + eval green on the
  current frozen set (≥10 cases target), not by the full 15–20.]_

## Acceptance criteria (testable)

- [x] `validateReportLessonGate` rejects: coaching insight without lesson;
      lesson with empty why/action; action without digit/timestamp/trigger;
      observation whose text matches the advice blacklist; focus pointing to
      a missing insight.
      _(verified: `packages/core/src/analysis/lessonGate.test.ts`)_
- [x] The v1a deaths detector, run on the frozen WK case (8879735392),
      emits an `observation` — its output contains 9, the bracket average,
      and timestamps, and contains NO imperative advice string.
      _(verified: eval `expect.insightKinds` on the WK case + rule-3 hard
      check; run `spec-0003-observation-migration` PASS)_
- [x] A fixture detector with a complete lesson emits `coaching` and passes
      the gate; the same fixture with `lesson.source` removed fails
      typecheck/validation.
      _(verified: `lessonGate.test.ts` — `Lesson.source` is required, so
      removal is a TS error; empty/incomplete lessons fail at runtime)_
- [x] `Report.focus` on the WK case is machine-checkable
      (`{ metricId: "deaths", comparator: "<=", target: 5,
insightId: "macro.deaths" }`) and references a real insight id.
      _(verified: eval `expect.focus` on the WK case, run PASS)_
- [x] Eval run over the golden set fails (non-zero exit) when any case's
      report violates rules 1–3/6; passes on the migrated v1a detectors.
      _(verified: `eval/hardChecks.ts` maps gate violations to hard failures
      → exit 1; migration run PASS on the template path. LLM+judge
      re-baseline pending — LM Studio was offline during the run;
      comparability note recorded in `eval/rubric.ts`.)_
- [x] Web renders observation and coaching cards distinctly; coaching card
      shows "Чому це сталось" (`lesson.why`) and "Що змінити"
      (`lesson.action`) blocks. (Component test.)
      _(verified: `apps/web/src/components/ReportView.test.tsx` — first web
      test rig: vitest + jsdom + @testing-library/react)_
- [x] Docs synced in the same commit: SPEC-0001 report contract note,
      `report-schema.md` reference, `coach-report` skill.

## Fair-play check

Post-match only; shape change to an existing post-match report. No live
data, no memory/automation/file-mod, no GSI.

## Data & dependencies

No new vendor data. Touches: `packages/core` domain + analysis + llm
(prompt/groundedness), eval rubric, `apps/api` response shape (zod),
`apps/web` report view, `.claude/skills/coach-report/references/report-schema.md`.
_[implemented as: there is no zod response schema in apps/api — the report
route returns the core `Report` verbatim and the workspace TypeScript types
are the wire contract (compile-time); the "(zod)" note was imprecise. The
new-shape response is covered by the routes integration tests.]_

## Non-goals / future

Authoring the why/lesson content (SPEC-0005); scenario quizzes; persisted
reports and follow-through (SPEC-0006); localization of report text.
