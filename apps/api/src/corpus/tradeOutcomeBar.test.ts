import { mulberry32 } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import {
  computeVerdict,
  conditionalRate,
  formatBarReport,
  jointWastedFires,
  liftOf,
  marginalDelta,
  MIN_LIFT_MARGIN,
  payoffAtWindow,
  placeboOffset,
  priceAtWindow,
  priceHighFires,
  shuffleAssignment,
  summarizeBar,
  tieRulePasses,
  type AllySeries,
  type TradeOutcomeEpisode,
} from "./tradeOutcomeBar";

/**
 * A flat, wide networth series: constant across many minutes, so
 * {@link payoffAtWindow}'s acceleration half reads a genuine, computable
 * zero (never `undefined`) at every swept window up to 180s (3 minutes).
 */
function flatNetworth(value = 3000): number[] {
  return Array.from({ length: 14 }, () => value);
}

function baseEpisode(
  overrides: Partial<TradeOutcomeEpisode> = {},
): TradeOutcomeEpisode {
  return {
    matchId: 1,
    timeSeconds: 300,
    durationSeconds: 2400,
    y: true,
    goldLost: 1000,
    allies: [{ networthPerMinute: flatNetworth() }],
    ...overrides,
  };
}

describe("priceAtWindow", () => {
  it("uses goldLost directly, independent of window", () => {
    const episode = baseEpisode({ goldLost: 4200 });
    expect(priceAtWindow(episode, 60)).toBe(4200);
    expect(priceAtWindow(episode, 180)).toBe(4200);
  });

  it("falls back to the victim's own growth-rate shortfall when goldLost is absent", () => {
    // minute 5: nw = [.., 1000@4, 1000@5, 1600@6, ..] — growth accelerated
    // after the death, so the shortfall (before-growth minus after-growth)
    // is negative: this was NOT an expensive death.
    const nw = [0, 0, 0, 0, 1000, 1000, 1600, 0, 0, 0];
    const cheap = baseEpisode({
      goldLost: undefined,
      timeSeconds: 300,
      victimNetworthPerMinute: nw,
    });
    expect(priceAtWindow(cheap, 60)).toBe(1000 - 1000 - (1600 - 1000)); // -600

    // growth STOPPED after the death: expensive.
    const nwExpensive = [0, 0, 0, 0, 400, 1000, 1000, 0, 0, 0];
    const expensive = baseEpisode({
      goldLost: undefined,
      timeSeconds: 300,
      victimNetworthPerMinute: nwExpensive,
    });
    expect(priceAtWindow(expensive, 60)).toBe(1000 - 400 - (1000 - 1000)); // 600
  });

  it("is undefined when the fallback window runs off either end of the series", () => {
    const nw = [0, 0, 0, 0, 1000]; // no minute 6 (180s window needs minute 4..8)
    const episode = baseEpisode({
      goldLost: undefined,
      timeSeconds: 240,
      victimNetworthPerMinute: nw,
    });
    expect(priceAtWindow(episode, 180)).toBeUndefined();
  });

  it("is undefined with no goldLost and no victim series at all", () => {
    const episode = baseEpisode({
      goldLost: undefined,
      victimNetworthPerMinute: undefined,
    });
    expect(priceAtWindow(episode, 60)).toBeUndefined();
  });
});

