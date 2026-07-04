import type { Bracket, Role } from "./player";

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
 * One actionable observation about THIS match. Everything here is grounded in
 * match data: evidence cites real numbers/timestamps, `metric` cites the real
 * benchmark. Schema reference:
 * .claude/skills/coach-report/references/report-schema.md
 */
export interface CoachInsight {
  /** Stable id, e.g. "laning.last-hits" — used for progress tracking later. */
  id: string;
  phase: Phase;
  severity: InsightSeverity;
  /** One line, plain language. */
  title: string;
  /** Concrete moment/number from this match. Never generic. */
  evidence: string;
  metric?: MetricComparison;
  /** What to do differently; actionable. */
  suggestion: string;
  /** Match-clock seconds the insight refers to (for a replay UI later). */
  timestamps: number[];
}

/** The post-match coach report. 4–7 insights, ≥1 strength, exactly one focus. */
export interface Report {
  matchId: number;
  role: Role;
  bracket: Bracket;
  /** 3–5 sentences, leads with a strength. Template-built in v1a; LLM-phrased in v1b. */
  narrative: string;
  /** Ordered: strengths first, then major → minor. */
  insights: CoachInsight[];
  /** Exactly ONE measurable goal for the next game. */
  nextGameFocus: string;
}
