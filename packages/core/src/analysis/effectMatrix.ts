import type { DerivedModifierEvent } from "../domain/replayDerived";
import {
  casterRelation,
  type AbilityMatrix,
  type AbilityMatrixCell,
  type AbilityMatrixRow,
  type CasterRelation,
} from "./abilityMatrix";
import { disableKind } from "./disableIntervals";

/**
 * The ability × hero matrix (Phase 7.1, `07.1-CONTEXT.md` D-01…D-06) —
 * generalises `mitigationSummary.ts`'s add→remove pairing with the
 * `sourceHeroId`/`bearerIsIllusion`/`modifierAbility` fields that pairing
 * discards, and `controlDurations.ts`'s roster-scoped hero→hero discipline.
 *
 * **Nothing is silently dropped (D-06).** Every hero-bearer `add` is
 * classified into exactly one of: a cell (self/ally/enemy), the illusion
 * counter, the unnamed counter, or the no-source counter — `summariseEffectMatrix`
 * is where those four ways are exhaustive, which is what lets a test assert
 * they sum back to the population.
 *
 * Pure per `.claude/rules/core-portability.md` — plain data in, plain data
 * out, no `node:*`, no DOM, no network.
 */

/** `add` before `remove` at an equal timestamp — the same convention `mitigationSummary.ts`/`controlDurations.ts`/`disableIntervals.ts` all use, so an instant expiry pairs with its own `add`. */
const eventRank = (event: DerivedModifierEvent["event"]): number =>
  event === "add" ? 0 : event === "stack" ? 1 : 2;

interface PendingSpan {
  relation: CasterRelation;
  bearerHeroId: number;
  abilityKey: string;
  fromSeconds: number;
}

interface RowBuild {
  disableKind?: string;
  cells: Record<CasterRelation, Map<string, AbilityMatrixCell>>;
}

function newRowBuild(): RowBuild {
  return { cells: { self: new Map(), ally: new Map(), enemy: new Map() } };
}

function cellFor(
  row: RowBuild,
  relation: CasterRelation,
  bearerKey: string,
): AbilityMatrixCell {
  const existing = row.cells[relation].get(bearerKey);
  if (existing !== undefined) return existing;
  const created: AbilityMatrixCell = { count: 0, totalSeconds: undefined };
  row.cells[relation].set(bearerKey, created);
  return created;
}

/** Sums every hero's cell in one relation block into the block's `totals` entry. */
function totalCell(
  cells: ReadonlyMap<string, AbilityMatrixCell>,
): AbilityMatrixCell {
  let count = 0;
  let totalSeconds: number | undefined;
  for (const cell of cells.values()) {
    count += cell.count;
    if (cell.totalSeconds !== undefined) {
      totalSeconds = (totalSeconds ?? 0) + cell.totalSeconds;
    }
  }
  return { count, totalSeconds };
}

/** The seconds a row is ordered by — undefined totals count as 0, never thrown away. */
function orderingSeconds(
  totals: Record<CasterRelation, AbilityMatrixCell>,
): number {
  return (
    (totals.self.totalSeconds ?? 0) +
    (totals.ally.totalSeconds ?? 0) +
    (totals.enemy.totalSeconds ?? 0)
  );
}

/**
 * @param modifiers every entry of the match's `modifiers` stream, unfiltered.
 * @param heroIds the match roster — a bearer or source this list does not
 * name is not a hero this pass classifies, the same discipline
 * `controlDurations.ts` and `mitigationSummary.ts` both apply.
 */