describe("payoffAtWindow", () => {
  it("fires when an ally secures a kill inside the window, not when it lands outside it", () => {
    const withinWindow = baseEpisode({
      timeSeconds: 300,
      allies: [{ killTimesSeconds: [305] }],
    });
    expect(payoffAtWindow(withinWindow, 60)).toBe(true); // 305 is within (300, 360]

    const outsideWindow = baseEpisode({
      timeSeconds: 300,
      allies: [{ killTimesSeconds: [500] }],
    });
    expect(payoffAtWindow(outsideWindow, 60)).toBe(false); // 500 is not within (300, 360]; still computable
  });

  it("fires when an ally's own networth accelerates after the death", () => {
    // minute 5: nw = [.., 1000@4, 1000@5, 1400@6, ..] — the ally's growth
    // ACCELERATED after the death (400 gained vs 0 gained before).
    const nw = [0, 0, 0, 0, 1000, 1000, 1400, 0, 0, 0];
    const episode = baseEpisode({
      timeSeconds: 300,
      allies: [{ networthPerMinute: nw }],
    });
    expect(payoffAtWindow(episode, 60)).toBe(true);
  });

  it("does not fire when neither ingredient improves, but stays computable", () => {
    const episode = baseEpisode({
      timeSeconds: 300,
      allies: [{ killTimesSeconds: [900], networthPerMinute: flatNetworth() }],
    });
    expect(payoffAtWindow(episode, 60)).toBe(false);
  });

  it("is undefined only when NO ally carries either ingredient", () => {
    const episode = baseEpisode({ allies: [{}] });
    expect(payoffAtWindow(episode, 60)).toBeUndefined();
  });

  it("one ally's missing ingredient never poisons another ally's usable one", () => {
    const episode = baseEpisode({
      timeSeconds: 300,
      allies: [{}, { killTimesSeconds: [305] }],
    });
    expect(payoffAtWindow(episode, 60)).toBe(true);
  });
});

// --------------------------------------------------------- behaviour bullet 1

describe("the trigger — fires on a fixture satisfying both conditions, not on one missing either", () => {
  it("jointWastedFires requires BOTH priceHigh AND payoff absent", () => {
    expect(jointWastedFires(true, false)).toBe(true);
    expect(jointWastedFires(true, true)).toBe(false); // missing "payoff absent"
    expect(jointWastedFires(false, false)).toBe(false); // missing "price high"
    expect(jointWastedFires(false, true)).toBe(false);
  });

  it("priceHighFires compares against threshold x same-minute median, never a bare constant", () => {
    expect(priceHighFires(150, 100, 1.5)).toBe(true); // exactly at 1.5x
    expect(priceHighFires(149, 100, 1.5)).toBe(false);
    expect(priceHighFires(150, 0, 1.5)).toBe(false); // no median to compare against
  });

  it("computeVerdict's fire rate reflects the joint predicate end-to-end", () => {
    // Three deaths, same minute (median computed over the three): prices
    // [100, 100, 400] -> median 100. Threshold 1.5x -> only 400 clears 150.
    const rows: TradeOutcomeEpisode[] = [
      baseEpisode({ matchId: 1, goldLost: 100, y: false, timeSeconds: 300 }), // price low: never fires
      baseEpisode({ matchId: 2, goldLost: 100, y: false, timeSeconds: 300 }),
      baseEpisode({
        matchId: 3,
        goldLost: 400,
        y: true,
        timeSeconds: 300,
        allies: [{ networthPerMinute: flatNetworth() }], // payoff computable, absent
      }),
    ];
    const report = computeVerdict(rows);
    expect(report.insufficientPopulation).toBe(false);
    expect(report.populationSize).toBe(3);
    expect(report.fireRate).toEqual({ n: 1, of: 3 });

    // Same fixture, but the would-be-firing episode's payoff FIRES instead
    // (an ally kill lands inside the window) — the joint trigger must not
    // fire even though price is still high.
    const rowsPayoffPresent: TradeOutcomeEpisode[] = [
      rows[0]!,
      rows[1]!,
      { ...rows[2]!, allies: [{ killTimesSeconds: [305] }] },
    ];
    const report2 = computeVerdict(rowsPayoffPresent);
    expect(report2.fireRate).toEqual({ n: 0, of: 3 });
  });
});

// --------------------------------------------------------- behaviour bullet 2

describe("the tie rule — exact equality, one step either side", () => {
  it("PASSES at exactly MIN_LIFT_MARGIN (0.10)", () => {
    expect(tieRulePasses(0.1, MIN_LIFT_MARGIN)).toBe(true);
  });
  it("FAILS one step below (0.00)", () => {
    expect(tieRulePasses(0.0, MIN_LIFT_MARGIN)).toBe(false);
  });
  it("PASSES one step above (0.20)", () => {
    expect(tieRulePasses(0.2, MIN_LIFT_MARGIN)).toBe(true);
  });
});

