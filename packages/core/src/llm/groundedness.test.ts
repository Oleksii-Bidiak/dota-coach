import { describe, expect, it } from "vitest";

import type { CoachInsight } from "../domain/report";
import type { NarrativeRequest } from "./coach";
import { verifyNarrativeGrounded } from "./groundedness";

const insight = (overrides: Partial<CoachInsight> = {}): CoachInsight => ({
  id: "laning.last-hits",
  phase: "laning",
  severity: "strength",
  title: "Strong lane economy",
  evidence: "58 last hits at 10:00 as pos3.",
  suggestion: "Keep converting lane pressure into farm.",
  timestamps: [600],
  ...overrides,
});

const request = (
  overrides: Partial<NarrativeRequest> = {},
): NarrativeRequest => ({
  role: "pos3",
  bracket: "crusader",
  insights: [
    insight(),
    insight({
      id: "macro.deaths",
      severity: "major",
      title: "Too many deaths",
      evidence: "9 deaths against a bracket average of 5.2.",
      suggestion: "Trim the low-value deaths after the laning stage.",
      metric: { value: 9, benchmark: 5.2, unit: "deaths" },
      timestamps: [],
    }),
  ],
  nextGameFocus: "Finish with at most 5 deaths next game.",
  ...overrides,
});

describe("verifyNarrativeGrounded", () => {
  it("passes a narrative whose numbers all trace to findings", () => {
    const result = verifyNarrativeGrounded(
      "Your lane economy was excellent — 58 last hits by 10:00 set the tone. " +
        "The biggest lever is deaths: 9 against a bracket average of 5.2. " +
        "Next game, finish with at most 5 deaths.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("accepts reformatted numbers: minutes from a clock, rounded benchmark", () => {
    const result = verifyNarrativeGrounded(
      "By minute 10 you had 58 last hits, a real strength for this bracket. " +
        "You died 9 times where similar players average about 5 — that is the gap to close. " +
        "Focus on finishing with 5 deaths or fewer.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("does not whitelist digit runs of a decimal (5.2 must not ground a bare 2)", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00, but your gold lead at 2 minutes evaporated after 9 deaths versus 5.2.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({
        kind: "ungrounded-number",
        detail: expect.stringContaining('"2"'),
      }),
    ]);
  });

  it("rejects a number that appears in no finding", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 and your GPM of 612 was solid, though 9 deaths versus 5.2 hurt.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({
        kind: "ungrounded-number",
        detail: expect.stringContaining("612"),
      }),
    ]);
  });

  it("rejects banned filler phrases regardless of numbers", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 and 9 deaths versus 5.2 — you should ward more and stay confident.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({ kind: "banned-phrase" }),
    ]);
  });

  it("rejects empty or too-short narratives", () => {
    const result = verifyNarrativeGrounded("   ok.  ", request());
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({ kind: "empty" }),
    ]);
  });

  it("rejects a narrative above the length cap", () => {
    const narrative = `You had 58 last hits at 10:00. ${"Keep converting lane pressure into farm. ".repeat(30)}`;
    const result = verifyNarrativeGrounded(narrative, request());
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({ kind: "too-long" }),
    ]);
  });

  it("grounds timestamps in both raw seconds and clock form", () => {
    const result = verifyNarrativeGrounded(
      "The pattern shows up around 10:00 — 58 last hits, 9 deaths versus 5.2. Aim for 5 deaths max.",
      request(),
    );
    expect(result.grounded).toBe(true);
  });
});
