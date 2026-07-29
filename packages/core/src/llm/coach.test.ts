import { describe, expect, it } from "vitest";

import type { CoachInsight } from "../domain/report";
import { narratableInsights } from "./coach";

const insight = (overrides: Partial<CoachInsight> = {}): CoachInsight => ({
  id: "laning.last-hits",
  phase: "laning",
  severity: "strength",
  kind: "observation",
  title: "Strong lane economy",
  evidence: "58 last hits at 10:00 as pos3.",
  timestamps: [600],
  ...overrides,
});

describe("narratableInsights — the narrator never sees IMP", () => {
  it("drops the IMP headline and keeps every other finding in order", () => {
    const insights = [
      insight(),
      insight({
        id: "macro.imp",
        severity: "minor",
        title: "Impact landed below expectation",
        evidence: "IMP -30 for this match (STRATZ contribution score).",
        timestamps: [],
      }),
      insight({
        id: "macro.deaths",
        severity: "major",
        title: "Too many deaths",
      }),
    ];
    expect(narratableInsights(insights).map((i) => i.id)).toEqual([
      "laning.last-hits",
      "macro.deaths",
    ]);
  });

  it("leaves a report without an IMP finding untouched", () => {
    const insights = [insight()];
    expect(narratableInsights(insights)).toEqual(insights);
  });

  it("withholds match context too (SPEC-0019)", () => {
    // Same precedent as IMP: a model that never receives the enemy's rotations
    // cannot phrase them into a causal excuse for the player's game.
    const insights = [
      insight(),
      insight({
        id: "macro.rotations",
        phase: "macro",
        severity: "minor",
        title: "Rotations into your lane",
        evidence: "2 kills from enemy rotations landed in your lane.",
      }),
    ];
    expect(narratableInsights(insights).map((i) => i.id)).toEqual([
      "laning.last-hits",
    ]);
  });
});