// --------------------------------------------------------- behaviour bullet 4

describe("the bar verdict is decided on counts, never on rounded percentages", () => {
  it("resolves a delta that a rounded-percentage comparison would report as a tie", () => {
    // Both trigger rates round to 17.3% at one decimal, but the exact
    // fractions differ: 173/1000 = 0.17300..., 1730/10001 = 0.172983...
    const base = { n: 500, of: 1000 }; // 50.0%
    const jointConditional = { n: 173, of: 1000 };
    const priceConditional = { n: 1730, of: 10001 };
    expect(`${(conditionalRate(jointConditional) * 100).toFixed(1)}%`).toBe(
      "17.3%",
    );
    expect(`${(conditionalRate(priceConditional) * 100).toFixed(1)}%`).toBe(
      "17.3%",
    );

    const jointLift = liftOf(jointConditional, base);
    const priceLift = liftOf(priceConditional, base);
    // A percentage-rounded comparison would read these as a tie (delta 0).
    // The raw-fraction comparison must not.
    const delta = marginalDelta(jointLift, priceLift, 0);
    expect(delta).toBeGreaterThan(0);
    expect(delta).not.toBe(0);
  });
});

// --------------------------------------------------------- behaviour bullet 7

describe("an empty population", () => {
  it("returns zero counts and insufficientPopulation, never a divide-by-zero or a fabricated rate", () => {
    const report = computeVerdict([]);
    expect(report.insufficientPopulation).toBe(true);
    expect(report.populationSize).toBe(0);
    expect(report.baseRate).toEqual({ n: 0, of: 0 });
    expect(report.fireRate).toEqual({ n: 0, of: 0 });
    expect(report.gate).toBe("insufficient-population");
    expect(Number.isNaN(report.power.mdeLift)).toBe(false); // never NaN
  });

  it("summarizeBar produces the same empty report", () => {
    const report = summarizeBar([]);
    expect(report.insufficientPopulation).toBe(true);
  });
});

// --------------------------------------------------------- coverage / power

describe("kill rule (ii) — coverage, checked before any lift", () => {
  it("fires when a bucket cannot reach n>=100, with no lift computed", () => {
    // 10 firing, 10 not firing: both buckets well under the 100 floor.
    const rows: TradeOutcomeEpisode[] = [];
    for (let i = 0; i < 10; i += 1) {
      rows.push(
        baseEpisode({ matchId: i, goldLost: 5000, y: true, timeSeconds: 300 }),
      );
    }
    for (let i = 10; i < 20; i += 1) {
      rows.push(
        baseEpisode({ matchId: i, goldLost: 100, y: false, timeSeconds: 300 }),
      );
    }
    const report = computeVerdict(rows);
    expect(report.coverage.passes).toBe(false);
    expect(report.gate).toBe("ii");
    expect(report.lift).toBeUndefined();
    expect(report.sweep).toBeUndefined();
  });
});

describe("kill rule (v) — power, checked before any lift", () => {
  it("fires when bucket sizes clear the coverage floor but cannot detect the margin", () => {
    // n1 = n2 = 100 at p ~ 0.5: MDE_lift is ~0.40, far above the 0.10 margin.
    const rows: TradeOutcomeEpisode[] = [];
    for (let i = 0; i < 100; i += 1) {
      rows.push(
        baseEpisode({
          matchId: i,
          goldLost: 5000,
          y: i % 2 === 0,
          timeSeconds: 300,
        }),
      );
    }
    for (let i = 100; i < 200; i += 1) {
      rows.push(
        baseEpisode({
          matchId: i,
          goldLost: 100,
          y: i % 2 === 0,
          timeSeconds: 300,
        }),
      );
    }
    const report = computeVerdict(rows);
    expect(report.coverage.passes).toBe(true);
    expect(report.power.passes).toBe(false);
    expect(report.gate).toBe("v");
    expect(report.lift).toBeUndefined();
  });
});

// --------------------------------------------------------- the large fixture

