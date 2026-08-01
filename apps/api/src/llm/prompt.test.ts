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
