import { describe, expect, it } from "vitest";

import type { PlayerPerformance } from "../domain/match";

import {
  type DetectorContext,
  type Finding,
  deathsTotal,
  farmFlatline,
  farmSpeed,
  killParticipation,
  laneCsDiff,
  laningDeaths,
  laningLastHits,
  rotations,
  supportVision,
  visionGap,
  dropRedundantRotationFinding,
  DETECTORS,
  ROTATIONS_INSIGHT_ID,
} from "./detectors";
import type { RotationDeath } from "./rotationDeath";
import type { RotationKill } from "./rotations";
import {
  makeBenchmark,
  makeBenchmarkMinutes,
  makePlayer,
  makePlayerWithDeaths,
} from "./fixtures";
import { OBSERVATION_ADVICE_BLACKLIST } from "./lessonGate";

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

/**
 * One kill from an enemy rotation, landing in the player's lane on the player
 * unless told otherwise (SPEC-0019). Hero 14 is Pudge, so the dominant-rotator
 * assertions read as the sentence a user would see.
 */
const rotationKill = (
  timeSeconds: number,
  overrides: Partial<RotationKill> = {},
): RotationKill => ({
  timeSeconds,
  killerHeroId: 14,
  victimHeroId: 1,
  inPlayerLane: true,
  byPlayerTeam: false,
  victimIsPlayer: true,
  ...overrides,
});

/** The smallest context that makes `rotations` fire. */
const rotatedCtx = (
  factory: (overrides?: Partial<DetectorContext>) => DetectorContext,
  kills: RotationKill[] = [rotationKill(250), rotationKill(560)],
): DetectorContext => factory({ rotationKills: kills });

/**
 * A context whose team wards leave one 4-minute blackout: an observer at 00:00
 * expires at 06:00, the next lands at 10:00. Takes the ctx factory so the
 * bilingual sweeps below can each build their own.
 */
const darkCtx = (
  factory: (overrides?: Partial<DetectorContext>) => DetectorContext,
): DetectorContext => factory({ role: "pos5", teamObserverTimes: [0, 600] });

/** `count` observers plus `sentries` sentries, spread so no gap ever qualifies. */
function makeWards(
  count: number,
  sentries = 0,
): PlayerPerformance["wardEvents"] {
  return [
    ...Array.from({ length: count }, (_, i) => ({
      timeSeconds: i * 120,
      kind: "observer" as const,
    })),
    ...Array.from({ length: sentries }, (_, i) => ({
      timeSeconds: i * 120 + 30,
      kind: "sentry" as const,
    })),
  ];
}

