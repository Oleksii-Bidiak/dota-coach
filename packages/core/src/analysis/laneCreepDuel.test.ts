import { describe, expect, it } from "vitest";

import type { Match, PlayerPerformance } from "../domain/match";
import type { DuelBenchmark } from "../domain/duelBenchmark";
import type { MatchPlayback } from "../domain/playback";
import type { Role } from "../domain/player";
import type { DerivedCreepDeath } from "../domain/replayDerived";
import { analyzeMatch } from "./analyze";
import {
  laneCreepDuel,
  LANE_CREEP_DUEL_INSIGHT_ID,
  LANE_CS_DIFF_INSIGHT_ID,
  type DetectorContext,
} from "./detectors";
import {
  makeBenchmark,
  makeMatch,
  makePlayer,
  TARGET_STEAM_ID,
} from "./fixtures";
import { findLaneCreepDuel, type LaneCreepDuel } from "./laneCreepDuel";
import { validateReportLessonGate } from "./lessonGate";
import { regionAt } from "./regions";

const VIEWER_HERO = 1;
const OPPONENT_HERO = 6;

/**
 * Two points chosen so the test never restates the region geometry: the
 * assertions below check `regionAt` agrees, so a re-calibration of the
 * corridor constants fails HERE with a clear message instead of silently
 * turning every duel event into a jungle kill.
 */
const IN_LANE: [number, number] = [160, 80];
const OUT_OF_LANE: [number, number] = [120, 90];

/** A creep death with only the fields the duel reads. */
function death(
  over: Partial<DerivedCreepDeath> & { timeSeconds: number },
): DerivedCreepDeath {
  return {
    target: "npc_dota_creep_goodguys_ranged",
    attackerHeroId: OPPONENT_HERO,
    attackerIsIllusion: false,
    isDeny: false,
    value: 0,
    lastHits: 0,
    eventLocation: 0,
    neutralCampType: 0,
    clockSeconds: Math.round(over.timeSeconds),
    ...over,
  };
}

/**
 * Both heroes in the lane, and optionally the viewer walking out of it at
 * `viewerLeavesAt`.
 *
 * A viewer parked outside the lane for the WHOLE phase is not the case worth
 * testing, and the first version of this fixture got that wrong: their own
 * last hits are placed at their own position, so they fall outside the lane
 * too and the duel has nothing left to judge. The real shape is a player who
 * farmed the lane and then left it.
 */
function playback(
  options: {
    viewerLeavesAt?: number;
    opponentAt?: [number, number];
  } = {},
): MatchPlayback {
  const at = (
    heroId: number,
    positions: [number, number, number][],
  ): MatchPlayback["players"][number] => ({
    steamAccountId: heroId * 1000,
    heroId,
    isRadiant: heroId === VIEWER_HERO,
    positions: positions.map(([timeSeconds, x, y]) => ({ timeSeconds, x, y })),
  });
  const [ox, oy] = options.opponentAt ?? IN_LANE;
  return {
    matchId: 1,
    durationSeconds: 2400,
    players: [
      at(VIEWER_HERO, [
        [0, ...IN_LANE],
        ...(options.viewerLeavesAt === undefined
          ? []
          : ([[options.viewerLeavesAt, ...OUT_OF_LANE]] as [
              number,
              number,
              number,
            ][])),
      ]),
      at(OPPONENT_HERO, [[0, ox, oy]]),
    ],
  };
}

/**
 * `mine` last hits for the viewer and `theirs` for the opponent, plus
 * `denies` of the viewer's own creeps — every event inside the laning window
 * and one second apart so the order is unambiguous.
 */
function duelOf(counts: {
  mine: number;
  theirs: number;
  denies?: number;
  /** Match clock at which the viewer walks out of the lane. */
  viewerLeavesAt?: number;
}): LaneCreepDuel | undefined {
  const deaths: DerivedCreepDeath[] = [];
  let clock = 60;
  for (let i = 0; i < counts.mine; i += 1) {
    deaths.push(
      death({ timeSeconds: (clock += 1), attackerHeroId: VIEWER_HERO }),
    );
  }
  for (let i = 0; i < counts.theirs; i += 1) {
    deaths.push(death({ timeSeconds: (clock += 1) }));
  }
  for (let i = 0; i < (counts.denies ?? 0); i += 1) {
    deaths.push(
      death({
        timeSeconds: (clock += 1),
        attackerHeroId: VIEWER_HERO,
        isDeny: true,
      }),
    );
  }
  return findLaneCreepDuel({
    creepDeaths: deaths,
    playback: playback(
      counts.viewerLeavesAt === undefined
        ? {}
        : { viewerLeavesAt: counts.viewerLeavesAt },
    ),
    viewerHeroId: VIEWER_HERO,
    opponentHeroId: OPPONENT_HERO,
    lane: "bottom",
  });
}

