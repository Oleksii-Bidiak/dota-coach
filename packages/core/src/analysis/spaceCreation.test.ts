import { describe, expect, it } from "vitest";

import type { PlayerPerformance } from "../domain/match";
import type {
  CsEvent,
  MatchPlayback,
  PlayerPlayback,
} from "../domain/playback";
import { BANNED_GENERIC_PHRASES } from "../llm/groundedness";
import { spaceCreation, type DetectorContext } from "./detectors";
import { OBSERVATION_ADVICE_BLACKLIST } from "./lessonGate";
import { findSpaceCreationRuns, type SpaceCreationRun } from "./spaceCreation";

const VIEWER = 100;

const cs = (timeSeconds: number, gold?: number): CsEvent => ({
  timeSeconds,
  npcId: 4,
  attacker: 1,
  isCreep: true,
  isNeutral: false,
  isAncient: false,
  mapLocation: "RADIANT_SAFE_LANE",
  ...(gold === undefined ? {} : { gold }),
});

function player(
  heroId: number,
  isRadiant: boolean,
  samples: [number, number, number][],
  over: Partial<PlayerPlayback> = {},
): PlayerPlayback {
  return {
    steamAccountId: heroId === 1 ? VIEWER : heroId * 1000,
    heroId,
    isRadiant,
    positions: samples.map(([timeSeconds, x, y]) => ({ timeSeconds, x, y })),
    ...over,
  };
}

const range = (
  from: number,
  to: number,
  step: number,
  x: number,
  y: number,
): [number, number, number][] => {
  const out: [number, number, number][] = [];
  for (let t = from; t <= to; t += step) out.push([t, x, y]);
  return out;
};

/**
 * Viewer (hero 1, radiant) holds the bottom lane at (165,85) — own half,
 * u+v=130 < 136 — from 9:50 to 12:00 (duration). Mirana (hero 6) stands in
 * the same lane at (168,88) from 10:00 on; Pudge (hero 14) first appears
 * there at 10:50 (arrived). The four allies sit in mid at (128,128), ≈57
 * units away; the remaining enemies idle at the Dire base.
 *
 * Allies 3–5 carry an EMPTY cs stream rather than none: on the vendor source
 * every player has the stream, and «took nothing during the run» is the fact
 * being fixtured. The absent-stream case is its own test.
 */
function playback(over: Partial<MatchPlayback> = {}): MatchPlayback {
  return {
    matchId: 1,
    durationSeconds: 720,
    players: [
      player(1, true, range(590, 720, 10, 165, 85), {
        csEvents: [cs(610, 40), cs(700, 38), cs(100, 30)],
      }),
      player(2, true, [[0, 128, 128]], {
        csEvents: [cs(620, 40), cs(640, 50), cs(650), cs(300, 99)],
      }),
      player(3, true, [[0, 128, 128]], { csEvents: [] }),
      player(4, true, [[0, 128, 128]], { csEvents: [] }),
      player(5, true, [[0, 128, 128]], { csEvents: [] }),
      player(6, false, range(600, 700, 10, 168, 88)),
      player(14, false, [
        [650, 168, 90],
        [700, 168, 90],
      ]),
      player(21, false, [[0, 190, 190]]),
      player(22, false, [[0, 190, 190]]),
      player(23, false, [[0, 190, 190]]),
    ],
    ...over,
  };
}

const ALL_HEROES = [1, 2, 3, 4, 5, 6, 14, 21, 22, 23];

const deaths = (
  over: Record<number, readonly number[] | undefined> = {},
): { heroId: number; deathTimes?: readonly number[] }[] =>
  ALL_HEROES.map((heroId) => {
    const deathTimes = heroId in over ? over[heroId] : [];
    return {
      heroId,
      ...(deathTimes === undefined ? {} : { deathTimes }),
    };
  });

const find = (input: {
  playback?: MatchPlayback;
  playerDeaths?: { heroId: number; deathTimes?: readonly number[] }[];
}) =>
  findSpaceCreationRuns({
    playback: input.playback ?? playback(),
    viewer: { steamAccountId: VIEWER },
    playerDeaths: input.playerDeaths ?? deaths(),
  });

