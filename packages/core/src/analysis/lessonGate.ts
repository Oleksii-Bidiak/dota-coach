import { LESSON_SOURCES, type Report } from "../domain/report";
import { buildNarrative } from "./analyze";

/**
 * Advice/imperative phrases an observation must never contain (SPEC-0003
 * rule 3, «урок або мовчання»). uk + en, case-insensitive — keep entries
 * conservative to avoid false positives. One home here in core: the runtime
 * validator needs it and core cannot import from eval.
 */
export const OBSERVATION_ADVICE_BLACKLIST: readonly string[] = [
  "помирай",
  "менше вмирай",
  "вмирай менше", // the other word order
  "фарми краще",
  "фарми більше",
  "варди більше",
  "став варди",
  "грай обережніше",
  "спробуй", // an observation has no business saying "try X" in any form
  "play safer",
  "farm more",
  "die less",
  "try to",
];

/**
 * Trigger phrases that satisfy rule 2 when a lesson.action carries no digit
 * or mm:ss timestamp. Deliberately EMPTY until SPEC-0005 registers real
 * triggers — an empty registry means every action must carry a number.
 */
export const LESSON_ACTION_TRIGGERS: readonly string[] = [];

/** One broken SPEC-0003 rule, tied to the insight (or focus) that broke it. */
export interface LessonGateViolation {
  /** SPEC-0003 rule number: 1 coaching⇔lesson · 2 action substance · 3 observation advice · 6 focus integrity. */
  rule: 1 | 2 | 3 | 6;
  /** Absent for focus-level (rule 6) violations. */
  insightId?: string;
  detail: string;
}

export interface LessonGateResult {
  passed: boolean;
  violations: LessonGateViolation[];
}

/** Digits cover plain numbers, decimals, and mm:ss timestamps alike. */
const HAS_NUMBER = /\d/;

const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Case-insensitive phrase match that refuses a letter immediately BEFORE the
 * phrase, so "try to" never fires inside "sentry to"/"industry to" (core
 * Dota vocabulary). The tail stays open on purpose: "помирайте"/"try
 * tomorrow" are still the advice their stem is. Shared with the
 * groundedness gate's advice-sentence scan.
 */
export const findAdvicePhrase = (
  text: string,
  phrases: readonly string[],
): string | undefined => {
  const lower = text.toLowerCase();
  return phrases.find((phrase) =>
    new RegExp(`(?<!\\p{L})${escapeRegExp(phrase)}`, "u").test(lower),
  );
};

/**
 * The machine-checkable core of SPEC-0003: every insight is either a
 * coaching insight (complete lesson) or an observation (facts, zero advice),
 * and the focus — when present — points at a real insight with a measurable
 * target. Rules 4/5/7 are conventions the analyzer upholds by construction;
 * this validator enforces what a payload can violate.
 */
export function validateReportLessonGate(report: Report): LessonGateResult {
  const violations: LessonGateViolation[] = [];

  for (const insight of report.insights) {
    if (insight.kind === "coaching") {
      const lesson = insight.lesson;
      if (lesson === undefined) {
        violations.push({
          rule: 1,
          insightId: insight.id,
          detail: `Coaching insight "${insight.id}" has no lesson`,
        });
        continue;
      }
      if (lesson.why.trim() === "" || lesson.action.trim() === "") {
        violations.push({
          rule: 1,
          insightId: insight.id,
          detail: `Coaching insight "${insight.id}" has an empty lesson.why or lesson.action`,
        });
      }
      // TS guarantees this for in-process construction; deserialized payloads
      // (persisted reports, hand-edited fixtures) can carry any string.
      if (!LESSON_SOURCES.includes(lesson.source)) {
        violations.push({
          rule: 1,
          insightId: insight.id,
          detail: `Coaching insight "${insight.id}" has an invalid lesson.source "${String(lesson.source)}"`,
        });
      }
      if (
        !HAS_NUMBER.test(lesson.action) &&
        findAdvicePhrase(lesson.action, LESSON_ACTION_TRIGGERS) === undefined
      ) {
        violations.push({
          rule: 2,
          insightId: insight.id,
          detail: `lesson.action of "${insight.id}" carries no number, timestamp, or registered trigger`,
        });
      }
    } else {
      if (insight.lesson !== undefined) {
        violations.push({
          rule: 1,
          insightId: insight.id,
          detail: `Observation "${insight.id}" carries a lesson — it must be kind "coaching" or lose the lesson`,
        });
      }
      const hit = findAdvicePhrase(
        `${insight.title} ${insight.evidence}`,
        OBSERVATION_ADVICE_BLACKLIST,
      );
      if (hit !== undefined) {
        violations.push({
          rule: 3,
          insightId: insight.id,
          detail: `Observation "${insight.id}" contains advice phrase "${hit}"`,
        });
      }
    }
  }

  const focus = report.focus;
  if (focus !== undefined) {
    if (!report.insights.some((i) => i.id === focus.insightId)) {
      violations.push({
        rule: 6,
        detail: `Focus references insight "${focus.insightId}" which is not in the report`,
      });
    }
    if (focus.text.trim() === "" || !Number.isFinite(focus.target)) {
      violations.push({
        rule: 6,
        detail: "Focus is not measurable: empty text or non-finite target",
      });
    }
  }

  return { passed: violations.length === 0, violations };
}

/**
 * Production degradation (founder decision 2026-07-12): a report never fails
 * and bad advice never ships. Insight-level violations downgrade the insight
 * to a fact-only observation (rule 1/2 → strip the lesson; a rule-3
 * observation whose own text is advice cannot be repaired mechanically and
 * is dropped — «мовчання»). A broken focus is dropped, and the narrative is
 * rebuilt from the sanitized insights — the analyzer baked the template
 * prose BEFORE this ran, so without the rebuild the stripped lesson text
 * would still ship in `report.narrative`. The returned violations let the
 * caller warn loudly — a non-empty list is a code bug. Dropping insights can
 * leave the report below the SPEC-0001 floor; that is the accepted price of
 * never shipping the violating text.
 */
export function sanitizeReportLessons(report: Report): {
  report: Report;
  violations: LessonGateViolation[];
} {
  const first = validateReportLessonGate(report);
  if (first.passed) return { report, violations: [] };

  const badLesson = new Set(
    first.violations
      .filter(
        (v) => (v.rule === 1 || v.rule === 2) && v.insightId !== undefined,
      )
      .map((v) => v.insightId),
  );
  const insights = report.insights
    .map((insight) =>
      badLesson.has(insight.id)
        ? { ...insight, kind: "observation" as const, lesson: undefined }
        : insight,
    )
    .filter(
      (insight) =>
        findAdvicePhrase(
          `${insight.title} ${insight.evidence}`,
          OBSERVATION_ADVICE_BLACKLIST,
        ) === undefined || insight.kind === "coaching",
    );

  const focusBroken =
    report.focus !== undefined &&
    (first.violations.some((v) => v.rule === 6) ||
      !insights.some((i) => i.id === report.focus?.insightId));
  const focus = focusBroken ? undefined : report.focus;

  const sanitized: Report = {
    ...report,
    insights,
    focus,
    // The report's own locale drives the rebuild — pre-SPEC-0007 rows have
    // none and are English by definition.
    narrative: buildNarrative(insights, focus, report.locale ?? "en"),
    narrativeSource: "template",
  };
  return { report: sanitized, violations: first.violations };
}
