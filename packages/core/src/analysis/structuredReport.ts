import type { Bracket, Role } from "../domain/player";
import type { FocusProgress } from "../domain/progress";
import type {
  CoachInsight,
  GameFocus,
  InsightKind,
  InsightSeverity,
  Lesson,
  LessonSource,
  MeasuredFacts,
  MetricComparison,
  Phase,
  Report,
  ReportEpisode,
} from "../domain/report";
import type { RenderRef } from "../domain/renderRef";
import { analyzeMessages } from "../i18n/analyze";
import type { Locale } from "../i18n/locale";
import { buildNarrative } from "./analyze";
import { attachPlayerStory } from "./playerStory";
import {
  renderStoryEngagement,
  stripStoryEngagementText,
  type StoryEngagement,
} from "./storyClaims";
import { renderRef } from "./render";

/**
 * The persisted report shape (SPEC-0031 / ADR-0011 option A): numbers, ids
 * and REFS — no rendered template strings. Display renders it through the
 * CURRENT catalogs in the viewer's locale; the LLM narrative is the one
 * frozen prose (it is not a template), and the SPEC-0018 acknowledgment is
 * re-applied in the viewer's locale at render time.
 */

export interface StructuredInsight {
  id: string;
  phase: Phase;
  severity: InsightSeverity;
  kind: InsightKind;
  metric?: MetricComparison;
  timestamps: number[];
  title: RenderRef;
  evidence: RenderRef;
  lesson?: { source: LessonSource; why: RenderRef; action: RenderRef };
}

export interface StructuredReport {
  v: 2;
  matchId: number;
  role: Role;
  /** Absent for an uncalibrated player (SPEC-0054); older rows all carry one. */
  bracket?: Bracket;
  generatedLocale: Locale;
  /** Post-gate LLM prose, frozen, WITHOUT the story acknowledgment. */
  llmNarrative?: string;
  playerStory?: string;
  /** SPEC-0032, structure only — every rendered string dropped, so a locale
   * switch re-renders the block instead of replaying it. */
  storyEngagement?: StoryEngagement;
  /**
   * SPEC-0032, wave E2. Stored because it is a fact about the MATCH and part
   * of the served report: a re-view that dropped it would answer differently
   * from the first view, which is the same inconsistency SPEC-0031 removed for
   * language. Locale-neutral numbers only, so it needs no rendering.
   */
  measuredFacts?: MeasuredFacts;
  /** SPEC-0070 — plain data, no refs: digests re-render nothing. A stored
   * report without them predates the episodes block; absence stays absence. */
  episodes?: ReportEpisode[];
  insights: StructuredInsight[];
  focus?: {
    metricId: string;
    comparator: "<=" | ">=";
    target: number;
    insightId: string;
    text: RenderRef;
  };
  /** Frozen as rendered at generation (SPEC-0031 v1 scope). */
  focusProgress?: FocusProgress;
}

/**
 * Canonical (key-sorted) JSON. The SPEC-0031 byte-equality gates compare
 * CONTENT; object key order is serialization noise two construction paths
 * can never be forced to share honestly.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, inner]) => [key, sortKeys(inner)]),
    );
  }
  return value;
}

/** Discriminates a stored payload: legacy rendered Report vs structured. */
export function isStructuredReport(
  payload: Report | StructuredReport,
): payload is StructuredReport {
  return "v" in payload && payload.v === 2;
}

/**
 * Derives the persisted payload from a refs-carrying rendered report. A
 * string without a ref THROWS — a detector that forgot to emit one is a
 * build error surfaced by tests, never a half-structured row.
 */
