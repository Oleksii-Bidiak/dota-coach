import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  findSpaceCreationRuns,
  type LaneRegion,
  type PlayerPerformance,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { mapStratzMatch } from "./map";
import { mapStratzPlayback } from "./mapPlayback";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "../../../../eval/cases/data");
const FOUNDER = 1_088_267_496;

/**
 * SPEC-0030 acceptance: the pressure-run finder's verdict pinned per golden
 * playback capture, fed exactly the way the analyzer feeds it (death times
 * for all ten players from the match payload). Lives beside the other
 * golden tests because core stays free of node:fs.
 *
 * Expected values were computed on 2026-08-01 by the probe (`spaceProbe.ts`
 * Table 6) at the approved trigger (dwell≥60, enemy-seconds≥45, solo≥80%,
 * died runs excluded): four of the nine captures fire. 8879735392 is the WK
 * case — both runs are the founder's own split-push story (Ursa held on
 * bottom at 100% enemy half, Pudge + Shadow Shaman held on top at minute
 * 29).
 */
const EXPECTED: Record<
  string,
  { t0: number; t1: number; region: LaneRegion; enemySeconds: number }[]
> = {
  "8842816425": [{ t0: 654, t1: 799, region: "top", enemySeconds: 119 }],
  "8865035960": [{ t0: 600, t1: 667, region: "mid", enemySeconds: 53 }],
  "8879735392": [
    { t0: 674, t1: 735, region: "bottom", enemySeconds: 47 },
    { t0: 1736, t1: 1853, region: "top", enemySeconds: 62 },
  ],
  "8890274107": [],
  "8898385147": [],
  "8900814909": [{ t0: 962, t1: 1056, region: "top", enemySeconds: 75 }],
  "8900951296": [],
  "8901170402": [],
  "8901261840": [],
};

const deathTimesOf = (p: PlayerPerformance): readonly number[] | undefined =>
  p.deathTimes ?? p.deathEvents?.map((d) => d.timeSeconds);

describe("space-creation runs over the golden playback captures", () => {
  const captured = readdirSync(DATA)
    .filter((file) => file.endsWith(".playback.json"))
    .map((file) => file.replace(".playback.json", ""));

  it("covers every committed capture — a new fixture must be pinned here", () => {
    expect(captured.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const matchId of Object.keys(EXPECTED)) {
    it(`match ${matchId}: ${EXPECTED[matchId]!.length} pressure run(s)`, () => {
      const match = mapStratzMatch(
        JSON.parse(readFileSync(join(DATA, `${matchId}.json`), "utf8")),
      );
      const playback = mapStratzPlayback(
        JSON.parse(
          readFileSync(join(DATA, `${matchId}.playback.json`), "utf8"),
        ),
      );

      const found = findSpaceCreationRuns({
        playback,
        viewer: { steamAccountId: FOUNDER },
        playerDeaths: match.players.map((p) => {
          const deathTimes = deathTimesOf(p);
          return {
            heroId: p.heroId,
            ...(deathTimes === undefined ? {} : { deathTimes }),
          };
        }),
      });

      // See the rotation golden: an expected `[]` must mean the payload was
      // read and nothing qualified, never that it could not be read.
      expect(found).toBeDefined();
      expect(
        found!.map((run) => ({
          t0: run.startSeconds,
          t1: run.endSeconds,
          region: run.region,
          enemySeconds: run.enemySeconds,
        })),
      ).toEqual(EXPECTED[matchId]);
    });
  }
});
