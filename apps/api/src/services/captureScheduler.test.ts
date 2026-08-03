import { describe, expect, it } from "vitest";

import { shouldFire } from "./captureScheduler";

/**
 * The scheduler's only real decision, isolated. The failure it guards against
 * is subtle and expensive: a drain that fires twice in one morning spends a
 * second full daily cap, which the capacity formula never budgeted for.
 */
const at = (hour: number, minute = 0): number =>
  Date.UTC(2026, 7, 3, hour, minute);

describe("shouldFire", () => {
  it("fires inside the configured UTC hour when nothing fired today", () => {
    expect(shouldFire(at(4), 4, undefined)).toBe(true);
    expect(shouldFire(at(4, 45), 4, undefined)).toBe(true);
  });

  it("stays quiet outside the hour", () => {
    expect(shouldFire(at(3, 59), 4, undefined)).toBe(false);
    expect(shouldFire(at(5), 4, undefined)).toBe(false);
  });

  it("fires once per UTC day, not once per tick", () => {
    // The tick is every 15 minutes and the hour is 60 minutes long, so without
    // the day key one configured hour would start four drains.
    expect(shouldFire(at(4, 30), 4, "2026-08-03")).toBe(false);
  });

  it("fires again the next day", () => {
    expect(shouldFire(Date.UTC(2026, 7, 4, 4), 4, "2026-08-03")).toBe(true);
  });

  it("keys on the UTC day, so a restart mid-hour does not double-fire", () => {
    // A process that restarted at 04:30 has no memory; the day key is what a
    // long-running one carries. This pins the shape the caller relies on.
    expect(shouldFire(at(4, 30), 4, "2026-08-03")).toBe(false);
    expect(shouldFire(at(4, 30), 4, undefined)).toBe(true);
  });
});
