import type { DerivedDamageEvent } from "../domain/replayDerived";
import { casterRelation } from "./abilityMatrix";
import { computeCoveragePair, type CoveragePair } from "./coveragePair";
import { heroNamesFromStream, PLAIN_ATTACK } from "./damageSummary";
import { timeInWindow, type MatchWindow } from "./matchWindow";
import type { CasterRelation, MatrixCell, MatrixRow } from "./matrixRow";

/**
 * «Хто кому і чим» over the DAMAGE stream — Phase 7.1, `07.1-07` Task 3.
 *
 * The same form `summariseEffectMatrix` produces, over the other stream:
 * rows are (inflictor, source hero) pairs, columns are the ten heroes, and a
 * cell is classified into self / ally / enemy by {@link casterRelation}, the
 * ONE classifier both streams share. No second definition of «ally» is
 * written here, and none may be.
 *
 * **Nothing is re-parsed and no stream is banked.** `DerivedDamageEvent`
 * already carries all four fields a matrix needs — `inflictor`,
 * `damageSource`, `targetHeroId` and `value`.
 *
 * ## What the stream measured, before this was written (2026-09-11)
 *
 * Five banked matches on parser `2026-09-01.message-layer`, stamped into
 * `07.1-07-PLAN.md` Task 1. The figures that shaped this module:
 *
 * - **57–76 rows**, against «Ефекти»'s 145 on the same exemplar — half the
 *   table, and denser (273 of 740 cells against 409 of 1450).
 * - **34–57% of entries carry no `inflictor`.** The plain attack is a ROW
 *   keyed {@link PLAIN_ATTACK}, never a hole — it collapses to exactly ten
 *   rows, one per hero, on every one of the five matches, and it carries a
 *   third to a half of all damage. Dropping it would lose more of the
 *   stream than every named hole combined.
 * - **4 to 8 rows per match span more than one relation block**, where the
 *   effects matrix measured zero (`abilityMatrixCellAt`'s own note). Always
 *   the same shapes: a plain attack or `item_blood_grenade` reaching an
 *   enemy and the caster both, and `undying_soul_rip` reaching all three.
 *   `abilityMatrixCellAt`'s documented scan order is what makes that
 *   well-defined, and it is exercised by this module's own test rather than
 *   assumed.
 *
 * ## The damage TYPE stays unnamed
 *
 * `damageType` and `damageCategory` are not read here and are not on the
 * row. SPEC-0056 measured both enums against a plain-attack referee
 * (98.00% and 97.38%, both under its own pre-committed 99% bar) over
 * 6,236,597 entries, and the founder closed it on «не називати». A matrix is
 * not a licence to re-open a decode that failed.
 *
 * ## No polarity, on this stream either
 *
 * Colour says WHO relative to the lens hero, never whether a number is good.
 * Damage to an enemy is not a win and damage to an ally is not a mistake;
 * both are facts. There is no polarity field in this module and
 * `polarityFence.test.ts` reads its text.
 *
 * Pure per `.claude/rules/core-portability.md` — plain data in, plain data
 * out, no `node:*`, no DOM, no network.
 */

/**
 * One match's damage matrix, with its own named holes.
 *
 * **A separate envelope from {@link AbilityMatrix}, deliberately** (07.1-07
 * Task 2). The two share `MatrixRow` and `MatrixCell` because both streams
 * provably need them; they do NOT share this wrapper, because the holes are
 * different facts. `AbilityMatrix.unnamed` counts entries with no ability
 * name — on the modifier stream that is a row that cannot be built. Here the
 * same absence is the plain attack, which is a row with a name. Folding the
 * two envelopes together would make one field mean opposite things.
 *
 * Every hole is a {@link CoveragePair} over the SAME `population`, so a
 * renderer never computes a ratio and never has to know which pair it holds
 * by position.
 */
export interface DamageMatrix {
  rows: readonly MatrixRow[];
  /** The match roster, in column order. */
  heroIds: readonly number[];
  /** Every damage entry this pass saw (inside the window, when one is given) — the denominator all three holes share. */
  population: number;
  /**
   * Entries whose `damageSource` names no hero of this match — lane creeps,
   * towers, neutrals naming themselves. **This stream's own honesty line**,
   * and the same population `summariseMatchDamage.unattributed` reports:
   * Valve itself credits these to nobody, and folding them into the nearest
   * hero would be inventing attribution. Measured at 4,509–6,071 entries per
   * match on the five matches of 2026-09-11.
   */
  noSource: CoveragePair;
  /**
   * Entries whose source resolved to a hero but whose TARGET is not a hero
   * of this match — creeps, towers, wards, neutrals. The largest hole on
   * this stream by a distance (10,355–18,325 entries per match), and not a
   * defect: a hero × hero matrix has no column for a lane creep, and the
   * per-hero table beside it on the screen still carries that damage under
   * `dealtToBuildings` / `dealtToOther`.
   */
  noTargetHero: CoveragePair;
  /**
   * Entries aimed at an ILLUSION. Counted and stopped, never folded into the
   * hero it copies — the same refusal `AbilityMatrix.illusion` makes on the
   * modifier stream, and for a sharper reason here: an illusion's
   * `targetHeroId` IS the copied hero's id, so crediting it would say a hero
   * took damage he never took.
   */
  illusion: CoveragePair;
}

