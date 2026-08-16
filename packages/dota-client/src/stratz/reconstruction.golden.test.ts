import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildEpisodeReconstructions,
  RECONSTRUCTION_LEAD_SECONDS,
  RECONSTRUCTION_TAIL_SECONDS,
  type EpisodeFacts,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { mapStratzMatch } from "./map";
import { mapStratzPlayback } from "./mapPlayback";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES = join(HERE, "../../../../eval/cases");

/**
 * SPEC-0072 over a real capture: golden case 8890274107 (the Ogre pos5 game).
 * The freeze-frames golden pin re-pointed at its successor — what it protects
 * is the same thing it always did: the playback mapper and the coordinate
 * band hold over a REAL payload, not only over fixtures.
 */
const FOUNDER = 1_088_267_496;

describe("episode reconstructions over golden case 8890274107", () => {
  const rawMatch = JSON.parse(
    readFileSync(join(CASES, "data", "8890274107.json"), "utf8"),
  );
  const rawPlayback = JSON.parse(
    readFileSync(join(CASES, "data", "8890274107.playback.json"), "utf8"),
  );

  it("windows every death, keeps every sample on the measured band", () => {
    const match = mapStratzMatch(rawMatch);
    const self = match.players.find((p) => p.steamAccountId === FOUNDER)!;
    expect(self.deathTimes).toBeDefined();
    expect(self.deathTimes!.length).toBeGreaterThan(0);

    // Anchor-only episode facts: the golden pin is about positions, and the
    // full factor extraction lives behind the api seam this package must not
    // import.
    const episodes: EpisodeFacts[] = self.deathTimes!.map(
      (timeSeconds, index) => ({
        deathIndex: index,
        victimHeroId: self.heroId,
        slot: 0,
        timeSeconds,
        clockSeconds: timeSeconds,
        preHorn: timeSeconds < 0,
        partial: true,
      }),
    );

    const reconstructions = buildEpisodeReconstructions(
      mapStratzPlayback(rawPlayback),
      self.heroId,
      episodes,
    );

    expect(reconstructions).toHaveLength(self.deathTimes!.length);
    for (const reconstruction of reconstructions) {
      expect(reconstruction.windowStartSeconds).toBe(
        Math.max(
          0,
          reconstruction.deathTimeSeconds - RECONSTRUCTION_LEAD_SECONDS,
        ),
      );
      expect(reconstruction.windowEndSeconds).toBe(
        reconstruction.deathTimeSeconds + RECONSTRUCTION_TAIL_SECONDS,
      );
      // Every hero is accounted for — a track or a stated absence, never a
      // silent gap.
      expect(
        reconstruction.tracks.length + reconstruction.missingHeroIds.length,
      ).toBe(10);
      expect(
        reconstruction.tracks.filter((track) => track.isSelf),
      ).toHaveLength(1);
      expect(
        reconstruction.marks.map((mark) => mark.kind),
      ).toContain("death");
      for (const track of reconstruction.tracks) {
        expect(track.samples.length).toBeGreaterThan(0);
        expect(track.samples[0]!.timeSeconds).toBe(
          reconstruction.windowStartSeconds,
        );
        for (const sample of track.samples) {
          expect(sample.x).toBeGreaterThanOrEqual(0);
          expect(sample.x).toBeLessThanOrEqual(1);
          expect(sample.y).toBeGreaterThanOrEqual(0);
          expect(sample.y).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
