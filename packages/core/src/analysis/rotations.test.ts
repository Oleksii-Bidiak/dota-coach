import { describe, expect, it } from "vitest";

import type { DeathEvent, Match, PlayerPerformance } from "../domain/match";
import type { Role } from "../domain/player";
import { rotationKills } from "./rotations";

const PLAYER_ID = 111;
const ROLES: Role[] = ["pos1", "pos2", "pos3", "pos4", "pos5"];

/**
 * Hero ids are readable on purpose: radiant is 1–5 and dire is 11–15, both in
 * position order. So hero 12 is "the enemy midlaner" in every assertion below
 * without a lookup, and the lane each one is assigned to follows from
 * `assignedLane` — radiant pos1 (hero 1, the report player) laned bottom.
 */
const RADIANT = { pos1: 1, pos2: 2, pos3: 3, pos4: 4, pos5: 5 } as const;
const DIRE = { pos1: 11, pos2: 12, pos3: 13, pos4: 14, pos5: 15 } as const;

function player(
  heroId: number,
  role: Role | undefined,
  isRadiant: boolean,
  deathEvents: DeathEvent[] | undefined,
): PlayerPerformance {
  return {
    steamAccountId: heroId === RADIANT.pos1 ? PLAYER_ID : 1000 + heroId,
    heroId,
    isRadiant,
    won: isRadiant,
    role,
    kills: 5,
    deaths: deathEvents?.length ?? 0,
    assists: 8,
    goldPerMinute: 400,
    experiencePerMinute: 450,
    lastHits: 120,
    denies: 3,
    deathEvents,
  };
}

/**
 * Ten players, every one carrying death events (the all-or-nothing gate), keyed
 * by the hero that died. Anything not listed died zero times.
 */
function makeMatch(
  deathsByHero: Record<number, DeathEvent[]>,
  overrides: { roles?: Partial<Record<number, Role | undefined>> } = {},
): Match {
  const make = (heroId: number, role: Role, isRadiant: boolean) =>
    player(
      heroId,
      overrides.roles !== undefined && heroId in overrides.roles
        ? overrides.roles[heroId]
        : role,
      isRadiant,
      deathsByHero[heroId] ?? [],
    );
  return {
    matchId: 7654321019,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: 1751500000,
    bracket: "legend",
    players: [
      ...ROLES.map((role, i) => make(i + 1, role, true)),
      ...ROLES.map((role, i) => make(i + 11, role, false)),
    ],
  };
}

/** The enemy midlaner killing someone: the canonical rotation. */
const midRotation = (timeSeconds: number): DeathEvent => ({
  timeSeconds,
  killerHeroId: DIRE.pos2,
});

describe("rotationKills — the data gate", () => {
  it("is undefined when even one of the ten lacks death events", () => {
    const match = makeMatch({ [RADIANT.pos1]: [midRotation(400)] });
    match.players[7] = player(DIRE.pos3, "pos3", false, undefined);

    // A payload missing one player yields a SMALLER count, not a partial one,
    // and the caller states that count out loud (SPEC-0019 §A).
    expect(rotationKills(match, PLAYER_ID)).toBeUndefined();
  });

  it("is undefined when the report player's own lane is unresolved", () => {
    const match = makeMatch(
      { [RADIANT.pos1]: [midRotation(400)] },
      { roles: { [RADIANT.pos1]: undefined } },
    );
    expect(rotationKills(match, PLAYER_ID)).toBeUndefined();
  });

  it("is undefined when the player did not play in the match", () => {
    expect(rotationKills(makeMatch({}), 999)).toBeUndefined();
  });

  it("is an EMPTY ARRAY, not undefined, when nothing qualified", () => {
    // "No rotation kill happened" is data. Only "we cannot say" is undefined.
    expect(rotationKills(makeMatch({}), PLAYER_ID)).toEqual([]);
  });
});

