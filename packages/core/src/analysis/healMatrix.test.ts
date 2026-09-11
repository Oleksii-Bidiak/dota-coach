import { describe, expect, it } from "vitest";

import type { DerivedHealEvent } from "../domain/replayDerived";
import { abilityMatrixCellAt } from "./abilityMatrix";
import { PLAIN_HEAL, summariseHealMatrix, type HealMatrix } from "./healMatrix";
import { summariseMatchHealing } from "./healingSummary";
import type { CasterRelation, MatrixRow } from "./matrixRow";

const OMNI = { id: 57, unit: "npc_dota_hero_omniknight", team: 2 };
const JUGG = { id: 8, unit: "npc_dota_hero_juggernaut", team: 2 };
const LICH = { id: 31, unit: "npc_dota_hero_lich", team: 3 };
const PUDGE = { id: 14, unit: "npc_dota_hero_pudge", team: 3 };

const ROSTER = [OMNI.id, JUGG.id, LICH.id, PUDGE.id];

interface HealSpec {
  from?: typeof OMNI;
  to: typeof OMNI;
  inflictor?: string;
  value?: number;
  timeSeconds?: number;
  regen?: boolean;
  attackerIsIllusion?: boolean;
  targetIsIllusion?: boolean;
}

function heal(spec: HealSpec): DerivedHealEvent {
  return {
    timeSeconds: spec.timeSeconds ?? 600,
    clockSeconds: spec.timeSeconds ?? 600,
    targetUnit: spec.to.unit,
    targetHeroId: spec.to.id,
    targetTeam: spec.to.team,
    targetSource: spec.to.unit,
    value: spec.value ?? 100,
    health: 900,
    lastHits: 10,
    networth: 4000,
    ...(spec.from === undefined
      ? {}
      : {
          attackerUnit: spec.from.unit,
          attackerHeroId: spec.from.id,
          attackerTeam: spec.from.team,
        }),
    ...(spec.inflictor !== undefined ? { inflictor: spec.inflictor } : {}),
    ...(spec.regen !== undefined ? { healFromRegen: spec.regen } : {}),
    ...(spec.attackerIsIllusion !== undefined
      ? { isAttackerIllusion: spec.attackerIsIllusion }
      : {}),
    ...(spec.targetIsIllusion !== undefined
      ? { isTargetIllusion: spec.targetIsIllusion }
      : {}),
  };
}

function rowFor(
  matrix: HealMatrix,
  abilityKey: string,
  sourceHeroId: number,
): MatrixRow | undefined {
  return matrix.rows.find(
    (row) => row.abilityKey === abilityKey && row.sourceHeroId === sourceHeroId,
  );
}

function columnTotal(
  matrix: HealMatrix,
  heroId: number,
  relations: readonly CasterRelation[],
): number {
  let total = 0;
  for (const row of matrix.rows) {
    for (const relation of relations) {
      total += row.cells[relation][String(heroId)]?.magnitude ?? 0;
    }
  }
  return total;
}

/** What a hero GAVE, across every block — the mirror of `healingGiven`. */
function givenBy(matrix: HealMatrix, heroId: number): number {
  let total = 0;
  for (const row of matrix.rows) {
    if (row.sourceHeroId !== heroId) continue;
    for (const relation of ["self", "ally", "enemy"] as const) {
      total += row.totals[relation].magnitude ?? 0;
    }
  }
  return total;
}

