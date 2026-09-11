import {
  abilityMatrixRowTotal,
  type AbilityMatrixRow,
  type CasterRelation,
} from "./abilityMatrix";

/**
 * Which number a ranking is computed FROM (D-11).
 *
 * `all-effects` sums every row. Most of that sum is aura and item uptime:
 * measured on `8978267656`, Shadow Fiend's `nevermore_dark_lord` alone carries
 * 866s not because he did anything but because he stood near people, and
 * Doom's own `Drum of Endurance` row totals 2 719s. Ranking by it ranks how
 * long passive things were lit.
 *
 * `typed-control` counts only rows Valve's own combat log flags with a
 * `disableKind` — stun / root / silence / motion, the effects that take
 * control away from a target and therefore cannot happen by standing still.
 * Measured the same day: 29 of 145 rows carry one (stun 16, motion 10,
 * silence 3), and by this reading Doom moves from 6th of 10 to 1st.
 *
 * Both readings ship. Neither is the correct one — they answer different
 * questions, and a caller that offers only one is making a claim it cannot
 * support. What a caller MUST surface is that the typed reading ignores most
 * of the table on purpose.
 *
 * **No screen reads {@link abilityMatrixStandings} today (2026-09-10).** It
 * reached «Ефекти» for one build as a rank block, and the founder took that
 * block off the live screen — «приховай» — having approved it on the canvas
 * only on the condition that he would decide there («на макеті для мене в
 * даний момент це просто набір чисел»). 07.1-06.7's own Task 6 says the
 * functions stay: this one encodes the D-11 measurement that is the reason a
 * rank was ever offered — on `8978267656` Doom is 6th of 10 by all effect
 * seconds and 1st by typed control — and deleting it would delete the
 * evidence along with the feature. {@link abilityMatrixRelationSplit} below
 * IS on screen.
 */
export type AbilityMatrixReading = "typed-control" | "all-effects";

/** One hero's place under one reading. */
export interface AbilityMatrixStanding {
  heroId: number;
  /**
   * Seconds this hero applied to ANYONE BUT HIMSELF.
   *
   * Self-casts are excluded deliberately, and this is criterion C-7 rather
   * than a preference: 80 of 173 `motionControllerModifier` events on
   * `8978267656` are self-applied — Eul's and Force Staff on oneself — and
   * the shipped «Контроль» column used to sum them as control the hero
   * applied. A hero who Eul'd himself twelve times did not control anybody.
   */
  appliedToOthers: number;
  /** How many applications that was — a count is never optional, unlike seconds. */
  appliedCasts: number;
  /** Seconds applied TO this hero by someone else; his own self-casts never count. */
  received: number;
  receivedCasts: number;
  /** 1-based DENSE rank by `appliedToOthers`, largest first — ties share a rank. */
  appliedRank: number;
  /** 1-based DENSE rank by `received`, largest first. */
  receivedRank: number;
}

/**
 * Where one hero's applied seconds went, and what came back.
 *
 * `applied` is `self + ally + enemy` **by construction** — the three relation
 * blocks partition a row's cells, so the identity holds for any input rather
 * than being a claim about this match. That matters because the identity is
 * exactly what a screen gets wrong: the 2026-09-10 mockup printed «усього
 * 7 067» beside «на себе 5 586 · на ворогів 311», which adds a whole to one of
 * its own parts and to something outside it, and the founder caught it before
 * any code did.
 *
 * `received` is the other direction and is deliberately NOT part of that sum:
 * it is what other people did to him, and adding it to what he did would be
 * the same class of mistake one level up.
 */
export interface AbilityMatrixRelationSplit {
  self: number;
  ally: number;
  enemy: number;
  /** `self + ally + enemy`. */
  applied: number;
  /** Applied to this hero BY OTHERS — never his own self-casts. */
  received: number;
}

/**
 * Seconds, for ordering.
 *
 * `totalSeconds` is optional on a cell: a block with a count but no closed
 * span has none, and `abilityMatrixRowTotal` keeps that absence so a display
 * can print an em dash instead of a fake `0.0 с`. A RANKING cannot carry an
 * absence — it needs a comparable number — so an unclosed span contributes
 * zero seconds here while its count still counts. The two functions disagree
 * on purpose; this is the same split `effectMatrix.ts` already makes between
 * its display totals and its `orderingSeconds`.
 */
function seconds(value: number | undefined): number {
  return value ?? 0;
}

const OTHERS: readonly CasterRelation[] = ["ally", "enemy"];
const ALL: readonly CasterRelation[] = ["self", "ally", "enemy"];

/** A row counts under `typed-control` only when Valve flagged it. */
function countsUnder(row: AbilityMatrixRow, reading: AbilityMatrixReading) {
  return reading === "all-effects" || row.disableKind !== undefined;
}

/**
 * Dense 1-based ranks, largest value first. Ties share a rank and the next
 * distinct value takes the next integer — so two heroes on 174.9s are both
 * 1st and the one behind them is 2nd, never 3rd. A hero with nothing still
 * gets a rank; he is last, which is a fact about him, not a reason to hide
 * him from a table that promises ten rows.
 */