describe("findLaneCreepDuel", () => {
  it("places both fixture points where the test claims they are", () => {
    expect(regionAt(...IN_LANE)).toBe("bottom");
    expect(regionAt(...OUT_OF_LANE)).not.toBe("bottom");
  });

  it("counts the two sides and the deny chances", () => {
    const duel = duelOf({ mine: 4, theirs: 10, denies: 2 });
    expect(duel).toMatchObject({
      contested: 14,
      viewerLastHits: 4,
      opponentLastHits: 10,
      gap: -6,
      // Every creep the opponent last-hit was one of the viewer's own, so the
      // deny denominator is those 10 plus the 2 actually denied.
      denyChances: 12,
      viewerDenies: 2,
      lostOnLastHits: true,
    });
  });

  it("stays silent below the contested minimum", () => {
    expect(duelOf({ mine: 3, theirs: 8 })).toBeUndefined();
  });

  it("does not call a level duel lost", () => {
    const duel = duelOf({ mine: 8, theirs: 8, denies: 6 });
    expect(duel?.lostOnLastHits).toBe(false);
    expect(duel?.lostOnDenies).toBe(false);
  });

  it("loses the deny half on a rate at or below the bar", () => {
    // 12 chances, 0 denied — the 14.1% corpus class that denies nothing.
    const duel = duelOf({ mine: 8, theirs: 12, denies: 0 });
    expect(duel?.denyRate).toBe(0);
    expect(duel?.lostOnDenies).toBe(true);
    expect(duel?.lostOnLastHits).toBe(false);
  });

  it("leaves the deny half unjudged below the chance minimum", () => {
    const duel = duelOf({ mine: 14, theirs: 4, denies: 0 });
    expect(duel?.denyChances).toBe(4);
    expect(duel?.denyRate).toBeUndefined();
    expect(duel?.lostOnDenies).toBe(false);
  });

  it("separates standing in the lane from being away", () => {
    expect(duelOf({ mine: 4, theirs: 10 })).toMatchObject({
      located: 10,
      stoodThere: 10,
    });
    // duelOf lays the viewer's 4 last hits at 61–64 and the opponent's 10 at
    // 65–74, so leaving at 65 keeps the viewer's own farm inside the duel and
    // puts them away for every creep the opponent took.
    expect(duelOf({ mine: 4, theirs: 10, viewerLeavesAt: 65 })).toMatchObject({
      contested: 14,
      located: 10,
      stoodThere: 0,
    });
  });

  it("ignores everything that is not a ranged lane creep", () => {
    const deaths = [
      ...Array.from({ length: 12 }, (_, i) =>
        death({ timeSeconds: 100 + i, target: "npc_dota_creep_badguys_melee" }),
      ),
      ...Array.from({ length: 12 }, (_, i) =>
        death({ timeSeconds: 200 + i, target: "npc_dota_neutral_mud_golem" }),
      ),
    ];
    expect(
      findLaneCreepDuel({
        creepDeaths: deaths,
        playback: playback(),
        viewerHeroId: VIEWER_HERO,
        opponentHeroId: OPPONENT_HERO,
        lane: "bottom",
      }),
    ).toBeUndefined();
  });

  it("ignores ranged creeps that died after the laning phase", () => {
    const deaths = Array.from({ length: 14 }, (_, i) =>
      death({ timeSeconds: 601 + i }),
    );
    expect(
      findLaneCreepDuel({
        creepDeaths: deaths,
        playback: playback(),
        viewerHeroId: VIEWER_HERO,
        opponentHeroId: OPPONENT_HERO,
        lane: "bottom",
      }),
    ).toBeUndefined();
  });

  it("excludes kills made by a unit the hero owns, which cannot be placed", () => {
    const deaths = [
      ...Array.from({ length: 14 }, (_, i) =>
        death({
          timeSeconds: 100 + i,
          attackerUnit: "npc_dota_lone_druid_bear1",
        }),
      ),
    ];
    expect(
      findLaneCreepDuel({
        creepDeaths: deaths,
        playback: playback(),
        viewerHeroId: VIEWER_HERO,
        opponentHeroId: OPPONENT_HERO,
        lane: "bottom",
      }),
    ).toBeUndefined();
  });

  it("excludes kills the killer made outside the pair's lane", () => {
    // The opponent farms the jungle; those creeps are not this lane's duel.
    expect(
      findLaneCreepDuel({
        creepDeaths: Array.from({ length: 14 }, (_, i) =>
          death({ timeSeconds: 100 + i }),
        ),
        playback: playback({ opponentAt: OUT_OF_LANE }),
        viewerHeroId: VIEWER_HERO,
        opponentHeroId: OPPONENT_HERO,
        lane: "bottom",
      }),
    ).toBeUndefined();
  });

  it("cannot judge without positions for both players", () => {
    const deaths = Array.from({ length: 14 }, (_, i) =>
      death({ timeSeconds: 100 + i }),
    );
    const noViewer: MatchPlayback = {
      ...playback(),
      players: playback().players.filter((p) => p.heroId !== VIEWER_HERO),
    };
    expect(
      findLaneCreepDuel({
        creepDeaths: deaths,
        playback: noViewer,
        viewerHeroId: VIEWER_HERO,
        opponentHeroId: OPPONENT_HERO,
        lane: "bottom",
      }),
    ).toBeUndefined();
  });
});

