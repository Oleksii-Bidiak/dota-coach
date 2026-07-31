import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { findDeadMapDeaths, type Match } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { mapStratzMatch } from "./map";
import { mapStratzPlayback } from "./mapPlayback";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "../../../../eval/cases/data");
const FOUNDER = 1_088_267_496;

/**
 * SPEC-0028 acceptance: the finder's verdict pinned per golden playback
 * capture, so any future change to the trigger shows up as a visible diff
 * here instead of a silent drift. Lives beside the freeze-frames golden test
 * for the same reason: core stays free of node:fs.
 *
 * Expected values were computed on 2026-07-31 (probe in the wave-9 session):
 * exactly one of the nine captures fires — 8865035960, two late-game deaths
 * in the same dark stretch (a real major). Notably 8842816425 (death −0:06)
 * and 8879735392 (death 0:05) fire on NOTHING only because of the
 * after-the-horn rule — they are the cases that motivated it.
 */
const EXPECTED: Record<string, { t: number; killer: number }[]> = {
  "8842816425": [],
  "8865035960": [
    { t: 3087, killer: 128 },
    { t: 3111, killer: 86 },
  ],
  "8879735392": [],
  "8890274107": [],
  "8898385147": [],
  "8900814909": [],
  "8900951296": [],
  "8901170402": [],
  "8901261840": [],
};

function teamObserverTimesOf(match: Match): number[] | undefined {
  const self = match.players.find((p) => p.steamAccountId === FOUNDER)!;
  const team = match.players.filter((p) => p.isRadiant === self.isRadiant);
  if (team.some((p) => p.wardEvents === undefined)) return undefined;
  return team
    .flatMap((p) => p.wardEvents ?? [])
    .filter((w) => w.kind === "observer")
    .map((w) => w.timeSeconds)
    .sort((a, b) => a - b);
}

describe("dead-map deaths over the golden playback captures", () => {
  const captured = readdirSync(DATA)
    .filter((file) => file.endsWith(".playback.json"))
    .map((file) => file.replace(".playback.json", ""));

  it("covers every committed capture — a new fixture must be pinned here", () => {
    expect(captured.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const matchId of Object.keys(EXPECTED)) {
    it(`match ${matchId}: ${EXPECTED[matchId]!.length} dead-map death(s)`, () => {
      const match = mapStratzMatch(
        JSON.parse(readFileSync(join(DATA, `${matchId}.json`), "utf8")),
      );
      const playback = mapStratzPlayback(
        JSON.parse(
          readFileSync(join(DATA, `${matchId}.playback.json`), "utf8"),
        ),
      );
      const self = match.players.find((p) => p.steamAccountId === FOUNDER)!;

      const found = findDeadMapDeaths({
        playback,
        viewer: { steamAccountId: FOUNDER },
        deathEvents: self.deathEvents ?? [],
        teamObserverTimes: teamObserverTimesOf(match),
      });

      expect(found).toBeDefined();
      expect(
        found!.map((death) => ({
          t: death.timeSeconds,
          killer: death.killerHeroId,
        })),
      ).toEqual(EXPECTED[matchId]);
    });
  }
});
