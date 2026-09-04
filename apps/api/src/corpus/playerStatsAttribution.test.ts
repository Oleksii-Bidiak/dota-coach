import type { DerivedPlayerStatsEvent } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { attributePlayerStats } from "./playerStatsAttribution";

/**
 * The founder's own measured case (2026-09-04): `attackerUnit` routinely
 * holds an ability/item/modifier name instead of a hero's own class name, so
 * the wire's `AttackerHeroID` resolver (pure string equality against rostered
 * class names) misses — but `damageSource`/`targetSource` carry an
 * `npc_dota_hero_*` string on the majority of those rows.
 */
function entry(
  over: Partial<DerivedPlayerStatsEvent> = {},
): DerivedPlayerStatsEvent {
  return {
    timeSeconds: 600,
    clockSeconds: 600,
    attackerUnit: "lina_dragon_slave",
    attackerHeroId: undefined,
    damageSource: "npc_dota_hero_lina",
    targetUnit: "npc_dota_hero_lina",
    targetHeroId: 26,
    targetSource: "npc_dota_hero_lina",
    lastHits: 20,
    networth: 5000,
    obsWardsPlaced: 1,
    slowDuration: 0,
    stunDuration: 0,
    value: 0,
    ...over,
  };
}

const HERO_NAMES = new Map([
  ["npc_dota_hero_lina", 26],
  ["npc_dota_hero_axe", 2],
]);

describe("attributePlayerStats", () => {
  it("keeps the wire's own attackerHeroId when it already resolved — never overrides it with a guess", () => {
    const [result] = attributePlayerStats(
      [entry({ attackerHeroId: 26, damageSource: "modifier_eul_cyclone" })],
      HERO_NAMES,
    );

    expect(result).toMatchObject({ attackerHeroId: 26, attributedVia: "wire" });
  });

  it("recovers the hero from damageSource when attackerUnit did not resolve", () => {
    const [result] = attributePlayerStats(
      [
        entry({
          attackerUnit: "lina_dragon_slave",
          attackerHeroId: undefined,
          damageSource: "npc_dota_hero_lina",
        }),
      ],
      HERO_NAMES,
    );

    expect(result).toMatchObject({
      attackerHeroId: 26,
      attributedVia: "damageSource",
    });
  });

  it("falls back to targetSource when damageSource does not name a rostered hero either", () => {
    const [result] = attributePlayerStats(
      [
        entry({
          attackerUnit: "dota_fountain",
          attackerHeroId: undefined,
          damageSource: "dota_fountain",
          targetSource: "npc_dota_hero_axe",
        }),
      ],
      HERO_NAMES,
    );

    expect(result).toMatchObject({
      attackerHeroId: 2,
      attributedVia: "targetSource",
    });
  });

  it("stays unattributed — never guessed — when neither field names a rostered hero", () => {
    const [result] = attributePlayerStats(
      [
        entry({
          attackerUnit: "dota_fountain",
          attackerHeroId: undefined,
          damageSource: "dota_fountain",
          targetSource: "npc_dota_badguys_tower1_mid",
        }),
      ],
      HERO_NAMES,
    );

    expect(result?.attackerHeroId).toBeUndefined();
    expect(result?.attributedVia).toBeUndefined();
  });

  it("prefers damageSource over targetSource when both would resolve", () => {
    const [result] = attributePlayerStats(
      [
        entry({
          attackerUnit: "lina_dragon_slave",
          attackerHeroId: undefined,
          damageSource: "npc_dota_hero_lina",
          targetSource: "npc_dota_hero_axe",
        }),
      ],
      HERO_NAMES,
    );

    expect(result).toMatchObject({
      attackerHeroId: 26,
      attributedVia: "damageSource",
    });
  });

  it("returns one result per entry, in order, so a caller can rejoin without a second pass", () => {
    const results = attributePlayerStats(
      [
        entry({ attackerHeroId: 26 }),
        entry({
          attackerUnit: "dota_fountain",
          attackerHeroId: undefined,
          damageSource: "dota_fountain",
          targetSource: "dota_fountain",
        }),
      ],
      HERO_NAMES,
    );

    expect(results).toHaveLength(2);
    expect(results[0]?.attackerHeroId).toBe(26);
    expect(results[1]?.attackerHeroId).toBeUndefined();
  });
});
