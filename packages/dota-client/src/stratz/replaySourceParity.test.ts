import {
  findDeadMapDeaths,
  mapReplayDerived,
  type DerivedPositionSample,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { mapStratzPlayback } from "./mapPlayback";

/**
 * SPEC-0037 ⚠ Q2, the acceptance criterion in one assertion: **a detector must
 * not be able to tell which source it read.**
 *
 * This is the test that makes the parser a replacement for vendor playback
 * rather than a parallel universe. If it ever fails, the §E fire-rate
 * comparison stops measuring one program against two data sources and starts
 * measuring two programs — at which point every number it produces is about
 * our mapping bug rather than about the sources.
 *
 * The two mappers are exercised end to end: a raw STRATZ payload through
 * `mapStratzPlayback`, and the equivalent parser output through
 * `mapReplayDerived`. Constructing one of the two `MatchPlayback` values by
 * hand would have tested the assertion against itself.
 */

const MATCH_ID = 8_845_485_881;
const DURATION = 2400;
const VIEWER = { steamAccountId: 1 };
const VICTIM_HERO = 11;
const KILLER_HERO = 22;
const DEATH_AT = 200;

/**
 * A killer crossing the map: bottom-left 60 s before the kill, top-right at
 * it. Well past `DEAD_MAP_APPROACH_MIN` (30 grid units), so the finder has
 * something to find — a parity test over two empty arrays proves nothing.
 */
const SAMPLES: DerivedPositionSample[] = [
  { timeSeconds: DEATH_AT - 60, heroId: KILLER_HERO, x: 80, y: 80 },
  { timeSeconds: DEATH_AT, heroId: KILLER_HERO, x: 170, y: 170 },
  { timeSeconds: DEATH_AT - 60, heroId: VICTIM_HERO, x: 168, y: 172 },
  { timeSeconds: DEATH_AT, heroId: VICTIM_HERO, x: 170, y: 170 },
];

const roster = [
  { steamAccountId: 1, heroId: VICTIM_HERO, isRadiant: true },
  { steamAccountId: 2, heroId: KILLER_HERO, isRadiant: false },
];

/** The same samples, in the vendor's payload shape. */
const stratzRaw = {
  id: MATCH_ID,
  durationSeconds: DURATION,
  players: roster.map((entry) => ({
    steamAccountId: entry.steamAccountId,
    heroId: entry.heroId,
    isRadiant: entry.isRadiant,
    playbackData: {
      playerUpdatePositionEvents: SAMPLES.filter(
        (sample) => sample.heroId === entry.heroId,
      ).map((sample) => ({
        time: sample.timeSeconds,
        x: sample.x,
        y: sample.y,
      })),
      csEvents: [],
      buyBackEvents: [],
      runeEvents: [],
      purchaseEvents: [],
    },
  })),
};

const finderInput = {
  viewer: VIEWER,
  deathEvents: [{ timeSeconds: DEATH_AT, killerHeroId: KILLER_HERO }],
  // Defined but empty: the team placed no observer at all, so the map is dark
  // and darkness is KNOWABLE. `undefined` would silence the finder entirely.
  teamObserverTimes: [] as readonly number[],
};

describe("a detector cannot tell the parser from vendor playback", () => {
  const fromVendor = mapStratzPlayback(stratzRaw);
  const fromReplay = mapReplayDerived({
    matchId: MATCH_ID,
    durationSeconds: DURATION,
    derived: { positions: SAMPLES },
    roster,
  });

  it("finds the same dead-map deaths from either source", () => {
    const vendorFindings = findDeadMapDeaths({
      ...finderInput,
      playback: fromVendor,
    });
    const replayFindings = findDeadMapDeaths({
      ...finderInput,
      playback: fromReplay,
    });

    // Without this the whole file would pass on two empty arrays.
    expect(vendorFindings?.length).toBeGreaterThan(0);
    expect(replayFindings).toEqual(vendorFindings);
  });

  it("produces the same player identity and position streams", () => {
    expect(fromReplay.players.map((p) => p.steamAccountId)).toEqual(
      fromVendor.players.map((p) => p.steamAccountId),
    );
    for (const [index, player] of fromReplay.players.entries()) {
      expect(player.positions).toEqual(fromVendor.players[index]?.positions);
    }
  });

  it("differs only where the sources genuinely differ", () => {
    // The one honest asymmetry: STRATZ carries five streams, our parser
    // carries positions. The vendor's empty arrays and our absent fields are
    // both truthful about their own source, and neither is a mapping bug.
    expect(fromVendor.players[0]?.csEvents).toEqual([]);
    expect(fromReplay.players[0]?.csEvents).toBeUndefined();
  });
});