describe("laningDeaths", () => {
  it("flags 3+ laning deaths as major with real timestamps", () => {
    const finding = laningDeaths(makePlayer(), makeCtx());
    expect(finding?.insight.severity).toBe("major");
    expect(finding?.insight.phase).toBe("laning");
    expect(finding?.insight.timestamps).toEqual([250, 380, 545]);
    expect(finding?.insight.evidence).toContain("4:10");
  });

  // 01-06 (D-03/D-08): the trade-outcome route that would have separated a
  // deliberate trade from a mistake died on its own pre-registered bar
  // (docs/DATA-VERDICTS.md, kill rule (v)) — so a bare death count can no
  // longer carry a causal title or a bare-count focus target.
  it("no longer emits a bare-count focus (01-06, D-03/D-08)", () => {
    const major = laningDeaths(makePlayer(), makeCtx());
    expect(major?.focus).toBeUndefined();
    const minor = laningDeaths(
      makePlayer({ deathTimes: [250, 380] }),
      makeCtx(),
    );
    expect(minor?.insight.severity).toBe("minor");
    expect(minor?.focus).toBeUndefined();
  });

  it("titles no longer assert a cause the count alone cannot support (en)", () => {
    const major = laningDeaths(makePlayer(), makeCtx());
    expect(major?.insight.title).toBe("Multiple deaths in the laning phase");
    const minor = laningDeaths(
      makePlayer({ deathTimes: [250, 380] }),
      makeCtx(),
    );
    expect(minor?.insight.title).toBe("Two deaths in the laning phase");
  });

  it("becomes coaching when ≥2 laning deaths trace to the same rotating hero (SPEC-0005 §1)", () => {
    const finding = laningDeaths(
      makePlayer(),
      makeCtx({
        attributedDeaths: [
          { timeSeconds: 250, killerHeroId: 106, fromRotation: true },
          { timeSeconds: 380, killerHeroId: 106, fromRotation: true },
          { timeSeconds: 545, killerHeroId: 8 },
        ],
      }),
    );
    expect(finding?.insight.kind).toBe("coaching");
    expect(finding?.insight.lesson?.source).toBe("death-attribution");
    expect(finding?.insight.lesson?.why).toContain("Ember Spirit");
  });

  it("stays an observation with killer facts in evidence when the pattern is ambiguous", () => {
    const finding = laningDeaths(
      makePlayer(),
      makeCtx({
        attributedDeaths: [
          { timeSeconds: 250, killerHeroId: 106, fromRotation: true },
          { timeSeconds: 380, killerHeroId: 8 },
          { timeSeconds: 545, killerHeroId: 8 },
        ],
      }),
    );
    expect(finding?.insight.kind).toBe("observation");
    expect(finding?.insight.lesson).toBeUndefined();
    expect(finding?.insight.evidence).toContain("Killed by Juggernaut ×2");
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
  it("judges cs@10 against the bracket's own minute-10 average (SPEC-0009)", () => {
    // The fixture benchmark holds ~63 last hits at 10:00.
    const finding = laningLastHits(
      makePlayer({ lastHitsAtTen: 32 }),
      makeCtx(),
    );
    expect(finding?.insight.severity).toBe("major"); // 32 vs 63 = -49%
    expect(finding?.insight.evidence).toContain("cs@10");
    expect(finding?.insight.evidence).toContain("Legend+Ancient");
    expect(finding?.insight.evidence).toContain("n=4000");
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: 75 }), makeCtx())?.insight
        .severity,
    ).toBe("strength"); // +19%
    // A player AT their bracket's average gets no insight — comparing like
    // with like means average is not a finding.
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: 63 }), makeCtx()),
    ).toBeUndefined();
  });

  it("withdraws the trade-blind verdict on the non-strength path (01.2-03, REPORT-01): a bare comparison, no focus", () => {
    // The laningKills trade-context predicate (docs/specs/0082-laning-trade-context.md)
    // failed its own pre-registered bar (docs/DATA-VERDICTS.md), so the
    // major/minor titles now state only the comparison — no verb of
    // failure — and neither carries a focus, on ANY non-strength slot,
    // regardless of whether the player traded kills for farm or simply had
    // a quiet lane.
    const major = laningLastHits(makePlayer({ lastHitsAtTen: 32 }), makeCtx());
    expect(major?.insight.title).toBe("Cs@10 well below the bracket average");
    expect(major?.insight.title?.toLowerCase()).not.toContain("fell behind");
    expect(major?.focus).toBeUndefined();

    const minor = laningLastHits(makePlayer({ lastHitsAtTen: 55 }), makeCtx());
    expect(minor?.insight.severity).toBe("minor"); // 55 vs 63 = -13%
    expect(minor?.insight.title).toBe("Cs@10 below the bracket average");
    expect(minor?.focus).toBeUndefined();
  });

  it("keeps the strength path unchanged — the shape that must NOT change", () => {
    // The withdrawal only touches the non-strength framing and its focus;
    // a genuine strength keeps its own title and still carries none.
    const strength = laningLastHits(
      makePlayer({ lastHitsAtTen: 75 }),
      makeCtx(),
    );
    expect(strength?.insight.title).toBe("Strong lane economy");
    expect(strength?.insight.kind).toBe("observation");
    expect(strength?.focus).toBeUndefined();
  });

  it("falls back to the role-aware thresholds when the bracket has no minute-10 bucket", () => {
    const noBenchmark = makeCtx({ benchmark: undefined });
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: 32 }), noBenchmark)?.insight
        .severity,
    ).toBe("major");
    expect(
      laningLastHits(makePlayer({ lastHitsAtTen: 60 }), noBenchmark)?.insight
        .severity,
    ).toBe("strength");
    // 40 cs@10 is fine for a pos3 under the heuristic ladder.
    expect(
      laningLastHits(
        makePlayer({ lastHitsAtTen: 40 }),
        makeCtx({ role: "pos3", benchmark: undefined }),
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

describe("farmSpeed", () => {
  it("compares last hits to the bracket average at the same minute", () => {
    const finding = farmSpeed(makePlayer(), makeCtx());
    expect(finding?.insight.severity).toBe("major"); // 170 vs 220 at 35:00 = −23%
    expect(finding?.insight.metric).toEqual({
      value: 170,
      benchmark: 220,
      unit: "cs",
    });
    expect(finding?.insight.id).toBe("mid.farm");
    // The window and the population are both visible in the sentence.
    expect(finding?.insight.evidence).toContain("at 35:00");
    expect(finding?.insight.evidence).toContain("Legend+Ancient");
    expect(finding?.insight.evidence).toContain("all roles");
    expect(finding?.insight.evidence).toContain("n=4000");
    // Duration-dependent goals are not fair goals (SPEC-0009 §C).
    expect(finding?.focus).toBeUndefined();
  });

  it("names the role when the pool is role-filtered", () => {
    const finding = farmSpeed(
      makePlayer(),
      makeCtx({ benchmark: makeBenchmark({ role: "pos1" }) }),
    );
    expect(finding?.insight.evidence).toContain("Legend+Ancient pos1");
    expect(finding?.insight.evidence).not.toContain("all roles");
  });

  it("stays silent on a game too short for a farm comparison", () => {
    expect(
      farmSpeed(makePlayer(), makeCtx({ durationSeconds: 840 })),
    ).toBeUndefined();
  });

  it("stays silent without the player's last-hit series", () => {
    expect(
      farmSpeed(makePlayer({ lastHitsByMinute: undefined }), makeCtx()),
    ).toBeUndefined();
  });

  it("stays silent without a benchmark (no invented reference)", () => {
    expect(
      farmSpeed(makePlayer(), makeCtx({ benchmark: undefined })),
    ).toBeUndefined();
  });
});

describe("deathsTotal", () => {
  it("inverts direction — more deaths than average is the problem", () => {
    expect(
      deathsTotal(makePlayerWithDeaths(10), makeCtx())?.insight.severity,
    ).toBe("major"); // 10 vs 7 = +43%
    expect(
      deathsTotal(makePlayerWithDeaths(4), makeCtx())?.insight.severity,
    ).toBe("strength");
  });

  it("carries the real count, the bracket average, and death timestamps", () => {
    const player = makePlayerWithDeaths(10);
    const finding = deathsTotal(player, makeCtx());
    expect(finding?.insight.evidence).toContain("10 deaths");
    expect(finding?.insight.evidence).toContain("7");
    expect(finding?.insight.timestamps).toEqual(player.deathTimes);
  });

  it("becomes coaching with a higher-pair lesson when both samples allow (SPEC-0005 §3)", () => {
    const finding = deathsTotal(
      makePlayerWithDeaths(10),
      makeCtx({
        higherBenchmark: makeBenchmark({
          bracket: "divine",
          minutes: makeBenchmarkMinutes({ deathsAt35: 5.1, matchCount: 12340 }),
        }),
      }),
    );
    expect(finding?.insight.kind).toBe("coaching");
    expect(finding?.insight.lesson?.source).toBe("bracket-comparison");
    expect(finding?.insight.lesson?.why).toMatch(/n=12340/);
    expect(finding?.insight.lesson?.why).toMatch(/n=4000/);
  });

  it("counts only the deaths inside the benchmark window (SPEC-0009)", () => {
    // A 45-minute game is compared at 35:00. Two of these eleven deaths came
    // after that mark, so the honest count is nine — before SPEC-0009 all
    // eleven were weighed against a benchmark that stops at 35:00.
    const player = makePlayer({
      deaths: 11,
      deathTimes: [250, 380, 545, 700, 900, 1100, 1300, 1500, 2090, 2400, 2600],
    });
    const finding = deathsTotal(player, makeCtx());
    expect(finding?.insight.metric?.value).toBe(9);
    expect(finding?.insight.timestamps).not.toContain(2400);
  });

  it("stays silent on a long game whose death times are unknown", () => {
    // Without timestamps the whole-game total cannot be capped, and comparing
    // it to a 35:00 benchmark is exactly the bias this spec removed.
    expect(
      deathsTotal(
        makePlayer({ deaths: 11, deathTimes: undefined }),
        makeCtx({ durationSeconds: 3000 }),
      ),
    ).toBeUndefined();
    // A game that ended inside the window needs no capping.
    expect(
      deathsTotal(
        makePlayer({ deaths: 11, deathTimes: undefined }),
        makeCtx({ durationSeconds: 1500 }),
      ),
    ).toBeDefined();
  });

  it("stays an observation without the higher-pair benchmark", () => {
    const finding = deathsTotal(makePlayerWithDeaths(10), makeCtx());
    expect(finding?.insight.kind).toBe("observation");
    expect(finding?.insight.lesson).toBeUndefined();
  });

  it("names the whole-game total when the window did not see it all", () => {
    // The player checks the report against a scoreboard showing 11 deaths;
    // evidence that only says "9" reads as a broken tool.
    const finding = deathsTotal(
      makePlayer({
        deaths: 11,
        deathTimes: [
          250, 380, 545, 700, 900, 1100, 1300, 1500, 2090, 2400, 2600,
        ],
      }),
      makeCtx(),
    );
    expect(finding?.insight.evidence).toContain("9 deaths by 35:00");
    expect(finding?.insight.evidence).toContain("11 in the full game");
    // A game that ends inside the window says it once, not twice.
    expect(
      deathsTotal(makePlayerWithDeaths(10), makeCtx())?.insight.evidence,
    ).not.toContain("full game");
  });

  it("never praises a game whose deaths continued past the window", () => {
    // Two deaths by 35:00 beats the 7-death average by far — but this player
    // died four more times losing the game at 41:00. Calling that clean is
    // the false praise the analysis-quality rule exists to prevent.
    const lateCollapse = deathsTotal(
      makePlayer({
        deaths: 6,
        deathTimes: [400, 1200, 2200, 2350, 2420, 2480],
      }),
      makeCtx(),
    );
    expect(lateCollapse).toBeUndefined();
    // The same three deaths, all inside the window, stay a strength.
    expect(
      deathsTotal(
        makePlayer({ deaths: 3, deathTimes: [400, 1200, 2000] }),
        makeCtx(),
      )?.insight.severity,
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

  it("never attaches a metric — there is no bracket-based benchmark for this ratio (CR-02, 01.2 code review)", () => {
    // `statCellsFor()` in ReportView.tsx reads `macro.kill-participation`'s
    // `.metric` to decide whether to render a stat cell, and this detector
    // never sets one — that WAS the CR-02 defect (the cell was permanently
    // dead code). The fix is not to invent one: `HeroBenchmark` carries no
    // per-bracket kill/assist data at all, so there is no honest comparison
    // value to attach. A first attempt used the detector's own 50%
    // calibrated cutoff as a stand-in `benchmark` and broke
    // `reportUncalibrated.test.ts`'s SPEC-0054 proxy-prohibition check — a
    // flat threshold is not a bracket comparison, and `MetricComparison` is
    // documented as carrying exactly that. This test pins the corrected,
    // honest shape so the mistake is not repeated.
    const finding = killParticipation(
      makePlayer({ kills: 4, assists: 6 }),
      makeCtx(),
    );
    expect(finding?.insight.metric).toBeUndefined();
  });
});

describe("SPEC-0051 — the IMP headline is gone from the registry", () => {
  it("has no detector emitting macro.imp", () => {
    const ids = DETECTORS.flatMap((detector) => {
      const finding = detector(makePlayer(), makeCtx());
      return finding === undefined ? [] : [finding.insight.id];
    });
    expect(ids).not.toContain("macro.imp");
  });
});

describe("SPEC-0003 migration — every v1a detector is an observation", () => {
  /** One firing configuration per detector (mirrors the cases above). */
  const firingFindings = (): Finding[] =>
    [
      laningDeaths(makePlayer(), makeCtx()),
      laningDeaths(makePlayer({ deathTimes: [1200, 1800] }), makeCtx()),
      laningLastHits(makePlayer({ lastHitsAtTen: 32 }), makeCtx()),
      laningLastHits(makePlayer({ lastHitsAtTen: 75 }), makeCtx()),
      farmSpeed(makePlayer(), makeCtx()),
      deathsTotal(makePlayerWithDeaths(10), makeCtx()),
      killParticipation(makePlayer({ kills: 4, assists: 6 }), makeCtx()),
      supportVision(
        makePlayer({ wardEvents: makeWards(2) }),
        makeCtx({ role: "pos5" }),
      ),
      visionGap(makePlayer({ wardEvents: makeWards(2) }), darkCtx(makeCtx)),
      rotations(makePlayer(), rotatedCtx(makeCtx)),
    ].filter((f): f is Finding => f !== undefined);

  it("emits kind observation with no lesson, from every detector", () => {
    const findings = firingFindings();
    expect(findings.length).toBe(10);
    for (const { insight } of findings) {
      expect(insight.kind).toBe("observation");
      expect(insight.lesson).toBeUndefined();
    }
  });

  it("carries zero advice in observation text (rule 3 blacklist sweep)", () => {
    for (const { insight } of firingFindings()) {
      const text = `${insight.title} ${insight.evidence}`.toLowerCase();
      for (const phrase of OBSERVATION_ADVICE_BLACKLIST) {
        expect(text).not.toContain(phrase);
      }
    }
  });

  it("every focus candidate is measurable and honestly sourced", () => {
    for (const finding of firingFindings()) {
      if (finding.focus === undefined) continue;
      expect(finding.focus.text.length).toBeGreaterThan(0);
      expect(Number.isFinite(finding.focus.target)).toBe(true);
      expect(["<=", ">="]).toContain(finding.focus.comparator);
    }
  });
});

describe("SPEC-0007 — Ukrainian catalog twins", () => {
  const ukCtx = (overrides: Partial<DetectorContext> = {}): DetectorContext =>
    makeCtx({ locale: "uk", ...overrides });

  it("renders laning deaths in Ukrainian with the same numbers and clocks", () => {
    const finding = laningDeaths(makePlayer(), ukCtx());
    // 01-06 (D-03/D-08): the title states only the count — no causal claim —
    // and no bare-count focus is emitted (see the en tests above).
    expect(finding?.insight.title).toBe("Кілька смертей на лінії");
    expect(finding?.insight.evidence).toBe(
      "3 смерті до 10:00 (о 4:10, 6:20, 9:05).",
    );
    expect(finding?.focus).toBeUndefined();
  });

  it("keeps English hero names inside Ukrainian evidence and lessons", () => {
    const attributedDeaths = [
      { timeSeconds: 250, killerHeroId: 106, fromRotation: true },
      { timeSeconds: 380, killerHeroId: 106, fromRotation: true },
      { timeSeconds: 545, killerHeroId: 8 },
    ];
    const coaching = laningDeaths(makePlayer(), ukCtx({ attributedDeaths }));
    expect(coaching?.insight.lesson?.why).toContain("Ember Spirit");
    expect(coaching?.insight.lesson?.why).toContain("смертей до 10:00");

    const observed = laningDeaths(
      makePlayer(),
      ukCtx({
        attributedDeaths: [
          { timeSeconds: 250, killerHeroId: 106, fromRotation: true },
          { timeSeconds: 380, killerHeroId: 8 },
          { timeSeconds: 545, killerHeroId: 8 },
        ],
      }),
    );
    expect(observed?.insight.evidence).toContain("Вбивали: Juggernaut ×2");
  });

  it("keeps English bracket names and metric shorthands in Ukrainian evidence", () => {
    const farm = farmSpeed(makePlayer(), ukCtx());
    expect(farm?.insight.evidence).toContain("Legend+Ancient");
    expect(farm?.insight.evidence).toContain("170");
    const deaths = deathsTotal(makePlayerWithDeaths(10), ukCtx());
    expect(deaths?.insight.evidence).toBe(
      "10 смертей до 35:00 проти ~7 у середньому для legend на цьому герої.",
    );
  });

  it("uses Ukrainian 3-form plurals in evidence", () => {
    // 2 deaths → "смерті" (few); the en fixture's 3 deaths → "смерті" too,
    // so pin the 1-death path via deathsTotal's benchmark (7 → "смертей").
    const finding = deathsTotal(makePlayerWithDeaths(10), ukCtx());
    expect(finding?.focus?.text).toBe(
      "Щонайбільше 7 смертей до 35:00 наступної гри.",
    );
  });

  it("carries zero advice in Ukrainian observation text (rule 3 sweep)", () => {
    const findings = [
      laningDeaths(makePlayer(), ukCtx()),
      laningDeaths(makePlayer({ deathTimes: [1200, 1800] }), ukCtx()),
      laningLastHits(makePlayer({ lastHitsAtTen: 32 }), ukCtx()),
      laningLastHits(makePlayer({ lastHitsAtTen: 75 }), ukCtx()),
      farmSpeed(makePlayer(), ukCtx()),
      deathsTotal(makePlayerWithDeaths(10), ukCtx()),
      killParticipation(makePlayer({ kills: 4, assists: 6 }), ukCtx()),
      supportVision(
        makePlayer({ wardEvents: makeWards(2) }),
        ukCtx({ role: "pos5" }),
      ),
      visionGap(makePlayer({ wardEvents: makeWards(2) }), darkCtx(ukCtx)),
    ].filter((f): f is Finding => f !== undefined);
    expect(findings.length).toBe(9);
    for (const { insight, focus } of findings) {
      const text =
        `${insight.title} ${insight.evidence} ${focus?.text ?? ""}`.toLowerCase();
      for (const phrase of OBSERVATION_ADVICE_BLACKLIST) {
        expect(text).not.toContain(phrase);
      }
    }
  });
});

describe("supportVision", () => {
  const asSupport = makeCtx({ role: "pos5" });

  it("rates observer wards per 10 minutes for supports", () => {
    expect(
      supportVision(makePlayer({ wardEvents: makeWards(2) }), asSupport)
        ?.insight.severity,
    ).toBe("major"); // 2 wards in 45 min ≈ 0.4/10min
    expect(
      supportVision(makePlayer({ wardEvents: makeWards(9) }), asSupport)
        ?.insight.severity,
    ).toBe("strength"); // 9 in 45 min = 2.0/10min
  });

  it("never judges cores on wards and never invents a count", () => {
    expect(
      supportVision(makePlayer({ wardEvents: makeWards(2) }), makeCtx()),
    ).toBeUndefined();
    expect(supportVision(makePlayer(), asSupport)).toBeUndefined();
  });

  it("names sentries without letting them move the rate (SPEC-0025 §B)", () => {
    const withSentries = supportVision(
      makePlayer({ wardEvents: makeWards(2, 15) }),
      asSupport,
    );
    expect(withSentries?.insight.evidence).toContain("15 sentries");
    // 17 ward events, but the verdict is still the 2 observers'.
    expect(withSentries?.insight.severity).toBe("major");
  });
});

describe("visionGap (SPEC-0025 §A)", () => {
  const asSupport = (
    teamObserverTimes: number[],
    overrides: Partial<DetectorContext> = {},
  ): DetectorContext =>
    makeCtx({ role: "pos5", teamObserverTimes, ...overrides });

  it("names the stretch with no observer alive, and what bracketed it", () => {
    const finding = visionGap(
      makePlayer({
        wardEvents: [
          { timeSeconds: 20, kind: "observer" },
          { timeSeconds: 300, kind: "sentry" },
        ],
      }),
      asSupport([20, 600, 900, 1200], { durationSeconds: 1800 }),
    );
    // The 00:20 ward expires at 06:20; the next lands at 10:00 — 3:40 dark.
    expect(finding?.insight.severity).toBe("minor");
    expect(finding?.insight.evidence).toContain("6:20");
    expect(finding?.insight.evidence).toContain("10:00");
    expect(finding?.insight.evidence).toContain("3:40");
    // Deliberately 1-of-4 rather than n-of-n: distinct numbers catch the two
    // ways this sentence can lie — the arguments swapped, or the player's
    // sentry counted as vision they provided.
    expect(finding?.insight.evidence).toContain("1 of your team's 4 observers");
    expect(finding?.insight.timestamps).toEqual([20, 600]);
    expect(finding?.focus).toBeUndefined();
  });

  it("calls a full ward cycle in the dark major", () => {
    expect(
      visionGap(
        makePlayer({ wardEvents: makeWards(1) }),
        asSupport([0, 800], { durationSeconds: 1800 }),
      )?.insight.severity,
    ).toBe("major"); // 6:00 → 13:20 is 7:20 dark
  });

  it("stays silent for cores — the team's warding is not their report", () => {
    expect(
      visionGap(
        makePlayer({ wardEvents: makeWards(2) }),
        makeCtx({ role: "pos1", teamObserverTimes: [20, 540] }),
      ),
    ).toBeUndefined();
  });

  it("stays silent on gaps shorter than half a ward cycle", () => {
    expect(
      visionGap(
        makePlayer({ wardEvents: makeWards(2) }),
        asSupport([0, 420], { durationSeconds: 1800 }),
      ),
    ).toBeUndefined(); // 60s dark
  });

  it("never reports the stretch the match itself ended", () => {
    // One ward at 00:00 in a 30-minute game: 24 minutes of darkness, all of it
    // after the last placement, so there is nothing to report.
    expect(
      visionGap(
        makePlayer({ wardEvents: makeWards(1) }),
        asSupport([0], { durationSeconds: 1800 }),
      ),
    ).toBeUndefined();
    // …and a team that never warded at all is supportVision's story, not this one.
    expect(
      visionGap(makePlayer({ wardEvents: [] }), asSupport([])),
    ).toBeUndefined();
  });

  it("reports the pre-first-ward stretch without inventing a previous ward", () => {
    const finding = visionGap(
      makePlayer({ wardEvents: makeWards(1) }),
      asSupport([932, 1000], { durationSeconds: 2296 }),
    );
    expect(finding?.insight.evidence).toContain("15:32");
    expect(finding?.insight.evidence).not.toContain("previous");
    expect(finding?.insight.timestamps).toEqual([932]);
  });

  it("keeps a pre-horn ward in the series and renders its clock as negative", () => {
    const finding = visionGap(
      makePlayer({ wardEvents: makeWards(1) }),
      asSupport([-50, 700], { durationSeconds: 1800 }),
    );
    // A ward placed 50 s before the horn is real vision that expires at 5:10,
    // so it both suppresses a head window and bounds the next one.
    expect(finding?.insight.severity).toBe("major");
    expect(finding?.insight.evidence).toContain("5:10");
    expect(finding?.insight.evidence).toContain("-0:50");
  });

  it("stays silent when a teammate's ward data is missing", () => {
    expect(
      visionGap(
        makePlayer({ wardEvents: makeWards(2) }),
        makeCtx({ role: "pos5", teamObserverTimes: undefined }),
      ),
    ).toBeUndefined();
  });
});

/**
 * A cumulative CS series that stalls between two minutes and otherwise tracks
 * `rate` per minute. Built here rather than in fixtures.ts because the stall is
 * the variable under test — a shared fixture would hide it.
 */
function seriesWithStall(
  stallFrom: number,
  stallTo: number,
  rate = 6,
  length = 46,
): number[] {
  return Array.from({ length }, (_, minute) => {
    if (minute <= stallFrom) return minute * rate;
    if (minute <= stallTo) return stallFrom * rate;
    return stallFrom * rate + (minute - stallTo) * rate;
  });
}

describe("farmFlatline", () => {
  // Bracket default is linear to 220 by 35:00 ≈ 6.29 cs/min, comfortably above
  // the "was anyone farming" floor.
  it("localizes a stall in time and names it as a clock range", () => {
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 16) });
    const insight = farmFlatline(player, makeCtx())?.insight;
    expect(insight?.id).toBe("mid.farm-flatline");
    expect(insight?.severity).toBe("major");
    expect(insight?.kind).toBe("observation");
    expect(insight?.evidence).toContain("12:00");
    expect(insight?.evidence).toContain("16:00");
  });

  it("reports the stall's real end, not a longer window that still passes", () => {
    // After 16:00 this player farms at exactly the bracket rate, so 12:00–18:00
    // also clears the threshold. Reporting it would claim a stall two minutes
    // longer than the one that happened.
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 16) });
    expect(farmFlatline(player, makeCtx())?.insight.evidence).not.toContain(
      "18:00",
    );
  });

  it("extends a plateau to its full width instead of stopping at the minimum", () => {
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 20) });
    const evidence = farmFlatline(player, makeCtx())?.insight.evidence;
    expect(evidence).toContain("12:00");
    expect(evidence).toContain("20:00");
  });

  it("stays silent on a brief dip the player farms straight back out of", () => {
    // Flat 12:00–14:00, then recovering faster than the bracket. Every
    // four-minute window containing the dip also contains enough recovery to
    // clear the threshold, so nothing is reported — which is what the minimum
    // window is for: two lost minutes are a fight, not a farming problem.
    const player = makePlayer({
      lastHitsByMinute: Array.from({ length: 46 }, (_, minute) =>
        minute <= 12 ? minute * 6 : minute <= 14 ? 72 : 72 + (minute - 14) * 12,
      ),
    });
    expect(farmFlatline(player, makeCtx())).toBeUndefined();
  });

  it("never reports a window shorter than the minimum, whatever the shape", () => {
    // A three-minute stall still fires — gaining 6 where the bracket gains 25
    // is a real deficit — but the window it names is four minutes wide, so the
    // number in the report always describes at least that much game.
    const player = makePlayer({
      lastHitsByMinute: Array.from({ length: 46 }, (_, minute) =>
        minute <= 12 ? minute * 6 : minute <= 15 ? 72 : 72 + (minute - 15) * 6,
      ),
    });
    const evidence = farmFlatline(player, makeCtx())?.insight.evidence ?? "";
    const [from, to] = evidence
      .slice(0, evidence.indexOf(":", evidence.indexOf("–")) + 3)
      .split("–")
      .map((clock) => Number(clock.split(":")[0]));
    expect(to! - from!).toBeGreaterThanOrEqual(4);
  });

  it("stays silent when the bracket was not farming either", () => {
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 16) });
    // 35 cs by 35:00 = 1 cs/min, under the floor: "behind" measures nothing.
    const ctx = makeCtx({
      benchmark: makeBenchmark({
        minutes: makeBenchmarkMinutes({ lastHitsAt35: 35 }),
      }),
    });
    expect(farmFlatline(player, ctx)).toBeUndefined();
  });

  it("never judges a support on creeps, and never invents a series", () => {
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 16) });
    expect(farmFlatline(player, makeCtx({ role: "pos5" }))).toBeUndefined();
    expect(
      farmFlatline(makePlayer({ lastHitsByMinute: undefined }), makeCtx()),
    ).toBeUndefined();
  });

  it("stays silent without a benchmark to compare the window against", () => {
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 16) });
    expect(
      farmFlatline(player, makeCtx({ benchmark: undefined })),
    ).toBeUndefined();
  });

  it("names deaths inside the window when they are frequent enough", () => {
    const player = makePlayer({
      lastHitsByMinute: seriesWithStall(12, 16),
      deathTimes: [800, 900], // 13:20 and 15:00 — 2 deaths over a 4-minute window
    });
    const insight = farmFlatline(player, makeCtx())?.insight;
    expect(insight?.evidence).toContain("13:20");
    expect(insight?.timestamps).toEqual([800, 900]);
  });

  it("does not mention deaths that fall outside the window", () => {
    const player = makePlayer({
      lastHitsByMinute: seriesWithStall(12, 16),
      deathTimes: [250, 2000],
    });
    const insight = farmFlatline(player, makeCtx())?.insight;
    expect(insight?.timestamps).toEqual([]);
    expect(insight?.evidence).not.toContain("4:10");
  });

  it("emits no advice in either locale", () => {
    const player = makePlayer({ lastHitsByMinute: seriesWithStall(12, 16) });
    for (const locale of ["en", "uk"] as const) {
      const insight = farmFlatline(player, makeCtx({ locale }))?.insight;
      const text =
        `${insight?.title ?? ""} ${insight?.evidence ?? ""}`.toLowerCase();
      for (const phrase of OBSERVATION_ADVICE_BLACKLIST) {
        expect(text).not.toContain(phrase);
      }
    }
  });
});

