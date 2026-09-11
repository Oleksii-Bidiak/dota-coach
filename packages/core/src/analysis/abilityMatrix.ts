/**
 * The ability × hero matrix's SHARED shape (Phase 7.1, `07.1-CONTEXT.md`
 * D-01/D-04/D-05/D-06) — the types `effectMatrix.ts` builds and
 * `AbilityMatrixTable.tsx` renders, written once because the ROADMAP scope
 * ruling already commits three consumers: «Ефекти» here (07.1-01), «Шкода»
 * (07.1-07) and «Лікування» (07.1-08). That is a written ruling, not a
 * hunch, so it clears the rule-of-three bar in
 * `.claude/rules/code-quality.md` on its first use.
 *
 * **Rows are (ability, caster) pairs, columns are heroes (D-01, reshaped
 * 07.1-06.2 Task 1)** — the collapse `summariseControlDurations`/
 * `summariseMitigation` each perform (one per-hero total, one count) is what
 * this shape stops doing: a cell keeps the ability, the caster AND the
 * target instead of throwing two of them away. Originally one row per
 * ability; the founder's own reading of the shipped screen (2026-09-05,
 * criterion C-2) found the caster discarded one field short of the record —
 * `sourceHeroId` on {@link AbilityMatrixRow} is that field, moved onto the
 * row's own identity rather than left inside a cell.
 *
 * **D-04 — colour/grouping encodes the CASTER RELATION, never polarity.**
 * {@link casterRelation} reads only `bearerHeroId`/`sourceHeroId`/
 * `bearerTeam`/`sourceTeam` — fields the wire already carries — so the
 * self/ally/enemy split is 100% structural. No polarity (negative/positive)
 * field exists anywhere in this module, on purpose (D-05): only 15.8% of
 * hero-bearer adds carry a direction-pure typed flag, and `item_assault`/
 * `lich_frost_shield` are the same modifier serving opposite roles on allies
 * versus enemies inside one match — team relation is a strong heuristic and
 * demonstrably not a referee for polarity. `packages/core/src/analysis/
 * polarityFence.test.ts` (07.1-03) proves this structurally, reading this
 * file's own source text.
 */

import type { CoveragePair } from "./coveragePair";
import type { CasterRelation, MatrixCell, MatrixRow } from "./matrixRow";

/**
 * `CasterRelation` and `MatrixCell` moved to `matrixRow.ts` in 07.1-07 Task 2
 * — «Шкода» renders the same form over the damage stream, and a cell field
 * named `totalSeconds` would have been a lie there. They are re-exported
 * here because this module was their home for the whole of 07.1-01…06.7 and
 * every reader of that history looks for them at this path; `index.ts`
 * exports `matrixRow.ts` as well, so both spellings resolve to one type.
 *
 * What did NOT move is {@link casterRelation}, the classifier — it stays the
 * one function allowed to decide what «ally» means, on any stream.
 *
 * On the modifier stream a cell's `magnitude` is the summed length of every
 * span that CLOSED (a `remove` with a paired `add`), absent when no span ever
 * closed — which is the case the shared type's «absence is never a zero»
 * rule exists for.
 */
export type { CasterRelation, MatrixCell };

