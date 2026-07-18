import { describe, expect, it } from "vitest";

import type {
  CoachInsight,
  Lesson,
  LessonSource,
  Report,
} from "../domain/report";
import { sanitizeReportLessons, validateReportLessonGate } from "./lessonGate";

const completeLesson: Lesson = {
  why: "All 3 laning deaths came from the enemy mid rotating after 4:00.",
  action: "Place an observer on the river flank before 2:00 against a roamer.",
  source: "explicit-rule",
};

const observation = (overrides: Partial<CoachInsight> = {}): CoachInsight => ({
  id: "macro.deaths",
  phase: "macro",
  severity: "major",
  kind: "observation",
  title: "Deaths fed the enemy's tempo",
  evidence: "9 deaths vs ~5 average for crusader on this hero.",
  timestamps: [250, 380, 545],
  ...overrides,
});

// A fixture "detector output" with a complete lesson — the acceptance
// criterion's coaching case. Removing `source` from the lesson object is a
// TS compile error (Lesson.source is required), which is the typecheck half
// of that criterion; the runtime half is covered below.
const coaching = (overrides: Partial<CoachInsight> = {}): CoachInsight => ({
  ...observation({ id: "laning.deaths", phase: "laning" }),
  kind: "coaching",
  lesson: completeLesson,
  ...overrides,
});

const report = (overrides: Partial<Report> = {}): Report => ({
  matchId: 8879735392,
  role: "pos3",
  bracket: "crusader",
  narrative: "Template narrative long enough to be a real one for the gate.",
  narrativeSource: "template",
  insights: [observation()],
  focus: {
    text: "Finish with at most 5 deaths next game.",
    metricId: "deaths",
    comparator: "<=",
    target: 5,
    insightId: "macro.deaths",
  },
  ...overrides,
});

describe("validateReportLessonGate (SPEC-0003 rules 1-3, 6)", () => {
  it("passes a valid report: observations + a complete coaching insight + resolvable focus", () => {
    const result = validateReportLessonGate(
      report({ insights: [observation(), coaching()] }),
    );
    expect(result.violations).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it("rejects a coaching insight without a lesson (rule 1)", () => {
    const result = validateReportLessonGate(
      report({ insights: [observation(), coaching({ lesson: undefined })] }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 1, insightId: "laning.deaths" }),
    );
  });

  it("rejects a lesson with empty why or action (rule 1)", () => {
    const result = validateReportLessonGate(
      report({
        insights: [
          coaching({ lesson: { ...completeLesson, why: "  " } }),
          observation(),
        ],
      }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 1 }),
    );
  });

  it("rejects an action without a digit, timestamp, or registered trigger (rule 2)", () => {
    const result = validateReportLessonGate(
      report({
        insights: [
          coaching({
            lesson: {
              ...completeLesson,
              action: "Play more carefully around the enemy mid.",
            },
          }),
        ],
      }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 2, insightId: "laning.deaths" }),
    );
  });

  it("rejects an observation whose text matches the advice blacklist (rule 3)", () => {
    const result = validateReportLessonGate(
      report({
        insights: [observation({ title: "You die too much — just die less" })],
        focus: undefined,
      }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 3, insightId: "macro.deaths" }),
    );
  });

  it("does not flag Dota vocabulary that merely contains a blacklist entry", () => {
    // "sentry to" contains "try to" — a letter right before the phrase means
    // it is a different word, not advice.
    const result = validateReportLessonGate(
      report({
        insights: [
          observation({
            evidence: "Moved a sentry to the rune spot at 12:30.",
          }),
        ],
      }),
    );
    expect(result.violations).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it("rejects a lesson whose source is not a known LessonSource (rule 1)", () => {
    // Deserialized payloads (persisted reports, hand-edited fixtures) can
    // carry any string where the compiler saw a LessonSource.
    const result = validateReportLessonGate(
      report({
        insights: [
          coaching({
            lesson: { ...completeLesson, source: "" as LessonSource },
          }),
        ],
        focus: undefined,
      }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 1, insightId: "laning.deaths" }),
    );
  });

  it("rejects an observation that smuggles a lesson (rule 1 is an iff)", () => {
    const result = validateReportLessonGate(
      report({ insights: [observation({ lesson: completeLesson })] }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 1, insightId: "macro.deaths" }),
    );
  });

  it("rejects a focus pointing at a missing insight (rule 6)", () => {
    const result = validateReportLessonGate(
      report({
        focus: {
          text: "Finish with at most 5 deaths next game.",
          metricId: "deaths",
          comparator: "<=",
          target: 5,
          insightId: "mid.gpm",
        },
      }),
    );
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ rule: 6 }),
    );
  });

  it("accepts an absent focus — silence beats an unmeasurable goal", () => {
    const result = validateReportLessonGate(report({ focus: undefined }));
    expect(result.passed).toBe(true);
  });

  it("accepts a strength observation and a strength coaching insight alike (rule 5)", () => {
    const result = validateReportLessonGate(
      report({
        insights: [
          observation({ id: "laning.last-hits", severity: "strength" }),
          coaching({ id: "macro.vision", severity: "strength" }),
          observation(),
        ],
      }),
    );
    expect(result.violations).toEqual([]);
  });
});

