import { describe, expect, it } from "vitest";

import type { DerivedDamageEvent } from "../domain/replayDerived";
import {
  heroNamesFromStream,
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

/** The shaman's own hand: attacker and source are the same name. */
const SHAMAN = {
  attackerUnit: "npc_dota_hero_shadow_shaman",
  attackerHeroId: 27,
  attackerTeam: 3,
  damageSource: "npc_dota_hero_shadow_shaman",
};

/** His serpent ward: its own name on the attacker, HIS name on the source. */
const SHAMAN_WARD = {
  attackerUnit: "npc_dota_shadow_shaman_ward_1",
  attackerHeroId: undefined,
  attackerTeam: 3,
  damageSource: "npc_dota_hero_shadow_shaman",
};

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
          attackerUnit: "npc_dota_hero_pudge",
          targetUnit: "npc_dota_hero_pudge",
          attackerHeroId: 14,
          targetHeroId: 14,
          targetIsSelf: true,
          damageSource: "npc_dota_hero_pudge",
          inflictor: "pudge_rot",
        }),
        event({
          value: 60,
          attackerUnit: "npc_dota_hero_pudge",
          attackerHeroId: 14,
          damageSource: "npc_dota_hero_pudge",
          inflictor: "pudge_rot",
        }),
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

  it("leaves a source that names no hero in unattributed, under that source", () => {
    // Lane creeps and towers name THEMSELVES as the source, which is Valve
    // crediting them to nobody. Folding those into the nearest hero would be
    // inventing attribution — the failure `unattributed` exists to make visible
    // rather than to hide.
    const creep = {
      attackerUnit: "npc_dota_creep_goodguys_melee",
      attackerHeroId: undefined,
      damageSource: "npc_dota_creep_goodguys_melee",
    };
    const summary = summariseMatchDamage(
      [
        event({ ...creep, value: 60 }),
        event({ ...creep, value: 40 }),
        event({
          attackerUnit: "npc_dota_goodguys_tower1_mid",
          attackerHeroId: undefined,
          damageSource: "npc_dota_goodguys_tower1_mid",
          value: 19,
        }),
      ],
      [8, 31],
    );

    expect(summary.unattributed).toEqual([
      { unit: "npc_dota_creep_goodguys_melee", value: 100, events: 2 },
      { unit: "npc_dota_goodguys_tower1_mid", value: 19, events: 1 },
    ]);
    // And none of it reached a hero's row, on either side.
    expect(summary.heroes[0]?.dealtToHeroes).toBe(0);
    expect(summary.heroes[0]?.fromOwnedUnits).toBe(0);
    expect(summary.heroes[1]?.takenFromHeroes).toBe(0);
  });

  it("credits a ward to its owner with no ownership edge in sight", () => {
    // The shape of the referee match, now read off the entry itself: the ward
    // deals 2,797 to heroes under its OWN name while naming the shaman as its
    // `damageSource`, so `total` — not `dealtToHeroes` — is the number his
    // client shows. No `creepDeaths` pair, no kill edge, no second stream.
    const summary = summariseMatchDamage(
      [
        event({ ...SHAMAN, value: 3_843 }),
        event({ ...SHAMAN_WARD, value: 2_797 }),
      ],
      [27, 31],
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
    // building half is Valve's own answer (`m_flTowerDamage` credits the owner,
    // which under source crediting happens automatically).
    const summary = summariseMatchDamage(
      [
        event({ ...SHAMAN, value: 500 }),
        event({ ...SHAMAN_WARD, value: 1_818, targetIsBuilding: true }),
        event({ ...SHAMAN_WARD, value: 2_955, targetHeroId: undefined }),
        event({ ...SHAMAN_WARD, value: 30, targetIsIllusion: true }),
      ],
      [27],
    );

    expect(summary.heroes[0]).toMatchObject({
      dealtToBuildings: 1_818,
      dealtToOther: 2_955,
      dealtToIllusions: 30,
      // None of it reached the client's number: only the shaman's own hand did.
      fromOwnedUnits: 0,
      total: 500,
    });
  });

  it("keeps an entry whose attacker is not its source out of the source list", () => {
    // `bySource` answers «which of your abilities did this». A ward's
    // auto-attack outranking the player's own spell would make the line answer
    // a question nobody asked — and so would a portrait's Axe-shaped attack
    // appearing among Grimstroke's abilities.
    const summary = summariseMatchDamage(
      [
        event({
          ...SHAMAN,
          value: 90,
          inflictor: "shadow_shaman_ether_shock",
        }),
        event({ ...SHAMAN_WARD, value: 900 }),
      ],
      [27],
    );

    expect(summary.heroes[0]?.bySource).toEqual([
      { inflictor: "shadow_shaman_ether_shock", value: 90, events: 1 },
    ]);
  });

  it("gives a hero who owns nothing a total equal to their own hands", () => {
    // The rendering rule downstream keys on `fromOwnedUnits > 0`, so a zero
    // here is what keeps eight of ten rows free of a breakdown line.
    const summary = summariseMatchDamage([event({ value: 77 })], [8, 31]);

    expect(summary.heroes[0]).toMatchObject({
      dealtToHeroes: 77,
      fromOwnedUnits: 0,
      total: 77,
    });
  });

  it("credits an enemy-owned replica to its OWNER, not the hero it copies", () => {
    // **The mutation check.** Reverting the crediting key to `attackerHeroId`
    // turns exactly this test red, and nothing else would catch it: the replica
    // carries the COPIED hero's name AND the copied hero's id, so every field
    // except `damageSource` says «Axe». Valve says Dark Seer, and Valve is
    // right — this is the four-for-four reconciliation on 8916184844, where
    // Axe's overshoot over Valve's counter was exactly the replica rows his
    // opponents were missing.
    const summary = summariseMatchDamage(
      [
        event({
          attackerUnit: "npc_dota_hero_axe",
          attackerHeroId: 2,
          damageSource: "npc_dota_hero_axe",
          value: 70_381,
        }),
        event({
          attackerUnit: "npc_dota_hero_dark_seer",
          attackerHeroId: 55,
          damageSource: "npc_dota_hero_dark_seer",
          value: 40_765,
        }),
        event({
          attackerUnit: "npc_dota_hero_axe",
          attackerHeroId: 2,
          attackerIsIllusion: true,
          damageSource: "npc_dota_hero_dark_seer",
          value: 2_485,
        }),
      ],
      [2, 55, 31],
    );

    // Both land on the frozen referee for 8916184844 exactly, and they land
    // there BECAUSE the 2,485 moved: it is Axe's overshoot and Dark Seer's
    // shortfall, one row explaining both.
    expect(summary.heroes[0]).toMatchObject({ heroId: 2, total: 70_381 });
    expect(summary.heroes[1]).toMatchObject({
      heroId: 55,
      dealtToHeroes: 40_765,
      // Through a unit he owns: the attacker name is not his own.
      fromOwnedUnits: 2_485,
      total: 43_250,
    });
  });

  it("cannot resolve a source hero who never swung for themselves", () => {
    // Honest and rare, and it is inside the measured 123/160 rather than a
    // regression against it: the vocabulary is learned from entries that
    // resolved, so a hero who dealt no direct damage all match — wards only —
    // has no name in the map and his ward's damage stays unattributed. Naming
    // him from a hand-written table is what ADR-0015 forbids.
    const summary = summariseMatchDamage(
      [event({ ...SHAMAN_WARD, value: 90 })],
      [27, 31],
    );

    expect(summary.heroes[0]).toMatchObject({ heroId: 27, total: 0 });
    expect(summary.unattributed).toEqual([
      { unit: "npc_dota_hero_shadow_shaman", value: 90, events: 1 },
    ]);
  });

  it("keeps a hero's OWN illusion in their own hands", () => {
    // Both names are the hero's, so the entry is own-hand — and Valve's own
    // counter merges them anyway, which is why splitting them here would put
    // the page at odds with the client for no gain.
    const summary = summariseMatchDamage(
      [
        event({
          attackerUnit: "npc_dota_hero_axe",
          attackerHeroId: 2,
          attackerIsIllusion: true,
          damageSource: "npc_dota_hero_axe",
          value: 640,
        }),
      ],
      [2, 31],
    );

    expect(summary.heroes[0]).toMatchObject({
      heroId: 2,
      dealtToHeroes: 640,
      fromOwnedUnits: 0,
      total: 640,
    });
  });

  it("balances the two columns: Σ total = Σ takenFromHeroes", () => {
    // The ⚠ 2 mirror. The same five conditions decide both sides, so a match's
    // dealt and taken columns describe ONE game — an invariant SPEC-0048
    // suspended while ownership was unmeasured on the taken side.
    const summary = summariseMatchDamage(
      [
        event({ value: 100 }),
        event({ ...SHAMAN, value: 250 }),
        event({ ...SHAMAN_WARD, value: 77 }),
        // Counted on neither side: a creep names itself, so Valve credits it to
        // nobody and it cannot appear in what a hero "took from heroes".
        event({
          attackerUnit: "npc_dota_creep_goodguys_melee",
          attackerHeroId: undefined,
          damageSource: "npc_dota_creep_goodguys_melee",
          value: 40,
        }),
        // Nor on either side: a building target, an illusion target, self-harm.
        event({ ...SHAMAN_WARD, value: 900, targetIsBuilding: true }),
        event({ value: 30, targetIsIllusion: true }),
        event({ value: 12, targetHeroId: 8, targetIsSelf: true }),
      ],
      [8, 27, 31],
    );

    const dealt = summary.heroes.reduce((sum, hero) => sum + hero.total, 0);
    const taken = summary.heroes.reduce(
      (sum, hero) => sum + hero.takenFromHeroes,
      0,
    );
    expect(dealt).toBe(427);
    expect(taken).toBe(dealt);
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
