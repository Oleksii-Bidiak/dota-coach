import type { NetworthSwing } from "../analysis/networthSwing";
import type { StoryEngagement } from "../analysis/storyClaims";
import type { Locale } from "../i18n/locale";
import type { Bracket, Role } from "./player";
import type { FocusProgress } from "./progress";
import type { InsightRenderRefs, RenderRef } from "./renderRef";

/** Game phase an insight belongs to. Coaching is judged per phase, never blended. */
export type Phase = "laning" | "mid" | "late" | "draft" | "macro";

/** strength = did well · major = the biggest fix · minor = worth a look. */
export type InsightSeverity = "strength" | "minor" | "major";

/** A player metric next to the bracket+role benchmark it was judged against. */
export interface MetricComparison {
  value: number;
  benchmark: number;
  unit: string;
}

/**
 * «Урок або мовчання» (SPEC-0003): an insight either carries a complete
 * lesson (coaching) or states facts with zero advice (observation).
 * Nothing in between can exist — validateReportLessonGate enforces it.
 */
export type InsightKind = "coaching" | "observation";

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

/** The substance behind a prescription: why it happened + what exactly to change. */
export interface Lesson {
  /** The mechanism: WHY this happened, citing its source's data. */
  why: string;
  /** What to learn/change. MUST contain a number, time window, or trigger (rule 2). */
  action: string;
  source: LessonSource;
}

/**
 * One grounded statement about THIS match. Everything here cites real
 * numbers/timestamps from the match; `metric` cites the real benchmark.
 * Schema reference: .claude/skills/coach-report/references/report-schema.md
 */
export interface CoachInsight {
  /** Stable id, e.g. "laning.last-hits" — referenced by GameFocus and progress tracking. */
  id: string;
  phase: Phase;
  severity: InsightSeverity;
  /** coaching ⇔ `lesson` present and complete (SPEC-0003 rule 1). */
  kind: InsightKind;
  /** One line, plain language. */
  title: string;
  /** Concrete moment/number from this match. Never generic. */
  evidence: string;
  metric?: MetricComparison;
  /** Present iff kind === "coaching". Replaces the pre-0003 `suggestion` field. */
  lesson?: Lesson;
  /** Match-clock seconds the insight refers to (for a replay UI later). */
  timestamps: number[];
  /**
   * Where each rendered string came from (SPEC-0031) — persistence
   * plumbing for render-at-display. Internal: `stripRenderRefs` removes it
   * before a report is served or judged, so the outward shape is unchanged.
   */
  refs?: InsightRenderRefs;
}

/**
 * Machine-checkable next-game goal (consumed by SPEC-0006 progress tracking).
 * The target always comes from real numbers — a benchmark, a role threshold,
 * or the player's own achieved standard. Never invented.
 *
 * This is the part progress tracking needs and the ONLY part it may assume: a
 * goal can be checked against a match without knowing where it came from.
 */
export interface MeasurableGoal {
  /** Human phrasing, e.g. "Finish with at most 5 deaths next game." */
  text: string;
  /** e.g. "deaths", "csAtTen", "killParticipation" — vocabulary in report-schema.md. */
  metricId: string;
  comparator: "<=" | ">=";
  target: number;
}

/**
 * A goal the ANALYZER derived from a finding in this match.
 */
export interface GameFocus extends MeasurableGoal {
  /** The insight this focus came from — must exist in Report.insights (rule 6). */
  insightId: string;
  /** Render ref for `text` (SPEC-0031) — internal, stripped before serving. */
  textRef?: RenderRef;
}

/**
 * A goal the PLAYER chose from the catalog (SPEC-0017).
 *
 * It cites no insight and never can — there is no finding behind it, only the
 * player's own history. Keeping the two apart in the type is what stops a
 * chosen goal from reaching a place that promises evidence: `ChosenFocus` is
 * not assignable to `GameFocus`, so it cannot become `Report.focus`.
 */
export interface ChosenFocus extends MeasurableGoal {
  /** ISO timestamp; only games after it can be judged against this goal. */
  chosenAt: string;
  /**
   * The window the target was read off. Printed with the goal, never hidden —
   * a target without its sample size is a number the player cannot check.
   */
  basis: {
    /** Games in the window that carried the metric. */
    games: number;
    /** Share of those games the player already met the target in, 0..1. */
    achievedShare: number;
  };
}

/** Who phrased the narrative. The findings are identical either way (ADR-0004). */
export type NarrativeSource = "llm" | "template";

/**
 * One of the player's death episodes, display-shaped (SPEC-0070 / ADR-0020):
 * the compact digest of the SPEC-0068 factors a reader can check against
 * their own memory of the moment, plus which knowledge-base rules fired on
 * it. Every field mirrors an episode factor and is absent exactly when the
 * factor was — absence stays a claim all the way to the screen.
 */
export interface ReportEpisode {
  /** Match clock; negative = before the horn. */
  clockSeconds: number;
  preHorn: boolean;
  killer?: { kind: string; heroId?: number };
  enemiesSameRegion?: number;
  alliesSameRegion?: number;
  unionDisabledSeconds?: number;
  visibleToEnemy?: boolean;
  goldLost?: number;
  downtimeSeconds?: number;
  unfarmedGoldEstimate?: number;
  /** Shipped rules that fired on this episode — ids resolve via `{rule}` refs. */
  firedRuleIds: string[];
  partial: boolean;
}

