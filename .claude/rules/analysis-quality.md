---
description: Quality bar for analysis code — detectors, findings, period analysis. Loads when working in packages/core/src/analysis.
globs: packages/core/src/analysis/**/*.ts
---

# Analysis quality — insights are the product

Stat dashboards are free (Dotabuff/STRATZ/OpenDota). What we sell is judgment.
Every detector/finding is graded against this bar; "technically correct but
banal" is a defect (founder thesis, 2026-07: a coach that recites obvious
stats has no future).

## The insight ladder — advice never exceeds its data tier

1. **API aggregates** (GPM, KDA, CS@10) → may state deviations vs bracket.
2. **API time-series** (per-minute CS/XP, item timings, ward/death events) →
   may localize _when_ something went wrong, with timestamps.
3. **Replay-derived game state** (positions, lane states — Phase 2 parser) →
   may identify decision triggers ("lane frozen against you, jungle empty").
4. **Counterfactual judgment** ("you should have rotated") → only on tier-3
   data plus an explicit rule or higher-bracket comparison. Never on tier-1/2
   data alone.

A confidently wrong counterfactual destroys trust faster than an obvious
correct fact. When certainty is low: **downgrade the claim** (state the
observation, not the prescription) or use the decision-quiz format — silence
beats guessing (ADR-0004: findings are computed; the LLM phrases, never
authors).

## Detector rules

- **Falsifiable definition first.** Every detector states its trigger
  condition (thresholds, required fields) in code and ships with fixture
  tests for fire / no-fire / missing-data cases.
- **Conservative triggers.** Fire only when the state is unambiguous;
  missing data ⇒ the detector stays silent and the gap is reported via the
  data-coverage note. Numbers are never fabricated.
- **Evidence carries numbers and timestamps** from the actual match; a
  finding a player can't verify against their own game is a bug.
- **No banal filler.** If the advice reduces to "farm better / ward more /
  play safer" without a concrete number, time window, or trigger, the
  detector is not done. (Automated: `BANNED_GENERIC_PHRASES` +
  `OBSERVATION_ADVICE_BLACKLIST` in `packages/core`, enforced by the
  groundedness gate and `eval/hardChecks.ts`.)
- **Урок або мовчання (founder gate, 2026-07-05).** A _prescription_ ("do X
  next time") must carry its mechanism: **why** it happened (death
  attribution, matchup knowledge, higher-bracket comparison) and **what
  exactly to learn or change**. A detector that only knows THAT something
  happened reports the fact with numbers — or stays silent. "Died 3 times
  before 10:00 → die less" is the canonical defect. Facts/stats remain the
  base layer: necessary, never sufficient. (Typed since SPEC-0003:
  `kind: "coaching" | "observation"` + `Lesson`, enforced by
  `validateReportLessonGate` in `packages/core`.)
- **IMP is a headline signal only** — never the message, never evidence on
  its own (it is context-blind to in-game role swaps and team decisions).
  Machine-enforced in narratives since 2026-07-27: a sentence mentioning IMP
  plus a causal connective fails the groundedness gate (`causal-imp`). Since
  2026-07-28 the narrator is not sent the headline at all
  (`narratableInsights`), and a positive IMP no longer satisfies a report's
  "at least one strength" requirement — prohibiting a misuse is weaker than
  removing its input (measured: half the narratives ignored the prompt rule).

## Cross-match / period analysis (statistical hygiene)

- Windows ≥15 games; always surface sample sizes next to any comparison.
- Factors are **pre-registered in the spec** (SPEC-0002). Adding a factor is
  a spec change in the same commit — no post-hoc metric fishing.
- Phrase cross-window differences as **correlates/hypotheses**, never causes:
  selection bias (extreme windows exist in pure noise), regression to the
  mean, and matchmaking pull to 50% all fake causal stories.
- No per-match MMR exists in public APIs: windows are winrate/medal-based and
  must be named as such.
