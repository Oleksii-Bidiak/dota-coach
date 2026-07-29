import { describe, expect, it } from "vitest";

import { parseHashRoute } from "./routing";

describe("parseHashRoute", () => {
  it("resolves an empty fragment to the app", () => {
    expect(parseHashRoute("")).toEqual({ name: "app" });
    expect(parseHashRoute("#/")).toEqual({ name: "app" });
  });

  it("accepts both spellings of the operator console", () => {
    // `#admin` is documented in SPEC-0011 and the RUNBOOK and sits in the
    // operator's bookmarks; `#/admin` is the shape every later route uses.
    expect(parseHashRoute("#admin")).toEqual({ name: "admin" });
    expect(parseHashRoute("#/admin")).toEqual({ name: "admin" });
  });

  it("resolves the curriculum index and a topic", () => {
    expect(parseHashRoute("#/learn")).toEqual({ name: "learn" });
    expect(parseHashRoute("#/learn/towers")).toEqual({
      name: "topic",
      topicId: "towers",
    });
  });

  it("treats a Steam sign-in code as the app, never as a route", () => {
    // The fragment is a credential transport. Rendering a 404 here would put
    // an error page in the middle of a successful sign-in.
    expect(parseHashRoute("#code=abc123")).toEqual({ name: "app" });
  });

  it("falls back to the app for anything unrecognised — no 404", () => {
    expect(parseHashRoute("#nonsense")).toEqual({ name: "app" });
    expect(parseHashRoute("#/learn/")).toEqual({ name: "app" });
    expect(parseHashRoute("#/learn/towers/extra")).toEqual({ name: "app" });
  });

  it("rejects a topic id outside the allowed shape", () => {
    // Ids come from committed content, so anything else is a typo or a probe;
    // the index screen is a better answer than a blank topic.
    expect(parseHashRoute("#/learn/Towers")).toEqual({ name: "app" });
    expect(parseHashRoute("#/learn/../secrets")).toEqual({ name: "app" });
  });
});
