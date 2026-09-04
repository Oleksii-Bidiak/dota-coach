import { describe, expect, it } from "vitest";

import { casterRelation } from "./abilityMatrix";

describe("casterRelation (Phase 7.1, D-04 — 100% structural)", () => {
  it("classifies self when source and bearer are the same hero", () => {
    expect(casterRelation(8, 8, 2, 2)).toBe("self");
  });

  it("classifies ally when source and bearer differ but share a team", () => {
    expect(casterRelation(5, 8, 2, 2)).toBe("ally");
  });

  it("classifies enemy when source and bearer sit on different teams", () => {
    expect(casterRelation(14, 8, 3, 2)).toBe("enemy");
  });

  it("checks hero identity before team, so a same-hero same-team read never reaches the team branch", () => {
    // Same hero id AND same team — must still read as self, not ally.
    expect(casterRelation(31, 31, 3, 3)).toBe("self");
  });
});