interface RowBuild {
  abilityKey: string;
  sourceHeroId: number;
  cells: Record<CasterRelation, Map<string, MatrixCell>>;
}

function newRowBuild(abilityKey: string, sourceHeroId: number): RowBuild {
  return {
    abilityKey,
    sourceHeroId,
    cells: { self: new Map(), ally: new Map(), enemy: new Map() },
  };
}

function cellFor(
  row: RowBuild,
  relation: CasterRelation,
  targetKey: string,
): MatrixCell {
  const existing = row.cells[relation].get(targetKey);
  if (existing !== undefined) return existing;
  // `magnitude` starts at 0 rather than `undefined`: every damage entry
  // carries a value, so this stream never produces the absent case the
  // shared type keeps for the modifier stream's never-closed spans. It does
  // not get to REINTERPRET that case — a genuine 0 (fully mitigated) stays a
  // 0 and is never turned back into absence.
  const created: MatrixCell = { count: 0, magnitude: 0 };
  row.cells[relation].set(targetKey, created);
  return created;
}

function totalCell(cells: ReadonlyMap<string, MatrixCell>): MatrixCell {
  let count = 0;
  let magnitude = 0;
  for (const cell of cells.values()) {
    count += cell.count;
    magnitude += cell.magnitude ?? 0;
  }
  return { count, magnitude };
}

/** The summed damage a row is ordered by, across all three relation blocks. */
function orderingMagnitude(totals: Record<CasterRelation, MatrixCell>): number {
  return (
    (totals.self.magnitude ?? 0) +
    (totals.ally.magnitude ?? 0) +
    (totals.enemy.magnitude ?? 0)
  );
}

/**
 * Each rostered hero's team, learned from the stream's own entries.
 *
 * The source of a row is the hero `damageSource` names, and that hero is
 * frequently NOT the unit that swung — a ward, a dominated creep, a replica.
 * `attackerTeam` describes the UNIT, so reading the owner's side off it
 * works only because a hero's own units share his team, which is true and is
 * an assumption rather than a field. This map removes the assumption: a
 * hero's team is read from an entry where that hero IS the attacker or the
 * target, which the wire states directly.
 *
 * A hero does not change team mid-match, so the first reading is the only
 * reading — the same structural property `abilityMatrixCellAt`'s own
 * measurement rests on.
 */
function heroTeamsFromStream(
  damage: readonly DerivedDamageEvent[],
): ReadonlyMap<number, number> {
  const teams = new Map<number, number>();
  for (const event of damage) {
    if (event.attackerHeroId !== undefined && !teams.has(event.attackerHeroId))
      teams.set(event.attackerHeroId, event.attackerTeam);
    if (event.targetHeroId !== undefined && !teams.has(event.targetHeroId))
      teams.set(event.targetHeroId, event.targetTeam);
  }
  return teams;
}

/** Which of the four exhaustive outcomes one damage entry landed in. */
type DamageMatrixOutcome = "cell" | "noSource" | "noTargetHero" | "illusion";

/**
 * The population and three hole counters, with ONE write site — the same
 * discipline `createEffectMatrixTally` keeps, and for the same reason: a
 * scattered `+= 1` per branch is how a denominator and its numerators drift
 * apart. The identity a test checks — cells + the three holes equals
 * `population` exactly — reads off this one function.
 */
export interface DamageMatrixTally {
  record(outcome: DamageMatrixOutcome): void;
  toPairs(): {
    population: number;
    noSource: CoveragePair;
    noTargetHero: CoveragePair;
    illusion: CoveragePair;
  };
}

export function createDamageMatrixTally(): DamageMatrixTally {
  let population = 0;
  let noSource = 0;
  let noTargetHero = 0;
  let illusion = 0;
  return {
    record(outcome) {
      population += 1;
      if (outcome === "noSource") noSource += 1;
      else if (outcome === "noTargetHero") noTargetHero += 1;
      else if (outcome === "illusion") illusion += 1;
    },
    toPairs() {
      return {
        population,
        noSource: computeCoveragePair({
          stream: "unattributedSource",
          banked: noSource,
          bankedAny: noSource,
          population,
        }),
        noTargetHero: computeCoveragePair({
          stream: "nonHeroTarget",
          banked: noTargetHero,
          bankedAny: noTargetHero,
          population,
        }),
        illusion: computeCoveragePair({
          stream: "illusionTarget",
          banked: illusion,
          bankedAny: illusion,
          population,
        }),
      };
    },
  };
}

