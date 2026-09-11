import { describe, expect, it } from "vitest";

import type { DerivedHealEvent } from "../domain/replayDerived";
import { summariseMatchHealing } from "./healingSummary";

/** The `damageSummary.test.ts` fixture-builder convention: `heal(over)` with named partial overrides. */
function heal(over: Partial<DerivedHealEvent> = {}): DerivedHealEvent {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    attackerUnit: "npc_dota_hero_omniknight",
    attackerHeroId: 5,
    attackerTeam: 2,
    targetUnit: "npc_dota_hero_juggernaut",
    targetHeroId: 8,
    targetTeam: 2,
    targetSource: "npc_dota_hero_juggernaut",
    value: 100,
    health: 500,
    lastHits: 20,
    networth: 5000,
    ...over,
  };
}

describe("summariseMatchHealing", () => {
  it("counts healingReceived on the target and healingGiven on the attacker, separately", () => {
    const summary = summariseMatchHealing(
      [heal({ attackerHeroId: 5, targetHeroId: 8, value: 100 })],
      [5, 8, 31],
    );

    expect(summary.heroes.find((h) => h.heroId === 8)).toMatchObject({
      healingReceived: 100,
      healingGiven: 0,
    });
    expect(summary.heroes.find((h) => h.heroId === 5)).toMatchObject({
      healingReceived: 0,
      healingGiven: 100,
    });
  });

  it("credits a pure-regen heal (no attacker) to the target's healingReceived and to NOBODY's healingGiven", () => {
    const summary = summariseMatchHealing(
      [heal({ attackerHeroId: undefined, targetHeroId: 8, value: 40 })],
      [5, 8],
    );

    expect(summary.heroes.find((h) => h.heroId === 8)?.healingReceived).toBe(
      40,
    );
    expect(summary.heroes.every((h) => h.healingGiven === 0)).toBe(true);
  });

  it("keeps healFromRegen and healFromLifesteal in their own fields, not folded into the total silently", () => {
    const summary = summariseMatchHealing(
      [
        heal({
          attackerHeroId: undefined,
          targetHeroId: 8,
          value: 30,
          healFromRegen: true,
        }),
        heal({
          attackerHeroId: 5,
          targetHeroId: 8,
          value: 50,
          healFromLifesteal: true,
        }),
        // An "active" heal — neither flag — still lands in the total.
        heal({ attackerHeroId: 5, targetHeroId: 8, value: 20 }),
      ],
      [5, 8],
    );

    const target = summary.heroes.find((h) => h.heroId === 8);
    expect(target).toMatchObject({
      healingReceived: 100,
      receivedFromRegen: 30,
      receivedFromLifesteal: 50,
    });
  });

  it("gives a rostered hero who neither gave nor received healing a zero row", () => {
    const summary = summariseMatchHealing(
      [heal({ attackerHeroId: 5, targetHeroId: 8 })],
      [5, 8, 26],
    );

    expect(summary.heroes.find((h) => h.heroId === 26)).toMatchObject({
      healingReceived: 0,
      healingGiven: 0,
      receivedFromRegen: 0,
      receivedFromLifesteal: 0,
    });
  });

  it("credits a heal whose target names no hero to unattributed, never to a nearby hero", () => {
    const summary = summariseMatchHealing(
      [
        heal({
          targetUnit: "npc_dota_hero_juggernaut_illusion",
          targetHeroId: undefined,
          value: 15,
        }),
      ],
      [5, 8],
    );

    expect(summary.unattributed).toEqual([
      { unit: "npc_dota_hero_juggernaut_illusion", value: 15, events: 1 },
    ]);
    expect(summary.heroes.every((h) => h.healingReceived === 0)).toBe(true);
  });

  it("names the illusion share of what a hero gave, on either end", () => {
    // 07.1-08. The heal matrix excludes an illusion on either end, because
    // an illusion carries the hero id of the hero it COPIES. Without this
    // field the matrix was short of `healingGiven` by an amount nothing
    // named — 329 to 6,239 per match across five matches, and exactly 0 on
    // the one with no illusion heals at all, which is what identified it.
    // BOTH ends, so the subtraction leaves no residue: measured over eight
    // matches, an illusion healer is almost always healing itself, and
    // «almost» is the whole reason this takes two conditions.
    const summary = summariseMatchHealing(
      [
        heal({ value: 100 }),
        heal({ value: 30, isTargetIllusion: true }),
        heal({ value: 10, isAttackerIllusion: true }),
      ],
      [5, 8],
    );

    const healer = summary.heroes.find((one) => one.heroId === 5);
    expect(healer?.healingGiven).toBe(140);
    expect(healer?.givenToIllusions).toBe(40);
    // What the matrix holds is the difference, with nothing left over.
    expect((healer?.healingGiven ?? 0) - (healer?.givenToIllusions ?? 0)).toBe(
      100,
    );
  });
});
