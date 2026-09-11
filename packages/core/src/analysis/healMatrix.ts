import type { DerivedHealEvent } from "../domain/replayDerived";
import { casterRelation } from "./abilityMatrix";
import { computeCoveragePair, type CoveragePair } from "./coveragePair";
import { timeInWindow, type MatchWindow } from "./matchWindow";
import type { CasterRelation, MatrixCell, MatrixRow } from "./matrixRow";

/**
 * «Хто кого і чим лікував» — Phase 7.1, `07.1-08`, the THIRD instance of the
 * form «Ефекти» earned and «Шкода» proved transferable.
 *
 * **Why this stream mattered enough to be one of the three.** The founder
 * read the shipped «Дано хілу» column as «дровка не хілить» — the label made
 * him expect the opposite of what the number meant (`07.1-CONTEXT.md`
 * § Specific Ideas). A row that names the ability, the healer AND the healed
 * cannot be read backwards; that is the defect this module exists to close,
 * not a general wish for more detail.
 *
 * Built on `damageMatrix.ts`'s exact shape — rows are (inflictor, source
 * hero), cells are per target hero, classified by {@link casterRelation},
 * the ONE classifier all three streams share. Two things differ from damage,
 * both measured rather than assumed:
 *
 * ## 1. The healer is genuinely optional, and the hole is normal
 *
 * Damage always names a `damageSource`; a heal need not name anybody. Those
 * entries are counted into {@link HealMatrix.noSource} and credited to
 * nobody — 298 to 2,000 per match over the five matches measured on
 * 2026-09-11.
 *
 * ## 2. The illusion flag exists on BOTH ends
 *
 * `DerivedDamageEvent` carries `targetIsIllusion` only. A heal carries
 * `isAttackerIllusion` as well, so an illusion can be the healer. Both are
 * holes, and for one reason read from two sides: an illusion's hero id is
 * the id of the hero it COPIES, so crediting either end would say a hero
 * healed, or was healed, when he was not.
 *
 * ## What the no-inflictor row is, measured
 *
 * **Every** no-inflictor heal that carries a source hero also carries
 * `healFromRegen` — 12,301 of 12,301 across five matches, five of five at
 * 100%. So {@link PLAIN_HEAL} is health regeneration, and the screen may
 * call it that. This is the one row in this phase named after a FLAG rather
 * than after a key, and the licence is that rate. It is not a small row: it
 * is 2,179–2,962 entries per match and the largest single number on most
 * heroes' lines.
 *
 * ## The enemy block, and why the screen shows two panels rather than three
 *
 * The enemy relation counted **0 of ~24,000 heal entries** across those five
 * matches. That is not a thin block, it is a category the game does not
 * have. The block still EXISTS in this type — a finder does not get to
 * decide a relation away, and `abilityMatrixCellAt`'s scan order would break
 * if one of the three were missing — but `HealingMatrixSection` renders no
 * panel for it. See that file for the argument; this one only records the
 * count.
 *
 * Pure per `.claude/rules/core-portability.md`.
 */

/** The wire sends no `inflictor` on health regeneration; this names that bucket. */
export const PLAIN_HEAL = "PLAIN_HEAL";

/**
 * One match's heal matrix, with its own named holes — a separate envelope
 * from {@link DamageMatrix} and {@link AbilityMatrix} for the same reason
 * those two are separate from each other: the holes are different facts, and
 * one field meaning three things is how a denominator comes to describe a
 * population nobody intended.
 */
