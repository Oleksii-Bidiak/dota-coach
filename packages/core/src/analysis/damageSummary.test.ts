import { describe, expect, it } from "vitest";

import type { DerivedDamageEvent } from "../domain/replayDerived";
import {
  heroNamesFromStream,
  MAX_SOURCES_PER_HERO,
  PLAIN_ATTACK,
  summariseMatchDamage,
} from "./damageSummary";
import { ownedUnitKey } from "./ownedUnits";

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

describe("heroNamesFromStream", () => {
  it("learns the hero vocabulary from entries that already resolved", () => {
    // The stream that asks «which hero is `damageSource`?» is the same stream
    // that answers it: a resolved entry carries the combat-log name beside the
    // id, so no `npc_dota_hero_*` key is hand-written anywhere (ADR-0015).
    const names = heroNamesFromStream([
      event(),
      event({ attackerUnit: "npc_dota_hero_lich", attackerHeroId: 31 }),
    ]);

    expect(names.get("npc_dota_hero_juggernaut")).toBe(8);
    expect(names.get("npc_dota_hero_lich")).toBe(31);
  });

  it("learns nothing from an entry with no hero id", () => {
    const names = heroNamesFromStream([
      event({
        attackerUnit: "npc_dota_shadow_shaman_ward_1",
        attackerHeroId: undefined,
      }),
    ]);

    expect(names.size).toBe(0);
  });

  it("deletes a name two heroes both claim, rather than picking one", () => {
    // Exactly one or nothing — the rule `ownedUnitOwners` uses for contested
    // keys. Silence loses a credit; a guess credits the WRONG hero on a page
    // whose entire purpose is agreeing with the client.
    const names = heroNamesFromStream([
      event({ attackerUnit: "npc_dota_hero_axe", attackerHeroId: 2 }),
      event({ attackerUnit: "npc_dota_hero_axe", attackerHeroId: 55 }),
    ]);

    expect(names.has("npc_dota_hero_axe")).toBe(false);
  });

  it("takes a consistent pair from an illusion, so the map stays intact", () => {
    // An illusion's `attackerUnit` is the COPIED hero's name and its
    // `attackerHeroId` is the copied hero's id. That teaches this map nothing
    // new and — the point — does not contest the entry it duplicates. Whose
    // illusion it was is `damageSource`'s question, not this map's.
    const names = heroNamesFromStream([
      event({ attackerUnit: "npc_dota_hero_axe", attackerHeroId: 2 }),
      event({
        attackerUnit: "npc_dota_hero_axe",
        attackerHeroId: 2,
        attackerIsIllusion: true,
        damageSource: "npc_dota_hero_dark_seer",
      }),
    ]);

    expect(names.get("npc_dota_hero_axe")).toBe(2);
  });
});