describe("sanitizeReportLessons (production degradation, founder decision 2026-07-12)", () => {
  it("returns the report untouched when the gate passes", () => {
    const input = report({ insights: [observation(), coaching()] });
    const { report: sanitized, violations } = sanitizeReportLessons(input);
    expect(violations).toEqual([]);
    expect(sanitized).toBe(input);
  });

  it("downgrades a coaching insight with a broken lesson to a fact-only observation", () => {
    const input = report({
      insights: [
        observation(),
        coaching({
          id: "laning.deaths",
          lesson: { ...completeLesson, action: "Play more carefully." },
        }),
      ],
    });
    const { report: sanitized, violations } = sanitizeReportLessons(input);
    expect(violations.length).toBeGreaterThan(0);
    const downgraded = sanitized.insights.find((i) => i.id === "laning.deaths");
    expect(downgraded?.kind).toBe("observation");
    expect(downgraded?.lesson).toBeUndefined();
    expect(validateReportLessonGate(sanitized).passed).toBe(true);
  });

  it("drops an observation whose own text is advice — мовчання over rewriting", () => {
    const input = report({
      insights: [
        observation(),
        observation({ id: "macro.vision", title: "Ward more: варди більше" }),
      ],
    });
    const { report: sanitized } = sanitizeReportLessons(input);
    expect(sanitized.insights.map((i) => i.id)).toEqual(["macro.deaths"]);
    expect(validateReportLessonGate(sanitized).passed).toBe(true);
  });

  it("drops a focus whose insight vanished during sanitation", () => {
    const input = report({
      insights: [
        observation({ id: "macro.deaths", title: "Just die less already" }),
        observation({ id: "laning.last-hits", severity: "strength" }),
      ],
    });
    const { report: sanitized } = sanitizeReportLessons(input);
    expect(sanitized.insights.map((i) => i.id)).toEqual(["laning.last-hits"]);
    expect(sanitized.focus).toBeUndefined();
    expect(validateReportLessonGate(sanitized).passed).toBe(true);
  });

  it("rebuilds the narrative — stripped lesson text never ships in the prose", () => {
    // The analyzer bakes the template narrative BEFORE sanitation runs, so a
    // violating lesson's why/action sits in report.narrative verbatim.
    const brokenLesson: Lesson = {
      ...completeLesson,
      action: "Play around the enemy roamer's timing.", // no digit → rule 2
    };
    const input = report({
      insights: [
        observation({ id: "laning.last-hits", severity: "strength" }),
        coaching({ id: "macro.deaths", lesson: brokenLesson }),
      ],
      narrative:
        "Strong lane economy — 58 last hits. The biggest observation: deaths fed the enemy's tempo. " +
        `${brokenLesson.why} ${brokenLesson.action} Next game: Finish with at most 5 deaths next game.`,
    });
    const { report: sanitized, violations } = sanitizeReportLessons(input);
    expect(violations.length).toBeGreaterThan(0);
    expect(sanitized.narrative).not.toContain(brokenLesson.action);
    expect(sanitized.narrative).not.toContain(brokenLesson.why);
    expect(sanitized.narrativeSource).toBe("template");
  });

  it("rebuilds the narrative without the sentence of a dropped focus", () => {
    const input = report({
      insights: [
        observation({ id: "macro.deaths", title: "Just die less already" }),
        observation({ id: "laning.last-hits", severity: "strength" }),
      ],
      narrative:
        "Strong lane economy. The biggest observation: just die less already. " +
        "Next game: Finish with at most 5 deaths next game.",
    });
    const { report: sanitized } = sanitizeReportLessons(input);
    expect(sanitized.narrative).not.toContain("die less");
    expect(sanitized.narrative).not.toContain(
      "Finish with at most 5 deaths next game.",
    );
  });
});