const OPPONENT: PlayerPerformance = {
  steamAccountId: 6000,
  heroId: OPPONENT_HERO,
  isRadiant: false,
  won: true,
  role: "pos1",
  kills: 4,
  deaths: 1,
  assists: 3,
  goldPerMinute: 600,
  experiencePerMinute: 620,
  lastHits: 300,
  denies: 20,
};

const ctxWith = (duel: LaneCreepDuel | undefined): DetectorContext =>
  ({
    durationSeconds: 2400,
    bracket: "legend",
    role: "pos1",
    locale: "en",
    teamKills: 20,
    attributedDeaths: [],
    enemyHeroIds: [OPPONENT_HERO],
    laneOpponent: OPPONENT,
    ...(duel === undefined ? {} : { laneCreepDuel: duel }),
  }) as DetectorContext;

const VIEWER_PLAYER = {
  heroId: VIEWER_HERO,
  isRadiant: true,
} as PlayerPerformance;

describe("laneCreepDuel detector", () => {
  it("teaches with a lesson when the mechanism is in the data", () => {
    const finding = laneCreepDuel(
      VIEWER_PLAYER,
      ctxWith(duelOf({ mine: 4, theirs: 10, denies: 2 })),
    );
    expect(finding?.insight.kind).toBe("coaching");
    expect(finding?.insight.lesson).toBeDefined();
    expect(finding?.insight.severity).toBe("minor");
    // The numbers a player can check against their own replay.
    expect(finding?.insight.evidence).toContain("14 ranged creeps");
    expect(finding?.insight.evidence).toContain("4 to you");
  });

  it("is major only when both halves were lost", () => {
    const both = laneCreepDuel(
      VIEWER_PLAYER,
      ctxWith(duelOf({ mine: 4, theirs: 12, denies: 0 })),
    );
    expect(both?.insight.severity).toBe("major");
  });

  it("stays silent on a duel that was not lost", () => {
    expect(
      laneCreepDuel(
        VIEWER_PLAYER,
        ctxWith(duelOf({ mine: 8, theirs: 8, denies: 6 })),
      ),
    ).toBeUndefined();
  });

  it("stays silent with no duel at all", () => {
    expect(laneCreepDuel(VIEWER_PLAYER, ctxWith(undefined))).toBeUndefined();
  });

  it("drops to an observation when no event could be placed", () => {
    const duel = duelOf({ mine: 4, theirs: 10 })!;
    const finding = laneCreepDuel(
      VIEWER_PLAYER,
      ctxWith({ ...duel, located: 0, stoodThere: 0 }),
    );
    expect(finding?.insight.kind).toBe("observation");
    expect(finding?.insight.lesson).toBeUndefined();
  });

  it("renders in both locales", () => {
    for (const locale of ["en", "uk"] as const) {
      const finding = laneCreepDuel(VIEWER_PLAYER, {
        ...ctxWith(duelOf({ mine: 4, theirs: 10, denies: 0 })),
        locale,
      });
      expect(finding!.insight.title.length).toBeGreaterThan(0);
      expect(finding!.insight.lesson!.action.length).toBeGreaterThan(0);
    }
    // The two locales must actually differ — a missing uk entry would fall
    // back to English and pass a length check silently.
    const en = laneCreepDuel(VIEWER_PLAYER, {
      ...ctxWith(duelOf({ mine: 4, theirs: 10, denies: 0 })),
      locale: "en",
    });
    const uk = laneCreepDuel(VIEWER_PLAYER, {
      ...ctxWith(duelOf({ mine: 4, theirs: 10, denies: 0 })),
      locale: "uk",
    });
    expect(uk!.insight.title).not.toBe(en!.insight.title);
  });
});