describe("summariseMatchDamage", () => {
  it("gives every rostered hero a row, including one who did nothing", () => {
    // The view shows ten players, not "the ones who did something" — a support
    // with no damage is a fact about the game, and an absent row would read as
    // a bug in the page.
    const summary = summariseMatchDamage([event()], [8, 31, 26], new Map());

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
      new Map(),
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
      new Map(),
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

  it("leaves a unit that resolves to NO owner in unattributed, by name", () => {
    // Lane creeps and towers belong to nobody, and so does a summon the
    // ownership table never saw. Folding those into the nearest hero would be
    // inventing attribution — which is the failure `unattributed` exists to
    // make visible rather than to hide.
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
      new Map(),
    );

    expect(summary.unattributed).toEqual([
      { unit: "npc_dota_shadow_shaman_ward_1", value: 100, events: 2 },
      { unit: "npc_dota_creep_goodguys_melee", value: 19, events: 1 },
    ]);
    // And none of it reached a hero's row, on either side.
    expect(summary.heroes[0]?.dealtToHeroes).toBe(0);
    expect(summary.heroes[0]?.fromOwnedUnits).toBe(0);
    expect(summary.heroes[1]?.takenFromHeroes).toBe(0);
  });

  it("credits an owned unit's hero damage to its owner, apart from their own hands", () => {
    // The whole of SPEC-0048, on the shape of the referee match: the ward deals
    // 2,797 to heroes under its own name and Valve credits it to the shaman, so
    // `total` — not `dealtToHeroes` — is the number his client shows.
    const summary = summariseMatchDamage(
      [
        event({ attackerHeroId: 27, attackerTeam: 3, value: 3_843 }),
        event({
          attackerUnit: "npc_dota_shadow_shaman_ward_1",
          attackerHeroId: undefined,
          attackerTeam: 3,
          value: 2_797,
        }),
      ],
      [27, 31],
      new Map([[ownedUnitKey("npc_dota_shadow_shaman_ward_1", 3), 27]]),
    );

    expect(summary.heroes[0]).toMatchObject({
      heroId: 27,
      dealtToHeroes: 3_843,
      fromOwnedUnits: 2_797,
      total: 6_640,
    });
    expect(summary.unattributed).toEqual([]);
  });

  it("sends an owned unit's NON-hero damage to the owner too, split by target", () => {
    // Founder decision, 2026-08-11: the ward is the shaman's spell, so all of
    // its damage follows it home. Dropping the creep and tower thirds would
    // have lost 21,852 off the referee match's page without saying so — and the
    // building half is Valve's own answer (`m_flTowerDamage` credits the owner).
    const ward = {
      attackerUnit: "npc_dota_shadow_shaman_ward_1",
      attackerHeroId: undefined,
      attackerTeam: 3,
    };
    const summary = summariseMatchDamage(
      [
        event({ ...ward, value: 1_818, targetIsBuilding: true }),
        event({ ...ward, value: 2_955, targetHeroId: undefined }),
        event({ ...ward, value: 30, targetIsIllusion: true }),
      ],
      [27],
      new Map([[ownedUnitKey("npc_dota_shadow_shaman_ward_1", 3), 27]]),
    );

    expect(summary.heroes[0]).toMatchObject({
      dealtToBuildings: 1_818,
      dealtToOther: 2_955,
      dealtToIllusions: 30,
      fromOwnedUnits: 0,
      total: 0,
    });
  });

  it("keeps a summon's attacks out of the owner's source list", () => {
    // `bySource` answers «which of your abilities did this». A ward's
    // auto-attack outranking the player's own spell would make the line answer
    // a question nobody asked.
    const summary = summariseMatchDamage(
      [
        event({
          attackerHeroId: 27,
          attackerTeam: 3,
          value: 90,
          inflictor: "shadow_shaman_ether_shock",
        }),
        event({
          attackerUnit: "npc_dota_shadow_shaman_ward_1",
          attackerHeroId: undefined,
          attackerTeam: 3,
          value: 900,
        }),
      ],
      [27],
      new Map([[ownedUnitKey("npc_dota_shadow_shaman_ward_1", 3), 27]]),
    );

    expect(summary.heroes[0]?.bySource).toEqual([
      { inflictor: "shadow_shaman_ether_shock", value: 90, events: 1 },
    ]);
  });

  it("gives a hero who owns nothing a total equal to their own hands", () => {
    // The rendering rule downstream keys on `fromOwnedUnits > 0`, so a zero
    // here is what keeps eight of ten rows free of a breakdown line.
    const summary = summariseMatchDamage(
      [event({ value: 77 })],
      [8, 31],
      new Map(),
    );

    expect(summary.heroes[0]).toMatchObject({
      dealtToHeroes: 77,
      fromOwnedUnits: 0,
      total: 77,
    });
  });

  it("does not credit a same-named unit on the other team", () => {
    // The ownership table is keyed by (name, team) because dominated neutrals
    // carry identical names on both sides of one match. This event is the other
    // side's wolf, and it must stay unattributed rather than pay hero 27.
    const summary = summariseMatchDamage(
      [
        event({
          attackerUnit: "npc_dota_neutral_alpha_wolf",
          attackerHeroId: undefined,
          attackerTeam: 2,
          value: 500,
        }),
      ],
      [27],
      new Map([[ownedUnitKey("npc_dota_neutral_alpha_wolf", 3), 27]]),
    );

    expect(summary.heroes[0]?.fromOwnedUnits).toBe(0);
    expect(summary.unattributed).toEqual([
      { unit: "npc_dota_neutral_alpha_wolf", value: 500, events: 1 },
    ]);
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
      new Map(),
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

    const summary = summariseMatchDamage(many, [8, 31], new Map());

    expect(summary.heroes[0]?.bySource).toHaveLength(MAX_SOURCES_PER_HERO);
    expect(summary.heroes[0]?.bySource[0]?.value).toBe(
      MAX_SOURCES_PER_HERO + 3,
    );
  });

  it("keeps a hero the roster never listed rather than losing their damage", () => {
    // A roster gap is a cache problem, not a licence to drop events: silent
    // loss is the failure this whole stream exists against.
    const summary = summariseMatchDamage(
      [event({ attackerHeroId: 99 })],
      [31],
      new Map(),
    );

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
      new Map(),
    );

    expect(summary.heroes[0]?.dealtToHeroes).toBe(55);
    expect(summary.heroes[1]?.takenFromHeroes).toBe(55);
  });
});