describe("SPEC-0007 — locale of the sanitize rebuild", () => {
  it("rebuilds the narrative in the report's own locale", () => {
    const report: Report = {
      matchId: 1,
      role: "pos1",
      bracket: "legend",
      locale: "uk",
      narrative: "Наратив зі зламаним інсайтом, який має бути перебудований.",
      narrativeSource: "llm",
      insights: [
        {
          id: "macro.deaths",
          phase: "macro",
          severity: "major",
          kind: "coaching",
          title: "Смерті годували темп ворога",
          evidence: "10 смертей проти ~7 у середньому для legend на цьому герої.",
          // no lesson → rule 1 violation → downgraded to observation
          timestamps: [],
        },
      ],
    };
    const { report: sanitized, violations } = sanitizeReportLessons(report);
    expect(violations.length).toBeGreaterThan(0);
    expect(sanitized.narrative).toContain("Головне спостереження:");
    expect(sanitized.locale).toBe("uk");
  });

  it("treats a report without a locale as English (pre-SPEC-0007 rows)", () => {
    const report: Report = {
      matchId: 1,
      role: "pos1",
      bracket: "legend",
      narrative: "Old stored narrative that will be rebuilt by the gate.",
      narrativeSource: "llm",
      insights: [
        {
          id: "macro.deaths",
          phase: "macro",
          severity: "major",
          kind: "coaching",
          title: "Deaths fed the enemy's tempo",
          evidence: "10 deaths vs ~7 average for legend on this hero.",
          timestamps: [],
        },
      ],
    };
    const { report: sanitized } = sanitizeReportLessons(report);
    expect(sanitized.narrative).toContain("The biggest observation:");
    expect(sanitized.locale).toBeUndefined();
  });
});

describe("SPEC-0007 — Ukrainian blacklist entries (rule 3)", () => {
  const observation = (title: string, evidence: string): Report => ({
    matchId: 1,
    role: "pos1",
    bracket: "legend",
    locale: "uk",
    narrative: "Довгий наратив, щоб довжина тут нікого не хвилювала.",
    narrativeSource: "template",
    insights: [
      {
        id: "macro.deaths",
        phase: "macro",
        severity: "major",
        kind: "observation",
        title,
        evidence,
        timestamps: [],
      },
    ],
  });

  it("flags a Ukrainian observation whose text is advice", () => {
    for (const bad of [
      "Грай обережніше на лінії",
      "Спробуй інший білд",
      "Став варди на річці",
      "Вмирай менше до 10:00",
    ]) {
      const result = validateReportLessonGate(
        observation(bad, "10 смертей проти ~7 у середньому."),
      );
      expect(result.passed).toBe(false);
      expect(result.violations[0]?.rule).toBe(3);
    }
  });

  it("does not fire inside longer Ukrainian words (boundary check)", () => {
    const result = validateReportLessonGate(
      observation(
        "Смерті годували темп ворога",
        "Настав вирішальний момент на 10 хвилині — 3 смерті поспіль.",
      ),
    );
    // "став варди" must not match inside "Настав вирішальний..." — the
    // two-word phrase needs the literal word pair.
    expect(result.passed).toBe(true);
  });
});
