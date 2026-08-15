/**
 * eval/rubric.ts — the definition of "a good report".
 *
 * This is the source of truth for scoring. Change criteria consciously and
 * record why — every change breaks comparability with historical runs.
 * Ported from the pre-code "Dota Analytics" repo design (memory:
 * previous-attempt-dota-analytics), adapted to the Report schema.
 */
import { BANNED_GENERIC_PHRASES } from "@dotacoach/core";

/**
 * Hard (deterministic) constraints — mirror SPEC-0001 / the report schema.
 * A violation fails the case outright, no LLM involved.
 */
export const constraints = {
  /**
   * 4 in SPEC-0001, lowered to 3 on 2026-07-28 and to 2 on 2026-08-12, both
   * founder calls, both for the same reason. SPEC-0003 already accepted in
   * writing that "dropping insights can leave the report below the SPEC-0001
   * floor — honesty beats padding", and SPEC-0009's role-and-minute benchmarks
   * made that routine: an average player in an unremarkable game genuinely has
   * few things worth saying. Honest insights beat padded ones, and padding is
   * the failure mode this whole gate exists to prevent.
   *
   * The 3→2 step is what SPEC-0051 MEASURED rather than assumed. Removing the
   * IMP headline moved reports carrying exactly two insights from 109 to 195
   * of the 1410-report corpus (7.7% → 13.8%), and failed two golden cases
   * outright. IMP could not be the message, the evidence or a strength — so
   * what it was supplying on those reports was BULK, and the floor of 3 was
   * partly resting on it. The number is not a win and is logged as a defect in
   * BACKLOG: the fix is more teaching sources, never a thicker filler. The
   * coaching-rate is untouched by this (24.0% before and after), so nothing
   * here buys a floor with a weaker gate.
   */
  minInsights: 2,
  maxInsights: 7,
  // 1 → 0 with SPEC-0070 (founder decision 2026-08-15, ADR-0020 §7): the
  // fallback strength died — «похвала має заробити місце» — so a report may
  // honestly carry none, and a gate demanding one would demand fabrication.
  minStrengths: 0,
  maxNarrativeChars: 900,
} as const;

/**
 * Banal filler that nobody would pay for. One home for the list: the runtime
 * groundedness gate in @dotacoach/core (analysis-quality rule).
 *
 * Rubric change 2026-07-12 (SPEC-0003 report shape v2): hard checks gained
 * lesson-gate rules 1-3/6 (enforced via core's validateReportLessonGate +
 * the composeReport degradation callback) and the focus became structured —
 * judged runs before this date are not comparable.
 *
 * Language change 2026-07-18 (SPEC-0007): eval cases run with locale "uk"
 * (the product default) and the ban list is bilingual — judged runs before
 * the switch are not comparable either; the first uk run re-baselines
 * results/latest.json.
 *
 * Gate change 2026-07-18 (founder decision): the judge is a SIGNAL, not a
 * gate. On the grown 12-case set the qwen3.5-9b judge's retest noise
 * measured ±1.5 per case (3.30→4.80 on identical code) and ~0.2 on the
 * average — passThreshold stays as the printed reference line, but PASS/FAIL
 * comes from hard checks + expect blocks only. Revisit if a stronger judge
 * (real Claude) proves a stable scale.
 */
export const bannedGenericPhrases: readonly string[] = BANNED_GENERIC_PHRASES;

/** LLM-judge dimensions, each scored 1–5. Weights sum to 1.0. */
export const judgeDimensions = [
  {
    key: "specificity",
    weight: 0.3,
    description:
      "Is every insight concrete and actionable (names a number, time window, or trigger from THIS match), never generic?",
  },
  {
    key: "correctness",
    weight: 0.3,
    description:
      "Does every claim match the match data provided? No invented facts, no counterfactuals the data cannot support (tier discipline).",
  },
  {
    key: "usefulness",
    weight: 0.2,
    description:
      "Would a plateaued ranked player actually improve by acting on this? Non-obvious insight beats trivially true observation.",
  },
  {
    key: "tone",
    weight: 0.1,
    description:
      "Constructive and direct; never toxic, never flattering. Honest about mistakes even in won games.",
  },
  {
    key: "groundedness",
    weight: 0.1,
    description:
      "Every statement traces to the findings/input data (plus recall of the case's known issues when provided).",
  },
] as const;

export type JudgeDimensionKey = (typeof judgeDimensions)[number]["key"];

/** Pass = weighted judge score ≥ threshold AND zero hard-check failures. */
export const passThreshold = 3.8;
