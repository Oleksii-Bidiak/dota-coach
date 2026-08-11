import { describe, expect, it } from "vitest";

import type { DerivedDamageEvent } from "../domain/replayDerived";
import {
  MAX_SOURCES_PER_HERO,
  PLAIN_ATTACK,
  summariseMatchDamage,
} from "./damageSummary";

function event(over: Partial<DerivedDamageEvent> = {}): DerivedDamageEvent {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    attackerUnit: "npc_dota_hero_juggernaut",
    targetUnit: "npc_dota_hero_lich",
    attackerHeroId: 8,
    targetHeroId: 31,
    attackerTeam: 2,
    targetTeam: 3,
    value: 100,
    health: 500,
    damageType: 1,
    damageCategory: 0,
    networth: 5000,
    lastHits: 20,
    damageSource: "npc_dota_hero_juggernaut",
    targetSource: "npc_dota_hero_lich",
    ...over,
  };
}

describe("summariseMatchDamage", () => {
  it("gives every rostered hero a row, including one who did nothing", () => {
    // The view shows ten players, not "the ones who did something" — a support
    // with no damage is a fact about the game, and an absent row would read as
    // a bug in the page.
    const summary = summariseMatchDamage([event()], [8, 31, 26]);

    expect(summary.heroes.map((h) => h.heroId)).toEqual([8, 31, 26]);
    expect(summary.heroes[2]).toMatchObject({
      heroId: 26,
      dealtToHeroes: 0,
      takenFromHeroes: 0,
    });
  });

  it("splits a hero's damage by what it landed on", () => {
    const summary = summariseMatchDamage(
      [
        event({ value: 100 }),
        event({
          value: 40,
          targetUnit: "npc_dota_badguys_tower1_mid",
          targetHeroId: undefined,
          targetIsBuilding: true,
        }),
        event({
          value: 7,
          targetUnit: "npc_dota_creep_badguys_melee",
          targetHeroId: undefined,
        }),
        event({ value: 25, targetIsIllusion: true }),
      ],
      [8, 31],
    );

    expect(summary.heroes[0]).toMatchObject({
      heroId: 8,
      dealtToHeroes: 100,
      dealtToBuildings: 40,
      dealtToOther: 7,
      dealtToIllusions: 25,
      selfInflicted: 0,
    });
    // The illusion hit does not inflate what the victim "took from heroes",
    // because the dealt side did not count it either.
    expect(summary.heroes[1]?.takenFromHeroes).toBe(100);
  });

  it("keeps self-damage out of the hero column — the Pudge case", () => {
    // Measured, and it is the single largest reason a naive total disagrees
    // with the client: counting Rot's damage to Pudge himself read as 120% of
    // Valve's `m_flHeroDamage` for that slot. With it separated, seven of ten
    // heroes reproduce the counter exactly.
    const summary = summariseMatchDamage(
      [
        event({
          value: 90,
          targetUnit: "npc_dota_hero_pudge",
          attackerHeroId: 14,
          targetHeroId: 14,
          targetIsSelf: true,
          inflictor: "pudge_rot",
        }),
        event({ value: 60, attackerHeroId: 14, inflictor: "pudge_rot" }),
      ],
      [14, 31],
    );

    expect(summary.heroes[0]).toMatchObject({
      heroId: 14,
      dealtToHeroes: 60,
      selfInflicted: 90,
      // Neither disappears: the source list still holds the whole 150, because
      // «what did Rot do» and «what did it do TO SOMEBODY ELSE» are different
      // questions and the screen shows both.
    });
    expect(summary.heroes[0]?.bySource).toEqual([
      { inflictor: "pudge_rot", value: 150, events: 2 },
    ]);
    // And the victim of self-damage does not "take damage from a hero" for it.
    expect(summary.heroes[0]?.takenFromHeroes).toBe(0);
  });

  it("puts damage from a unit that is not a hero into unattributed, by name", () => {
    // The measured reason this field exists: Valve credits a hero for their
    // summons' damage and we name the summon, which is why our per-hero totals
    // sit 12 points below the client's on a summon-heavy team. Folding it into
    // the nearest hero would be inventing attribution.
    const summary = summariseMatchDamage(
      [
        event({
          attackerUnit: "npc_dota_shadow_shaman_ward_1",
          attackerHeroId: undefined,
          value: 60,
        }),
        event({
          attackerUnit: "npc_dota_shadow_shaman_ward_1",
          attackerHeroId: undefined,
          value: 40,
        }),
        event({
          attackerUnit: "npc_dota_creep_goodguys_melee",
          attackerHeroId: undefined,
          value: 19,
        }),
      ],
      [8, 31],
    );

    expect(summary.unattributed).toEqual([
      { unit: "npc_dota_shadow_shaman_ward_1", value: 100, events: 2 },
      { unit: "npc_dota_creep_goodguys_melee", value: 19, events: 1 },
    ]);
    // And none of it reached a hero's row, on either side.
    expect(summary.heroes[0]?.dealtToHeroes).toBe(0);
    expect(summary.heroes[1]?.takenFromHeroes).toBe(0);
  });

  it("names the plain attack rather than dropping it or inventing a source", () => {
    // 9,490 of 28,098 entries on the measured match carry no `inflictor` at
    // all — that IS the auto-attack, and it is usually a carry's largest single
    // source. A view that skipped inflictor-less entries would understate the
    // player it matters most to.
    const summary = summariseMatchDamage(
      [
        event({ value: 300 }),
        event({ value: 90, inflictor: "juggernaut_blade_dance" }),
      ],
      [8, 31],
    );

    expect(summary.heroes[0]?.bySource).toEqual([
      { inflictor: PLAIN_ATTACK, value: 300, events: 1 },
      { inflictor: "juggernaut_blade_dance", value: 90, events: 1 },
    ]);
  });

  it("caps the source list by value, so what is cut is what mattered least", () => {
    const many = Array.from({ length: MAX_SOURCES_PER_HERO + 3 }, (_, i) =>
      event({ inflictor: `ability_${i}`, value: i + 1 }),
    );

    const summary = summariseMatchDamage(many, [8, 31]);

    expect(summary.heroes[0]?.bySource).toHaveLength(MAX_SOURCES_PER_HERO);
    expect(summary.heroes[0]?.bySource[0]?.value).toBe(
      MAX_SOURCES_PER_HERO + 3,
    );
  });

  it("keeps a hero the roster never listed rather than losing their damage", () => {
    // A roster gap is a cache problem, not a licence to drop events: silent
    // loss is the failure this whole stream exists against.
    const summary = summariseMatchDamage([event({ attackerHeroId: 99 })], [31]);

    expect(summary.heroes.map((h) => h.heroId)).toContain(99);
    expect(summary.events).toBe(1);
  });

  it("never consults is_attacker_hero — the flag is data, not a question", () => {
    // The flag is false here while the name resolved to a hero, which is the
    // exact shape that cost 76 hero-matches their summon last hits when a
    // different reader treated it as the question.
    const summary = summariseMatchDamage(
      [event({ attackerIsHero: false, value: 55 })],
      [8, 31],
    );

    expect(summary.heroes[0]?.dealtToHeroes).toBe(55);
    expect(summary.heroes[1]?.takenFromHeroes).toBe(55);
  });
});