export function structureReport(report: Report): StructuredReport {
  const generatedLocale = report.locale ?? "en";

  let llmNarrative: string | undefined;
  if (report.narrativeSource === "llm") {
    // Stored WITHOUT the acknowledgment: the ack is a template and renders
    // in the viewer's locale at display; the prose is what stays frozen.
    let narrative = report.narrative;
    if (report.playerStory !== undefined) {
      const acknowledgment = analyzeMessages[
        generatedLocale
      ].storyAcknowledgment(report.playerStory);
      if (!narrative.startsWith(acknowledgment)) {
        // attachPlayerStory always runs last, so a story-carrying report
        // whose narrative lacks the ack is a pipeline bug — storing it
        // whole would double the ack on every later render (review
        // 2026-08-02: this module throws on every other broken invariant).
        throw new Error(
          "structureReport: story-carrying narrative lacks the acknowledgment",
        );
      }
      narrative = narrative.slice(acknowledgment.length).trim();
    }
    llmNarrative = narrative;
  }

  const insights = report.insights.map((insight): StructuredInsight => {
    const refs = insight.refs;
    if (refs === undefined) {
      throw new Error(
        `structureReport: insight ${insight.id} carries no render refs`,
      );
    }
    let lesson: StructuredInsight["lesson"];
    if (insight.lesson !== undefined) {
      if (refs.lessonWhy === undefined || refs.lessonAction === undefined) {
        throw new Error(
          `structureReport: insight ${insight.id} has a lesson without refs`,
        );
      }
      lesson = {
        source: insight.lesson.source,
        why: refs.lessonWhy,
        action: refs.lessonAction,
      };
    }
    return {
      id: insight.id,
      phase: insight.phase,
      severity: insight.severity,
      kind: insight.kind,
      ...(insight.metric === undefined ? {} : { metric: insight.metric }),
      timestamps: insight.timestamps,
      title: refs.title,
      evidence: refs.evidence,
      ...(lesson === undefined ? {} : { lesson }),
    };
  });

  let focus: StructuredReport["focus"];
  if (report.focus !== undefined) {
    if (report.focus.textRef === undefined) {
      throw new Error("structureReport: focus carries no text ref");
    }
    focus = {
      metricId: report.focus.metricId,
      comparator: report.focus.comparator,
      target: report.focus.target,
      insightId: report.focus.insightId,
      text: report.focus.textRef,
    };
  }

  return {
    v: 2,
    matchId: report.matchId,
    role: report.role,
    ...(report.bracket === undefined ? {} : { bracket: report.bracket }),
    generatedLocale,
    ...(llmNarrative === undefined ? {} : { llmNarrative }),
    ...(report.playerStory === undefined
      ? {}
      : { playerStory: report.playerStory }),
    ...(report.storyEngagement === undefined
      ? {}
      : {
          storyEngagement: stripStoryEngagementText(report.storyEngagement),
        }),
    ...(report.measuredFacts === undefined
      ? {}
      : { measuredFacts: report.measuredFacts }),
    ...(report.episodes === undefined ? {} : { episodes: report.episodes }),
    insights,
    ...(focus === undefined ? {} : { focus }),
    ...(report.focusProgress === undefined
      ? {}
      : { focusProgress: report.focusProgress }),
  };
}

/**
 * Renders a structured row for display. Pure and total for well-formed
 * payloads (renderRef throws on unknown keys — a deploy bug, not a blank).
 * D2: the frozen LLM prose ships only in its generation locale; any other
 * locale gets the viewer-locale TEMPLATE narrative, honestly labeled.
 */
export function renderStructuredReport(
  structured: StructuredReport,
  locale: Locale,
): Report {
  const insights = structured.insights.map((si): CoachInsight => {
    const lesson: Lesson | undefined =
      si.lesson === undefined
        ? undefined
        : {
            why: renderRef(locale, si.lesson.why),
            action: renderRef(locale, si.lesson.action),
            source: si.lesson.source,
          };
    return {
      id: si.id,
      phase: si.phase,
      severity: si.severity,
      kind: si.kind,
      title: renderRef(locale, si.title),
      evidence: renderRef(locale, si.evidence),
      ...(si.metric === undefined ? {} : { metric: si.metric }),
      ...(lesson === undefined ? {} : { lesson }),
      timestamps: si.timestamps,
    };
  });

  const focus: GameFocus | undefined =
    structured.focus === undefined
      ? undefined
      : {
          text: renderRef(locale, structured.focus.text),
          metricId: structured.focus.metricId,
          comparator: structured.focus.comparator,
          target: structured.focus.target,
          insightId: structured.focus.insightId,
        };

  const servesLlmProse =
    structured.llmNarrative !== undefined &&
    locale === structured.generatedLocale;

  // SPEC-0032 renders here and only here, which is what lets a stored report
  // switch language without a regenerate: the row keeps tags and facts, the
  // sentences are built per request. `undefined` back means no claim in the row
  // could be phrased — the block is then omitted rather than rendered empty.
  const storyEngagement =
    structured.storyEngagement === undefined
      ? undefined
      : renderStoryEngagement(structured.storyEngagement, locale);

  const base: Report = {
    matchId: structured.matchId,
    role: structured.role,
    bracket: structured.bracket,
    locale,
    narrative: servesLlmProse
      ? structured.llmNarrative!
      : buildNarrative(insights, focus, locale),
    narrativeSource: servesLlmProse ? "llm" : "template",
    insights,
    ...(focus === undefined ? {} : { focus }),
    ...(structured.focusProgress === undefined
      ? {}
      : { focusProgress: structured.focusProgress }),
    ...(storyEngagement === undefined ? {} : { storyEngagement }),
    ...(structured.measuredFacts === undefined
      ? {}
      : { measuredFacts: structured.measuredFacts }),
    ...(structured.episodes === undefined
      ? {}
      : { episodes: structured.episodes }),
  };
  return attachPlayerStory(base, structured.playerStory);
}