/**
 * A match where the viewer's lane opponent is a resolvable enemy CORE — the
 * fixture's enemies carry no role, so `laneOpponentOf` would find nobody and
 * the duel could never be reached.
 */
function matchWithLaneOpponent(viewerRole: Role): Match {
  const viewer = makePlayer({ role: viewerRole, heroId: VIEWER_HERO });
  const match = makeMatch(viewer);
  return {
    ...match,
    players: match.players.map((p) =>
      p.isRadiant === viewer.isRadiant || p.heroId !== 15
        ? p
        : // Dire pos3 shares the Radiant safelane, which is where
          // `assignedLane` puts pos1 and pos5 alike.
          { ...p, role: "pos3" as Role, heroId: OPPONENT_HERO },
    ),
  };
}

/** The stream `duelOf` builds, as the analyzer would receive it. */
function parsedReplay(): {
  creepDeaths: DerivedCreepDeath[];
  playback: MatchPlayback;
} {
  const deaths: DerivedCreepDeath[] = [];
  let clock = 60;
  for (let i = 0; i < 4; i += 1) {
    deaths.push(
      death({ timeSeconds: (clock += 1), attackerHeroId: VIEWER_HERO }),
    );
  }
  for (let i = 0; i < 12; i += 1) {
    deaths.push(death({ timeSeconds: (clock += 1) }));
  }
  return { creepDeaths: deaths, playback: playback() };
}

const idsOf = (role: Role, withParse: boolean): string[] =>
  analyzeMatch({
    match: matchWithLaneOpponent(role),
    steamAccountId: TARGET_STEAM_ID,
    bracket: "legend",
    role,
    benchmark: makeBenchmark(),
    ...(withParse ? { parsedReplay: parsedReplay() } : {}),
  }).insights.map((insight) => insight.id);

describe("analyzeMatch wiring", () => {
  it("resolves the duel for a core viewer with a parse", () => {
    expect(idsOf("pos1", true)).toContain(LANE_CREEP_DUEL_INSIGHT_ID);
  });

  it("says nothing about the duel without a parse", () => {
    expect(idsOf("pos1", false)).not.toContain(LANE_CREEP_DUEL_INSIGHT_ID);
  });

  it("never resolves it for a support viewer, whatever the numbers", () => {
    // pos5 shares the safelane with pos1, so the SAME stream is in range —
    // only the role rule keeps it out (SPEC-0009 §E: one population).
    expect(idsOf("pos5", true)).not.toContain(LANE_CREEP_DUEL_INSIGHT_ID);
  });

  it("drops the cs@10 lane line when the duel took its place", () => {
    const ids = idsOf("pos1", true);
    expect(ids).toContain(LANE_CREEP_DUEL_INSIGHT_ID);
    expect(ids).not.toContain(LANE_CS_DIFF_INSIGHT_ID);
  });
});

describe("the lesson gate, which this copy failed once", () => {
  it("carries a number in the action, in both locales", () => {
    // SPEC-0003 rule 2 with an EMPTY trigger registry: a prescription without
    // a digit is degraded to an observation. The first draft of this copy read
    // well and carried none, so every report it fired for silently lost its
    // coaching insight and the corpus measurement did not move. Pinned here
    // because the failure is invisible from the detector's own output.
    for (const locale of ["en", "uk"] as const) {
      const finding = laneCreepDuel(VIEWER_PLAYER, {
        ...ctxWith(duelOf({ mine: 4, theirs: 12, denies: 0 })),
        locale,
      });
      expect(finding!.insight.lesson!.action).toMatch(/\d/);
    }
  });

  it("passes the report-level gate when the analyzer emits it", () => {
    const report = analyzeMatch({
      match: matchWithLaneOpponent("pos1"),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
      parsedReplay: parsedReplay(),
    });
    expect(
      report.insights.some((i) => i.id === LANE_CREEP_DUEL_INSIGHT_ID),
    ).toBe(true);
    const duelInsight = report.insights.find(
      (i) => i.id === LANE_CREEP_DUEL_INSIGHT_ID,
    );
    expect(duelInsight?.kind).toBe("coaching");
    expect(
      validateReportLessonGate(report).violations.filter(
        (v) => v.insightId === LANE_CREEP_DUEL_INSIGHT_ID,
      ),
    ).toEqual([]);
  });
});