describe("laneCsDiff", () => {
  const opponent = (lastHitsAtTen: number | undefined): PlayerPerformance =>
    makePlayer({
      steamAccountId: 999,
      heroId: 14,
      isRadiant: false,
      lastHitsAtTen,
    });

  it("compares cs@10 against the real lane opponent, not a bracket average", () => {
    const insight = laneCsDiff(
      makePlayer({ lastHitsAtTen: 30 }),
      makeCtx({ laneOpponent: opponent(52) }),
    )?.insight;
    expect(insight?.id).toBe("laning.lane-cs-diff");
    expect(insight?.severity).toBe("minor"); // 22 behind — under the major bar
    expect(insight?.evidence).toContain("30");
    expect(insight?.evidence).toContain("52");
    expect(insight?.evidence).toContain("Pudge"); // heroId 14
  });

  it("withdraws the trade-blind verdict on the behind branch (01.2-03, REPORT-01): a bare comparison, same class fix as laningLastHits", () => {
    // The CLASS fix, not a per-hero one: the same laningKills predicate that
    // withdrew laningLastHits's framing also withdraws laneCsDiff's, on
    // BOTH severities the "behind" title covers.
    const minor = laneCsDiff(
      makePlayer({ lastHitsAtTen: 30 }),
      makeCtx({ laneOpponent: opponent(52) }),
    )?.insight;
    expect(minor?.title).toBe("Cs@10 below your lane opponent");
    expect(minor?.title?.toLowerCase()).not.toContain("lost");

    const major = laneCsDiff(
      makePlayer({ lastHitsAtTen: 20 }),
      makeCtx({ laneOpponent: opponent(55) }),
    )?.insight;
    expect(major?.severity).toBe("major");
    expect(major?.title).toBe("Cs@10 below your lane opponent");
  });

  it("escalates to major only when the lane was truly lost", () => {
    expect(
      laneCsDiff(
        makePlayer({ lastHitsAtTen: 20 }),
        makeCtx({ laneOpponent: opponent(55) }),
      )?.insight.severity,
    ).toBe("major"); // 35 behind
  });

  it("calls a clear win a strength", () => {
    expect(
      laneCsDiff(
        makePlayer({ lastHitsAtTen: 60 }),
        makeCtx({ laneOpponent: opponent(30) }),
      )?.insight.severity,
    ).toBe("strength");
  });

  it("stays silent on a gap too small to mean anything", () => {
    expect(
      laneCsDiff(
        makePlayer({ lastHitsAtTen: 45 }),
        makeCtx({ laneOpponent: opponent(38) }),
      ),
    ).toBeUndefined();
  });

  it("stays silent when the pairing or either number is missing", () => {
    expect(
      laneCsDiff(makePlayer({ lastHitsAtTen: 30 }), makeCtx()),
    ).toBeUndefined();
    expect(
      laneCsDiff(
        makePlayer({ lastHitsAtTen: undefined }),
        makeCtx({ laneOpponent: opponent(52) }),
      ),
    ).toBeUndefined();
    expect(
      laneCsDiff(
        makePlayer({ lastHitsAtTen: 30 }),
        makeCtx({ laneOpponent: opponent(undefined) }),
      ),
    ).toBeUndefined();
  });

  it("never judges a support on creeps", () => {
    expect(
      laneCsDiff(
        makePlayer({ lastHitsAtTen: 30 }),
        makeCtx({ role: "pos5", laneOpponent: opponent(52) }),
      ),
    ).toBeUndefined();
  });

  it("emits no advice in either locale", () => {
    for (const locale of ["en", "uk"] as const) {
      for (const mine of [20, 60]) {
        const insight = laneCsDiff(
          makePlayer({ lastHitsAtTen: mine }),
          makeCtx({ locale, laneOpponent: opponent(45) }),
        )?.insight;
        const text =
          `${insight?.title ?? ""} ${insight?.evidence ?? ""}`.toLowerCase();
        for (const phrase of OBSERVATION_ADVICE_BLACKLIST) {
          expect(text).not.toContain(phrase);
        }
      }
    }
  });
});

