import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildDeathFreezeFrames,
  FRAME_LEAD_SECONDS,
  LANING_END_SECONDS,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { mapStratzMatch } from "./map";
import { mapStratzPlayback } from "./mapPlayback";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES = join(HERE, "../../../../eval/cases");

/**
 * SPEC-0021 acceptance over a real match: golden case 8890274107 (the Ogre
 * pos5 game whose laning deaths drive the §1 lesson in the frozen report).
 * Lives here rather than in core: core stays free of node:fs, and this is
 * the seam where both mappers and the builder meet real payloads.
 */
const FOUNDER = 1_088_267_496;

describe("freeze-frames over golden case 8890274107", () => {
  const rawMatch = JSON.parse(
    readFileSync(join(CASES, "data", "8890274107.json"), "utf8"),
  );
  const rawPlayback = JSON.parse(
    readFileSync(join(CASES, "data", "8890274107.playback.json"), "utf8"),
  );

  it("builds ≤3 complete laning frames, five seconds early, ascending", () => {
    const match = mapStratzMatch(rawMatch);
    const self = match.players.find((p) => p.steamAccountId === FOUNDER)!;
    expect(self.deathTimes).toBeDefined();

    const frames = buildDeathFreezeFrames(
      mapStratzPlayback(rawPlayback),
      { steamAccountId: FOUNDER },
      { deathTimes: self.deathTimes!, deathEvents: self.deathEvents },
    );

    // The case's laning story: Ogre died three times before 10:00.
    expect(frames.length).toBeGreaterThan(0);
    expect(frames.length).toBeLessThanOrEqual(3);
    let previousDeath = -Infinity;
    for (const frame of frames) {
      expect(frame.deathTimeSeconds).toBeLessThanOrEqual(LANING_END_SECONDS);
      expect(frame.deathTimeSeconds).toBeGreaterThan(previousDeath);
      previousDeath = frame.deathTimeSeconds;
      expect(frame.frameTimeSeconds).toBe(
        frame.deathTimeSeconds - FRAME_LEAD_SECONDS,
      );
      expect(frame.positions).toHaveLength(10);
      expect(frame.positions.filter((p) => p.isSelf)).toHaveLength(1);
      for (const position of frame.positions) {
        expect(position.x).toBeGreaterThanOrEqual(0);
        expect(position.x).toBeLessThanOrEqual(1);
        expect(position.y).toBeGreaterThanOrEqual(0);
        expect(position.y).toBeLessThanOrEqual(1);
      }
    }
  });
});
