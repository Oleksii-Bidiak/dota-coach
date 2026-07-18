import { describe, expect, it } from "vitest";

import { ukPlural } from "./plural";

describe("ukPlural", () => {
  const games = (n: number): string => ukPlural(n, "гра", "гри", "ігор");

  it("picks the singular for 1 and 21 and 111... except the teens", () => {
    expect(games(1)).toBe("гра");
    expect(games(21)).toBe("гра");
    expect(games(111)).toBe("ігор"); // 111 % 100 = 11 → teens rule
  });

  it("picks the few form for 2–4 outside the teens", () => {
    expect(games(2)).toBe("гри");
    expect(games(4)).toBe("гри");
    expect(games(22)).toBe("гри");
    expect(games(112)).toBe("ігор"); // 12 is a teen
  });

  it("picks the many form for 5+, 0 and the 11–14 band", () => {
    expect(games(0)).toBe("ігор");
    expect(games(5)).toBe("ігор");
    expect(games(11)).toBe("ігор");
    expect(games(14)).toBe("ігор");
    expect(games(25)).toBe("ігор");
  });

  it("ignores sign and fraction", () => {
    expect(games(-2)).toBe("гри");
    expect(games(1.5)).toBe("гра"); // truncated to 1
  });
});
