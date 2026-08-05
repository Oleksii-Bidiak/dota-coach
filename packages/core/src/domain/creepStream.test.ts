import { describe, expect, it } from "vitest";

import { measureCreepStreamCoverage } from "./creepStream";
import type { DerivedCreepDeath } from "./replayDerived";

/** One stored event, with only the three fields coverage reads. */
const kill = (
  attackerHeroId: number,
  lastHits: number,
  isDeny = false,
): DerivedCreepDeath => ({
  timeSeconds: 0,
  clockSeconds: 0,
  target: "npc_dota_creep_badguys_melee",
  attackerHeroId,
  attackerIsIllusion: false,
  isDeny,
  value: 0,
  lastHits,
  eventLocation: 0,
  neutralCampType: 0,
});

describe("measureCreepStreamCoverage", () => {
  it("reports the gap between Valve's counter and the events we kept", () => {
    // The Shadow Shaman shape: the counter says 209, we have 3 events, because
    // his Serpent Wards' kills are not flagged as a hero attacking.
    const coverage = measureCreepStreamCoverage([
      kill(27, 1),
      kill(27, 100),
      kill(27, 209),
    ]);

    expect(coverage).toEqual([
      { heroId: 27, reported: 209, observed: 3, missing: 206 },
    ]);
  });

  it("counts denies toward the counter but never toward what we observed", () => {
    // A deny leaves the counter alone, so it is evidence of where the counter
    // stands and not evidence of a last hit.
    const coverage = measureCreepStreamCoverage([
      kill(80, 1),
      kill(80, 1, true),
      kill(80, 2),
    ]);

    expect(coverage).toEqual([
      { heroId: 80, reported: 2, observed: 2, missing: 0 },
    ]);
  });

  it("puts the worst gap first so a report never has to sort", () => {
    const coverage = measureCreepStreamCoverage([
      kill(5, 10),
      ...Array.from({ length: 10 }, () => kill(5, 10)),
      kill(27, 100),
    ]);

    expect(coverage.map((row) => row.heroId)).toEqual([27, 5]);
  });

  it("never reports a surplus when the counter lags our first event", () => {
    const coverage = measureCreepStreamCoverage([kill(80, 0), kill(80, 1)]);

    expect(coverage[0]?.missing).toBe(0);
  });

  it("ignores unattributed events rather than inventing an eleventh player", () => {
    expect(measureCreepStreamCoverage([kill(0, 5)])).toEqual([]);
  });
});