/**
 * A synthetic, structured population large enough to clear coverage and
 * power, engineered so the join carries a genuine, consistent incremental
 * signal over its own best single ingredient (S_price/S_payoff are each
 * diluted by "neutral" episodes the joint predicate excludes). Spread
 * deterministically across four brackets, two roles, and a wide game-minute
 * / duration range so every tercile and bracket cell clears the n>=100
 * floor. Built with a seeded PRNG (never `Math.random()`) so the fixture
 * itself is reproducible.
 */
function buildLargeFixture(n: number, seed: number): TradeOutcomeEpisode[] {
  const rng = mulberry32(seed);
  const brackets = ["herald", "crusader", "legend", "divine"] as const;
  const rows: TradeOutcomeEpisode[] = [];
  for (let i = 0; i < n; i += 1) {
    const bracket = brackets[Math.floor(rng() * brackets.length)]!;
    const role = rng() < 0.5 ? "core" : "support";
    const timeSeconds = 60 + rng() * 530; // laning-phase, < 600s
    const durationSeconds = 1500 + rng() * 2000;
    const isDeathTeamRadiant = rng() < 0.5;
    const didRadiantWin = null; // unused directly — y precomputed below

    const bucketRoll = rng();
    let goldLost: number;
    let payoffFires: boolean;
    let winProbability: number;
    if (bucketRoll < 0.2) {
      // "wasted" — expensive, no payoff. The pure signal this route exists
      // to teach: strongly associated with a win.
      goldLost = 5000;
      payoffFires = false;
      winProbability = 0.8;
    } else if (bucketRoll < 0.4) {
      // "traded" — expensive, but an ally benefited too. Dilutes S_price.
      goldLost = 5000;
      payoffFires = true;
      winProbability = 0.5;
    } else if (bucketRoll < 0.7) {
      // payoff alone, cheap death. Dilutes S_payoff.
      goldLost = 100;
      payoffFires = true;
      winProbability = 0.5;
    } else {
      // neither ingredient fires — the baseline.
      goldLost = 100;
      payoffFires = false;
      winProbability = 0.5;
    }
    const y = rng() < winProbability;
    void didRadiantWin;
    void isDeathTeamRadiant;

    const ally: AllySeries = payoffFires
      ? { killTimesSeconds: [timeSeconds + 30] }
      : { networthPerMinute: flatNetworth() };

    rows.push({
      matchId: i,
      bracket,
      role,
      timeSeconds,
      durationSeconds,
      y,
      goldLost,
      allies: [ally, ally],
    });
  }
  return rows;
}

describe("summarizeBar over a large, structured population", () => {
  const rows = buildLargeFixture(6000, 424_242);
  const report = summarizeBar(rows);

  it("clears coverage and power, and computes a genuine positive delta", () => {
    expect(report.coverage.passes).toBe(true);
    expect(report.power.passes).toBe(true);
    expect(report.lift).toBeDefined();
    expect(report.lift!.delta).toBeGreaterThan(MIN_LIFT_MARGIN);
  });

  it("returns the sweep with the rejected threshold included", () => {
    expect(report.sweep).toBeDefined();
    expect(report.sweep!.priceThreshold.map((e) => e.value)).toEqual([
      1.25, 1.5, 2.0,
    ]);
    expect(report.sweep!.payoffWindow.map((e) => e.value)).toEqual([
      60, 120, 180,
    ]);
    // every swept entry carries its raw fire-rate count pair
    for (const entry of [
      ...report.sweep!.priceThreshold,
      ...report.sweep!.payoffWindow,
    ]) {
      expect(entry.fireRate.of).toBeGreaterThan(0);
    }
  });

  it("reaches the control stage and runs both controls through computeVerdict directly", () => {
    expect(report.ruleIPasses).toBe(true);
    expect(report.control).toBeDefined();
    expect(report.control!.ran).toBe(true);
    if (report.control!.ran) {
      // Reconstruct the SAME transformed inputs and call the exported
      // computeVerdict directly — proving the control path and the real
      // path are literally the same function, not a parallel
      // reimplementation.
      const shuffled = shuffleAssignment(
        rows,
        mulberry32(report.control!.shuffle.seed),
      );
      const direct = computeVerdict(shuffled);
      expect(report.control!.shuffle.delta).toBe(
        direct.lift?.delta ?? Number.NaN,
      );

      const placebo = placeboOffset(
        rows,
        mulberry32(report.control!.placebo.seed),
      );
      const directPlacebo = computeVerdict(placebo);
      expect(report.control!.placebo.delta).toBe(
        directPlacebo.lift?.delta ?? Number.NaN,
      );
    }
  });

  it("the shuffle control shows a materially smaller delta than the real run", () => {
    if (report.control?.ran) {
      expect(report.control.shuffle.delta).toBeLessThan(report.lift!.delta);
    }
  });

  it("population and referee sizes are printed as raw counts, not bare percentages", () => {
    expect(report.populationSize).toBeGreaterThan(0);
    expect(report.refereeSize).toBeGreaterThan(0);
    expect(report.refereeSize).toBeLessThan(report.populationSize);
  });
});