describe("summariseHealMatrix", () => {
  describe("the row names the ability, the healer and the healed", () => {
    it("splits one ability across the heroes who used it", () => {
      const matrix = summariseHealMatrix(
        [
          heal({ from: OMNI, to: JUGG, inflictor: "item_mekansm", value: 250 }),
          heal({ from: JUGG, to: OMNI, inflictor: "item_mekansm", value: 250 }),
        ],
        ROSTER,
      );

      expect(matrix.rows).toHaveLength(2);
      expect(rowFor(matrix, "item_mekansm", OMNI.id)?.totals.ally).toEqual({
        count: 1,
        magnitude: 250,
      });
      expect(rowFor(matrix, "item_mekansm", JUGG.id)?.totals.ally).toEqual({
        count: 1,
        magnitude: 250,
      });
    });

    it("is what makes «дровка не хілить» unreadable as a sentence", () => {
      // The founder read a healing COLUMN backwards, because a column can
      // only carry one of the three facts. A row carries all three: who, to
      // whom, with what — so there is no direction left to guess at.
      const matrix = summariseHealMatrix(
        [heal({ from: OMNI, to: JUGG, inflictor: "omniknight_purification" })],
        ROSTER,
      );

      const row = matrix.rows[0];
      expect(row?.abilityKey).toBe("omniknight_purification");
      expect(row?.sourceHeroId).toBe(OMNI.id);
      expect(abilityMatrixCellAt(row!, JUGG.id)?.relation).toBe("ally");
    });
  });

  describe("regeneration is a row, not a hole", () => {
    it("keys a heal with no inflictor by PLAIN_HEAL", () => {
      // Measured 2026-09-11: every no-inflictor heal carrying a healer also
      // carries `healFromRegen` — 12,301 of 12,301 across five matches. It
      // is also the largest number on most heroes' lines, so dropping it
      // would lose more than every named hole combined.
      const matrix = summariseHealMatrix(
        [
          heal({ from: JUGG, to: JUGG, value: 7, regen: true }),
          heal({ from: JUGG, to: JUGG, value: 7, regen: true }),
        ],
        ROSTER,
      );

      expect(matrix.rows).toHaveLength(1);
      expect(rowFor(matrix, PLAIN_HEAL, JUGG.id)?.totals.self).toEqual({
        count: 2,
        magnitude: 14,
      });
      expect(matrix.population).toBe(2);
      expect(matrix.noSource.banked).toBe(0);
    });
  });

  describe("a row spanning two relations keeps both", () => {
    it("puts an ability's self and ally cells in their own blocks", () => {
      // Measured on the real stream: `item_mekansm`,
      // `item_guardian_greaves`, `enchantress_natures_attendants` and
      // `undying_soul_rip` all land on the caster AND an ally.
      const matrix = summariseHealMatrix(
        [
          heal({ from: OMNI, to: OMNI, inflictor: "item_mekansm", value: 250 }),
          heal({ from: OMNI, to: JUGG, inflictor: "item_mekansm", value: 250 }),
        ],
        ROSTER,
      );

      const row = rowFor(matrix, "item_mekansm", OMNI.id);
      expect(row?.totals.self).toEqual({ count: 1, magnitude: 250 });
      expect(row?.totals.ally).toEqual({ count: 1, magnitude: 250 });
      expect(row?.totals.enemy).toEqual({ count: 0, magnitude: 0 });
      expect(abilityMatrixCellAt(row!, OMNI.id)?.relation).toBe("self");
      expect(abilityMatrixCellAt(row!, JUGG.id)?.relation).toBe("ally");
    });
  });

  describe("the enemy block exists in the type and is empty in the game", () => {
    it("keeps all three blocks on every row, populated or not", () => {
      // The finder does not get to decide a relation away: `abilityMatrixCellAt`
      // scans self → ally → enemy and a missing key would break the shared
      // lookup for all three streams. What the MEASUREMENT says — 0 enemy
      // heals of ~24,000 entries over five matches — is a fact about Dota,
      // and it is the SCREEN that acts on it by rendering two panels.
      const matrix = summariseHealMatrix(
        [heal({ from: OMNI, to: JUGG, inflictor: "item_mekansm" })],
        ROSTER,
      );

      for (const row of matrix.rows) {
        expect(Object.keys(row.cells).sort()).toEqual([
          "ally",
          "enemy",
          "self",
        ]);
        expect(row.totals.enemy).toEqual({ count: 0, magnitude: 0 });
      }
    });

    it("would classify one correctly if the game ever produced one", () => {
      // Not a prediction that it will: a hand-built fixture proving the
      // classifier is not the thing that makes the block empty. If a patch
      // ever adds enemy healing, the finder is already right and only the
      // screen needs a third panel back.
      const matrix = summariseHealMatrix(
        [heal({ from: OMNI, to: LICH, inflictor: "some_future_ability" })],
        ROSTER,
      );

      expect(
        rowFor(matrix, "some_future_ability", OMNI.id)?.totals.enemy.count,
      ).toBe(1);
    });
  });

  describe("the named holes, over one population", () => {
    it("counts a sourceless heal, a non-hero target and an illusion apart", () => {
      const matrix = summariseHealMatrix(
        [
          heal({ from: OMNI, to: JUGG, inflictor: "item_mekansm" }),
          // The wire names no healer at all — a fountain tick, a shrine.
          heal({ to: JUGG, value: 50 }),
          { ...heal({ from: OMNI, to: JUGG }), targetHeroId: undefined },
          heal({ from: OMNI, to: JUGG, targetIsIllusion: true }),
        ],
        ROSTER,
      );

      expect(matrix.population).toBe(4);
      expect(matrix.noSource.banked).toBe(1);
      expect(matrix.noTargetHero.banked).toBe(1);
      expect(matrix.illusion.banked).toBe(1);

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

    it("counts an illusion on the HEALER's end too, which damage has no flag for", () => {
      // `DerivedDamageEvent` carries only `targetIsIllusion`; a heal carries
      // both. Measured 2026-09-11 over eight matches: an illusion healer is
      // almost always healing itself, and «almost» is why both are tested.
      const matrix = summariseHealMatrix(
        [heal({ from: OMNI, to: JUGG, attackerIsIllusion: true })],
        ROSTER,
      );

      expect(matrix.illusion.banked).toBe(1);
      expect(matrix.rows).toEqual([]);
    });
  });

  describe("it reconciles with the summary beside it, exactly", () => {
    const stream: DerivedHealEvent[] = [
      heal({ from: OMNI, to: JUGG, inflictor: "item_mekansm", value: 250 }),
      heal({ from: OMNI, to: OMNI, inflictor: "item_mekansm", value: 250 }),
      heal({ from: JUGG, to: JUGG, value: 7, regen: true }),
      heal({ from: LICH, to: PUDGE, inflictor: "item_urn", value: 400 }),
      // Excluded from the matrix, and named by the summary so the two agree.
      heal({ from: OMNI, to: JUGG, targetIsIllusion: true, value: 90 }),
      heal({ from: OMNI, to: JUGG, attackerIsIllusion: true, value: 10 }),
      // Credited to nobody by both.
      heal({ to: PUDGE, value: 33 }),
    ];

    const matrix = summariseHealMatrix(stream, ROSTER);
    const summary = summariseMatchHealing(stream, ROSTER);

    it.each(ROSTER)(
      "hero %i's matrix total equals healingGiven minus givenToIllusions",
      (heroId) => {
        const hero = summary.heroes.find((one) => one.heroId === heroId);
        expect(givenBy(matrix, heroId)).toBe(
          (hero?.healingGiven ?? 0) - (hero?.givenToIllusions ?? 0),
        );
      },
    );

    it("names the illusion share rather than leaving a residue", () => {
      const omni = summary.heroes.find((one) => one.heroId === OMNI.id);
      // Both ends, so nothing is left over for a reader to wonder about.
      expect(omni?.givenToIllusions).toBe(100);
    });

    it("has a received column that mirrors the given rows", () => {
      // What Juggernaut received from a real healer: 250 from Omniknight's
      // Mekansm plus his own 7 of regen.
      expect(columnTotal(matrix, JUGG.id, ["self", "ally", "enemy"])).toBe(257);
    });
  });

  describe("the window narrows the matrix and its denominators together", () => {
    const stream = [
      heal({ from: OMNI, to: JUGG, value: 100, timeSeconds: 100 }),
      heal({ from: OMNI, to: JUGG, value: 200, timeSeconds: 500 }),
    ];

    it("is the whole match when absent", () => {
      const matrix = summariseHealMatrix(stream, ROSTER);
      expect(matrix.population).toBe(2);
      expect(rowFor(matrix, PLAIN_HEAL, OMNI.id)?.totals.ally.magnitude).toBe(
        300,
      );
    });

    it("drops an entry outside it from the cells AND the population", () => {
      const matrix = summariseHealMatrix(stream, ROSTER, {
        fromSeconds: 0,
        toSeconds: 200,
      });
      expect(matrix.population).toBe(1);
      expect(rowFor(matrix, PLAIN_HEAL, OMNI.id)?.totals.ally.magnitude).toBe(
        100,
      );
    });
  });

  describe("ordering is deterministic", () => {
    it("sorts by summed healing, then ability, then healer", () => {
      const matrix = summariseHealMatrix(
        [
          heal({ from: OMNI, to: JUGG, inflictor: "b_ability", value: 10 }),
          heal({ from: JUGG, to: OMNI, inflictor: "a_ability", value: 10 }),
          heal({ from: OMNI, to: JUGG, inflictor: "big_ability", value: 999 }),
        ],
        ROSTER,
      );

      expect(
        matrix.rows.map((row) => [row.abilityKey, row.sourceHeroId]),
      ).toEqual([
        ["big_ability", OMNI.id],
        ["a_ability", JUGG.id],
        ["b_ability", OMNI.id],
      ]);
    });
  });
});
