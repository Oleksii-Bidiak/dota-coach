import { describe, expect, it } from "vitest";

import type { DerivedDamageEvent } from "../domain/replayDerived";
import { abilityMatrixCellAt } from "./abilityMatrix";
import { summariseDamageMatrix, type DamageMatrix } from "./damageMatrix";
import { PLAIN_ATTACK, summariseMatchDamage } from "./damageSummary";
import type { CasterRelation, MatrixRow } from "./matrixRow";

/**
 * Hero ids and names in one place, so a fixture can never pair a name with
 * the wrong id — the join `heroNamesFromStream` learns off the stream is the
 * thing under test, and hand-writing it twice is how a test comes to pass
 * against a vocabulary the finder does not build.
 */
const JUGG = { id: 8, unit: "npc_dota_hero_juggernaut", team: 2 };
const MIRANA = { id: 9, unit: "npc_dota_hero_mirana", team: 2 };
const LICH = { id: 31, unit: "npc_dota_hero_lich", team: 3 };
const PUDGE = { id: 14, unit: "npc_dota_hero_pudge", team: 3 };

const ROSTER = [JUGG.id, MIRANA.id, LICH.id, PUDGE.id];

interface Hit {
  from: typeof JUGG;
  to: typeof JUGG;
  inflictor?: string;
  value?: number;
  timeSeconds?: number;
  /** The unit that swung, when it is NOT the source hero — a ward, a replica. */
  attackerUnit?: string;
  targetIsIllusion?: boolean;
  targetIsSelf?: boolean;
  targetIsBuilding?: boolean;
}

/**
 * One damage entry, spelled the way the wire spells it: `damageSource` is
 * the hero on whose behalf it happened, `attackerUnit` is whatever actually
 * swung. Those two differ for a ward or a replica, and that difference is
 * the whole reason `summariseMatchDamage` has two dealt columns.
 */
function hit(spec: Hit): DerivedDamageEvent {
  const attackerUnit = spec.attackerUnit ?? spec.from.unit;
  return {
    timeSeconds: spec.timeSeconds ?? 600,
    clockSeconds: spec.timeSeconds ?? 600,
    attackerUnit,
    targetUnit: spec.to.unit,
    // Only a hero's OWN entry teaches the name→id join; a ward's does not.
    attackerHeroId: attackerUnit === spec.from.unit ? spec.from.id : undefined,
    targetHeroId: spec.to.id,
    attackerTeam: spec.from.team,
    targetTeam: spec.to.team,
    value: spec.value ?? 100,
    health: 500,
    damageType: 1,
    damageCategory: 0,
    networth: 5000,
    lastHits: 20,
    damageSource: spec.from.unit,
    targetSource: spec.to.unit,
    ...(spec.inflictor !== undefined ? { inflictor: spec.inflictor } : {}),
    ...(spec.targetIsIllusion !== undefined
      ? { targetIsIllusion: spec.targetIsIllusion }
      : {}),
    ...(spec.targetIsSelf !== undefined
      ? { targetIsSelf: spec.targetIsSelf }
      : {}),
    ...(spec.targetIsBuilding !== undefined
      ? { targetIsBuilding: spec.targetIsBuilding }
      : {}),
  };
}

/** An entry Valve credits to nobody — a lane creep naming itself. */
function creepHit(to: typeof JUGG, value = 40): DerivedDamageEvent {
  return {
    ...hit({ from: LICH, to, value }),
    attackerUnit: "npc_dota_creep_badguys_melee",
    attackerHeroId: undefined,
    damageSource: "npc_dota_creep_badguys_melee",
  };
}

/** An entry aimed at something that is not a hero of this match. */
function towerHit(from: typeof JUGG, value = 60): DerivedDamageEvent {
  return {
    ...hit({ from, to: LICH, value }),
    targetUnit: "npc_dota_badguys_tower1_mid",
    targetHeroId: undefined,
    targetIsBuilding: true,
  };
}

function rowFor(
  matrix: DamageMatrix,
  abilityKey: string,
  sourceHeroId: number,
): MatrixRow | undefined {
  return matrix.rows.find(
    (row) => row.abilityKey === abilityKey && row.sourceHeroId === sourceHeroId,
  );
}

