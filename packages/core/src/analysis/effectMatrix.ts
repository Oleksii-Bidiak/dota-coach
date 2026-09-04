import type { DerivedModifierEvent } from "../domain/replayDerived";
import {
  casterRelation,
  type AbilityMatrix,
  type AbilityMatrixCell,
  type AbilityMatrixRow,
  type CasterRelation,
} from "./abilityMatrix";
import { computeCoveragePair, type CoveragePair } from "./coveragePair";
import { disableKind } from "./disableIntervals";

/**
 * The ability × hero matrix (Phase 7.1, `07.1-CONTEXT.md` D-01…D-06) —
 * generalises `mitigationSummary.ts`'s add→remove pairing with the
 * `sourceHeroId`/`bearerIsIllusion`/`modifierAbility` fields that pairing
 * discards, and `controlDurations.ts`'s roster-scoped hero→hero discipline.
 *
 * **Nothing is silently dropped (D-06).** Every hero-bearer `add` is
 * classified into exactly one of: a cell (self/ally/enemy), the illusion
 * hole, the unnamed hole, or the no-source hole — {@link EffectMatrixTally}
 * is the ONE place that writes `population` and the three hole counters
 * (07.1-03, criterion 6's "one site per hole" requirement, so 07.1-04 can add
 * a window membership test in one line per site). `summariseEffectMatrix`
 * classifies; the tally only counts — which is what lets a test exercise the
 * tally directly, and a SECOND test assert the four ways are exhaustive.
 *
 * **`typedFlag` (07.1-03, D-05) is a FOURTH pair, over the same population,
 * that is orthogonal to the four-way classification above** — it does not
 * say which bucket an entry landed in, only whether {@link carriesTypedFlag}
 * could read an unambiguous direction off it. This is the measurement behind
 * the on-screen refusal to claim polarity (criterion 3): it counts DATA
 * AVAILABILITY, never a verdict on any one entry.
 *
 * **Re-check command (`.claude/rules/documentation.md`):** the four figures
 * cited below (criteria 3/5/6) were measured on match `8978267656` on
 * 2026-09-04; Postgres was unreachable when 07.1-03 tried to re-confirm them.
 * Re-measure with `pnpm --filter @dotacoach/api replay:streams -- --match
 * 8978267656`, then re-run `summariseEffectMatrix` over the returned
 * `modifiers` stream and read `population`/`unnamed.banked`/`illusion.banked`/
 * `noSource.banked`/`typedFlag.banked` directly off the result — do not
 * restate the numbers below as if they were re-checked today.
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

/** Which of the four exhaustive outcomes one hero-bearer `add` landed in. */
type EffectMatrixOutcome = "cell" | "unnamed" | "illusion" | "noSource";

/**
 * The population, three-hole and typed-flag counters, as `CoveragePair`s
 * (07.1-03, D-06/D-05). {@link EffectMatrixTally.record} is the ONE site
 * that increments `population`, a hole counter, and (orthogonally) the
 * typed-flag counter — never a scattered `+= 1` per branch — so 07.1-04's
 * window membership test is a single added condition inside `record`, not a
 * hunt across the module. A test exercises this helper directly, on its
 * own, with no `DerivedModifierEvent` involved at all — the "one site"
 * property is checked on the SHAPE of the code (one writer), never by
 * counting how many times a literal appears in this file's text.
 */
export interface EffectMatrixTally {
  /**
   * The single write site — every `add` this pass sees calls this exactly
   * once, with the outcome it was classified into and whether
   * {@link carriesTypedFlag} read an unambiguous flag off it. `hasTypedFlag`
   * defaults to `false` so every existing call site stays valid untouched.
   */
  record(outcome: EffectMatrixOutcome, hasTypedFlag?: boolean): void;
  /** Snapshots the running counts into `CoveragePair`s, sharing one `population` denominator. */
  toPairs(): {
    population: number;
    unnamed: CoveragePair;
    illusion: CoveragePair;
    noSource: CoveragePair;
    typedFlag: CoveragePair;
  };
}