export function summariseEffectMatrix(
  modifiers: readonly DerivedModifierEvent[],
  heroIds: readonly number[],
): AbilityMatrix {
  const roster = new Set(heroIds);
  const rows = new Map<string, RowBuild>();
  const pending = new Map<string, PendingSpan[]>();

  let population = 0;
  let unnamedCount = 0;
  let illusionCount = 0;
  let noSourceCount = 0;

  const ordered = [...modifiers].sort(
    (a, b) =>
      a.timeSeconds - b.timeSeconds || eventRank(a.event) - eventRank(b.event),
  );

  for (const event of ordered) {
    if (event.event === "stack") continue;
    if (event.bearerHeroId === undefined || !roster.has(event.bearerHeroId))
      continue;
    const key = `${event.bearerHeroId}|${event.modifier}`;

    if (event.event === "add") {
      population += 1;

      // Criterion 5 (D-06): an illusion is never folded into the real
      // hero's own cell — counted and stopped, not classified.
      if (event.bearerIsIllusion === true) {
        illusionCount += 1;
        continue;
      }
      // D-06's «без назви здібності» hole: no name, no row.
      if (event.modifierAbility === undefined) {
        unnamedCount += 1;
        continue;
      }
      // No hero source (or one this roster does not list) means no caster
      // relation can be read off the wire — counted, never guessed.
      if (event.sourceHeroId === undefined || !roster.has(event.sourceHeroId)) {
        noSourceCount += 1;
        continue;
      }

      const relation = casterRelation(
        event.sourceHeroId,
        event.bearerHeroId,
        event.sourceTeam,
        event.bearerTeam,
      );
      const abilityKey = event.modifierAbility;
      const row = rows.get(abilityKey) ?? newRowBuild();
      const kind = disableKind(event);
      if (kind !== undefined) row.disableKind = kind;
      rows.set(abilityKey, row);

      const bearerKey = String(event.bearerHeroId);
      const cell = cellFor(row, relation, bearerKey);
      cell.count += 1;

      const queue = pending.get(key) ?? [];
      queue.push({
        relation,
        bearerHeroId: event.bearerHeroId,
        abilityKey,
        fromSeconds: event.timeSeconds,
      });
      pending.set(key, queue);
      continue;
    }

    // event.event === "remove" — a window with no `add` ever queued for it
    // (an ordinary modifier this pass never opened, or one that was skipped
    // above as illusion/unnamed/no-source) closes nothing here.
    const opened = pending.get(key)?.shift();
    if (opened === undefined) continue;
    const toSeconds =
      event.modifierElapsedDuration !== undefined
        ? opened.fromSeconds + event.modifierElapsedDuration
        : event.timeSeconds;
    const span = toSeconds - opened.fromSeconds;

    const row = rows.get(opened.abilityKey);
    if (row === undefined) continue;
    const cell = row.cells[opened.relation].get(String(opened.bearerHeroId));
    if (cell === undefined) continue;
    cell.totalSeconds = (cell.totalSeconds ?? 0) + span;
  }

  const builtRows: AbilityMatrixRow[] = Array.from(rows.entries()).map(
    ([abilityKey, row]) => {
      const cells: Record<CasterRelation, Record<string, AbilityMatrixCell>> = {
        self: Object.fromEntries(row.cells.self),
        ally: Object.fromEntries(row.cells.ally),
        enemy: Object.fromEntries(row.cells.enemy),
      };
      const totals: Record<CasterRelation, AbilityMatrixCell> = {
        self: totalCell(row.cells.self),
        ally: totalCell(row.cells.ally),
        enemy: totalCell(row.cells.enemy),
      };
      return { abilityKey, disableKind: row.disableKind, cells, totals };
    },
  );

  // Deterministic order: summed seconds across all three relations,
  // descending, tie-broken by `abilityKey` ascending.
  builtRows.sort((a, b) => {
    const bySeconds = orderingSeconds(b.totals) - orderingSeconds(a.totals);
    if (bySeconds !== 0) return bySeconds;
    return a.abilityKey < b.abilityKey
      ? -1
      : a.abilityKey > b.abilityKey
        ? 1
        : 0;
  });

  return {
    rows: builtRows,
    heroIds: [...heroIds],
    population,
    unnamedCount,
    illusionCount,
    noSourceCount,
  };
}
