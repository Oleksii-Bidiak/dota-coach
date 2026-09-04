/**
 * The ability × hero matrix's SHARED shape (Phase 7.1, `07.1-CONTEXT.md`
 * D-01/D-04/D-05/D-06) — the types `effectMatrix.ts` builds and
 * `AbilityMatrixTable.tsx` renders, written once because the ROADMAP scope
 * ruling already commits three consumers: «Ефекти» here (07.1-01), «Шкода»
 * (07.1-07) and «Лікування» (07.1-08). That is a written ruling, not a
 * hunch, so it clears the rule-of-three bar in
 * `.claude/rules/code-quality.md` on its first use.
 *
 * **Rows are abilities, columns are heroes (D-01)** — the collapse
 * `summariseControlDurations`/`summariseMitigation` each perform (one
 * per-hero total, one count) is what this shape stops doing: a cell keeps
 * the ability, the caster AND the target instead of throwing two of them
 * away.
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

/** Who applied the effect, relative to who bears it — D-04's structural axis. */
export type CasterRelation = "self" | "ally" | "enemy";

/**
 * One (ability, hero, relation) cell. `count` is how many `add` entries
 * landed here; `totalSeconds` is the summed length of every span that
 * closed (a `remove` with a paired `add`) — OPTIONAL and absent when no span
 * ever closed. Absence is never a zero (`1.5 D-15`'s convention, carried
 * forward): a cell with a count but no closed span must render `—` for its
 * duration, not `0`.
 */
export interface AbilityMatrixCell {
  count: number;
  totalSeconds?: number;
}

/**
 * One ability's row across all ten heroes, split into the three relation
 * blocks. `cells` is keyed `Record<CasterRelation, Record<string,
 * AbilityMatrixCell>>` and the inner key is `String(bearerHeroId)` —
 * DELIBERATELY a string, never a numeric object key: JSON has no numeric
 * object keys, so a numeric in-memory key would mean the in-memory shape and
 * the wire shape differ, and a test written against one would pass while the
 * browser reads the other.
 *
 * `totals` carries the SAME cell shape, summed across every hero in that
 * relation block — the number `AbilityMatrixTable`'s «усього» column reads
 * directly, never recomputed client-side (`.claude/rules/analysis-quality.md`:
 * the renderer computes nothing).
 */
export interface AbilityMatrixRow {
  /** The datafeed key exactly as it came off the wire — never a display name (D-03 lands the name/icon lookup in 07.1-02). */
  abilityKey: string;
  /** From {@link disableKind} (`disableIntervals.ts`), when this ability's `add` carries a disable flag — `stun` / `root` / `silence` / `motion`. Absent for an ordinary buff. */
  disableKind?: string;
  cells: Record<CasterRelation, Record<string, AbilityMatrixCell>>;
  totals: Record<CasterRelation, AbilityMatrixCell>;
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
