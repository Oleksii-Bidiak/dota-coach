import type { Locale } from "../i18n/locale";
import type { Role } from "./player";
import type { MeasurableGoal } from "./report";

/**
 * Progress tracking (SPEC-0006): did the focus we gave the player actually
 * change the next games, and how do their tracked metrics move over time.
 * Both are cross-match statistics — correlates, never causes (see
 * .claude/rules/analysis-quality.md).
 */

/** Games needed after a focus report before any verdict is honest. */
export const FOCUS_MIN_GAMES = 5;

/** Share of games that must satisfy the focus for a "holding" verdict. */
export const FOCUS_HOLD_RATE = 0.6;

/**
 * Stat deltas compare the last N ranked games against the N before them.
 *
 * 15, not 10, since 2026-07-29: this IS a cross-match comparison, so the ≥15
 * window in `.claude/rules/analysis-quality.md` applies to it — unlike
 * {@link DEATH_PATTERN_MIN_GAMES}, which compares nothing and carries a written
 * carve-out. Two full windows need 30 games, inside the 40 the progress view
 * already pages, so the stricter bar costs zero vendor calls; it buys accuracy
 * with silence on accounts between 20 and 29 stored games.
 */
export const DELTA_WINDOW = 15;

/**
 * Metrics the delta block tracks (v1). Each one is derivable from stored
 * match data — a metric with no derivation is omitted, never fabricated.
 */
export const TRACKED_DELTA_METRICS = [
  "deaths",
  "csAtTen",
  "killParticipation",
] as const;

export type TrackedDeltaMetricId = (typeof TRACKED_DELTA_METRICS)[number];

/**
 * Games needed before cross-match death patterns say anything (SPEC-0005 §4).
 * Lower than the ≥15 window `.claude/rules/analysis-quality.md` mandates for
 * period COMPARISONS, and deliberately so: §4 compares nothing between
 * windows — it counts one pattern over one window and prints the denominator
 * next to every claim, so a thin sample is visible rather than hidden.
 */
export const DEATH_PATTERN_MIN_GAMES = 10;

/**
 * One cross-match share, always carried with the denominator it was measured
 * against — different patterns honestly have different denominators.
 */
export interface DeathPatternShare {
  count: number;
  total: number;
  /** Games the share was measured over. */
  games: number;
  /** Rendered line: correlate phrasing with sample sizes, never a cause. */
  text: string;
}

/**
 * Cross-match death patterns (SPEC-0005 §4): what repeats across recent
 * games. Every field is a correlate — a pattern the player can check against
 * their own memory, never a claimed cause of anything.
 */
export interface DeathPatterns {
  /** Stored games the window covered. */
  gamesConsidered: number;
  /** Of those, games whose payload actually identified killers. */
  gamesWithKillerData: number;
  /** Share of pre-15:00 deaths the §1 rule flagged as rotations. */
  rotationShare?: DeathPatternShare;
  /** The position that killed the player most often, with its share. */
  modalKillerRole?: DeathPatternShare & { role: Role };
  /** Games whose FIRST identified death was a rotation. */
  firstDeathRotationShare?: DeathPatternShare;
}

/** How the focus we set is being followed through in the games since. */
export interface FocusProgress {
  focus: MeasurableGoal;
  /**
   * Language of the follow-through texts — matches the locale of the REPORT
   * that set the quoted focus (SPEC-0007), so the sentence never wraps a
   * Ukrainian quote in English prose or vice versa. Absent = "en"
   * (pre-SPEC-0007 rows).
   */
  locale?: Locale;
  /** Games after the focus report that carried the focus metric. */
  gamesConsidered: number;
  /** Of those, the games where `comparator` vs `target` held. */
  gamesHit: number;
  /** Median of the focus metric in those games, e.g. 4.2 deaths. Absent when none carried it. */
  medianValue?: number;
  verdict: "holding" | "not-holding" | "insufficient-data";
  /** Present when games were skipped or the metric isn't derivable at all. */
  dataCoverage?: string;
}

/**
 * One tracked metric's movement between the two windows. Direction only —
 * `delta` is `recentMedian - priorMedian`, and nothing here claims a cause.
 */
export interface StatDelta {
  metricId: TrackedDeltaMetricId;
  recentMedian: number;
  priorMedian: number;
  delta: number;
  /** Games in the recent window that carried the metric. */
  sampleRecent: number;
  /** Games in the prior window that carried the metric. */
  samplePrior: number;
}

/** The progress view (SPEC-0006): focus follow-through + stat deltas. */
export interface ProgressReport {
  steamAccountId: number;
  /** Stored ranked games the computation ran over. */
  historyGames: number;
  /** `no-focus` = no persisted report carries a structured focus yet. */
  focusState: "no-focus" | "tracking";
  /** Present iff `focusState` is "tracking". */
  focusProgress?: FocusProgress;
  /** Empty when the history is too short for both windows — never padded. */
  statDeltas: StatDelta[];
  /**
   * Cross-match death patterns (SPEC-0005 §4). Absent below
   * `DEATH_PATTERN_MIN_GAMES` stored games or when no cached payload carried
   * killer identity — silence over a pattern nobody can verify.
   */
  deathPatterns?: DeathPatterns;
  /** Present when data was thin or a metric had to be dropped. */
  dataCoverage?: string;
}