export function createEffectMatrixTally(): EffectMatrixTally {
  let population = 0;
  let unnamed = 0;
  let illusion = 0;
  let noSource = 0;
  let typedFlag = 0;
  return {
    record(outcome, hasTypedFlag = false) {
      population += 1;
      if (outcome === "unnamed") unnamed += 1;
      else if (outcome === "illusion") illusion += 1;
      else if (outcome === "noSource") noSource += 1;
      if (hasTypedFlag) typedFlag += 1;
    },
    toPairs() {
      return {
        population,
        unnamed: computeCoveragePair({
          stream: "unnamedAbility",
          banked: unnamed,
          bankedAny: unnamed,
          population,
        }),
        illusion: computeCoveragePair({
          stream: "illusionBearer",
          banked: illusion,
          bankedAny: illusion,
          population,
        }),
        noSource: computeCoveragePair({
          stream: "noHeroSource",
          banked: noSource,
          bankedAny: noSource,
          population,
        }),
        typedFlag: computeCoveragePair({
          stream: "typedEffectFlag",
          banked: typedFlag,
          bankedAny: typedFlag,
          population,
        }),
      };
    },
  };
}

/**
 * D-05's polarity-refusal measurement (criterion 3, `docs/BACKLOG.md` ~line
 * 2725) — which typed boolean flags are UNAMBIGUOUS about their effect on
 * the bearer, independent of who cast them or why. A positive-length stun, a
 * root, a silence, and an explicit armor DEBUFF are always bad for whoever
 * bears them — there is no self-cast or team-relation context that flips
 * that. Deliberately excluded, and why:
 *
 * - `auraModifier` — splits self:188/ally:851/enemy:338 on the measured
 *   match (criterion 3) and says nothing about direction on its own.
 * - `motionControllerModifier` — 80 of 173 events are self-applied (Eul's,
 *   Force Staff on oneself, criterion 7); assuming it hostile would be wrong
 *   in roughly half those cases.
 * - Every other flag, and any name match: `item_assault`/`lich_frost_shield`
 *   are the SAME modifier name serving a defensive role on an ally and a
 *   hostile one on an enemy inside a single match (`07.1-CONTEXT.md` D-05).
 *
 * This counts DATA AVAILABILITY only. It never labels one entry as helping
 * or hurting — nothing in this module, or in `abilityMatrix.ts`, does.
 */
function carriesTypedFlag(event: DerivedModifierEvent): boolean {
  return (
    (event.stunDuration !== undefined && event.stunDuration > 0) ||
    event.rootModifier === true ||
    event.silenceModifier === true ||
    event.armorDebuffModifier === true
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
  const tally = createEffectMatrixTally();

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
      const hasTypedFlag = carriesTypedFlag(event);

      // Criterion 5 (D-06): an illusion is never folded into the real
      // hero's own cell — counted and stopped, not classified.
      if (event.bearerIsIllusion === true) {
        tally.record("illusion", hasTypedFlag);
        continue;
      }
      // D-06's «без назви здібності» hole: no name, no row.
      if (event.modifierAbility === undefined) {
        tally.record("unnamed", hasTypedFlag);
        continue;
      }
      // No hero source (or one this roster does not list) means no caster
      // relation can be read off the wire — counted, never guessed.
      if (event.sourceHeroId === undefined || !roster.has(event.sourceHeroId)) {
        tally.record("noSource", hasTypedFlag);
        continue;
      }
      tally.record("cell", hasTypedFlag);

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

  const pairs = tally.toPairs();
  return {
    rows: builtRows,
    heroIds: [...heroIds],
    population: pairs.population,
    unnamed: pairs.unnamed,
    illusion: pairs.illusion,
    noSource: pairs.noSource,
    typedFlag: pairs.typedFlag,
  };
}
