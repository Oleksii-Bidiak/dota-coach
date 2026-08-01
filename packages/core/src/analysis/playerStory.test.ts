import { describe, expect, it } from "vitest";

import type { Report } from "../domain/report";
import { analyzeMessages } from "../i18n/analyze";
import { attachPlayerStory } from "./playerStory";

const report = (overrides: Partial<Report> = {}): Report => ({
  matchId: 1,
  role: "pos3",
  bracket: "legend",
  locale: "uk",
  narrative: "Ти закрив гру — перемога за 38:16.",
  narrativeSource: "template",
  insights: [],
  ...overrides,
});

describe("attachPlayerStory (SPEC-0018)", () => {
  it("prepends the locale acknowledgment and echoes the story verbatim", () => {
    const attached = attachPlayerStory(report(), "Певно, слабший суперник.");
    expect(attached.playerStory).toBe("Певно, слабший суперник.");
    expect(attached.narrative).toBe(
      `${analyzeMessages.uk.storyAcknowledgment("Певно, слабший суперник.")} Ти закрив гру — перемога за 38:16.`,
    );
  });

  it("uses the en catalog for en reports and trims the story", () => {
    const attached = attachPlayerStory(
      report({ locale: "en", narrative: "You closed it out." }),
      "  weaker opponents, probably  ",
    );
    expect(attached.playerStory).toBe("weaker opponents, probably");
    expect(attached.narrative.startsWith("Your read on this game:")).toBe(true);
  });

  it("returns the report untouched for an absent or blank story", () => {
    const base = report();
    expect(attachPlayerStory(base, undefined)).toBe(base);
    expect(attachPlayerStory(base, "   ")).toBe(base);
  });
});