/**
 * A bracket STRICTER than the constants on both halves, chosen so each test
 * below distinguishes the two references instead of agreeing with both: a duel
 * at gap −4 clears the constant's −6 bar and fails this bracket's p10 of −3.
 */
const BENCH: DuelBenchmark = {
  // One creep deeper than p10, so the two standing bands are distinguishable
  // at all. Where they are EQUAL the finding must say "tenth" — which is what
  // the deny half does in every shipped pair (denyRateP05 === denyRateP10 === 0).
  gapP05: -4,
  gapP10: -3,
  gapP25: -1,
  gapP50: 0,
  denyRateP10: 0.05,
  denyRateP25: 0.1,
  denyRateP50: 0.2,
  sampleSize: 374,
};

/** The same duel, judged with and without a bracket to stand next to. */
const withBench = (
  counts: { mine: number; theirs: number; denies?: number },
  benchmark?: DuelBenchmark,
): LaneCreepDuel | undefined => {
  const deaths: DerivedCreepDeath[] = [];
  let clock = 60;
  for (let i = 0; i < counts.mine; i += 1) {
    deaths.push(
      death({ timeSeconds: (clock += 1), attackerHeroId: VIEWER_HERO }),
    );
  }
  for (let i = 0; i < counts.theirs; i += 1) {
    deaths.push(death({ timeSeconds: (clock += 1) }));
  }
  for (let i = 0; i < (counts.denies ?? 0); i += 1) {
    deaths.push(
      death({
        timeSeconds: (clock += 1),
        attackerHeroId: VIEWER_HERO,
        isDeny: true,
      }),
    );
  }
  return findLaneCreepDuel({
    creepDeaths: deaths,
    playback: playback(),
    viewerHeroId: VIEWER_HERO,
    opponentHeroId: OPPONENT_HERO,
    lane: "bottom",
    ...(benchmark === undefined
      ? {}
      : { benchmark, benchmarkBracket: "legend" as const }),
  });
};

describe("the bracket reference (SPEC-0040)", () => {
  it("judges against the bracket when one exists, and says which", () => {
    // gap −4: inside the constant's −6 bar, BELOW this bracket's p10 of −3.
    const duel = withBench({ mine: 6, theirs: 10, denies: 8 }, BENCH);
    expect(duel?.gap).toBe(-4);
    expect(duel?.lostOnLastHits).toBe(true);
    // gap −4 is exactly p05 here, so this duel sits in the deeper band.
    expect(duel?.reference).toEqual({
      bracket: "legend",
      sampleSize: 374,
      standing: "twentieth",
    });
  });

  it("reports the shallower band for a duel that only just failed the bar", () => {
    // gap −3 is p10 but not p05: the standing must say "nine in ten", never
    // "nineteen in twenty". The band is the whole reason p05 was measured —
    // without it every firing duel would report the same fixed position.
    const duel = withBench({ mine: 7, theirs: 10, denies: 8 }, BENCH);
    expect(duel?.gap).toBe(-3);
    expect(duel?.reference?.standing).toBe("tenth");
  });

  it("refuses the deeper band when the two bars are the same number", () => {
    // Every shipped pair has denyRateP05 === denyRateP10 === 0.0000, so the
    // deny half has no resolution left in its tail. Claiming "nineteen in
    // twenty" off a bar identical to the tenth would be precision the sample
    // does not contain.
    const flatTail: DuelBenchmark = {
      ...BENCH,
      gapP05: BENCH.gapP10,
      denyRateP05: BENCH.denyRateP10,
    };
    const duel = withBench({ mine: 4, theirs: 12, denies: 0 }, flatTail);
    expect(duel?.lostOnLastHits).toBe(true);
    expect(duel?.reference?.standing).toBe("tenth");
  });

  it("would NOT have fired on the same duel against the constants", () => {
    const duel = withBench({ mine: 6, theirs: 10, denies: 8 });
    expect(duel?.gap).toBe(-4);
    expect(duel?.lostOnLastHits).toBe(false);
    // No reference ⇒ the copy may not claim a rank comparison.
    expect(duel?.reference).toBeUndefined();
  });

  it("falls back per HALF when the bracket has no deny percentile", () => {
    const thin: DuelBenchmark = {
      gapP05: BENCH.gapP05,
      gapP10: BENCH.gapP10,
      gapP25: BENCH.gapP25,
      gapP50: BENCH.gapP50,
      sampleSize: BENCH.sampleSize,
    };
    // 12 chances, 0 denied — below the 0.05 constant, so the half still fires.
    const duel = withBench({ mine: 8, theirs: 12, denies: 0 }, thin);
    expect(duel?.denyRate).toBe(0);
    expect(duel?.lostOnDenies).toBe(true);
    // …and because one of the two fired halves was judged by a constant, the
    // reference is withheld: the copy may not name a bracket that did not
    // reach this verdict. See the dedicated block below.
    expect(duel?.reference).toBeUndefined();
  });

  it("names the bracket and its sample in the evidence, and only then", () => {
    const withRef = laneCreepDuel(
      VIEWER_PLAYER,
      ctxWith(withBench({ mine: 6, theirs: 10, denies: 8 }, BENCH)),
    );
    expect(withRef?.insight.evidence).toContain("374");
    expect(withRef?.insight.evidence).toContain("Legend+Ancient");

    const withoutRef = laneCreepDuel(
      VIEWER_PLAYER,
      ctxWith(duelOf({ mine: 4, theirs: 12, denies: 0 })),
    );
    expect(withoutRef?.insight.evidence).not.toContain("Legend+Ancient");
  });
});