export interface HealMatrix {
  rows: readonly MatrixRow[];
  /** The match roster, in column order. */
  heroIds: readonly number[];
  /** Every heal entry this pass saw (inside the window, when one is given). */
  population: number;
  /**
   * Entries naming no healer at all, or one this roster does not list. The
   * wire's own «nobody did this», and NORMAL on this stream in a way it is
   * not on damage — a fountain tick, a shrine, backdoor protection on a
   * building. Measured 298–2,000 per match (2026-09-11).
   */
  noSource: CoveragePair;
  /** Entries whose healer resolved but whose target is not a hero of this match. */
  noTargetHero: CoveragePair;
  /**
   * Entries with an illusion on EITHER end. Counted once, whichever end it
   * was: an illusion's hero id is the copied hero's, so folding either side
   * in would report a heal that did not happen to the hero named.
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
  // Every heal entry carries a value, so this stream never produces the
  // absent-magnitude case the shared type keeps for a modifier span that
  // never closed — and it does not get to reinterpret that case either.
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

function orderingMagnitude(totals: Record<CasterRelation, MatrixCell>): number {
  return (
    (totals.self.magnitude ?? 0) +
    (totals.ally.magnitude ?? 0) +
    (totals.enemy.magnitude ?? 0)
  );
}

/**
 * Each rostered hero's team, learned from the stream's own entries —
 * `damageMatrix.ts`'s own `heroTeamsFromStream`, restated because
 * `attackerTeam` is OPTIONAL on a heal and the damage version's signature
 * cannot express that. A hero does not change team mid-match, so the first
 * reading is the only reading.
 */
function heroTeamsFromStream(
  heals: readonly DerivedHealEvent[],
): ReadonlyMap<number, number> {
  const teams = new Map<number, number>();
  for (const heal of heals) {
    if (
      heal.attackerHeroId !== undefined &&
      heal.attackerTeam !== undefined &&
      !teams.has(heal.attackerHeroId)
    ) {
      teams.set(heal.attackerHeroId, heal.attackerTeam);
    }
    if (heal.targetHeroId !== undefined && !teams.has(heal.targetHeroId)) {
      teams.set(heal.targetHeroId, heal.targetTeam);
    }
  }
  return teams;
}

type HealMatrixOutcome = "cell" | "noSource" | "noTargetHero" | "illusion";

/**
 * The population and three hole counters, with ONE write site — the
 * discipline `createEffectMatrixTally` set and `createDamageMatrixTally`
 * kept. The identity a test checks (cells plus the three holes equals
 * `population`) reads off this one function.
 */
export interface HealMatrixTally {
  record(outcome: HealMatrixOutcome): void;
  toPairs(): {
    population: number;
    noSource: CoveragePair;
    noTargetHero: CoveragePair;
    illusion: CoveragePair;
  };
}

export function createHealMatrixTally(): HealMatrixTally {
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
          stream: "unattributedHealer",
          banked: noSource,
          bankedAny: noSource,
          population,
        }),
        noTargetHero: computeCoveragePair({
          stream: "nonHeroHealed",
          banked: noTargetHero,
          bankedAny: noTargetHero,
          population,
        }),
        illusion: computeCoveragePair({
          stream: "illusionEnd",
          banked: illusion,
          bankedAny: illusion,
          population,
        }),
      };
    },
  };
}

/**
 * @param heals every entry of the match's `HEAL` stream, unfiltered.
 * @param heroIds the match roster.
 * @param window optional; filters on the entry's OWN time, all a window can
 * mean on a stream of instants.
 *
 * **How it reconciles with the summary beside it on the screen.** Each cell
 * is credited to the hero the entry's own `attackerHeroId` names, which is
 * what `summariseMatchHealing` credits `healingGiven` to — so a hero's
 * matrix total is his `healingGiven` MINUS the part he put on an illusion,
 * which the summary reports as `givenToIllusions` for exactly this purpose.
 * Asserted per hero in this module's test; measured as the whole of the gap
 * on five real matches before the field existed (delta 0 on the one match of
 * the five with no illusion heals at all).
 *
 * **One edge the two do not share, inherited rather than introduced.** This
 * finder checks `roster.has(...)` on both ends and buckets an off-roster hero
 * id into `noSource`/`noTargetHero`; `summariseMatchHealing` has no roster
 * check and will open a row for any hero id the stream names. They can only
 * disagree if a heal names a hero outside the `heroIds` both are called with,
 * which no real match produces — the reconcile measured delta 0 on the one
 * match of five with no illusion heals, which would have shown it. Recorded
 * rather than defended against: an extra branch guarding an invariant the
 * producer already holds is a second place to keep true.
 */
export function summariseHealMatrix(
  heals: readonly DerivedHealEvent[],
  heroIds: readonly number[],
  window?: MatchWindow,
): HealMatrix {
  const roster = new Set(heroIds);
  const teams = heroTeamsFromStream(heals);
  const rows = new Map<string, RowBuild>();
  const tally = createHealMatrixTally();

  for (const heal of heals) {
    if (window !== undefined && !timeInWindow(heal.timeSeconds, window)) {
      continue;
    }

    // An illusion on EITHER end, tested BEFORE anything is credited: its hero
    // id is the copied hero's, so a later branch would quietly attribute the
    // heal to a hero who neither gave nor received it.
    if (heal.isAttackerIllusion === true || heal.isTargetIllusion === true) {
      tally.record("illusion");
      continue;
    }
    if (heal.attackerHeroId === undefined || !roster.has(heal.attackerHeroId)) {
      tally.record("noSource");
      continue;
    }
    if (heal.targetHeroId === undefined || !roster.has(heal.targetHeroId)) {
      tally.record("noTargetHero");
      continue;
    }
    tally.record("cell");

    const owner = heal.attackerHeroId;
    const relation = casterRelation(
      owner,
      heal.targetHeroId,
      teams.get(owner) ?? heal.attackerTeam ?? heal.targetTeam,
      teams.get(heal.targetHeroId) ?? heal.targetTeam,
    );
    // Regeneration is a ROW, not a hole — measured at 100% of the
    // no-inflictor entries that carry a healer, and the biggest number on
    // most heroes' lines.
    const abilityKey = heal.inflictor ?? PLAIN_HEAL;
    const rowKey = `${abilityKey}|${owner}`;
    const row = rows.get(rowKey) ?? newRowBuild(abilityKey, owner);
    rows.set(rowKey, row);

    const cell = cellFor(row, relation, String(heal.targetHeroId));
    cell.count += 1;
    cell.magnitude = (cell.magnitude ?? 0) + heal.value;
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

  // The same three sort keys every matrix in this phase uses.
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
