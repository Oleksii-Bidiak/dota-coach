import { describe, expect, it } from "vitest";

import type { DeathEvent, PlayerPerformance } from "../domain/match";
import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import { BANNED_GENERIC_PHRASES } from "../llm/groundedness";
import { rotationDeath, type DetectorContext } from "./detectors";
import { OBSERVATION_ADVICE_BLACKLIST } from "./lessonGate";
import { findRotationDeaths, type RotationDeath } from "./rotationDeath";

const VIEWER = 100;

function player(
  heroId: number,
  isRadiant: boolean,
  samples: [number, number, number][],
  steamAccountId = heroId * 1000,
): PlayerPlayback {
  return {
    steamAccountId,
    heroId,
    isRadiant,
    positions: samples.map(([timeSeconds, x, y]) => ({ timeSeconds, x, y })),
  };
}

/**
 * Viewer (hero 1, radiant) holds the bottom lane at (170,90). The killer
 * (hero 6, dire) is visible in mid at (128,128) from 9:00 to 10:00, then
 * appears next to the victim and kills at 10:40: dwell 60 s, absence 40 s,
 * approach ≈ 56.6 grid units, kill proximity ≈ 1.4. Two radiant allies stand
 * right next to the victim, so the isolation field stays absent.
 */
function playback(over: Partial<MatchPlayback> = {}): MatchPlayback {
  return {
    matchId: 1,
    durationSeconds: 2400,
    players: [
      player(1, true, [[0, 170, 90]], VIEWER),
      player(2, true, [[0, 168, 92]]),
      player(3, true, [[0, 171, 88]]),
      player(6, false, [
        [540, 128, 128],
        [600, 128, 128],
        [638, 169, 91],
      ]),
      player(7, false, [[0, 130, 130]]),
    ],
    ...over,
  };
}

const KILL_AT_640: DeathEvent = { timeSeconds: 640, killerHeroId: 6 };

const find = (input: {
  playback?: MatchPlayback;
  deathEvents?: readonly DeathEvent[];
  excludeTimes?: readonly number[];
}) =>
  findRotationDeaths({
    playback: input.playback ?? playback(),
    viewer: { steamAccountId: VIEWER },
    deathEvents: input.deathEvents ?? [KILL_AT_640],
    excludeTimes: input.excludeTimes,
  });

const withKiller = (samples: [number, number, number][]): MatchPlayback => {
  const p = playback();
  p.players[3] = player(6, false, samples);
  return p;
};

