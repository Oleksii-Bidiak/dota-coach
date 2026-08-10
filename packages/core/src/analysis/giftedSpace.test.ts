import { describe, expect, it } from "vitest";

import type { PlayerPerformance } from "../domain/match";
import type { MatchPlayback, PlayerPlayback } from "../domain/playback";
import { BANNED_GENERIC_PHRASES } from "../llm/groundedness";
import { narratableInsights } from "../llm/coach";
import { giftedSpace, type DetectorContext } from "./detectors";
import {
  findGiftedSpaceWindows,
  type GiftedSpaceDeath,
  type GiftedSpaceWindow,
} from "./giftedSpace";
import { OBSERVATION_ADVICE_BLACKLIST } from "./lessonGate";

const VIEWER = 100;

function player(
  heroId: number,
  isRadiant: boolean,
  samples: [number, number, number][],
): PlayerPlayback {
  return {
    steamAccountId: heroId === 1 ? VIEWER : heroId * 1000,
    heroId,
    isRadiant,
    positions: samples.map(([timeSeconds, x, y]) => ({ timeSeconds, x, y })),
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
 * The mirror of `spaceCreation.test.ts`'s fixture, sides swapped: enemy hero 6
 * (dire) holds the bottom lane at (165,85) alone from 9:50 — clipped to 10:00
 * by the laning rule — while his own team idles at the Dire base 108 units
 * away. The viewer (hero 1) and ally 2 both stand in that same lane from 10:00,
 * so two of ours attend and one of them is the player.
 */
function playback(over: Partial<MatchPlayback> = {}): MatchPlayback {
  return {
    matchId: 1,
    durationSeconds: 720,
    players: [
      player(1, true, range(600, 720, 10, 168, 88)),
      player(2, true, range(600, 720, 10, 168, 88)),
      player(3, true, [[0, 128, 128]]),
      player(4, true, [[0, 128, 128]]),
      player(5, true, [[0, 128, 128]]),
      player(6, false, range(590, 720, 10, 165, 85)),
      player(14, false, [[0, 190, 190]]),
      player(21, false, [[0, 190, 190]]),
      player(22, false, [[0, 190, 190]]),
      player(23, false, [[0, 190, 190]]),
    ],
    ...over,
  };
}

const ALL_HEROES = [1, 2, 3, 4, 5, 6, 14, 21, 22, 23];

const deaths = (
  over: Record<number, readonly GiftedSpaceDeath[] | undefined> = {},
): { heroId: number; deaths?: readonly GiftedSpaceDeath[] }[] =>
  ALL_HEROES.map((heroId) => {
    const entry = heroId in over ? over[heroId] : [];
    return { heroId, ...(entry === undefined ? {} : { deaths: entry }) };
  });

const find = (input: {
  playback?: MatchPlayback;
  playerDeaths?: { heroId: number; deaths?: readonly GiftedSpaceDeath[] }[];
}) =>
  findGiftedSpaceWindows({
    playback: input.playback ?? playback(),
    viewer: { steamAccountId: VIEWER },
    playerDeaths: input.playerDeaths ?? deaths(),
  });

describe("findGiftedSpaceWindows", () => {
  it("fires when an enemy held a lane alone and two of ours answered", () => {
    expect(find({})).toEqual([
      {
        holderHeroId: 6,
        region: "bottom",
        startSeconds: 600,
        endSeconds: 720,
        dwellSeconds: 120,
        // Both of ours fill-forward across 600..720 inclusive.
        ourSeconds: 242,
        attenders: [
          { heroId: 1, seconds: 121 },
          { heroId: 2, seconds: 121 },
        ],
        viewerSeconds: 121,
      },
    ] satisfies GiftedSpaceWindow[]);
  });

  it("is silent when the holder died to us — that is a conversion", () => {
    expect(
      find({
        playerDeaths: deaths({ 6: [{ timeSeconds: 700, killerHeroId: 1 }] }),
      }),
    ).toEqual([]);
  });

  it("counts a conversion up to the grace AFTER the window, not only inside", () => {
    // 720 is the window end; 730 is inside the 15 s grace.
    expect(
      find({
        playerDeaths: deaths({ 6: [{ timeSeconds: 730, killerHeroId: 2 }] }),
      }),
    ).toEqual([]);
  });

  it("does NOT treat an unattributed holder death as a conversion", () => {
    // Closed as moot at the 2026-08-10 sitting: 0 of 59 corpus cases. The rule
    // is pinned anyway, because "moot" is a fact about today's data.
    const runs = find({ playerDeaths: deaths({ 6: [{ timeSeconds: 730 }] }) });
    expect(runs).toHaveLength(1);
  });

  it("truncates the window at the holder's own death, and then it is too short", () => {
    // A death at 650 by a NEUTRAL (no killer) ends the hold at 50 s < 60.
    expect(
      find({ playerDeaths: deaths({ 6: [{ timeSeconds: 650 }] }) }),
    ).toEqual([]);
  });

  it("is silent when one of our attenders died inside the window", () => {
    expect(
      find({
        playerDeaths: deaths({ 2: [{ timeSeconds: 660, killerHeroId: 6 }] }),
      }),
    ).toEqual([]);
  });

  it("drops the window when someone PRESENT died, even below the naming floor", () => {
    // The difference is worth a test because it was a real defect and the
    // corpus caught it: reading the death check as "the named attenders only"
    // fired on 37 of 141 matches where the founder took the decision on 34.
    // Ally 3 walks through the lane for 10 s — under SPACE_RESPONDER_MIN_SECONDS,
    // so never named — and dies there.
    const p = playback();
    p.players[2] = player(3, true, [
      [640, 168, 88],
      [650, 168, 88],
    ]);
    expect(
      find({
        playback: p,
        playerDeaths: deaths({ 3: [{ timeSeconds: 655, killerHeroId: 6 }] }),
      }),
    ).toEqual([]);
  });

  it("is silent when only ONE of ours attended", () => {
    const p = playback();
    p.players[1] = player(2, true, [[0, 128, 128]]);
    expect(find({ playback: p })).toEqual([]);
  });

  it("is silent when the viewer personally was not there", () => {
    const p = playback();
    p.players[0] = player(1, true, [[0, 128, 128]]);
    p.players[2] = player(3, true, range(600, 720, 10, 168, 88));
    expect(find({ playback: p })).toEqual([]);
  });

  it("is silent when the holder had a teammate beside him", () => {
    const p = playback();
    p.players[6] = player(14, false, range(600, 720, 10, 166, 86));
    expect(find({ playback: p })).toEqual([]);
  });

  it("is silent on missing death data for any player", () => {
    expect(find({ playerDeaths: deaths({ 21: undefined }) })).toEqual([]);
  });

  it("is silent when a player has no position stream", () => {
    const p = playback();
    p.players[3] = { steamAccountId: 4000, heroId: 4, isRadiant: true };
    expect(find({ playback: p })).toEqual([]);
  });
});

describe("giftedSpace detector", () => {
  const basePlayer = { heroId: 1, steamAccountId: VIEWER } as PlayerPerformance;

  const ctx = (
    giftedSpaceWindows: readonly GiftedSpaceWindow[] | undefined,
    locale: "uk" | "en" = "uk",
  ): DetectorContext =>
    ({
      durationSeconds: 2400,
      bracket: "legend",
      role: "pos3",
      locale,
      teamKills: 10,
      giftedSpaceWindows,
    }) as DetectorContext;

  const window = (
    over: Partial<GiftedSpaceWindow> = {},
  ): GiftedSpaceWindow => ({
    holderHeroId: 6,
    region: "bottom",
    startSeconds: 1200,
    endSeconds: 1320,
    dwellSeconds: 120,
    ourSeconds: 180,
    attenders: [
      { heroId: 14, seconds: 90 },
      { heroId: 1, seconds: 60 },
    ],
    viewerSeconds: 60,
    ...over,
  });

  it("is silent without tier-3 context and on an empty (judged) list", () => {
    expect(giftedSpace(basePlayer, ctx(undefined))).toBeUndefined();
    expect(giftedSpace(basePlayer, ctx([]))).toBeUndefined();
  });

  it("emits a minor observation stating presence and the missing exchange", () => {
    const finding = giftedSpace(basePlayer, ctx([window()]));
    const insight = finding!.insight;
    expect(insight.id).toBe("macro.gifted-space");
    expect(insight.kind).toBe("observation");
    expect(insight.severity).toBe("minor");
    expect(insight.lesson).toBeUndefined();
    expect(insight.evidence).toContain("20:00–22:00");
    expect(insight.evidence).toContain("сам тримав бот 120 секунд");
    expect(insight.evidence).toContain("Pudge провів там 90 секунд");
    expect(insight.evidence).toContain("розміну не сталося");
    expect(insight.timestamps).toEqual([1200]);
  });

  it("reports only the LONGEST window when several qualified", () => {
    const finding = giftedSpace(
      basePlayer,
      ctx([
        window({ startSeconds: 700, endSeconds: 780, dwellSeconds: 80 }),
        window({ startSeconds: 1500, endSeconds: 1700, dwellSeconds: 200 }),
      ]),
    );
    expect(finding!.insight.timestamps).toEqual([1500]);
  });

  it("never reaches the narrator", () => {
    const insight = giftedSpace(basePlayer, ctx([window()]))!.insight;
    expect(narratableInsights([insight])).toEqual([]);
  });

  it("carries no banned or intent phrase in either locale", () => {
    for (const locale of ["en", "uk"] as const) {
      const insight = giftedSpace(basePlayer, ctx([window()], locale))!.insight;
      const text = `${insight.title} ${insight.evidence}`.toLowerCase();
      for (const phrase of [
        ...OBSERVATION_ADVICE_BLACKLIST,
        ...BANNED_GENERIC_PHRASES,
      ]) {
        expect(text).not.toContain(phrase.toLowerCase());
      }
      // The spec bans the verdict/intent vocabulary by name.
      // «answered» included after code-reviewer found it in the EN title: it
      // claims a conscious reaction the finder cannot see.
      for (const banned of ["злякал", "мали вбити", "should have", "afraid", "answer"]) {
        expect(text).not.toContain(banned);
      }
    }
  });
});