function denseRanks(values: readonly number[]): number[] {
  const distinct = [...new Set(values)].sort((a, b) => b - a);
  const rankOf = new Map(distinct.map((value, index) => [value, index + 1]));
  return values.map((value) => rankOf.get(value) ?? distinct.length);
}

/**
 * Every hero's place under ONE reading, in the roster order it was given.
 *
 * Pure and total: `rows` may be empty, a hero may appear in no row, and a row
 * may name a caster outside `heroIds` — the last is not a defect to guard
 * against here, because `AbilityMatrix.noSource` already counted every `add`
 * whose caster is off-roster before a row was built.
 */
export function abilityMatrixStandings(
  rows: readonly AbilityMatrixRow[],
  heroIds: readonly number[],
  reading: AbilityMatrixReading,
): readonly AbilityMatrixStanding[] {
  const applied = new Map(heroIds.map((heroId) => [heroId, 0]));
  const appliedCasts = new Map(heroIds.map((heroId) => [heroId, 0]));
  const received = new Map(heroIds.map((heroId) => [heroId, 0]));
  const receivedCasts = new Map(heroIds.map((heroId) => [heroId, 0]));

  for (const row of rows) {
    if (!countsUnder(row, reading)) continue;

    for (const relation of OTHERS) {
      const block = row.totals[relation];
      if (applied.has(row.sourceHeroId)) {
        applied.set(
          row.sourceHeroId,
          (applied.get(row.sourceHeroId) ?? 0) + seconds(block.totalSeconds),
        );
        appliedCasts.set(
          row.sourceHeroId,
          (appliedCasts.get(row.sourceHeroId) ?? 0) + block.count,
        );
      }

      // The bearer side of the SAME blocks: `self` is skipped on both sides,
      // so a hero's own casts on himself land in neither total.
      for (const [bearerKey, cell] of Object.entries(row.cells[relation])) {
        const bearerId = Number(bearerKey);
        if (!received.has(bearerId)) continue;
        received.set(
          bearerId,
          (received.get(bearerId) ?? 0) + seconds(cell.totalSeconds),
        );
        receivedCasts.set(
          bearerId,
          (receivedCasts.get(bearerId) ?? 0) + cell.count,
        );
      }
    }
  }

  const appliedValues = heroIds.map((heroId) => applied.get(heroId) ?? 0);
  const receivedValues = heroIds.map((heroId) => received.get(heroId) ?? 0);
  const appliedRanks = denseRanks(appliedValues);
  const receivedRanks = denseRanks(receivedValues);

  return heroIds.map((heroId, index) => ({
    heroId,
    appliedToOthers: appliedValues[index] ?? 0,
    appliedCasts: appliedCasts.get(heroId) ?? 0,
    received: receivedValues[index] ?? 0,
    receivedCasts: receivedCasts.get(heroId) ?? 0,
    appliedRank: appliedRanks[index] ?? heroIds.length,
    receivedRank: receivedRanks[index] ?? heroIds.length,
  }));
}

/**
 * Where ONE hero's seconds went, under one reading.
 *
 * Unlike {@link abilityMatrixStandings} this keeps `self`, because the whole
 * point of the split is that most of a hero's effect-seconds are his own
 * buffs: on `8978267656` Doom applied 5 586s to himself and 311s to enemies,
 * which is why a grid sorted by seconds puts Devour and Drum above Infernal
 * Blade. A screen that hides `self` would hide the explanation.
 */
export function abilityMatrixRelationSplit(
  rows: readonly AbilityMatrixRow[],
  heroId: number,
  reading: AbilityMatrixReading = "all-effects",
): AbilityMatrixRelationSplit {
  const parts: Record<CasterRelation, number> = { self: 0, ally: 0, enemy: 0 };
  let received = 0;

  for (const row of rows) {
    if (!countsUnder(row, reading)) continue;

    if (row.sourceHeroId === heroId) {
      for (const relation of ALL) {
        parts[relation] += seconds(row.totals[relation].totalSeconds);
      }
    }

    for (const relation of OTHERS) {
      const cell = row.cells[relation][String(heroId)];
      if (cell !== undefined) received += seconds(cell.totalSeconds);
    }
  }

  return {
    ...parts,
    applied: parts.self + parts.ally + parts.enemy,
    received,
  };
}

/**
 * A row's own total under one reading — the number a panel's «усього» column
 * prints. Delegates to {@link abilityMatrixRowTotal} so display semantics
 * (an absent `totalSeconds` stays absent) are decided in exactly one place.
 */
export function abilityMatrixRowTotalUnder(
  row: AbilityMatrixRow,
  reading: AbilityMatrixReading,
) {
  return countsUnder(row, reading)
    ? abilityMatrixRowTotal(row)
    : { count: 0, totalSeconds: undefined };
}