/**
 * One (ability, caster) PAIR's row across all ten heroes, split into the
 * three relation blocks (07.1-06.2 Task 1, criterion C-2 — the founder's own
 * finding on 2026-09-05 that the shipped screen named who BORE an effect and
 * a relation class, and never who APPLIED it). `cells` is keyed
 * `Record<CasterRelation, Record<string, MatrixCell>>` and the inner
 * key is `String(bearerHeroId)` — DELIBERATELY a string, never a numeric
 * object key: JSON has no numeric object keys, so a numeric in-memory key
 * would mean the in-memory shape and the wire shape differ, and a test
 * written against one would pass while the browser reads the other.
 *
 * **The row's identity is the PAIR — the ability AND the hero who applied
 * it.** `sourceHeroId` is REQUIRED, never optional: a row is only ever
 * created for a `sourceHeroId` the roster names, because `AbilityMatrix.noSource`
 * already counts every `add` whose caster is absent or off-roster before a
 * row is ever built for it (see `effectMatrix.ts`). An optional field here
 * would describe a row-building state the finder cannot produce, and would
 * let a fixture omit the one fact C-2 is about while a test claiming to
 * cover the screen stayed green.
 *
 * **Two alternatives were rejected, and why.** A per-caster breakdown nested
 * INSIDE a cell (`MatrixCell` gaining a `bySource` map) would have
 * kept one row per ability, but it puts the caster one level down inside a
 * cell the reader must already have found — the opposite of what a reader
 * scanning for «хто це зробив» needs. A fourth key on `cells` (alongside
 * self/ally/enemy) would have conflated the CLASSIFICATION axis (D-04, which
 * relation this cell belongs to) with the IDENTITY axis (which hero cast the
 * whole row) — two different questions with two different cardinalities.
 * Putting `sourceHeroId` on the ROW keeps `MatrixCell` and `cells`
 * byte-identical, so `abilityRowBreakdown` and every cell lookup in the
 * renderer are untouched, and it puts the caster where a reader needs it —
 * on the line, beside the ability name.
 *
 * `totals` carries the SAME cell shape, summed across every hero in that
 * relation block — the number `AbilityMatrixTable`'s «усього» column reads
 * directly, never recomputed client-side (`.claude/rules/analysis-quality.md`:
 * the renderer computes nothing).
 */
export interface AbilityMatrixRow extends MatrixRow {
  /**
   * From {@link disableKind} (`disableIntervals.ts`), when this ability's
   * `add` carries a disable flag — `stun` / `root` / `silence` / `motion`.
   * Absent for an ordinary buff.
   *
   * **The one member this stream adds, and the reason `MatrixRow` is a base
   * rather than an alias** (07.1-07 Task 2). A damage row has no disable
   * kind and never will; giving the shared row a field one stream can never
   * populate would make every damage fixture describe a state its finder
   * cannot produce.
   */
  disableKind?: string;
}

/**
 * One match's whole matrix. `heroIds` is the roster in COLUMN order.
 *
 * **The three holes are {@link CoveragePair} values, not raw counts (07.1-03,
 * D-06, criterion 5/6).** Each carries its OWN numerator (`banked`) against
 * the SAME denominator — `population`, every hero-bearer `add` entry seen —
 * so a renderer never computes a ratio and never has to know which pair it
 * holds by position: `unnamed.stream`/`illusion.stream`/`noSource.stream`
 * name the hole. `population` also stays a top-level field the three pairs
 * share, so the identity a test checks — every add that reached a cell, plus
 * the three hole numerators, equals `population` exactly — reads directly
 * off the matrix without unpacking a pair first.
 */
export interface AbilityMatrix {
  rows: readonly AbilityMatrixRow[];
  /** The match roster, in column order. */
  heroIds: readonly number[];
  /** Every hero-bearer `add` entry seen — the denominator all three holes below share. */
  population: number;
  /** `add` entries with no `modifierAbility` — no row can be named (D-06's «без назви здібності» hole, criterion 6). */
  unnamed: CoveragePair;
  /** `add` entries borne by an illusion — never folded into the real hero's own cell (D-06's illusion hole, criterion 5). */
  illusion: CoveragePair;
  /** `add` entries with no `sourceHeroId`, or one outside the roster — no caster relation could be classified. */
  noSource: CoveragePair;
  /**
   * How many hero-bearer `add` entries carry an unambiguous typed flag
   * (07.1-03, D-05, criterion 3) — the measurement behind the on-screen
   * refusal to claim polarity. NOT a per-entry verdict: this counts DATA
   * AVAILABILITY, never whether a given entry helped or hurt the bearer. See
   * `effectMatrix.ts`'s own `carriesTypedFlag` for exactly which flags count
   * and why the rest do not.
   */
  typedFlag: CoveragePair;
}

