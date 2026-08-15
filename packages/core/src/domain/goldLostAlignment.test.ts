import { describe, expect, it } from "vitest";

import {
  GOLD_LOST_WINDOW_SECONDS,
  goldLostBy,
  pairGoldLostSteps,
} from "./goldLostAlignment";
import type { DerivedGoldLostStep, DerivedHeroDeath } from "./replayDerived";

/**
 * SPEC-0067 §A.1. The rule is pre-registered, so these tests pin the rule
 * rather than explore it: every case here corresponds to a sentence of the
 * spec, and a case the spec does not decide is not invented here either.
 */

const step = (
  partial: Partial<DerivedGoldLostStep> & { timeSeconds: number },
): DerivedGoldLostStep => ({
  slot: 0,
  heroId: 8,
  clockSeconds: Math.floor(partial.timeSeconds),
  from: 0,
  to: 100,
  ...partial,
});

const death = (timeSeconds: number, victimHeroId = 8): DerivedHeroDeath => ({
  timeSeconds,
  clockSeconds: Math.floor(timeSeconds),
  victimHeroId,
  killerKind: "hero",
  killerTeam: 3,
  killerUnit: "npc_dota_hero_pudge",
  killerHeroId: 14,
});

describe("pairGoldLostSteps", () => {
  it("pairs a step with the death it lands on", () => {
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 600.03 })],
      [death(600)],
    );

    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0]?.residualSeconds).toBeCloseTo(0.03, 5);
    expect(result.unpairedSteps).toEqual([]);
    expect(result.deathsWithoutStep).toEqual([]);
    expect(result.excluded).toEqual([]);
  });

  it("refuses a step outside the window, and takes it at a wider one", () => {
    // The whole reason the window is a parameter: §A.1 prints the pairing rate
    // at ±1/±2/±5/±10 s, and «works only at ±10 s» is a different claim from
    // «works at ±1 s». One implementation must answer both.
    const steps = [step({ timeSeconds: 606 })];
    const deaths = [death(600)];

    expect(pairGoldLostSteps(steps, deaths).unpairedSteps).toHaveLength(1);
    expect(
      pairGoldLostSteps(steps, deaths, { windowSeconds: 10 }).pairs,
    ).toHaveLength(1);
  });

  it("gives each death at most one step, earlier step first", () => {
    // Two steps, one death. §A.1 fixes the tiebreak between two DEATHS («ties
    // resolve to the earlier death») and says nothing about two STEPS competing
    // for one death, so the implementation picks the smallest rule that is
    // deterministic: steps are consumed in chronological order, so the earlier
    // step takes the death and the later one is unpaired.
    //
    // Recorded rather than assumed, and it is a corner that essentially never
    // fires: the measured residual on real data is 0.033 s at both p50 and p95,
    // so two steps inside one 5 s window fighting over one death would need two
    // deaths of the same hero within five seconds.
    //
    // What matters either way is that neither step is double-counted, which
    // would inflate the pairing rate the ≥99% bar is read off.
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 598 }), step({ timeSeconds: 600.1 })],
      [death(600)],
    );

    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0]?.step.timeSeconds).toBe(598);
    expect(result.unpairedSteps).toHaveLength(1);
    expect(result.unpairedSteps[0]?.timeSeconds).toBe(600.1);
  });

  it("resolves a tie to the EARLIER death", () => {
    // The spec's own tiebreak, and it is the one rule here that a reasonable
    // implementation could get backwards without any test noticing.
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 600 })],
      [death(598), death(602)],
    );

    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0]?.death.timeSeconds).toBe(598);
    expect(result.deathsWithoutStep).toHaveLength(1);
    expect(result.deathsWithoutStep[0]?.timeSeconds).toBe(602);
  });

  it("counts a death with no step WITHOUT calling it a failure", () => {
    // «Died with an empty pocket» produces no step at all, so the bar runs in
    // one direction only. This death belongs in `deathsWithoutStep` and must
    // never reach `unpairedSteps`, which is what the ≥99% bar is read off.
    const result = pairGoldLostSteps([], [death(600)]);

    expect(result.deathsWithoutStep).toHaveLength(1);
    expect(result.unpairedSteps).toEqual([]);
    expect(result.pairs).toEqual([]);
  });

  it("excludes a step whose slot never resolved to a hero", () => {
    // The SPEC-0049 orphan trap: 82,306 reported against a real 11, because
    // unmatched rows were counted over the whole stream rather than over the
    // population that was ever paired. `heroId: 0` is OUTSIDE the population.
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 600, heroId: 0 })],
      [death(600)],
    );

    expect(result.excluded).toHaveLength(1);
    expect(result.excluded[0]?.reason).toBe("hero-unresolved");
    expect(result.unpairedSteps).toEqual([]);
  });

  it("excludes a step for a hero the death stream never mentions", () => {
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 600, heroId: 26 })],
      [death(600, 8)],
    );

    expect(result.excluded).toHaveLength(1);
    expect(result.excluded[0]?.reason).toBe("no-deaths-for-hero");
    expect(result.unpairedSteps).toEqual([]);
  });

  it("never pairs across heroes, which is what makes the seating falsifiable", () => {
    // A step for hero 8 at the exact moment hero 26 died. If seating were
    // wrong, this is the shape every row in the corpus would take — and the
    // pairing rate collapsing is precisely how §A.1 says we would find out.
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 600, heroId: 8 })],
      [death(600, 26), death(4000, 8)],
    );

    expect(result.pairs).toEqual([]);
    expect(result.unpairedSteps).toHaveLength(1);
    expect(result.deathsWithoutStep).toHaveLength(2);
  });

  it("accounts for every input row exactly once", () => {
    // The property a probe's printed counts rest on: paired + unpaired +
    // excluded = steps, and paired + stepless = deaths. Without it a table can
    // add up to more than its own denominator and still look right.
    const steps = [
      step({ timeSeconds: 100, heroId: 8 }),
      step({ timeSeconds: 300, heroId: 0 }),
      step({ timeSeconds: 500, heroId: 26 }),
      step({ timeSeconds: 900, heroId: 8 }),
    ];
    const deaths = [death(100, 8), death(700, 8)];

    const result = pairGoldLostSteps(steps, deaths);

    expect(
      result.pairs.length +
        result.unpairedSteps.length +
        result.excluded.length,
    ).toBe(steps.length);
    expect(result.pairs.length + result.deathsWithoutStep.length).toBe(
      deaths.length,
    );
  });

  it("does not reorder the caller's arrays", () => {
    // It sorts internally, and a probe reuses the arrays it passed in for its
    // own tables. Sorting in place would silently change what those tables say.
    const steps = [step({ timeSeconds: 900 }), step({ timeSeconds: 100 })];
    const deaths = [death(900), death(100)];

    pairGoldLostSteps(steps, deaths);

    expect(steps.map((s) => s.timeSeconds)).toEqual([900, 100]);
    expect(deaths.map((d) => d.timeSeconds)).toEqual([900, 100]);
  });

  it("defaults to the window that votes", () => {
    expect(GOLD_LOST_WINDOW_SECONDS).toBe(5);
    // Fixed before the run, on the founder's explicit decision (2026-08-13):
    // setting the tolerance after seeing the residuals is «more accurate and
    // less honest», and was declined for that reason.
    expect(
      pairGoldLostSteps([step({ timeSeconds: 605 })], [death(600)]).pairs,
    ).toHaveLength(1);
    expect(
      pairGoldLostSteps([step({ timeSeconds: 605.01 })], [death(600)]).pairs,
    ).toHaveLength(0);
  });
});

describe("goldLostBy", () => {
  it("is the step's own difference, zero base included", () => {
    const result = pairGoldLostSteps(
      [step({ timeSeconds: 600, from: 0, to: 213 })],
      [death(600)],
    );

    expect(goldLostBy(result.pairs[0]!)).toBe(213);
  });
});
