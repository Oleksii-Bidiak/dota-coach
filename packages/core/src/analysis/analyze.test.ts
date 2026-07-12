import { describe, expect, it } from "vitest";

import { AnalysisError, analyzeMatch } from "./analyze";
import { validateReportLessonGate } from "./lessonGate";
import {
  makeBenchmark,
  makeMatch,
  makePlayer,
  TARGET_STEAM_ID,
} from "./fixtures";

function analyzeFixture() {
  return analyzeMatch({
    match: makeMatch(),
    steamAccountId: TARGET_STEAM_ID,
    bracket: "legend",
    role: "pos1",
    benchmark: makeBenchmark(),
  });
}

describe("analyzeMatch — report invariants (spec 0001)", () => {
  it("produces 4–7 insights with at least one strength", () => {
    const report = analyzeFixture();
    expect(report.insights.length).toBeGreaterThanOrEqual(4);
    expect(report.insights.length).toBeLessThanOrEqual(7);
    expect(
      report.insights.filter((i) => i.severity === "strength").length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("orders insights strengths → major → minor", () => {
    const order = { strength: 0, major: 1, minor: 2 } as const;
    const ranks = analyzeFixture().insights.map((i) => order[i.severity]);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
  });

  it("has one machine-checkable focus, taken from the worst gap (SPEC-0003 rule 6)", () => {
    const report = analyzeFixture();
    // The top-ranked major is mid.gpm (412 vs 520 = the largest metric gap);
    // the focus must come from THAT insight, not from detector declaration
    // order — the narrative's "biggest observation" and the focus agree.
    expect(report.focus).toEqual({
      text: "Finish at or above 520 GPM next game.",
      metricId: "gpm",
      comparator: ">=",
      target: 520,
      insightId: "mid.gpm",
    });
    expect(report.insights.find((i) => i.severity === "major")?.id).toBe(
      report.focus?.insightId,
    );
    // rule 6: the focus source insight is IN the report
    expect(report.insights.map((i) => i.id)).toContain(report.focus?.insightId);
  });

  it("emits only observations until teaching sources exist (SPEC-0003 migration)", () => {
    const report = analyzeFixture();
    expect(report.insights.every((i) => i.kind === "observation")).toBe(true);
    expect(report.insights.every((i) => i.lesson === undefined)).toBe(true);
    expect(validateReportLessonGate(report).passed).toBe(true);
  });

  it("grounds every insight in non-empty match evidence", () => {
    for (const insight of analyzeFixture().insights) {
      expect(insight.evidence.length).toBeGreaterThan(0);
      // evidence carries a real number from the match (digit or clock stamp)
      expect(insight.evidence).toMatch(/\d/);
    }
  });

  it("carries the bracket and role the benchmarks were computed for", () => {
    const report = analyzeFixture();
    expect(report.bracket).toBe("legend");
    expect(report.role).toBe("pos1");
  });

  it("builds a 3–5 sentence narrative that leads with the strength", () => {
    const report = analyzeFixture();
    const strength = report.insights.find((i) => i.severity === "strength");
    expect(strength).toBeDefined();
    expect(report.narrative.startsWith(strength!.title)).toBe(true);
    expect(report.focus).toBeDefined();
    expect(report.narrative).toContain(report.focus!.text);
  });

  it("never frames advice as live, in-match guidance (fair play)", () => {
    const report = analyzeFixture();
    const allText = [
      report.narrative,
      report.focus?.text ?? "",
      ...report.insights.flatMap((i) => [
        i.title,
        i.evidence,
        i.lesson?.why ?? "",
        i.lesson?.action ?? "",
      ]),
    ].join(" ");
    expect(allText).not.toMatch(/\blive\b|overlay|during (this|the) match/i);
  });
});

describe("analyzeMatch — insight floor (review regression)", () => {
  it("relaxes the strength cap so a clean game still gets 4+ real insights", () => {
    // Everything went well: deathless laning, high cs@10, GPM/deaths/KP/IMP
    // all on the strong side — six strength findings, zero problems.
    const cleanPlayer = makePlayer({
      kills: 14,
      deaths: 4,
      goldPerMinute: 600,
      experiencePerMinute: 600,
      imp: 24,
      lastHitsAtTen: 60,
      deathTimes: [1200, 1800],
    });
    const report = analyzeMatch({
      match: makeMatch(cleanPlayer),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.insights.length).toBeGreaterThanOrEqual(4);
    expect(report.insights.length).toBeLessThanOrEqual(7);
    expect(report.insights.every((i) => i.severity === "strength")).toBe(true);
    // Honest-focus ladder step 2: hold-the-standard goal from a strength's
    // real numbers — and it must reference a SURVIVING insight (rule 6).
    expect(report.focus).toBeDefined();
    expect(report.focus?.comparator).toBe("<=");
    expect(report.focus?.target).toBe(0);
    expect(report.insights.map((i) => i.id)).toContain(report.focus?.insightId);
  });
});

describe("analyzeMatch — degraded data (spec 0001 edge cases)", () => {
  const strippedPlayer = makePlayer({
    deathTimes: undefined,
    lastHitsAtTen: undefined,
    imp: undefined,
  });

  it("omits benchmark comparisons instead of fabricating them", () => {
    const report = analyzeMatch({
      match: makeMatch(strippedPlayer),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
    });
    for (const insight of report.insights) {
      expect(insight.metric).toBeUndefined();
    }
  });

  it("says which signals were unavailable rather than faking insights", () => {
    const report = analyzeMatch({
      match: makeMatch(strippedPlayer),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
    });
    const note = report.insights.find((i) => i.id === "macro.data-coverage");
    expect(note?.evidence).toContain("death timings");
    expect(note?.evidence).toContain("bracket benchmarks");
    // Honest-focus ladder step 3: no measurable target anywhere ⇒ NO focus.
    // Silence beats a fake goal (SPEC-0003, founder decision 2026-07-12).
    expect(report.focus).toBeUndefined();
    // A thin-data match stays honestly short (fallback strength + the note):
    // the 4–7 floor is never met by padding with invented insights.
    expect(report.insights.map((i) => i.id)).toEqual([
      "macro.persistence",
      "macro.data-coverage",
    ]);
  });
});

describe("analyzeMatch — typed failures", () => {
  it("rejects a player who is not in the match", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: 999999,
        bracket: "legend",
        role: "pos1",
      }),
    ).toThrowError(AnalysisError);
  });

  it("rejects a benchmark from another bracket — compare like with like (ADR-0005)", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark({ bracket: "archon" }),
      }),
    ).toThrowError(/compare like with like/);
  });

  it("rejects a benchmark for a different hero", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark({ heroId: 42 }),
      }),
    ).toThrowError(AnalysisError);
  });
});