describe("findSpaceCreationRuns", () => {
  it("cannot judge a source that carries no CS stream at all", () => {
    // The trap this disarms: every farm number here — selfCsCount,
    // alliedCsCount, alliedCsGold — used to be read through `?? []`, so a
    // playback WITHOUT csEvents produced a confident "your allies farmed 0
    // gold while you made space" rather than silence. Measured over the corpus
    // at the time: 288 runs, every number fabricated.
    //
    // Our own parser's playback is exactly such a source. It does not reach
    // this detector today — analyze.ts feeds it the vendor playback — but the
    // source-precedence question SPEC-0039 left open is the one that would
    // change that, and a fabricated zero must not be waiting for the answer.
    const withoutCs = playback({
      players: playback().players.map((p) =>
        p.steamAccountId === VIEWER
          ? Object.fromEntries(
              Object.entries(p).filter(([key]) => key !== "csEvents"),
            )
          : p,
      ) as MatchPlayback["players"],
    });

    expect(find({ playback: withoutCs })).toBeUndefined();
  });

  it("still fires when the source carries an EMPTY CS stream", () => {
    // Absent and empty are different facts: absent means the source does not
    // carry CS, empty means it does and there was none. Only the first is
    // unanswerable — collapsing them would silence real vendor matches.
    const emptyCs = playback({
      players: playback().players.map((p) =>
        p.steamAccountId === VIEWER ? { ...p, csEvents: [] } : p,
      ),
    });

    const runs = find({ playback: emptyCs });
    expect(runs).toHaveLength(1);
    expect(runs![0]?.selfCsCount).toBe(0);
  });

  it("fires on a post-laning solo lane hold with real enemy time", () => {
    expect(find({})).toEqual([
      {
        region: "bottom",
        // The lane run starts at 9:50 but laning clips it to 10:00.
        startSeconds: 600,
        endSeconds: 720,
        dwellSeconds: 120,
        // Mirana 600..720 fill-forward (121 s) + Pudge 650..720 (71 s).
        enemySeconds: 192,
        responders: [
          { heroId: 6, seconds: 121, arrived: false },
          { heroId: 14, seconds: 71, arrived: true },
        ],
        enemyHalfShare: 0,
        selfCsCount: 2,
        // Three allied events inside the run; the 650 s one carries no `gold`,
        // so 90 is what we know and the flag says the truth is higher.
        alliedFarm: { csCount: 3, gold: 90, goldIsLowerBound: true },
        alliesInOtherLanes: 4,
      },
    ] satisfies SpaceCreationRun[]);
  });

  it("omits the allied farm entirely when an ally carries no CS stream", () => {
    // The mixed case the 2026-08-08 viewer guard does NOT cover: the viewer has
    // the stream, an ally does not. Summing `?? []` reported that ally's farm
    // as zero — a number nothing downstream could tell from a real zero.
    const allyWithoutCs = playback({
      players: playback().players.map((p) =>
        p.heroId === 3
          ? (Object.fromEntries(
              Object.entries(p).filter(([key]) => key !== "csEvents"),
            ) as PlayerPlayback)
          : p,
      ),
    });

    const runs = find({ playback: allyWithoutCs });
    expect(runs).toHaveLength(1);
    expect(runs![0]?.alliedFarm).toBeUndefined();
    // The spatial half survives — that is what option (b) buys over silence.
    expect(runs![0]?.dwellSeconds).toBe(120);
    expect(runs![0]?.selfCsCount).toBe(2);
  });

  it("reports an exact sum when every counted allied event carries gold", () => {
    const everyGold = playback({
      players: playback().players.map((p) =>
        p.heroId === 2
          ? { ...p, csEvents: [cs(620, 40), cs(640, 50), cs(650, 33)] }
          : p,
      ),
    });

    expect(find({ playback: everyGold })![0]?.alliedFarm).toEqual({
      csCount: 3,
      gold: 123,
      goldIsLowerBound: false,
    });
  });

  it("marks pushing-in when the hold sits on the enemy half", () => {
    const p = playback();
    p.players[0] = player(1, true, range(590, 720, 10, 180, 120), {
      csEvents: [],
    });
    p.players[5] = player(6, false, range(600, 700, 10, 178, 118));
    const found = find({ playback: p });
    expect(found).toHaveLength(1);
    expect(found![0]!.region).toBe("bottom");
    expect(found![0]!.enemyHalfShare).toBe(1);
  });

  it("is silent when the dwell is too short (the viewer left the lane)", () => {
    const p = playback();
    p.players[0] = player(
      1,
      true,
      [...range(600, 640, 10, 165, 85), ...range(650, 720, 10, 128, 128)],
      { csEvents: [] },
    );
    expect(find({ playback: p })).toEqual([]);
  });

  it("is silent when enemies spent too little living time in the lane", () => {
    const p = playback();
    p.players[5] = player(6, false, [
      [600, 168, 88],
      [620, 168, 88],
      [630, 190, 190],
    ]);
    p.players[6] = player(14, false, [[0, 190, 190]]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("does not count a dead enemy as attending", () => {
    const p = playback();
    // Mirana dies at 10:10 and never samples again — dead-mask holds.
    p.players[5] = player(6, false, [
      [600, 168, 88],
      [610, 168, 88],
    ]);
    p.players[6] = player(14, false, [[0, 190, 190]]);
    expect(find({ playback: p, playerDeaths: deaths({ 6: [610] }) })).toEqual(
      [],
    );
  });

  it("counts neither a jungle-camping ally nor a dead one as in another lane", () => {
    const p = playback();
    // Hero 3 parks in the radiant jungle (150,100) — 21.2 units away, so the
    // viewer stays solo; hero 4 is dead for the whole run (no sample after
    // the death), so it has no majority region at all.
    p.players[2] = player(3, true, [[0, 150, 100]]);
    const found = find({ playback: p, playerDeaths: deaths({ 4: [580] }) });
    expect(found).toHaveLength(1);
    expect(found![0]!.alliesInOtherLanes).toBe(2);
  });

  it("is silent when an ally shadows the viewer (not solo)", () => {
    const p = playback();
    p.players[1] = player(2, true, [[0, 166, 86]], { csEvents: [] });
    expect(find({ playback: p })).toEqual([]);
  });

  it("is silent for a hold that ended before the laning stage did", () => {
    const p = playback();
    p.players[0] = player(1, true, range(300, 590, 10, 165, 85), {
      csEvents: [],
    });
    expect(find({ playback: p })).toEqual([]);
  });

  it("excludes a run the viewer died in, and one they died right after (D1)", () => {
    expect(find({ playerDeaths: deaths({ 1: [660] }) })).toEqual([]);
    expect(find({ playerDeaths: deaths({ 1: [724] }) })).toEqual([]);
    // A later death is not the run's outcome.
    expect(find({ playerDeaths: deaths({ 1: [726] }) })).toHaveLength(1);
  });

  it("cannot judge when any player lacks positions or death data", () => {
    // `undefined`, not `[]`: SPEC-0032's C4 states the run count out loud, so
    // a match nobody could read must not come back as a measured zero.
    const p = playback();
    p.players[9] = { ...p.players[9]!, positions: undefined };
    expect(find({ playback: p })).toBeUndefined();
    expect(find({ playerDeaths: deaths({ 22: undefined }) })).toBeUndefined();
    expect(
      find({
        playerDeaths: deaths().filter((d) => d.heroId !== 21),
      }),
    ).toBeUndefined();
  });

  it("cannot judge when the viewer's own stream is null", () => {
    const p = playback();
    p.players[0] = { steamAccountId: VIEWER, heroId: 1, isRadiant: true };
    expect(find({ playback: p })).toBeUndefined();
  });

  it("cannot judge a lobby that is not exactly ten players", () => {
    const p = playback();
    p.players = p.players.slice(0, 9);
    expect(find({ playback: p })).toBeUndefined();
  });
});

describe("spaceCreation detector", () => {
  const basePlayer = {
    steamAccountId: VIEWER,
    isRadiant: true,
  } as PlayerPerformance;
  const ctx = (
    spaceCreationRuns: DetectorContext["spaceCreationRuns"],
    locale: "en" | "uk" = "uk",
  ): DetectorContext =>
    ({
      durationSeconds: 2400,
      bracket: "legend",
      role: "pos3",
      locale,
      teamKills: 10,
      spaceCreationRuns,
    }) as DetectorContext;

  const run = (over: Partial<SpaceCreationRun> = {}): SpaceCreationRun => ({
    region: "top",
    startSeconds: 1736,
    endSeconds: 1853,
    dwellSeconds: 117,
    enemySeconds: 62,
    responders: [
      { heroId: 14, seconds: 40, arrived: true },
      { heroId: 6, seconds: 19, arrived: false },
    ],
    enemyHalfShare: 0.36,
    selfCsCount: 22,
    alliedFarm: { csCount: 46, gold: 1490, goldIsLowerBound: false },
    alliesInOtherLanes: 4,
    ...over,
  });

  it("is silent without tier-3 context and on an empty (judged) list", () => {
    expect(spaceCreation(basePlayer, ctx(undefined))).toBeUndefined();
    expect(spaceCreation(basePlayer, ctx([]))).toBeUndefined();
  });

  it("emits a strength observation carrying the whole verifiable story", () => {
    const finding = spaceCreation(basePlayer, ctx([run()]));
    expect(finding).toBeDefined();
    const insight = finding!.insight;
    expect(insight.id).toBe("macro.space-creation");
    expect(insight.severity).toBe("strength");
    expect(insight.kind).toBe("observation");
    expect(insight.lesson).toBeUndefined();
    expect(insight.title).toBe("Ти створив простір для команди");
    expect(insight.evidence).toContain("28:56–30:53");
    expect(insight.evidence).toContain("117 секунд сам тримав топ");
    // «прийшов» is allowed only for the responder the arrival fact backs.
    expect(insight.evidence).toContain("Pudge прийшов і провів там 40 секунд");
    expect(insight.evidence).toContain("Drow Ranger провів там же 19 секунд");
    expect(insight.evidence).toContain("46 кріпів (~1500 голди)");
    expect(insight.evidence).toContain("4 із 4 союзників на інших лініях");
    expect(insight.evidence).toContain("ти сам — 22");
    expect(insight.timestamps).toEqual([1736]);
  });

  it("phrases a lower-bound gold sum as «≥», rounded DOWN", () => {
    // Rounding a lower bound to the NEAREST hundred would state more than we
    // know (1490 → «≥1500» claims 10 gold nobody measured), so it floors.
    const finding = spaceCreation(
      basePlayer,
      ctx([
        run({
          alliedFarm: { csCount: 46, gold: 1490, goldIsLowerBound: true },
        }),
      ]),
    );
    expect(finding!.insight.evidence).toContain("46 кріпів (≥1400 голди)");
  });

  it("phrases the lower bound as «≥» in English too", () => {
    // The uk case above is the one that reads in review, so this exists to
    // stop an en-only refactor from silently turning «≥» back into «~».
    const finding = spaceCreation(
      basePlayer,
      ctx(
        [
          run({
            alliedFarm: { csCount: 46, gold: 1490, goldIsLowerBound: true },
          }),
        ],
        "en",
      ),
    );
    expect(finding!.insight.evidence).toContain("46 creeps (≥1400 gold)");
  });

  it("drops the gold half when the lower bound is under one rounding step", () => {
    // «≥0 голди» is a sentence that says nothing; the creep count still does.
    const finding = spaceCreation(
      basePlayer,
      ctx([
        run({ alliedFarm: { csCount: 2, gold: 60, goldIsLowerBound: true } }),
      ]),
    );
    expect(finding!.insight.evidence).toContain(
      "команда тим часом зняла 2 кріпи,",
    );
    expect(finding!.insight.evidence).not.toContain("голди");
  });

  it("drops the whole allied-farm clause when the farm is unknown", () => {
    const withoutFarm = run();
    delete withoutFarm.alliedFarm;
    for (const [locale, expected] of [
      ["uk", "; тим часом 4 із 4 союзників на інших лініях, ти сам — 22."],
      [
        "en",
        "; meanwhile 4 of 4 allies in other lanes, and you took 22 yourself.",
      ],
    ] as const) {
      const finding = spaceCreation(basePlayer, ctx([withoutFarm], locale));
      expect(finding!.insight.evidence).toContain(expected);
      expect(finding!.insight.evidence).not.toContain("creeps");
      expect(finding!.insight.evidence).not.toContain("кріп");
    }
  });

  it("phrases an enemy-half hold as pushing in (D3)", () => {
    const finding = spaceCreation(
      basePlayer,
      ctx([run({ region: "bottom", enemyHalfShare: 0.9 })]),
    );
    expect(finding!.insight.evidence).toContain(
      "пушив бот на ворожій половині",
    );
  });

  it("lists the top runs by enemy time, in match order, capped at two", () => {
    const finding = spaceCreation(
      basePlayer,
      ctx([
        run({ startSeconds: 700, endSeconds: 800, enemySeconds: 100 }),
        run({ startSeconds: 900, endSeconds: 1000, enemySeconds: 50 }),
        run({ startSeconds: 1100, endSeconds: 1200, enemySeconds: 200 }),
      ]),
    );
    expect(finding!.insight.title).toBe("Ти створював простір для команди");
    expect(finding!.insight.timestamps).toEqual([700, 1100]);
  });

  it("falls back to total enemy seconds when no responder crossed the floor", () => {
    const finding = spaceCreation(basePlayer, ctx([run({ responders: [] })]));
    expect(finding!.insight.evidence).toContain(
      "вороги сумарно провели там 62 секунди",
    );
  });

  it("carries no banned phrase in either locale", () => {
    for (const locale of ["en", "uk"] as const) {
      const finding = spaceCreation(
        basePlayer,
        ctx([run(), run({ startSeconds: 700, endSeconds: 810 })], locale),
      );
      const insight = finding!.insight;
      const text = `${insight.title} ${insight.evidence}`.toLowerCase();
      for (const phrase of [
        ...OBSERVATION_ADVICE_BLACKLIST,
        ...BANNED_GENERIC_PHRASES,
      ]) {
        expect(text).not.toContain(phrase.toLowerCase());
      }
    }
  });
});