describe("findRotationDeaths", () => {
  it("fires on a lane dwell, a departure, and an arrival at the victim", () => {
    const found = find({});
    expect(found).toHaveLength(1);
    expect(found![0]).toEqual({
      timeSeconds: 640,
      killerHeroId: 6,
      sourceRegion: "mid",
      killRegion: "bottom",
      dwellFromSeconds: 540,
      departedAtSeconds: 600,
      absenceSeconds: 40,
    });
  });

  it("adds the isolation field when every ally is sampled and far", () => {
    const p = playback();
    p.players[1] = player(2, true, [[0, 100, 160]]);
    p.players[2] = player(3, true, [[0, 95, 165]]);
    const found = find({ playback: p });
    expect(found).toHaveLength(1);
    // Nearest ally ≈ √(70² + 70²) ≈ 99 units → ~0.73 of the map width.
    expect(found![0]!.nearestAllyMapShare).toBeCloseTo(99 / 136, 1);
  });

  it("omits the isolation field when any ally lacks positions", () => {
    const p = playback();
    p.players[1] = player(2, true, [[0, 100, 160]]);
    p.players[2] = { steamAccountId: 3000, heroId: 3, isRadiant: true };
    const found = find({ playback: p });
    expect(found).toHaveLength(1);
    expect(found![0]!.nearestAllyMapShare).toBeUndefined();
  });

  it("cannot judge a match where the viewer's own stream is null", () => {
    // `undefined`, not `[]`: SPEC-0032's C3 states this count out loud, and a
    // player past the vendor window (`mapStratzPlayback` nulls a whole player)
    // would otherwise be told «rotation deaths: 0» about a match nobody read.
    const p = playback();
    p.players[0] = { steamAccountId: VIEWER, heroId: 1, isRadiant: true };
    expect(find({ playback: p })).toBeUndefined();
  });

  it("never counts a death without a named killer", () => {
    expect(find({ deathEvents: [{ timeSeconds: 640 }] })).toEqual([]);
  });

  it("skips deaths outside the 60..900 window", () => {
    expect(
      find({ deathEvents: [{ timeSeconds: 59, killerHeroId: 6 }] }),
    ).toEqual([]);
    expect(
      find({ deathEvents: [{ timeSeconds: 901, killerHeroId: 6 }] }),
    ).toEqual([]);
  });

  it("skips deaths already claimed by dead-map (D2 precedence)", () => {
    expect(find({ excludeTimes: [640] })).toEqual([]);
  });

  it("stays silent when the dwell is too short", () => {
    // 25 s in mid < ROTATION_DWELL_MIN_SECONDS.
    const p = withKiller([
      [575, 128, 128],
      [600, 128, 128],
      [638, 169, 91],
    ]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("stays silent when the absence exceeds the travel window", () => {
    // Departed mid at 10:00, kill at 11:40 — gone for 100 s > 60.
    const p = withKiller([
      [540, 128, 128],
      [600, 128, 128],
      [698, 169, 91],
    ]);
    expect(
      find({
        playback: p,
        deathEvents: [{ timeSeconds: 700, killerHeroId: 6 }],
      }),
    ).toEqual([]);
  });

  it("stays silent on an instant teleport (absence below the minimum)", () => {
    // Visible in mid until 3 s before the kill — the victim had no
    // observable window, so the lesson would be dishonest (Spectre Reality).
    const p = withKiller([
      [540, 128, 128],
      [637, 128, 128],
      [639, 169, 91],
    ]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("stays silent when the killer touched their own base after departing", () => {
    // Mid → shop trip to the Dire base → walk-back kill: not a rotation.
    const p = withKiller([
      [540, 128, 128],
      [600, 128, 128],
      [620, 190, 190],
      [638, 169, 91],
    ]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("stays silent on a boundary flicker (approach below the minimum)", () => {
    // The killer's mid dwell sits a few units from the kill spot — crossing
    // a corridor line is not a rotation.
    const p = withKiller([
      [540, 152, 138],
      [600, 152, 138],
      [638, 164, 126],
    ]);
    const victimAtBorder = playback({
      players: [
        player(1, true, [[0, 165, 125]], VIEWER),
        player(2, true, [[0, 163, 127]]),
        player(3, true, [[0, 166, 124]]),
        p.players[3]!,
        player(7, false, [[0, 130, 130]]),
      ],
    });
    expect(find({ playback: victimAtBorder })).toEqual([]);
  });

  it("stays silent when the killer was laning against the victim", () => {
    // The killer's only dwell is the kill's own region — nobody left a lane.
    const p = withKiller([
      [540, 168, 88],
      [600, 168, 88],
      [638, 169, 91],
    ]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("stays silent when the killer is far from the victim at the kill", () => {
    // A global ult: the killer never left mid, the kill lands cross-map.
    const p = withKiller([
      [540, 128, 128],
      [638, 128, 128],
    ]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("skips a death whose killer has no positions", () => {
    const p = playback();
    p.players[3] = { steamAccountId: 6000, heroId: 6, isRadiant: false };
    expect(find({ playback: p })).toEqual([]);
  });
});

describe("rotationDeath detector", () => {
  const basePlayer = {
    steamAccountId: VIEWER,
    isRadiant: true,
  } as PlayerPerformance;
  const ctx = (
    rotationDeaths: DetectorContext["rotationDeaths"],
  ): DetectorContext =>
    ({
      durationSeconds: 2400,
      bracket: "legend",
      role: "pos1",
      locale: "uk",
      teamKills: 10,
      rotationDeaths,
    }) as DetectorContext;

  const death = (
    timeSeconds: number,
    over: Partial<RotationDeath> = {},
  ): RotationDeath => ({
    timeSeconds,
    killerHeroId: 9,
    sourceRegion: "mid",
    killRegion: "bottom",
    dwellFromSeconds: timeSeconds - 140,
    departedAtSeconds: timeSeconds - 40,
    absenceSeconds: 40,
    ...over,
  });

  it("is silent without tier-3 context and on an empty (judged) list", () => {
    expect(rotationDeath(basePlayer, ctx(undefined))).toBeUndefined();
    expect(rotationDeath(basePlayer, ctx([]))).toBeUndefined();
  });

  it("emits a minor coaching lesson naming both regions and the absence", () => {
    const finding = rotationDeath(basePlayer, ctx([death(640)]));
    expect(finding).toBeDefined();
    const insight = finding!.insight;
    expect(insight.id).toBe("macro.rotation-death");
    expect(insight.severity).toBe("minor");
    expect(insight.kind).toBe("coaching");
    expect(insight.lesson?.source).toBe("explicit-rule");
    // The evidence carries what the player can verify: the kill clock, the
    // killer, the lane he held (and since when), and where the kill landed.
    expect(insight.evidence).toContain("10:40");
    expect(insight.evidence).toContain("Mirana");
    expect(insight.evidence).toContain("з міда");
    expect(insight.evidence).toContain("8:20");
    expect(insight.evidence).toContain("на боті");
    expect(insight.evidence).toContain("40 секунд");
    // The lesson threads the calibrated constants — never re-stated prose.
    expect(insight.lesson?.why).toContain("30");
    expect(insight.lesson?.action).toContain("60");
    expect(insight.timestamps).toEqual([640]);
  });

  it("prints the isolation share when the finder attached it", () => {
    const finding = rotationDeath(
      basePlayer,
      ctx([death(640, { nearestAllyMapShare: 0.34 })]),
    );
    expect(finding!.insight.evidence).toContain("~34% мапи");
  });

  it("escalates to major on a repeated pattern and lists at most three", () => {
    const finding = rotationDeath(
      basePlayer,
      ctx([death(300), death(500), death(700), death(880)]),
    );
    expect(finding!.insight.severity).toBe("major");
    expect(finding!.insight.timestamps).toEqual([300, 500, 700]);
  });

  it("carries no banned phrase in either locale (coaching prose is narrator input)", () => {
    for (const locale of ["en", "uk"] as const) {
      const finding = rotationDeath(basePlayer, {
        ...ctx([death(640, { killRegion: "dire_jungle" }), death(700)]),
        locale,
      });
      const insight = finding!.insight;
      const text =
        `${insight.title} ${insight.evidence} ` +
        `${insight.lesson?.why ?? ""} ${insight.lesson?.action ?? ""}`.toLowerCase();
      for (const phrase of [
        ...OBSERVATION_ADVICE_BLACKLIST,
        ...BANNED_GENERIC_PHRASES,
      ]) {
        expect(text.toLowerCase()).not.toContain(phrase.toLowerCase());
      }
    }
  });
});
