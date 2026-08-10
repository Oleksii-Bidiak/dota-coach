import { describe, expect, it } from "vitest";

import { findNetworthSwing } from "./networthSwing";
import { makeMatch, makePlayer, TARGET_STEAM_ID } from "./fixtures";

/**
 * Fire / no-fire / missing-data, the three cases the detector rule requires —
 * plus the sign, which is the one thing a net-worth series can get silently
 * backwards.
 */

const matchWith = (leads: number[] | undefined, isRadiant = true) => {
  const match = makeMatch(makePlayer({ isRadiant }));
  // The fixture's allies follow the viewer's side; the enemies are the others.
  return leads === undefined
    ? match
    : { ...match, radiantNetworthLeads: leads };
};

const swingOf = (leads: number[] | undefined, isRadiant = true) =>
  findNetworthSwing({
    match: matchWith(leads, isRadiant),
    viewer: { steamAccountId: TARGET_STEAM_ID },
  });

describe("findNetworthSwing", () => {
  it("reads the peak and the finish from the radiant side", () => {
    // Ahead by 900 at minute 3, then thrown: the shape the C6 claim is about.
    expect(swingOf([0, 300, 600, 900, 400, -1200])).toEqual({
      peakLead: 900,
      peakLeadMinute: 3,
      finalLead: -1200,
    });
  });

  it("flips the sign for a dire viewer — same numbers, other perspective", () => {
    expect(swingOf([0, 300, 600, 900, 400, -1200], false)).toEqual({
      peakLead: 1200,
      peakLeadMinute: 5,
      finalLead: 1200,
    });
  });

  it("reports a NEGATIVE peak when the team never led", () => {
    // Not clamped to zero: «your team was never ahead» is a real answer to
    // «була близька гра», and a floor at 0 would quietly turn it into «level».
    expect(swingOf([-200, -800, -3000])).toEqual({
      peakLead: -200,
      peakLeadMinute: 0,
      finalLead: -3000,
    });
  });

  it("names the FIRST minute of a plateau, not the last", () => {
    // A lead held for ten minutes turned at its start; reporting the end would
    // point the reader at the wrong moment.
    expect(swingOf([0, 500, 500, 500, 100])?.peakLeadMinute).toBe(1);
  });

  it("is undefined when the match carries no series", () => {
    expect(swingOf(undefined)).toBeUndefined();
  });

  it("is undefined on an empty series rather than reporting a zero", () => {
    expect(swingOf([])).toBeUndefined();
  });

  it("is undefined when the viewer did not play in the match", () => {
    expect(
      findNetworthSwing({
        match: matchWith([0, 500]),
        viewer: { steamAccountId: 999999 },
      }),
    ).toBeUndefined();
  });
});