/** What a target hero's whole COLUMN holds, in the blocks named. */
function columnTotal(
  matrix: DamageMatrix,
  targetHeroId: number,
  relations: readonly CasterRelation[],
): number {
  let total = 0;
  for (const row of matrix.rows) {
    for (const relation of relations) {
      total += row.cells[relation][String(targetHeroId)]?.magnitude ?? 0;
    }
  }
  return total;
}

describe("summariseDamageMatrix", () => {
  describe("the row identity is the (inflictor, source hero) pair", () => {
    it("splits one inflictor across the heroes who used it", () => {
      // Two heroes carry the same item. Criterion C-2's whole point: a row
      // per ability would say Blade Mail did 300 and never say whose.
      const matrix = summariseDamageMatrix(
        [
          hit({
            from: JUGG,
            to: LICH,
            inflictor: "item_blade_mail",
            value: 100,
          }),
          hit({
            from: MIRANA,
            to: LICH,
            inflictor: "item_blade_mail",
            value: 200,
          }),
        ],
        ROSTER,
      );

      expect(matrix.rows).toHaveLength(2);
      expect(rowFor(matrix, "item_blade_mail", JUGG.id)?.totals.enemy).toEqual({
        count: 1,
        magnitude: 100,
      });
      expect(
        rowFor(matrix, "item_blade_mail", MIRANA.id)?.totals.enemy,
      ).toEqual({ count: 1, magnitude: 200 });
    });

    it("credits a hero's owned unit to the hero, not to the unit", () => {
      // `damageSource` names the owner even though `attackerUnit` is the
      // ward — the field SPEC-0058 moved the whole summary onto.
      const matrix = summariseDamageMatrix(
        [
          // The hero's OWN entry is what teaches `heroNamesFromStream` that
          // `npc_dota_hero_lich` is hero 31 — see the test below for what
          // happens without it.
          hit({ from: LICH, to: JUGG, value: 10 }),
          hit({
            from: LICH,
            to: JUGG,
            attackerUnit: "npc_dota_lich_ward",
            inflictor: "lich_ice_spire",
            value: 75,
          }),
        ],
        ROSTER,
      );

      expect(rowFor(matrix, "lich_ice_spire", LICH.id)?.totals.enemy).toEqual({
        count: 1,
        magnitude: 75,
      });
    });

    it("files an owned unit under noSource when the stream never names its owner", () => {
      // Not a defect — the property. The vocabulary that resolves
      // `damageSource` is learned from the SAME stream that asks the
      // question (`heroNamesFromStream`, ADR-0015: no `npc_dota_hero_*`
      // table is hand-written), so a ward whose owner never appears as an
      // attacker anywhere is a hero this pass genuinely cannot name. It is
      // counted rather than guessed. A real match always teaches the join;
      // this pins what happens when one does not, so a future reader meets
      // an answer instead of a surprise.
      const matrix = summariseDamageMatrix(
        [
          hit({
            from: LICH,
            to: JUGG,
            attackerUnit: "npc_dota_lich_ward",
            inflictor: "lich_ice_spire",
            value: 75,
          }),
        ],
        ROSTER,
      );

      expect(matrix.rows).toEqual([]);
      expect(matrix.noSource.banked).toBe(1);
      expect(matrix.population).toBe(1);
    });
  });

  describe("the plain attack is a row, never a hole", () => {
    it("keys an entry with no inflictor by PLAIN_ATTACK", () => {
      // 34–57% of a real match's entries carry no `inflictor` (measured
      // 2026-09-11 over five matches). Dropping them would lose more of the
      // stream than every named hole combined.
      const matrix = summariseDamageMatrix(
        [
          hit({ from: JUGG, to: LICH, value: 55 }),
          hit({ from: JUGG, to: LICH, value: 45 }),
        ],
        ROSTER,
      );

      expect(matrix.rows).toHaveLength(1);
      expect(rowFor(matrix, PLAIN_ATTACK, JUGG.id)?.totals.enemy).toEqual({
        count: 2,
        magnitude: 100,
      });
      // It is a CELL, so it is inside `population` and outside every hole.
      expect(matrix.population).toBe(2);
      expect(matrix.noSource.banked).toBe(0);
      expect(matrix.noTargetHero.banked).toBe(0);
    });
  });

  describe("a row spanning two relations keeps both", () => {
    it("puts the same row's enemy and self cells in their own blocks", () => {
      // Measured on the real stream: 4–8 rows per match span more than one
      // block, always the same shapes — a plain attack or
      // `item_blood_grenade` reaching an enemy and the caster both. The
      // effects matrix measured ZERO of these, so this is the case that
      // arrived with the second stream.
      const matrix = summariseDamageMatrix(
        [
          hit({
            from: JUGG,
            to: LICH,
            inflictor: "item_blood_grenade",
            value: 90,
          }),
          hit({
            from: JUGG,
            to: JUGG,
            inflictor: "item_blood_grenade",
            value: 10,
            targetIsSelf: true,
          }),
        ],
        ROSTER,
      );

      const row = rowFor(matrix, "item_blood_grenade", JUGG.id);
      expect(row?.totals.enemy).toEqual({ count: 1, magnitude: 90 });
      expect(row?.totals.self).toEqual({ count: 1, magnitude: 10 });
      expect(row?.totals.ally).toEqual({ count: 0, magnitude: 0 });
    });

    it("is read back by abilityMatrixCellAt without re-classifying", () => {
      // The shared lookup walks self → ally → enemy. A row in two blocks is
      // exactly the case that order exists for, and it must stay the ONE
      // classifier: no second definition of «ally» on a second stream.
      const matrix = summariseDamageMatrix(
        [
          hit({ from: JUGG, to: LICH, inflictor: "item_blood_grenade" }),
          hit({
            from: JUGG,
            to: JUGG,
            inflictor: "item_blood_grenade",
            targetIsSelf: true,
          }),
          hit({ from: JUGG, to: MIRANA, inflictor: "item_blood_grenade" }),
        ],
        ROSTER,
      );

      const row = rowFor(matrix, "item_blood_grenade", JUGG.id);
      expect(row).toBeDefined();
      if (row === undefined) return;
      expect(abilityMatrixCellAt(row, LICH.id)?.relation).toBe("enemy");
      expect(abilityMatrixCellAt(row, JUGG.id)?.relation).toBe("self");
      expect(abilityMatrixCellAt(row, MIRANA.id)?.relation).toBe("ally");
      expect(abilityMatrixCellAt(row, PUDGE.id)).toBeUndefined();
    });
  });

  describe("the named holes, over one population", () => {
    it("counts an unattributable source, a non-hero target and an illusion apart", () => {
      const matrix = summariseDamageMatrix(
        [
          hit({ from: JUGG, to: LICH }),
          creepHit(JUGG),
          towerHit(JUGG),
          hit({ from: JUGG, to: LICH, targetIsIllusion: true }),
        ],
        ROSTER,
      );

      expect(matrix.population).toBe(4);
      expect(matrix.noSource.banked).toBe(1);
      expect(matrix.noTargetHero.banked).toBe(1);
      expect(matrix.illusion.banked).toBe(1);
      // The identity the single write site exists to keep: every entry that
      // reached a cell, plus the three hole numerators, is `population`.
      const cells = matrix.rows.reduce(
        (sum, row) =>
          sum +
          row.totals.self.count +
          row.totals.ally.count +
          row.totals.enemy.count,
        0,
      );
      expect(
        cells +
          matrix.noSource.banked +
          matrix.noTargetHero.banked +
          matrix.illusion.banked,
      ).toBe(matrix.population);
    });

    it("shares one denominator across all three pairs", () => {
      const matrix = summariseDamageMatrix(
        [hit({ from: JUGG, to: LICH })],
        [...ROSTER],
      );
      expect(matrix.noSource.population).toBe(matrix.population);
      expect(matrix.noTargetHero.population).toBe(matrix.population);
      expect(matrix.illusion.population).toBe(matrix.population);
    });
  });

  describe("it reconciles with the summary that reconciles with the client", () => {
    /**
     * The load-bearing test of this module (`07.1-07-PLAN.md` must-have 8).
     * `summariseMatchDamage.total` is the number the Dota client shows, and
     * this matrix is added BESIDE it rather than instead of it — so the two
     * must describe one game.
     *
     * The reconciliation is against TWO fields, not one, because the self
     * block is a different fact: Valve's own hero-damage counter excludes
     * self-damage (Rot, Armlet), and the summary already separates it as
     * `selfInflicted`. Both halves are checked here, so nothing in the
     * matrix is unreconciled.
     */
    const stream: DerivedDamageEvent[] = [
      hit({
        from: JUGG,
        to: LICH,
        inflictor: "juggernaut_blade_dance",
        value: 300,
      }),
      hit({ from: JUGG, to: PUDGE, value: 120 }),
      hit({
        from: LICH,
        to: JUGG,
        attackerUnit: "npc_dota_lich_ward",
        inflictor: "lich_ice_spire",
        value: 75,
      }),
      hit({
        from: PUDGE,
        to: PUDGE,
        inflictor: "pudge_rot",
        value: 40,
        targetIsSelf: true,
      }),
      hit({ from: PUDGE, to: JUGG, inflictor: "pudge_rot", value: 60 }),
      hit({ from: MIRANA, to: JUGG, inflictor: "mirana_arrow", value: 90 }),
      // Noise the matrix must exclude, and the summary files elsewhere.
      creepHit(JUGG),
      towerHit(JUGG),
      hit({ from: JUGG, to: LICH, targetIsIllusion: true, value: 500 }),
    ];

    const matrix = summariseDamageMatrix(stream, ROSTER);
    const summary = summariseMatchDamage(stream, ROSTER);

    it.each(ROSTER)(
      "hero %i's ally+enemy column equals his takenFromHeroes",
      (heroId) => {
        const hero = summary.heroes.find((one) => one.heroId === heroId);
        expect(columnTotal(matrix, heroId, ["ally", "enemy"])).toBe(
          hero?.takenFromHeroes,
        );
      },
    );

    it.each(ROSTER)(
      "hero %i's self block equals his selfInflicted",
      (heroId) => {
        const hero = summary.heroes.find((one) => one.heroId === heroId);
        expect(columnTotal(matrix, heroId, ["self"])).toBe(hero?.selfInflicted);
      },
    );

    it("sums, across ally+enemy, to what the Dota client shows", () => {
      const client = summary.heroes.reduce(
        (sum, hero) => sum + hero.dealtToHeroes + hero.fromOwnedUnits,
        0,
      );
      const matrixTotal = ROSTER.reduce(
        (sum, heroId) => sum + columnTotal(matrix, heroId, ["ally", "enemy"]),
        0,
      );
      expect(matrixTotal).toBe(client);
    });
  });

  describe("the window narrows the matrix and its denominators together", () => {
    const stream = [
      hit({ from: JUGG, to: LICH, value: 100, timeSeconds: 100 }),
      hit({ from: JUGG, to: LICH, value: 200, timeSeconds: 500 }),
      creepHit(JUGG),
    ];

    it("is the whole match when absent", () => {
      const matrix = summariseDamageMatrix(stream, ROSTER);
      expect(matrix.population).toBe(3);
      expect(
        rowFor(matrix, PLAIN_ATTACK, JUGG.id)?.totals.enemy.magnitude,
      ).toBe(300);
    });

    it("drops an entry outside it from the cells AND from the population", () => {
      // The hole counters live behind the same window as the cells, so a
      // windowed screen never prints a denominator from a wider match than
      // the numbers above it.
      const matrix = summariseDamageMatrix(stream, ROSTER, {
        fromSeconds: 0,
        toSeconds: 200,
      });
      expect(matrix.population).toBe(1);
      expect(
        rowFor(matrix, PLAIN_ATTACK, JUGG.id)?.totals.enemy.magnitude,
      ).toBe(100);
      expect(matrix.noSource.banked).toBe(0);
    });
  });

  describe("ordering is deterministic", () => {
    it("sorts by summed damage, then inflictor, then caster", () => {
      const matrix = summariseDamageMatrix(
        [
          hit({ from: JUGG, to: LICH, inflictor: "b_ability", value: 10 }),
          hit({ from: MIRANA, to: LICH, inflictor: "a_ability", value: 10 }),
          hit({ from: JUGG, to: LICH, inflictor: "big_ability", value: 999 }),
        ],
        ROSTER,
      );

      expect(
        matrix.rows.map((row) => [row.abilityKey, row.sourceHeroId]),
      ).toEqual([
        ["big_ability", JUGG.id],
        ["a_ability", MIRANA.id],
        ["b_ability", JUGG.id],
      ]);
    });
  });
});