/**
 * The post-match coach report. 4–7 insights, strengths first WHEN any earned
 * their place (the fallback strength died with SPEC-0070 — «похвала має
 * заробити місце», ADR-0020 §7 — so a report may honestly carry none), at
 * most one focus.
 */
export interface Report {
  matchId: number;
  role: Role;
  /**
   * Absent for an uncalibrated player (SPEC-0054) — the report then carries
   * every non-comparison finding and states the rank state instead of a
   * bracket. Never filled from a neighbouring bracket.
   */
  bracket?: Bracket;
  /**
   * Language every rendered string in this report was generated in
   * (SPEC-0007). OPTIONAL — reports persisted before the language switch
   * lack it and are treated as "en" everywhere (`?? "en"`); the append-only
   * reports table is never backfilled. A stored report keeps its language;
   * `regenerate` produces a new row in the requested locale.
   */
  locale?: Locale;
  /** 3–5 sentences, leads with a strength. LLM-phrased when the groundedness gate passes, deterministic template otherwise. */
  narrative: string;
  narrativeSource: NarrativeSource;
  /** Ordered: strengths first, then major → minor. */
  insights: CoachInsight[];
  /**
   * At most ONE measurable goal, derived major → minor → strength (the
   * honest-focus ladder). Absent when no insight yields a measurable target
   * — silence beats a fake goal (founder decision 2026-07-12, SPEC-0003).
   */
  focus?: GameFocus;
  /**
   * Follow-through on the focus the player's PREVIOUS report set (SPEC-0006),
   * so the loop is visible where the user already is. Cross-match status, not
   * new advice — deliberately outside `insights`, which are statements about
   * THIS match. Absent when no earlier report carried a focus.
   */
  focusProgress?: FocusProgress;
  /**
   * The player's own account of the match, VERBATIM (SPEC-0018) — a
   * hypothesis the report answers with numbers, never a finding: the
   * analyzer and the narrator never see it, and its numbers are never
   * whitelisted by the groundedness gate. Persisted with the report row so
   * a re-view replays the context it was generated in (SPEC-0006), and so
   * GDPR export/erasure inherit it with the row.
   */
  playerStory?: string;
  /**
   * The story's claims placed next to numbers this report already computed
   * (SPEC-0032). Structured rather than prose: `renderStoryEngagement` builds
   * the sentences at display from the `story` catalog, so a locale switch
   * re-renders instead of replaying stored text. Absent when there is no story, or when the story
   * carries no unambiguous marker — which is today's behaviour exactly, and
   * costs nothing.
   */
  storyEngagement?: StoryEngagement;
  /**
   * Up to 4 of the player's death episodes (SPEC-0070), selected
   * rule-fired-first then by price. Present only when episodes were
   * computable for this match (positions + a death anchor); an EMPTY array
   * is the real answer «computable, and the player did not die».
   */
  episodes?: ReportEpisode[];
  /**
   * Facts the analyzer measured, independent of which insights survived the
   * display cap (SPEC-0032).
   *
   * `insights` is a DISPLAY list — trimmed to seven, minors cut first — so a
   * consumer that needs «what was measured» must not read it from there. That
   * mistake is on record: the story block once told a player «rotation deaths:
   * none» about a match where the detector had found some and lost its slot.
   *
   * Absent per field means NOT measured (no tier-3 data for it), which is a
   * different fact from a measured zero and stays different here.
   */
  measuredFacts?: MeasuredFacts;
}

/**
 * The player's creep score at the laning benchmark minute, with whichever
 * references exist for it (SPEC-0032 wave E2).
 *
 * A group rather than three flat fields because the references are only
 * meaningful beside `mine` — a bracket average with no player number to compare
 * it to is not a fact about this match.
 *
 * Carries NO role judgment: whether a creep score is a verdict on a lane is a
 * product rule, and it lives in the consumer (`isCoreRole`) so that «support»
 * and «core whose opponent was ambiguous» stay distinguishable here.
 */
export interface MeasuredLaneCs {
  /** The player's own last hits at the benchmark minute. */
  mine: number;
  /**
   * The lane opponent's, when the analyzer resolved the pairing — the same
   * game, the same patch, the strongest reference we have (ADR-0014).
   */
  opponent?: { lastHits: number; heroId: number };
  /**
   * The bracket's average at the same minute, unrounded. Passed through
   * `compareToBenchmark`, so a degenerate bucket is absent rather than zero.
   */
  bracket?: number;
}

/**
 * Solo-lane pressure the viewer applied (SPEC-0030), aggregated (wave E3).
 *
 * A group, because a count with no attention behind it does not distinguish a
 * walk-through from two minutes of real pressure. `runCount: 0` is a MEASURED
 * zero — the finder ran and nothing qualified; the whole field absent means
 * there was no playback to run it on.
 */
export interface MeasuredSpacePressure {
  runCount: number;
  /** Total living-enemy seconds drawn into those lanes across all runs. */
  enemySeconds: number;
}

/** @see Report.measuredFacts */
export interface MeasuredFacts {
  rotationDeaths?: number;
  spacePressure?: MeasuredSpacePressure;
  /**
   * The shape of the game's net worth from the viewer's side (wave E3).
   * Absent on the ~39% of matches STRATZ did not parse itself.
   */
  networthSwing?: NetworthSwing;
  /**
   * Deaths inside the laning phase. Read from `deathTimes` exactly as the
   * `laning.deaths` detector reads them, so the block can never state a count
   * the detector was not looking at.
   */
  laningDeaths?: number;
  laneCs?: MeasuredLaneCs;
}
