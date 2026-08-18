import { describe, expect, it } from "vitest";

import type { Lesson } from "../../domain/report";

import type { Match, PlayerPerformance } from "../../domain/match";
import type { Role } from "../../domain/player";
import { validateReportLessonGate } from "../lessonGate";
import {
  assignedLane,
  attributeDeaths,
  deathAttributionLesson as renderedDeathAttributionLesson,
  isLaneCore,
  laneOf,
  laningKillersSummary,
  VISION_VS_ROAMER_ACTION,
} from "./deathAttribution";

/** SPEC-0031: the lesson source now returns Rendered strings; these
 * tests assert the TEXT, so flatten at the boundary once. */
const deathAttributionLesson = (
  ...args: Parameters<typeof renderedDeathAttributionLesson>
): Lesson | undefined => {
  const lesson = renderedDeathAttributionLesson(...args);
  return lesson === undefined
    ? undefined
    : {
        why: lesson.why.text,
        action: lesson.action.text,
        source: lesson.source,
      };
};

const VICTIM_ID = 111;

/**
 * A hand-rolled 10-player match with resolved roles: the victim is the Dire
 * offlaner (bottom lane), so the Radiant mid (Ember Spirit, hero 106) killing
 * them is a cross-lane rotation, while the Radiant carry (bottom) is their
 * lane opponent.
 */
function player(
  overrides: Partial<PlayerPerformance> & {
    heroId: number;
    isRadiant: boolean;
    role: Role;
  },
): PlayerPerformance {
  return {
    steamAccountId: overrides.heroId * 1000,
    won: false,
    kills: 2,
    deaths: 3,
    assists: 4,
    goldPerMinute: 400,
    experiencePerMinute: 450,
    lastHits: 100,
    denies: 5,
    ...overrides,
  };
}

function makeAttributionMatch(
  victimDeathEvents: PlayerPerformance["deathEvents"],
): Match {
  return {
    matchId: 1,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: 1752000000,
    players: [
      player({ heroId: 8, isRadiant: true, role: "pos1" }), // bottom
      player({ heroId: 106, isRadiant: true, role: "pos2" }), // mid
      player({ heroId: 96, isRadiant: true, role: "pos3" }), // top
      player({ heroId: 26, isRadiant: true, role: "pos4" }), // top
      player({ heroId: 5, isRadiant: true, role: "pos5" }), // bottom
      player({
        heroId: 42,
        isRadiant: false,
        role: "pos3", // Dire offlane = bottom
        steamAccountId: VICTIM_ID,
        deathEvents: victimDeathEvents,
      }),
      player({ heroId: 14, isRadiant: false, role: "pos4" }),
      player({ heroId: 17, isRadiant: false, role: "pos2" }),
      player({ heroId: 48, isRadiant: false, role: "pos1" }),
      player({ heroId: 30, isRadiant: false, role: "pos5" }),
    ],
  };
}

describe("attributeDeaths — conservative rotation rule (SPEC-0005 §1)", () => {
  it("flags a cross-lane mid kill at 4:12 as a rotation", () => {
    const attributed = attributeDeaths(
      makeAttributionMatch([{ timeSeconds: 252, killerHeroId: 106 }]),
      VICTIM_ID,
    );
    expect(attributed).toEqual([
      {
        timeSeconds: 252,
        killerHeroId: 106,
        fromRotation: true,
        // Resolved for §4 modal-killer-role patterns; hero 106 is the Radiant mid.
        killerRole: "pos2",
      },
    ]);
  });

  it("leaves the flag unset for the same kill at 17:00 (past the cutoff)", () => {
    const attributed = attributeDeaths(
      makeAttributionMatch([{ timeSeconds: 1020, killerHeroId: 106 }]),
      VICTIM_ID,
    );
    expect(attributed?.[0]?.fromRotation).toBeUndefined();
  });

  it("leaves the flag unset for a same-lane killer (the lane opponent)", () => {
    // Radiant pos1 lanes bottom — the Dire offlaner's own lane.
    const attributed = attributeDeaths(
      makeAttributionMatch([{ timeSeconds: 252, killerHeroId: 8 }]),
      VICTIM_ID,
    );
    expect(attributed?.[0]?.killerHeroId).toBe(8);
    expect(attributed?.[0]?.fromRotation).toBeUndefined();
  });

  it("never flags a pos4 killer — no roaming marker in the data", () => {
    // Radiant pos4 lanes top (cross-lane), but pos4 qualifies only when the
    // data marks them roaming, which match payloads don't carry.
    const attributed = attributeDeaths(
      makeAttributionMatch([{ timeSeconds: 252, killerHeroId: 26 }]),
      VICTIM_ID,
    );
    expect(attributed?.[0]?.fromRotation).toBeUndefined();
  });

  it("contributes nothing for a death without a killer (tower/neutral)", () => {
    const attributed = attributeDeaths(
      makeAttributionMatch([{ timeSeconds: 252 }]),
      VICTIM_ID,
    );
    expect(attributed).toEqual([{ timeSeconds: 252 }]);
  });

  it("returns undefined when the payload carries no death events at all", () => {
    expect(
      attributeDeaths(makeAttributionMatch(undefined), VICTIM_ID),
    ).toBeUndefined();
  });
});

