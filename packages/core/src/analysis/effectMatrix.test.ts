import { describe, expect, it } from "vitest";

import type { DerivedModifierEvent } from "../domain/replayDerived";
import { summariseEffectMatrix } from "./effectMatrix";

/** Bearer 10, allies 10/11, enemy 12 (team 3 vs team 2). */
const ROSTER = [10, 11, 12];

function addEvent(
  over: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent {
  return {
    timeSeconds: 100,
    clockSeconds: 100,
    event: "add",
    modifier: "modifier_x",
    bearerUnit: "npc_dota_hero_bearer",
    sourceUnit: "npc_dota_hero_source",
    bearerHeroId: 10,
    sourceHeroId: 10,
    bearerTeam: 2,
    sourceTeam: 2,
    health: 500,
    stackCount: 0,
    modifierAbility: "test_ability",
    ...over,
  };
}

function removeEvent(
  over: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent {
  return {
    timeSeconds: 102,
    clockSeconds: 102,
    event: "remove",
    modifier: "modifier_x",
    bearerUnit: "npc_dota_hero_bearer",
    sourceUnit: "npc_dota_hero_source",
    bearerHeroId: 10,
    sourceHeroId: 10,
    bearerTeam: 2,
    sourceTeam: 2,
    health: 480,
    stackCount: 0,
    ...over,
  };
}

describe("summariseEffectMatrix (Phase 7.1, D-01/D-04/D-05/D-06)", () => {
  it("classifies the same ability applied by three different sources into self/ally/enemy respectively", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_a_self",
        sourceHeroId: 10,
        sourceTeam: 2,
        timeSeconds: 100,
      }),
      removeEvent({
        modifier: "modifier_a_self",
        sourceHeroId: 10,
        sourceTeam: 2,
        timeSeconds: 102,
        modifierElapsedDuration: 2,
      }),
      addEvent({
        modifier: "modifier_a_ally",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 200,
      }),
      removeEvent({
        modifier: "modifier_a_ally",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 203,
        modifierElapsedDuration: 3,
      }),
      addEvent({
        modifier: "modifier_a_enemy",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 300,
      }),
      removeEvent({
        modifier: "modifier_a_enemy",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 305,
        modifierElapsedDuration: 5,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.rows).toHaveLength(1);
    const row = matrix.rows[0]!;
    expect(row.abilityKey).toBe("test_ability");
    expect(row.cells.self["10"]).toEqual({ count: 1, totalSeconds: 2 });
    expect(row.cells.ally["10"]).toEqual({ count: 1, totalSeconds: 3 });
    expect(row.cells.enemy["10"]).toEqual({ count: 1, totalSeconds: 5 });
  });

  it("carries a count with no seconds total when the add never pairs — reads as undefined, never 0", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_unpaired",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 50,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBeUndefined();
  });

  it("counts an illusion-borne add and puts it in NO cell, while the real hero's own add still appears", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_illusion",
        sourceHeroId: 11,
        sourceTeam: 2,
        bearerIsIllusion: true,
        timeSeconds: 10,
      }),
      addEvent({
        modifier: "modifier_real",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 20,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.illusionCount).toBe(1);
    expect(matrix.rows).toHaveLength(1);
    expect(matrix.rows[0]!.abilityKey).toBe("test_ability");
    expect(matrix.rows[0]!.cells.ally["10"]!.count).toBe(1);
  });

  it("counts an add with no modifierAbility and produces no row", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_unnamed",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 10,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.unnamedCount).toBe(1);
    expect(matrix.rows).toHaveLength(0);
  });

  it("counts an add with no hero source, or one outside the roster, and produces no row", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_no_source",
        sourceHeroId: undefined,
        timeSeconds: 10,
      }),
      addEvent({
        modifier: "modifier_off_roster",
        sourceHeroId: 999,
        sourceTeam: 3,
        timeSeconds: 11,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.noSourceCount).toBe(2);
    expect(matrix.rows).toHaveLength(0);
  });

  it("sums the four counters back to the population on a mixed fixture — nothing lands in neither a cell nor a counter", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m1",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 1,
      }),
      addEvent({
        modifier: "m2",
        sourceHeroId: 12,
        sourceTeam: 3,
        bearerIsIllusion: true,
        timeSeconds: 2,
      }),
      addEvent({
        modifier: "m3",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 3,
      }),
      addEvent({ modifier: "m4", sourceHeroId: undefined, timeSeconds: 4 }),
      addEvent({
        modifier: "m5",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 5,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.population).toBe(5);
    const classified = matrix.rows.reduce(
      (sum, row) =>
        sum +
        (["self", "ally", "enemy"] as const).reduce(
          (relationSum, relation) =>
            relationSum +
            Object.values(row.cells[relation]).reduce(
              (cellSum, cell) => cellSum + cell.count,
              0,
            ),
          0,
        ),
      0,
    );
    expect(
      classified +
        matrix.illusionCount +
        matrix.unnamedCount +
        matrix.noSourceCount,
    ).toBe(matrix.population);
  });

  it("orders rows by summed seconds descending, tie-broken by abilityKey ascending — deterministic on a shuffled input", () => {
    const defs = [
      { ability: "ability_zzz", modifier: "m_zzz", seconds: 10 },
      { ability: "ability_aaa", modifier: "m_aaa", seconds: 20 },
      { ability: "ability_bbb", modifier: "m_bbb", seconds: 10 },
    ];

    function build(order: readonly number[]): readonly string[] {
      const events: DerivedModifierEvent[] = [];
      for (const i of order) {
        const d = defs[i]!;
        events.push(
          addEvent({
            modifier: d.modifier,
            modifierAbility: d.ability,
            sourceHeroId: 11,
            sourceTeam: 2,
            timeSeconds: 0,
          }),
          removeEvent({
            modifier: d.modifier,
            sourceHeroId: 11,
            sourceTeam: 2,
            timeSeconds: d.seconds,
            modifierElapsedDuration: d.seconds,
          }),
        );
      }
      return summariseEffectMatrix(events, ROSTER).rows.map(
        (row) => row.abilityKey,
      );
    }

    const forward = build([0, 1, 2]);
    const shuffled = build([2, 0, 1]);

    expect(forward).toEqual(["ability_aaa", "ability_bbb", "ability_zzz"]);
    expect(shuffled).toEqual(forward);
  });
});