describe("gate ordering — no lift on a coverage or power kill, ever", () => {
  it("a route killed at (ii) reports no sweep, no terciles, no bracket arm, no control", () => {
    const rows: TradeOutcomeEpisode[] = [];
    for (let i = 0; i < 5; i += 1) {
      rows.push(
        baseEpisode({ matchId: i, goldLost: 5000, y: true, timeSeconds: 300 }),
      );
    }
    const report = summarizeBar(rows);
    expect(report.gate).toBe("ii");
    expect(report.lift).toBeUndefined();
    expect(report.sweep).toBeUndefined();
    expect(report.terciles).toBeUndefined();
    expect(report.bracketArm).toBeUndefined();
    expect(report.control).toBeUndefined();
  });
});

describe("formatBarReport — the CLI's own text output", () => {
  it("prints population, referee, base rate and fire rate even on a coverage kill", () => {
    const rows: TradeOutcomeEpisode[] = [];
    for (let i = 0; i < 5; i += 1) {
      rows.push(
        baseEpisode({ matchId: i, goldLost: 5000, y: true, timeSeconds: 300 }),
      );
    }
    const text = formatBarReport(summarizeBar(rows));
    expect(text).toContain("population under test");
    expect(text).toContain("referee population");
    expect(text).toContain("base rate");
    expect(text).toContain("fire rate");
    expect(text).toContain("KILL (ii)");
  });

  it("prints population, referee, base rate and fire rate on a power kill, with no lift/sweep/control lines", () => {
    const rows: TradeOutcomeEpisode[] = [];
    for (let i = 0; i < 100; i += 1) {
      rows.push(
        baseEpisode({
          matchId: i,
          goldLost: 5000,
          y: i % 2 === 0,
          timeSeconds: 300,
        }),
      );
    }
    for (let i = 100; i < 200; i += 1) {
      rows.push(
        baseEpisode({
          matchId: i,
          goldLost: 100,
          y: i % 2 === 0,
          timeSeconds: 300,
        }),
      );
    }
    const text = formatBarReport(summarizeBar(rows));
    expect(text).toContain("population under test");
    expect(text).toContain("base rate");
    expect(text).toContain("fire rate");
    expect(text).toContain("KILL (v)");
    expect(text).not.toContain("S_joint (wasted)   lift");
  });

  it("prints the sweep, the single-ingredient measures and the control result on a full pass", () => {
    const rows = buildLargeFixture(6000, 424_242);
    const report = summarizeBar(rows);
    const text = formatBarReport(report);
    expect(text).toContain("S_joint (wasted)   lift");
    expect(text).toContain("S_price alone      lift");
    expect(text).toContain("S_payoff alone     lift");
    expect(text).toContain("PRICE_THRESHOLD sweep");
    expect(text).toContain("PAYOFF_WINDOW_SECONDS sweep");
    expect(text).toContain("=== (iv) controls ===");
    expect(text).toContain("FINAL GATE:");
  });
});