describe("deathAttributionLesson — ≥2 rotations by the same hero (founder 2026-07-13)", () => {
  const rotation = (timeSeconds: number, killerHeroId = 106) => ({
    timeSeconds,
    killerHeroId,
    fromRotation: true as const,
  });

  it("synthesizes the lesson from the unambiguous pattern", () => {
    const lesson = deathAttributionLesson([
      rotation(252),
      rotation(392),
      { timeSeconds: 545, killerHeroId: 8 },
    ]);
    expect(lesson).toBeDefined();
    expect(lesson?.source).toBe("death-attribution");
    expect(lesson?.why).toContain("2 of 3 deaths before 10:00");
    expect(lesson?.why).toContain("Ember Spirit");
    expect(lesson?.why).toContain("4:12");
    expect(lesson?.why).toContain("6:32");
    expect(lesson?.action).toBe(VISION_VS_ROAMER_ACTION);
  });

  it("stays silent on rotations by two different heroes", () => {
    expect(
      deathAttributionLesson([rotation(252, 106), rotation(392, 96)]),
    ).toBeUndefined();
  });

  it("stays silent on a single rotation — one death can be an accident", () => {
    expect(deathAttributionLesson([rotation(252)])).toBeUndefined();
  });

  it("ignores rotations after the laning phase", () => {
    expect(
      deathAttributionLesson([rotation(252), rotation(700)]),
    ).toBeUndefined();
  });

  it("produces a lesson that passes the SPEC-0003 gate", () => {
    const lesson = deathAttributionLesson([rotation(252), rotation(392)]);
    const result = validateReportLessonGate({
      matchId: 1,
      role: "pos3",
      bracket: "crusader",
      narrative: "Long enough narrative for the gate to not care here.",
      narrativeSource: "template",
      insights: [
        {
          id: "laning.deaths",
          phase: "laning",
          severity: "major",
          kind: "coaching",
          title: "Early deaths left the lane playing without you",
          evidence: "Died 2× before 10:00 (at 4:12, 6:32).",
          lesson,
          timestamps: [252, 392],
        },
      ],
    });
    expect(result.violations).toEqual([]);
  });
});

describe("laningKillersSummary — facts only", () => {
  it("names killers with counts, most frequent first", () => {
    expect(
      laningKillersSummary([
        { timeSeconds: 252, killerHeroId: 8 },
        { timeSeconds: 392, killerHeroId: 106 },
        { timeSeconds: 545, killerHeroId: 106 },
        { timeSeconds: 1500, killerHeroId: 17 }, // past laning — excluded
      ])?.text,
    ).toBe("Killed by Ember Spirit ×2, Juggernaut.");
  });

  it("returns undefined when no laning death has a known killer", () => {
    expect(laningKillersSummary([{ timeSeconds: 252 }])).toBeUndefined();
  });
});

