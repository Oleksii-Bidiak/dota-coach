import { describe, expect, it } from "vitest";

import {
  type DetectorContext,
  deathsTotal,
  farmSpeed,
  impHeadline,
  killParticipation,
  laningDeaths,
  laningLastHits,
  supportVision,
  xpDevelopment,
} from "./detectors";
import { makeBenchmark, makePlayer } from "./fixtures";

function makeCtx(overrides: Partial<DetectorContext> = {}): DetectorContext {
  return {
    durationSeconds: 2700,
    bracket: "legend",
    role: "pos1",
    benchmark: makeBenchmark(),
    teamKills: 28,
    ...overrides,
  };
}

describe("laningDeaths", () => {
  it("flags 3+ laning deaths as major with real timestamps", () => {
    const finding = laningDeaths(makePlayer(), makeCtx());
    expect(finding?.insight.severity).toBe("major");
    expect(finding?.insight.phase).toBe("laning");
    expect(finding?.insight.timestamps).toEqual([250, 380, 545]);
    expect(finding?.insight.evidence).toContain("4:10");
    expect(finding?.focus).toBeDefined();
  });

  it("rewards a deathless laning phase", () => {
    const player = makePlayer({ deathTimes: [1200, 1800] });
    expect(laningDeaths(player, makeCtx())?.insight.severity).toBe("strength");
  });

  it("stays silent on one early death or missing death timings", () => {
    expect(
      laningDeaths(makePlayer({ deathTimes: [300] }), makeCtx()),
    ).toBeUndefined();
    expect(
      laningDeaths(makePlayer({ deathTimes: undefined }), makeCtx()),
    ).toBeUndefined();
  });
});

describe("laningLastHits", () => {
  it("judges cs@10 with role-aware thresholds", () => {
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: 32 }), makeCtx())?.insight
        .severity,
    ).toBe("major");
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: 60 }), makeCtx())?.insight
        .severity,
    ).toBe("strength");
    // 32 cs@10 is major for a pos1 but fine for a pos3
    expect(
      laningLastHits(
        makePlayer({ lastHitsAtTen: 40 }),
        makeCtx({ role: "pos3" }),
      ),
    ).toBeUndefined();
  });

  it("never judges supports on last hits and never invents cs@10", () => {
    expect(
      laningLastHits(makePlayer(), makeCtx({ role: "pos5" })),
    ).toBeUndefined();
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: undefined }), makeCtx()),
    ).toBeUndefined();
  });
});

describe("farmSpeed / xpDevelopment", () => {
  it("compares GPM to the bracket benchmark", () => {
    const finding = farmSpeed(makePlayer(), makeCtx());
    expect(finding?.insight.severity).toBe("major"); // 412 vs 520 = −21%
    expect(finding?.insight.metric).toEqual({
      value: 412,
      benchmark: 520,
      unit: "GPM",
    });
    expect(finding?.insight.evidence).toContain("legend");
  });

  it("stays silent without a benchmark (no invented reference)", () => {
    expect(
      farmSpeed(makePlayer(), makeCtx({ benchmark: undefined })),
    ).toBeUndefined();
    expect(
      xpDevelopment(makePlayer(), makeCtx({ benchmark: undefined })),
    ).toBeUndefined();
  });

  it("reports XPM deficits only", () => {
    expect(xpDevelopment(makePlayer(), makeCtx())?.insight.severity).toBe(
      "minor", // 480 vs 560 = −14%
    );
    expect(
      xpDevelopment(makePlayer({ experiencePerMinute: 700 }), makeCtx()),
    ).toBeUndefined();
  });
});

describe("deathsTotal", () => {
  it("inverts direction — more deaths than average is the problem", () => {
    expect(
      deathsTotal(makePlayer({ deaths: 10 }), makeCtx())?.insight.severity,
    ).toBe("major"); // 10 vs 7 = +43%
    expect(
      deathsTotal(makePlayer({ deaths: 4 }), makeCtx())?.insight.severity,
    ).toBe("strength");
  });
});

describe("killParticipation", () => {
  it("praises high participation and flags absence from fights", () => {
    expect(
      killParticipation(makePlayer({ kills: 12, assists: 10 }), makeCtx())
        ?.insight.severity,
    ).toBe("strength"); // 22/28 = 79%
    expect(
      killParticipation(makePlayer({ kills: 4, assists: 6 }), makeCtx())
        ?.insight.severity,
    ).toBe("major"); // 10/28 = 36%
  });

  it("stays silent in low-kill games where the ratio is noise", () => {
    expect(
      killParticipation(makePlayer(), makeCtx({ teamKills: 8 })),
    ).toBeUndefined();
  });
});

describe("impHeadline", () => {
  it("uses IMP as a headline in both directions, silent in the middle", () => {
    expect(
      impHeadline(makePlayer({ imp: 24 }), makeCtx())?.insight.severity,
    ).toBe("strength");
    expect(
      impHeadline(makePlayer({ imp: -18 }), makeCtx())?.insight.severity,
    ).toBe("minor");
    expect(impHeadline(makePlayer({ imp: 0 }), makeCtx())).toBeUndefined();
    expect(
      impHeadline(makePlayer({ imp: undefined }), makeCtx()),
    ).toBeUndefined();
  });
});

describe("supportVision", () => {
  const asSupport = makeCtx({ role: "pos5" });

  it("rates observer wards per 10 minutes for supports", () => {
    expect(
      supportVision(makePlayer({ observerWardsPlaced: 2 }), asSupport)?.insight
        .severity,
    ).toBe("major"); // 2 wards in 45 min ≈ 0.4/10min
    expect(
      supportVision(makePlayer({ observerWardsPlaced: 9 }), asSupport)?.insight
        .severity,
    ).toBe("strength"); // 9 in 45 min = 2.0/10min
  });

  it("never judges cores on wards and never invents a count", () => {
    expect(
      supportVision(makePlayer({ observerWardsPlaced: 2 }), makeCtx()),
    ).toBeUndefined();
    expect(supportVision(makePlayer(), asSupport)).toBeUndefined();
  });
});
