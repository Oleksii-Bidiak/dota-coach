import { describe, expect, it } from "vitest";

import type { DeathEvent } from "../domain/match";
import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import { DEAD_MAP_APPROACH_MIN, findDeadMapDeaths } from "./deadMapDeath";
import { deadMapDeath, type DetectorContext } from "./detectors";
import type { PlayerPerformance } from "../domain/match";

const VIEWER = 100;

/** A player whose only movement is between two sampled points. */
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
 * Viewer (hero 1, radiant) stands at (100,100). Killer (hero 6, dire) sits
 * far away at (60,180) until t=590, then appears at the viewer for the kill.
 * Approach at t=600: distance from killer@540 (60,180) to victim@600
 * (100,100) = √(40² + 80²) ≈ 89.4 — far above the 30 threshold.
 */
function playback(over: Partial<MatchPlayback> = {}): MatchPlayback {
  return {
    matchId: 1,
    durationSeconds: 2000,
    players: [
      player(1, true, [[0, 100, 100]], VIEWER),
      player(2, true, [[0, 90, 90]]),
      player(6, false, [
        [0, 60, 180],
        [590, 98, 102],
      ]),
      player(7, false, [[0, 130, 130]]),
    ],
    ...over,
  };
}

const KILL_AT_600: DeathEvent = { timeSeconds: 600, killerHeroId: 6 };

const find = (input: {
  playback?: MatchPlayback;
  deathEvents?: readonly DeathEvent[];
  teamObserverTimes?: readonly number[] | undefined;
}) =>
  findDeadMapDeaths({
    playback: input.playback ?? playback(),
    viewer: { steamAccountId: VIEWER },
    deathEvents: input.deathEvents ?? [KILL_AT_600],
    teamObserverTimes:
      "teamObserverTimes" in input ? input.teamObserverTimes : [],
  });

describe("findDeadMapDeaths", () => {
  it("fires when the map is dark and the killer arrived from far away", () => {
    const found = find({});
    expect(found).toHaveLength(1);
    const death = found![0]!;
    expect(death.timeSeconds).toBe(600);
    expect(death.killerHeroId).toBe(6);
    expect(death.approachDistance).toBeCloseTo(Math.hypot(40, 80), 5);
    expect(death.approachMapShare).toBeCloseTo(Math.hypot(40, 80) / 136, 5);
    // (60,180) is on the west edge → the SPEC-0029 retrofit names "top".
    expect(death.fromRegion).toBe("top");
    // No observer was ever placed — a different fact than "the last expired".
    expect(death.darkSinceSeconds).toBeUndefined();
  });

  it("names when the darkness began once a placed observer has expired", () => {
    // Placed at 100, expires at 460 — dead at 600 in the dark since 460.
    const found = find({ teamObserverTimes: [100] });
    expect(found).toHaveLength(1);
    expect(found![0]!.darkSinceSeconds).toBe(460);
  });

  it("stays silent while any observer is alive", () => {
    // Placed at 300, alive until 660 > 600.
    expect(find({ teamObserverTimes: [300] })).toEqual([]);
  });

  it("stays silent when the killer was simply nearby (approach < threshold)", () => {
    const near = playback();
    // Killer parked one step from the victim the whole minute.
    near.players[2] = player(6, false, [
      [0, 100 + DEAD_MAP_APPROACH_MIN - 1, 100],
    ]);
    expect(find({ playback: near })).toEqual([]);
  });

  it("never counts a death without a named killer", () => {
    expect(find({ deathEvents: [{ timeSeconds: 600 }] })).toEqual([]);
  });

  it("excludes deaths whose approach window starts before the horn", () => {
    // Pre-game and first-minute kills: everyone crosses the map from spawn
    // and nobody has observers up — the mechanism is trivially true, so it
    // is not this defect (found on the golden set at −0:06 and 0:05).
    expect(
      find({ deathEvents: [{ timeSeconds: 59, killerHeroId: 6 }] }),
    ).toEqual([]);
  });

  it("skips a death whose killer has no sample by t−60", () => {
    const late = playback();
    // First killer sample AFTER the approach anchor (t−60 = 540).
    late.players[2] = player(6, false, [[590, 98, 102]]);
    expect(find({ playback: late })).toEqual([]);
  });

  it("returns undefined when darkness is unknowable (missing ward data)", () => {
    expect(find({ teamObserverTimes: undefined })).toBeUndefined();
  });

  it("returns [] when the viewer has no playback positions", () => {
    const noViewer = playback();
    noViewer.players[0] = {
      steamAccountId: VIEWER,
      heroId: 1,
      isRadiant: true,
    };
    expect(find({ playback: noViewer })).toEqual([]);
  });
});

describe("deadMapDeath detector", () => {
  const basePlayer = {
    steamAccountId: VIEWER,
    isRadiant: true,
  } as PlayerPerformance;
  const ctx = (
    deadMapDeaths: DetectorContext["deadMapDeaths"],
  ): DetectorContext =>
    ({
      durationSeconds: 2000,
      bracket: "legend",
      role: "pos5",
      locale: "uk",
      teamKills: 10,
      deadMapDeaths,
    }) as DetectorContext;

  const death = (timeSeconds: number) => ({
    timeSeconds,
    killerHeroId: 9,
    approachDistance: 40,
    approachMapShare: 40 / 136,
    fromRegion: "mid" as const,
    darkSinceSeconds: timeSeconds - 100,
  });

  it("is silent without tier-3 context and on an empty (judged) list", () => {
    expect(deadMapDeath(basePlayer, ctx(undefined))).toBeUndefined();
    expect(deadMapDeath(basePlayer, ctx([]))).toBeUndefined();
  });

  it("emits a minor coaching lesson for one dead-map death", () => {
    const finding = deadMapDeath(basePlayer, ctx([death(600)]));
    expect(finding).toBeDefined();
    const insight = finding!.insight;
    expect(insight.id).toBe("macro.dead-map-death");
    expect(insight.severity).toBe("minor");
    expect(insight.kind).toBe("coaching");
    expect(insight.lesson?.source).toBe("explicit-rule");
    // The evidence carries the numbers the player can verify: the clock,
    // the killer, the map share, and when the darkness began.
    expect(insight.evidence).toContain("10:00");
    expect(insight.evidence).toContain("Mirana");
    expect(insight.evidence).toContain("29%");
    expect(insight.evidence).toContain("8:20");
    expect(insight.timestamps).toEqual([600]);
  });

  it("escalates to major on a repeated pattern and lists at most three", () => {
    const finding = deadMapDeath(
      basePlayer,
      ctx([death(600), death(900), death(1200), death(1500)]),
    );
    expect(finding!.insight.severity).toBe("major");
    expect(finding!.insight.timestamps).toEqual([600, 900, 1200]);
  });
});