/**
 * @param damage every entry of the match's `damage` stream, as SPEC-0045
 * banked it — unfiltered.
 * @param heroIds the match roster. A hero this list does not name is not a
 * hero this pass classifies, the same discipline `summariseEffectMatrix`
 * applies.
 * @param window optional. Absent is the whole match; present filters on the
 * entry's OWN time, which is all a window can mean on a stream of instants —
 * there is no span to clip here, so none of `clipSpanToWindow`'s machinery
 * applies.
 *
 * **What the cells hold, and how it reconciles with the summary beside it on
 * the screen.** `summariseMatchDamage` credits every entry to the hero its
 * own `damageSource` names; so does this. The three blocks then split by
 * `casterRelation`, and the two halves of that split reconcile against
 * DIFFERENT fields of the same summary — which is the honest statement, not
 * a gap:
 *
 * - `ally` + `enemy`, summed down a target hero's column, equal that hero's
 *   `takenFromHeroes`; summed over every hero, they equal
 *   Σ(`dealtToHeroes` + `fromOwnedUnits`) — **the number the Dota client
 *   shows**.
 * - `self`, summed per hero, equals that hero's `selfInflicted`.
 *
 * Both are asserted in this module's test on the exemplar match. Self-damage
 * is IN the matrix rather than dropped, and that is a deliberate departure
 * from `07.1-07-PLAN.md`'s must-have, which named only the first of the two
 * reconciliations: excluding it would have credited the reader an empty
 * «завдав своїм» panel while a real 55,528 of Armlet drain sat in the
 * stream (`8978177126`, 10,569 entries). The summary already separates
 * `selfInflicted` for exactly this reason, so nothing is unreconciled — one
 * more field is reconciled than the plan asked for.
 */
export function summariseDamageMatrix(
  damage: readonly DerivedDamageEvent[],
  heroIds: readonly number[],
  window?: MatchWindow,
): DamageMatrix {
  const roster = new Set(heroIds);
  const names = heroNamesFromStream(damage);
  const teams = heroTeamsFromStream(damage);
  const rows = new Map<string, RowBuild>();
  const tally = createDamageMatrixTally();

  for (const event of damage) {
    if (window !== undefined && !timeInWindow(event.timeSeconds, window)) {
      continue;
    }

    // Valve's own answer to «on whose behalf», per entry — the field, never
    // `attackerHeroId`, because falling back to that would credit an
    // illusion to the hero it COPIES (the defect SPEC-0058 removed).
    const owner = names.get(event.damageSource);
    if (owner === undefined || !roster.has(owner)) {
      tally.record("noSource");
      continue;
    }
    if (event.targetHeroId === undefined || !roster.has(event.targetHeroId)) {
      tally.record("noTargetHero");
      continue;
    }
    if (event.targetIsIllusion === true) {
      tally.record("illusion");
      continue;
    }
    tally.record("cell");

    const relation = casterRelation(
      owner,
      event.targetHeroId,
      teams.get(owner) ?? event.attackerTeam,
      teams.get(event.targetHeroId) ?? event.targetTeam,
    );
    // The plain attack is a ROW, not a hole — a third to a half of this
    // stream carries no `inflictor`, and `damageSummary.ts` already names
    // that bucket.
    const abilityKey = event.inflictor ?? PLAIN_ATTACK;
    const rowKey = `${abilityKey}|${owner}`;
    const row = rows.get(rowKey) ?? newRowBuild(abilityKey, owner);
    rows.set(rowKey, row);

    const cell = cellFor(row, relation, String(event.targetHeroId));
    cell.count += 1;
    cell.magnitude = (cell.magnitude ?? 0) + event.value;
  }

  const builtRows: MatrixRow[] = Array.from(rows.values()).map((row) => ({
    abilityKey: row.abilityKey,
    sourceHeroId: row.sourceHeroId,
    cells: {
      self: Object.fromEntries(row.cells.self),
      ally: Object.fromEntries(row.cells.ally),
      enemy: Object.fromEntries(row.cells.enemy),
    },
    totals: {
      self: totalCell(row.cells.self),
      ally: totalCell(row.cells.ally),
      enemy: totalCell(row.cells.enemy),
    },
  }));

  // Deterministic order, the same three keys `summariseEffectMatrix` sorts
  // by: summed magnitude descending, then `abilityKey`, then `sourceHeroId`
  // — two rows can share an inflictor, so the caster is the final tie-break.
  builtRows.sort((a, b) => {
    const byMagnitude =
      orderingMagnitude(b.totals) - orderingMagnitude(a.totals);
    if (byMagnitude !== 0) return byMagnitude;
    if (a.abilityKey !== b.abilityKey) {
      return a.abilityKey < b.abilityKey ? -1 : 1;
    }
    return a.sourceHeroId - b.sourceHeroId;
  });

  const pairs = tally.toPairs();
  return {
    rows: builtRows,
    heroIds: [...heroIds],
    population: pairs.population,
    noSource: pairs.noSource,
    noTargetHero: pairs.noTargetHero,
    illusion: pairs.illusion,
  };
}
