import { describe, expect, it } from "vitest";

import { formatMatchClock, phaseOf } from "./phases";

describe("phaseOf", () => {
  it("splits the game at 10:00 and 25:00", () => {
    expect(phaseOf(0)).toBe("laning");
    expect(phaseOf(599)).toBe("laning");
    expect(phaseOf(600)).toBe("mid");
    expect(phaseOf(1499)).toBe("mid");
    expect(phaseOf(1500)).toBe("late");
    expect(phaseOf(4000)).toBe("late");
  });
});

describe("formatMatchClock", () => {
  it("formats match seconds as M:SS", () => {
    expect(formatMatchClock(0)).toBe("0:00");
    expect(formatMatchClock(75)).toBe("1:15");
    expect(formatMatchClock(599)).toBe("9:59");
    expect(formatMatchClock(3661)).toBe("61:01");
  });

  it("clamps negatives and fractions defensively", () => {
    expect(formatMatchClock(-5)).toBe("0:00");
    expect(formatMatchClock(90.9)).toBe("1:30");
  });
});
