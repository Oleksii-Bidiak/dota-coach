import { describe, expect, it } from "vitest";

import { bracketFromRankTier } from "./player";

describe("bracketFromRankTier", () => {
  it("maps each medal digit to its bracket", () => {
    expect(bracketFromRankTier(11)).toBe("herald");
    expect(bracketFromRankTier(25)).toBe("guardian");
    expect(bracketFromRankTier(33)).toBe("crusader");
    expect(bracketFromRankTier(42)).toBe("archon");
    expect(bracketFromRankTier(54)).toBe("legend");
    expect(bracketFromRankTier(61)).toBe("ancient");
    expect(bracketFromRankTier(75)).toBe("divine");
    expect(bracketFromRankTier(80)).toBe("immortal");
  });

  it("returns undefined for uncalibrated players", () => {
    expect(bracketFromRankTier(null)).toBeUndefined();
    expect(bracketFromRankTier(undefined)).toBeUndefined();
    expect(bracketFromRankTier(0)).toBeUndefined();
  });

  it("returns undefined for out-of-range values", () => {
    expect(bracketFromRankTier(5)).toBeUndefined();
    expect(bracketFromRankTier(90)).toBeUndefined();
    expect(bracketFromRankTier(-20)).toBeUndefined();
  });
});