/**
 * D-04's classifier. Equal hero ids give `self`; otherwise equal teams give
 * `ally` and unequal teams give `enemy`. Reads only fields the wire already
 * carries — no name matching, no invented list — which is what makes D-04
 * 100% structural.
 */
export function casterRelation(
  sourceHeroId: number,
  bearerHeroId: number,
  sourceTeam: number,
  bearerTeam: number,
): CasterRelation {
  if (sourceHeroId === bearerHeroId) return "self";
  return sourceTeam === bearerTeam ? "ally" : "enemy";
}

/** {@link abilityMatrixCellAt}'s result — the cell together with the block it was found in, so a caller never has to re-derive the relation from a lookup that already knows it. */
export interface AbilityMatrixCellLookup {
  readonly cell: MatrixCell;
  readonly relation: CasterRelation;
}

/**
 * Reads back which relation block a hero's cell already landed in, for ONE
 * row — it does **not** classify anything. {@link casterRelation} stays the
 * ONE classifier, applied once by `effectMatrix.ts` at build time, when a
 * cell is first written; this only looks up which of the three blocks a
 * cell is already sitting in, given the row and a hero id. There is no
 * second definition of «ally» here.
 *
 * That reuse is licensed by a measurement, not an assumption: on the live
 * `8978267656` payload, 2026-09-05, 409 distinct (row, bearer) pairs exist
 * across all three blocks, **0** of them present in more than one block, and
 * **0** disagreeing with the relation independently re-derived from the two
 * hero ids and their team flags. `self`/`ally`/`enemy` is therefore a
 * PARTITION of one dataset — a structural property of `casterRelation`
 * itself (it reads only `sourceHeroId`/`bearerHeroId`/`sourceTeam`/
 * `bearerTeam`, and a hero does not change team mid-match), not a
 * coincidence of this one match.
 *
 * That invariant is a property of the FINDER, not something this function
 * can enforce on a hand-built row, so the scan order below is deterministic
 * and documented: `self`, then `ally`, then `enemy`. A row that (only a
 * hand-built fixture could) place the same hero in two blocks still gets a
 * stable, repeatable answer — and a reader who finds one in the wild should
 * read this comment as "the finder broke its own invariant", not as a bug
 * in this lookup.
 */
export function abilityMatrixCellAt(
  row: AbilityMatrixRow,
  heroId: number,
): AbilityMatrixCellLookup | undefined {
  const bearerKey = String(heroId);
  const scanOrder: readonly CasterRelation[] = ["self", "ally", "enemy"];
  for (const relation of scanOrder) {
    const cell = row.cells[relation][bearerKey];
    if (cell !== undefined) return { cell, relation };
  }
  return undefined;
}

/**
 * The row's total across all three relation blocks, as a cell of the same
 * shape `row.totals[relation]` already uses — the number a merged table's
 * single «усього» column reads, exactly `totals.self + totals.ally +
 * totals.enemy` because the three blocks partition the row's cells (see
 * {@link abilityMatrixCellAt}'s own measurement).
 *
 * `count` sums unconditionally — it is never optional. `magnitude` is the
 * part to get right: optional in, optional out, **never coerced through
 * zero**. This is a DISPLAY total, not an ordering key — contrast
 * `effectMatrix.ts`'s own `orderingSeconds`, which deliberately treats an
 * absent block total as `0` for sort purposes. Copying that here would be
 * silently wrong: a row that never closed a single span would print
 * `0.0 с` where today (and after this function) it prints an em dash. A
 * block with a count and no closed span contributes to the count and not to
 * the seconds.
 */
export function abilityMatrixRowTotal(row: AbilityMatrixRow): MatrixCell {
  const blocks: readonly CasterRelation[] = ["self", "ally", "enemy"];
  let count = 0;
  let magnitude: number | undefined;
  for (const relation of blocks) {
    const block = row.totals[relation];
    count += block.count;
    if (block.magnitude !== undefined) {
      magnitude = (magnitude ?? 0) + block.magnitude;
    }
  }
  return { count, magnitude };
}