describe("rotations (SPEC-0019 §B)", () => {
  it("is silent when the payload could not build a kill log", () => {
    expect(rotations(makePlayer(), makeCtx())).toBeUndefined();
  });

  it("is silent at one kill in the player's lane, and fires at two", () => {
    const one = rotatedCtx(makeCtx, [rotationKill(250)]);
    expect(rotations(makePlayer(), one)).toBeUndefined();
    expect(rotations(makePlayer(), rotatedCtx(makeCtx))).toBeDefined();
  });

  it("counts only ENEMY rotations that landed in the player's own lane", () => {
    // Four kills, none of which the trigger may count: two by the player's own
    // team, two in other lanes. A detector that summed the log would fire here.
    const elsewhere = rotatedCtx(makeCtx, [
      rotationKill(250, { byPlayerTeam: true }),
      rotationKill(300, { byPlayerTeam: true }),
      rotationKill(400, { inPlayerLane: false, victimIsPlayer: false }),
      rotationKill(500, { inPlayerLane: false, victimIsPlayer: false }),
    ]);
    expect(rotations(makePlayer(), elsewhere)).toBeUndefined();
  });

  it("is an observation with no focus and no lesson", () => {
    const finding = rotations(makePlayer(), rotatedCtx(makeCtx));
    expect(finding?.insight.kind).toBe("observation");
    expect(finding?.insight.severity).toBe("minor");
    expect(finding?.insight.phase).toBe("macro");
    expect(finding?.insight.lesson).toBeUndefined();
    // No focus is a contract, not an omission: it is what keeps this detector
    // from contending for `pickFocus` (SPEC-0019 §B).
    expect(finding?.focus).toBeUndefined();
  });

  it("states the count, the clocks and both whole-map numbers", () => {
    const finding = rotations(
      makePlayer(),
      rotatedCtx(makeCtx, [
        rotationKill(250),
        rotationKill(560),
        rotationKill(700, { byPlayerTeam: true, victimIsPlayer: false }),
      ]),
    );
    expect(finding?.insight.evidence).toBe(
      "2 kills from enemy rotations landed in your lane before 15:00 " +
        "(4:10, 9:20). Most active: Pudge (2). Across the map: 2 kills from " +
        "their rotations against 1 from yours.",
    );
    expect(finding?.insight.timestamps).toEqual([250, 560]);
  });

  it("names no dominant rotator when no hero did it twice", () => {
    const finding = rotations(
      makePlayer(),
      rotatedCtx(makeCtx, [
        rotationKill(250),
        rotationKill(560, { killerHeroId: 106 }),
      ]),
    );
    // Naming a "most active" hero out of two who each did it once would be a
    // pattern claim the data does not carry.
    expect(finding?.insight.evidence).not.toContain("Most active");
    expect(finding?.insight.evidence).not.toContain("Pudge");
  });

  it("renders in Ukrainian with the same numbers and clocks", () => {
    const finding = rotations(
      makePlayer(),
      makeCtx({
        locale: "uk",
        rotationKills: [rotationKill(250), rotationKill(560)],
      }),
    );
    expect(finding?.insight.title).toBe("Ротації у твою лінію");
    expect(finding?.insight.evidence).toBe(
      "У твоїй лінії до 15:00 — 2 вбивства з ворожих ротацій (о 4:10, 9:20). " +
        "Найактивніший — Pudge (2). По всій карті: 2 вбивства з їхніх ротацій " +
        "проти 0 з ваших.",
    );
  });
});

