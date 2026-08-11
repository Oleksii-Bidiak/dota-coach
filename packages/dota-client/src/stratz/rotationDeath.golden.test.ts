import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  findDeadMapDeaths,
  findRotationDeaths,
  type MapRegion,
  type Match,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { mapStratzMatch } from "./map";
import { mapStratzPlayback } from "./mapPlayback";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "../../../../eval/cases/data");
const FOUNDER = 1_088_267_496;

/**
 * SPEC-0029 acceptance: the rotation finder's verdict pinned per golden
 * playback capture, computed exactly the way the analyzer computes it —
 * dead-map's deaths excluded first (D2 precedence). Lives beside the other
 * golden tests because core stays free of node:fs.
 *
 * Expected values were computed on 2026-08-01 by the shipped finder at the
 * approved trigger (dwell≥30, absence 5..60, ≤900, approach≥25, prox≤15):
 * five of the nine captures fire, none overlaps dead-map (its two claimed
 * deaths in 8865035960 are past 15:00 anyway). 8890274107 and 8901261840 are
 * real repeat patterns — the same mid laner got the player twice.
 */
const EXPECTED: Record<
  string,
  { t: number; killer: number; from: MapRegion }[]
> = {
  "8842816425": [{ t: 387, killer: 71, from: "mid" }],
  "8865035960": [
    { t: 427, killer: 87, from: "top" },
    { t: 762, killer: 97, from: "bottom" },
  ],
  "8879735392": [{ t: 775, killer: 14, from: "mid" }],
  "8890274107": [
    { t: 434, killer: 106, from: "mid" },
    { t: 792, killer: 106, from: "mid" },
  ],
  "8898385147": [],
  "8900814909": [],
  "8900951296": [],
  "8901170402": [],
  "8901261840": [
    { t: 384, killer: 26, from: "mid" },
    { t: 803, killer: 26, from: "mid" },
  ],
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

describe("rotation deaths over the golden playback captures", () => {
  const captured = readdirSync(DATA)
    .filter((file) => file.endsWith(".playback.json"))
    .map((file) => file.replace(".playback.json", ""));

  it("covers every committed capture — a new fixture must be pinned here", () => {
    expect(captured.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const matchId of Object.keys(EXPECTED)) {
    it(`match ${matchId}: ${EXPECTED[matchId]!.length} rotation death(s)`, () => {
      const match = mapStratzMatch(
        JSON.parse(readFileSync(join(DATA, `${matchId}.json`), "utf8")),
      );
      const playback = mapStratzPlayback(
        JSON.parse(
          readFileSync(join(DATA, `${matchId}.playback.json`), "utf8"),
        ),
      );
      const self = match.players.find((p) => p.steamAccountId === FOUNDER)!;
      const deathEvents = self.deathEvents ?? [];

      const deadMap = findDeadMapDeaths({
        playback,
        viewer: { steamAccountId: FOUNDER },
        deathEvents,
        teamObserverTimes: teamObserverTimesOf(match),
      });
      const found = findRotationDeaths({
        playback,
        viewer: { steamAccountId: FOUNDER },
        deathEvents,
        excludeTimes: (deadMap ?? []).map((death) => death.timeSeconds),
      });

      // Judgeability is part of the golden claim: the finder now answers
      // `undefined` for a match it could not read, and an expectation of `[]`
      // must mean «read, nothing qualified» on every one of these payloads.
      expect(found).toBeDefined();
      expect(
        found!.map((death) => ({
          t: death.timeSeconds,
          killer: death.killerHeroId,
          from: death.sourceRegion,
        })),
      ).toEqual(EXPECTED[matchId]);
    });
  }
});