describe("SPEC-0007 — Ukrainian locale for §1 texts", () => {
  const rotation = (timeSeconds: number, killerHeroId = 106) => ({
    timeSeconds,
    killerHeroId,
    fromRotation: true as const,
  });

  it("renders the lesson why/action in Ukrainian with English hero names", () => {
    const lesson = deathAttributionLesson(
      [rotation(252), rotation(392), { timeSeconds: 545, killerHeroId: 8 }],
      "uk",
    );
    expect(lesson?.why).toContain("2 з 3 смертей до 10:00");
    expect(lesson?.why).toContain("Ember Spirit");
    expect(lesson?.why).toContain("4:12");
    expect(lesson?.action).toContain("обсервер");
    expect(lesson?.action).toContain("2:00");
  });

  it("renders the killer summary in Ukrainian", () => {
    expect(
      laningKillersSummary(
        [
          { timeSeconds: 252, killerHeroId: 8 },
          { timeSeconds: 392, killerHeroId: 106 },
          { timeSeconds: 545, killerHeroId: 106 },
        ],
        "uk",
      )?.text,
    ).toBe("Вбивали: Ember Spirit ×2, Juggernaut.");
  });
});

describe("laneOf — the vendor lane, with the role table as fallback", () => {
  const at = (
    lane: PlayerPerformance["lane"],
    isRadiant: boolean,
    role?: Role,
  ): Pick<PlayerPerformance, "lane" | "role" | "isRadiant"> => ({
    isRadiant,
    ...(lane === undefined ? {} : { lane }),
    ...(role === undefined ? {} : { role }),
  });

  it("maps mid to mid on both sides", () => {
    expect(laneOf(at("mid", true))).toBe("mid");
    expect(laneOf(at("mid", false))).toBe("mid");
  });

  it("mirrors safe and off across the sides", () => {
    // Radiant safe lane is bottom, Dire safe lane is top — the same rule
    // `assignedLane` states, now applied to an observed lane instead of a
    // derived one.
    expect(laneOf(at("safe", true))).toBe("bottom");
    expect(laneOf(at("safe", false))).toBe("top");
    expect(laneOf(at("off", true))).toBe("top");
    expect(laneOf(at("off", false))).toBe("bottom");
  });

  it("agrees with the role table wherever both are present", () => {
    // The 99.8%-agreement measurement that made adopting the vendor field
    // safe, pinned for the four role/side combinations it covers.
    for (const isRadiant of [true, false]) {
      expect(laneOf(at("safe", isRadiant, "pos1"))).toBe(
        assignedLane("pos1", isRadiant),
      );
      expect(laneOf(at("mid", isRadiant, "pos2"))).toBe(
        assignedLane("pos2", isRadiant),
      );
      expect(laneOf(at("off", isRadiant, "pos3"))).toBe(
        assignedLane("pos3", isRadiant),
      );
    }
  });

  it("falls back to the role when the vendor resolved no lane", () => {
    expect(laneOf(at(undefined, true, "pos3"))).toBe("top");
    expect(laneOf(at(undefined, false, "pos3"))).toBe("bottom");
  });

  it("knows nothing when neither source resolved", () => {
    expect(laneOf(at(undefined, true))).toBeUndefined();
  });

  it("prefers the vendor lane over the role when they disagree", () => {
    // 12 of 4,970 slots disagreed. The observed field wins — that is the
    // whole point of preferring it.
    expect(laneOf(at("mid", true, "pos1"))).toBe("mid");
  });
});

describe("isLaneCore", () => {
  it("reads the vendor role when it is there", () => {
    expect(isLaneCore({ laneRole: "core" })).toBe(true);
    expect(isLaneCore({ laneRole: "hard-support" })).toBe(false);
    expect(isLaneCore({ laneRole: "light-support" })).toBe(false);
  });

  it("prefers it over the position, which is coarser here on purpose", () => {
    // A pos1 the vendor calls a support is a support: the observed field wins
    // for the same reason `laneOf` prefers the observed lane.
    expect(isLaneCore({ laneRole: "hard-support", role: "pos1" })).toBe(false);
  });

  it("falls back to the position table", () => {
    expect(isLaneCore({ role: "pos2" })).toBe(true);
    expect(isLaneCore({ role: "pos5" })).toBe(false);
    expect(isLaneCore({})).toBe(false);
  });
});