describe("the vendor lane is what unlocks a roleless opponent", () => {
  /** The opponent STRATZ never assigned a position to, which on the public
   * rank-band cohorts is 99% of them. */
  function matchWithRolelessOpponent(): Match {
    const viewer = makePlayer({ role: "pos1", heroId: VIEWER_HERO });
    const match = makeMatch(viewer);
    return {
      ...match,
      players: match.players.map((p) =>
        p.isRadiant === viewer.isRadiant || p.heroId !== 15
          ? p
          : {
              ...p,
              heroId: OPPONENT_HERO,
              role: undefined,
              // Dire off lane is the Radiant safe lane — the viewer's.
              lane: "off" as const,
              laneRole: "core" as const,
            },
      ),
    };
  }

  const idsFor = (match: Match): string[] =>
    analyzeMatch({
      match,
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
      parsedReplay: parsedReplay(),
    }).insights.map((i) => i.id);

  it("resolves the duel with no position on the opponent at all", () => {
    expect(idsFor(matchWithRolelessOpponent())).toContain(
      LANE_CREEP_DUEL_INSIGHT_ID,
    );
  });

  it("would find nobody on the old role-only rule", () => {
    // The same match with the vendor fields stripped: `assignedLane` needs a
    // position and there is none, so the pairing fails and the duel is silent.
    const stripped = matchWithRolelessOpponent();
    expect(
      idsFor({
        ...stripped,
        players: stripped.players.map((p) =>
          p.heroId === OPPONENT_HERO
            ? { ...p, lane: undefined, laneRole: undefined }
            : p,
        ),
      }),
    ).not.toContain(LANE_CREEP_DUEL_INSIGHT_ID);
  });
});

describe("the reference never claims a bracket the verdict did not use", () => {
  const noDenyBench: DuelBenchmark = {
    gapP05: BENCH.gapP05,
    gapP10: BENCH.gapP10,
    gapP25: BENCH.gapP25,
    gapP50: BENCH.gapP50,
    sampleSize: BENCH.sampleSize,
  };

  it("drops the reference when only the deny half fired, off a constant", () => {
    // A level gap, so the gap half cannot fire; the bracket carries no deny
    // percentile, so that half is judged by DUEL_LOST_DENY_RATE. The verdict
    // is real and the bracket had nothing to do with it.
    const duel = withBench({ mine: 10, theirs: 10, denies: 0 }, noDenyBench);
    expect(duel?.lostOnLastHits).toBe(false);
    expect(duel?.lostOnDenies).toBe(true);
    expect(duel?.reference).toBeUndefined();
  });

  it("keeps it when the half that fired did use the bracket", () => {
    const duel = withBench({ mine: 6, theirs: 10, denies: 8 }, BENCH);
    expect(duel?.lostOnLastHits).toBe(true);
    expect(duel?.reference?.bracket).toBe("legend");
  });

  it("has no reference on a duel that was not lost at all", () => {
    const duel = withBench({ mine: 10, theirs: 10, denies: 8 }, BENCH);
    expect(duel?.lostOnLastHits).toBe(false);
    expect(duel?.lostOnDenies).toBe(false);
    expect(duel?.reference).toBeUndefined();
  });
});
