import { describe, expect, it } from "vitest";

import type {
  DerivedCreepDeath,
  DerivedHeroDeath,
} from "../domain/replayDerived";
import { ownedUnitKey, ownedUnitOwners } from "./ownedUnits";

const ROSTER = [
  { heroId: 27, isRadiant: false },
  { heroId: 26, isRadiant: false },
  { heroId: 8, isRadiant: true },
];

function creepDeath(over: Partial<DerivedCreepDeath> = {}): DerivedCreepDeath {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    target: "npc_dota_creep_goodguys_melee",
    attackerHeroId: 27,
    attackerIsIllusion: false,
    isDeny: false,
    value: 40,
    lastHits: 12,
    eventLocation: 0,
    neutralCampType: 0,
    ...over,
  };
}

function heroDeath(over: Partial<DerivedHeroDeath> = {}): DerivedHeroDeath {
  return {
    timeSeconds: 900,
    clockSeconds: 900,
    victimHeroId: 8,
    killerKind: "summon",
    killerTeam: 3,
    killerUnit: "npc_dota_shadow_shaman_ward_1",
    killerHeroId: 27,
    ...over,
  };
}

describe("ownedUnitOwners", () => {
  it("reads the (name, owner) pair the creep stream already banked", () => {
    const owners = ownedUnitOwners(
      {
        creepDeaths: [
          creepDeath({
            attackerUnit: "npc_dota_shadow_shaman_ward_1",
            attackerHeroId: 27,
          }),
        ],
      },
      ROSTER,
    );

    // Dire is 3, taken from the roster because the creep-death row does not
    // carry a side of its own.
    expect(owners.get(ownedUnitKey("npc_dota_shadow_shaman_ward_1", 3))).toBe(
      27,
    );
  });

  it("reads the hero-death stream's summon pair too, on its own team field", () => {
    const owners = ownedUnitOwners({ heroDeaths: [heroDeath()] }, ROSTER);

    expect(owners.get(ownedUnitKey("npc_dota_shadow_shaman_ward_1", 3))).toBe(
      27,
    );
  });

  it("ignores a creep death the hero swung themselves", () => {
    // `attackerUnit` absent IS the ordinary case: the hero last-hit it. Reading
    // it as ownership would make every hero the owner of their own name.
    const owners = ownedUnitOwners({ creepDeaths: [creepDeath()] }, ROSTER);

    expect(owners.size).toBe(0);
  });

  it("ignores a hero death that is not a summon kill", () => {
    const owners = ownedUnitOwners(
      {
        heroDeaths: [
          heroDeath({
            killerKind: "lane-creep",
            killerUnit: "npc_dota_creep_badguys_melee",
            killerHeroId: undefined,
          }),
        ],
      },
      ROSTER,
    );

    expect(owners.size).toBe(0);
  });

  it("keeps one name under two TEAMS apart", () => {
    // The measured collision: dominated neutrals carry identical names on both
    // sides of one match. A name-only map would credit one team's creep to the
    // other team's hero, silently and with nothing downstream able to tell.
    const owners = ownedUnitOwners(
      {
        creepDeaths: [
          creepDeath({
            attackerUnit: "npc_dota_neutral_alpha_wolf",
            attackerHeroId: 27,
          }),
          creepDeath({
            attackerUnit: "npc_dota_neutral_alpha_wolf",
            attackerHeroId: 8,
          }),
        ],
      },
      ROSTER,
    );

    expect(owners.get(ownedUnitKey("npc_dota_neutral_alpha_wolf", 3))).toBe(27);
    expect(owners.get(ownedUnitKey("npc_dota_neutral_alpha_wolf", 2))).toBe(8);
  });

  it("goes silent when two heroes on ONE team claim the same unit", () => {
    // Rubick stealing a summon. Exactly one survivor or nothing — the rule the
    // parser's own creep join already applies, because a guess here credits the
    // wrong hero rather than crediting nobody.
    const owners = ownedUnitOwners(
      {
        creepDeaths: [
          creepDeath({
            attackerUnit: "npc_dota_witch_doctor_death_ward",
            attackerHeroId: 27,
          }),
          creepDeath({
            attackerUnit: "npc_dota_witch_doctor_death_ward",
            attackerHeroId: 26,
          }),
        ],
      },
      ROSTER,
    );

    expect(
      owners.has(ownedUnitKey("npc_dota_witch_doctor_death_ward", 3)),
    ).toBe(false);
  });

  it("drops a pair whose owner is not on the roster", () => {
    const owners = ownedUnitOwners(
      {
        creepDeaths: [
          creepDeath({
            attackerUnit: "npc_dota_visage_familiar1",
            attackerHeroId: 99,
          }),
        ],
      },
      ROSTER,
    );

    expect(owners.size).toBe(0);
  });

  it("returns an empty table when neither stream was banked", () => {
    expect(ownedUnitOwners({}, ROSTER).size).toBe(0);
  });
});
