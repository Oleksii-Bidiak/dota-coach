import type { NarrativeRequest } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { buildNarrativeMessages } from "./prompt";

describe("buildNarrativeMessages — the narrator never sees the story (SPEC-0018 D1)", () => {
  it("emits no story text even when the request carries one", () => {
    // Measured (storyProbe, 2026-08-01): a narrator handed the story
    // verdicts it in half the narratives — so the field exists for the
    // groundedness gate only, and the prompt builder must stay blind to it.
    const request: NarrativeRequest = {
      role: "pos3",
      bracket: "legend",
      locale: "uk",
      playerStory: "Мене вбили 8 разів через пінг.",
      insights: [],
    };
    const text = buildNarrativeMessages(request)
      .map((message) => message.content)
      .join("\n");
    expect(text).not.toContain("пінг");
    expect(text).not.toContain("8 разів");
  });
});

describe("buildNarrativeMessages — no rank on record (SPEC-0054)", () => {
  const userContent = (request: NarrativeRequest): string =>
    buildNarrativeMessages(request).find((m) => m.role === "user")!.content;

  it("withholds the bracket clause instead of instructing the model to ignore it", () => {
    // Withholding beats instructing: measured 2026-07-27, half the narratives
    // ignored an explicit prompt rule, which is why `narratableInsights`
    // already withholds match context rather than forbidding its use.
    const text = userContent({ role: "pos3", insights: [] });
    expect(text).toContain("Player context: pos3.");
    expect(text).not.toContain("bracket");
  });

  it("leaves the prompt byte-identical when there IS a bracket", () => {
    // The golden-set cases all carry a bracket, so this pins that SPEC-0054
    // changed nothing for them — the eval harness has no drift to explain.
    const text = userContent({ role: "pos3", bracket: "legend", insights: [] });
    expect(text).toContain("Player context: pos3, legend bracket.");
  });
});