describe("dropRedundantRotationFinding (SPEC-0019 §C)", () => {
  const rotationFinding = (): Finding =>
    rotations(makePlayer(), rotatedCtx(makeCtx)) as Finding;

  const laningFinding = (kind: "coaching" | "observation"): Finding => ({
    insight: {
      id: "laning.deaths",
      phase: "laning",
      severity: "major",
      kind,
      title: "t",
      evidence: "e",
      timestamps: [],
    },
  });

  const kills = [rotationKill(250), rotationKill(560)];

  it("drops the rotation finding when it only repeats the player's own deaths", () => {
    const kept = dropRedundantRotationFinding(
      [laningFinding("coaching"), rotationFinding()],
      kills,
    );
    expect(kept.map((f) => f.insight.id)).toEqual(["laning.deaths"]);
  });

  it("keeps it when a teammate is among the victims", () => {
    const withTeammate = [
      rotationKill(250),
      rotationKill(560, { victimIsPlayer: false, victimHeroId: 5 }),
    ];
    const kept = dropRedundantRotationFinding(
      [laningFinding("coaching"), rotationFinding()],
      withTeammate,
    );
    expect(kept.map((f) => f.insight.id)).toContain(ROTATIONS_INSIGHT_ID);
  });

  it("keeps it when a kill falls outside the window laning.deaths reports", () => {
    // `laning.deaths` prints deaths before 10:00; a rotation kill at 12:40 was
    // never in that list, so calling it a repeat would drop a fact the player
    // has not read anywhere.
    const late = [rotationKill(250), rotationKill(760)];
    const kept = dropRedundantRotationFinding(
      [laningFinding("coaching"), rotationFinding()],
      late,
    );
    expect(kept.map((f) => f.insight.id)).toContain(ROTATIONS_INSIGHT_ID);
  });

  it("keeps it when laning deaths taught nothing", () => {
    // An observation prints the clocks but explains none of them, so the map
    // fact still adds something the player did not just read.
    const kept = dropRedundantRotationFinding(
      [laningFinding("observation"), rotationFinding()],
      kills,
    );
    expect(kept.map((f) => f.insight.id)).toContain(ROTATIONS_INSIGHT_ID);
  });

  it("is a no-op when there is no kill log", () => {
    const findings = [laningFinding("coaching"), rotationFinding()];
    expect(dropRedundantRotationFinding(findings, undefined)).toEqual(findings);
  });

  // The SPEC-0029 route: `macro.rotation-death` teaches the player's own
  // rotation deaths with positions, and the windows match (both cut at
  // 15:00), so the check is per-death coverage, not phase.
  const rotationDeathFinding = (): Finding => ({
    insight: {
      id: "macro.rotation-death",
      phase: "macro",
      severity: "minor",
      kind: "coaching",
      title: "t",
      evidence: "e",
      timestamps: [],
    },
  });

  const rotationDeathAt = (timeSeconds: number): RotationDeath => ({
    timeSeconds,
    killerHeroId: 9,
    sourceRegion: "mid",
    killRegion: "bottom",
    dwellFromSeconds: timeSeconds - 140,
    departedAtSeconds: timeSeconds - 40,
    absenceSeconds: 40,
  });

  it("drops the observation when rotation-death judged every in-lane kill (SPEC-0029)", () => {
    // No laning.deaths at all — the new route stands on its own.
    const kept = dropRedundantRotationFinding(
      [rotationDeathFinding(), rotationFinding()],
      kills,
      [rotationDeathAt(250), rotationDeathAt(560)],
    );
    expect(kept.map((f) => f.insight.id)).toEqual(["macro.rotation-death"]);
  });

  it("keeps the observation when an in-lane kill was not among the judged deaths", () => {
    // The 560 kill failed a finder clause — the observation still tells the
    // player something the coaching insight did not.
    const kept = dropRedundantRotationFinding(
      [rotationDeathFinding(), rotationFinding()],
      kills,
      [rotationDeathAt(250)],
    );
    expect(kept.map((f) => f.insight.id)).toContain(ROTATIONS_INSIGHT_ID);
  });

  it("ignores judged deaths when the rotation-death insight did not fire", () => {
    // Judged-but-silent (e.g. trimmed elsewhere) must not delete the fact.
    const kept = dropRedundantRotationFinding(
      [laningFinding("observation"), rotationFinding()],
      kills,
      [rotationDeathAt(250), rotationDeathAt(560)],
    );
    expect(kept.map((f) => f.insight.id)).toContain(ROTATIONS_INSIGHT_ID);
  });
});
