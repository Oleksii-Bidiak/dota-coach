import { SWING_NOISE_FLOOR_GOLD } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { fightTone } from "./teamChronology";

/**
 * Tone by OUTCOME (SPEC-0077): colour is severity, never team — asserted at
 * the module level because a colour class is not an accessible query.
 */
describe("fightTone", () => {
  it("signs the swing for the viewer's side beyond the noise floor", () => {
    const beyond = SWING_NOISE_FLOOR_GOLD + 1;
    expect(fightTone(beyond, true)).toBe("positive");
    expect(fightTone(beyond, false)).toBe("attention");
    expect(fightTone(-beyond, true)).toBe("attention");
    expect(fightTone(-beyond, false)).toBe("positive");
  });

  it("stays neutral at or inside the noise floor", () => {
    expect(fightTone(SWING_NOISE_FLOOR_GOLD, true)).toBe("neutral");
    expect(fightTone(-SWING_NOISE_FLOOR_GOLD, false)).toBe("neutral");
    expect(fightTone(0, true)).toBe("neutral");
  });

  it("stays neutral with no viewer to sign for or no measured swing", () => {
    expect(fightTone(5_000, undefined)).toBe("neutral");
    expect(fightTone(undefined, true)).toBe("neutral");
  });
});