describe("rotationKills — the rule", () => {
  it("counts an enemy midlaner killing in the player's lane", () => {
    const match = makeMatch({ [RADIANT.pos1]: [midRotation(400)] });
    expect(rotationKills(match, PLAYER_ID)).toEqual([
      {
        timeSeconds: 400,
        killerHeroId: DIRE.pos2,
        victimHeroId: RADIANT.pos1,
        inPlayerLane: true,
        byPlayerTeam: false,
        victimIsPlayer: true,
      },
    ]);
  });

  it("counts a kill at the 15:00 cutoff and not one second past it", () => {
    const inside = makeMatch({ [RADIANT.pos1]: [midRotation(900)] });
    const outside = makeMatch({ [RADIANT.pos1]: [midRotation(901)] });
    expect(rotationKills(inside, PLAYER_ID)).toHaveLength(1);
    expect(rotationKills(outside, PLAYER_ID)).toHaveLength(0);
  });

  it("ignores a rotator killing inside their OWN lane", () => {
    // Dire pos2 is mid; radiant pos2 is also mid. Same lane, so this is a lane
    // kill, not a rotation.
    const match = makeMatch({ [RADIANT.pos2]: [midRotation(400)] });
    expect(rotationKills(match, PLAYER_ID)).toEqual([]);
  });

  it("ignores a pos4 killing in a foreign lane (v0 rotator roles)", () => {
    // Dire pos4 lanes bottom (= radiant's top). Killing radiant pos2 in mid is
    // a rotation by any reading, and v0 still does not count it: the rule has
    // ONE definition, shared with death attribution (SPEC-0019 non-goals).
    const match = makeMatch({
      [RADIANT.pos2]: [{ timeSeconds: 400, killerHeroId: DIRE.pos4 }],
    });
    expect(rotationKills(match, PLAYER_ID)).toEqual([]);
  });

  it("ignores a death whose killer is unknown", () => {
    const match = makeMatch({ [RADIANT.pos1]: [{ timeSeconds: 400 }] });
    expect(rotationKills(match, PLAYER_ID)).toEqual([]);
  });

  it("ignores a kill when either side's lane is unresolved", () => {
    const noKillerLane = makeMatch(
      { [RADIANT.pos1]: [midRotation(400)] },
      { roles: { [DIRE.pos2]: undefined } },
    );
    const noVictimLane = makeMatch(
      { [RADIANT.pos3]: [midRotation(400)] },
      { roles: { [RADIANT.pos3]: undefined } },
    );
    expect(rotationKills(noKillerLane, PLAYER_ID)).toEqual([]);
    expect(rotationKills(noVictimLane, PLAYER_ID)).toEqual([]);
  });
});

describe("rotationKills — relative to the report player", () => {
  it("marks a teammate's death in the player's lane as not the player's", () => {
    // Radiant pos5 shares the player's bottom lane.
    const match = makeMatch({ [RADIANT.pos5]: [midRotation(400)] });
    const kills = rotationKills(match, PLAYER_ID);
    expect(kills).toHaveLength(1);
    expect(kills?.[0]).toMatchObject({
      inPlayerLane: true,
      victimIsPlayer: false,
      byPlayerTeam: false,
    });
  });

  it("counts the player's own team rotating, including the player", () => {
    // Radiant pos2 (the report player's team, and mid) killing dire pos1 in top.
    const match = makeMatch({
      [DIRE.pos1]: [{ timeSeconds: 500, killerHeroId: RADIANT.pos2 }],
    });
    expect(rotationKills(match, PLAYER_ID)?.[0]).toMatchObject({
      inPlayerLane: false,
      byPlayerTeam: true,
      victimIsPlayer: false,
    });
  });

  it("returns every qualifying kill in time order, across both teams", () => {
    const match = makeMatch({
      [RADIANT.pos1]: [midRotation(700), midRotation(200)],
      [DIRE.pos1]: [{ timeSeconds: 450, killerHeroId: RADIANT.pos2 }],
    });
    const kills = rotationKills(match, PLAYER_ID);
    expect(kills?.map((k) => k.timeSeconds)).toEqual([200, 450, 700]);
    expect(kills?.map((k) => k.byPlayerTeam)).toEqual([false, true, false]);
  });
});
