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
 * demonstrably not a referee for polarity.
 */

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
 * The four counters are raw numbers over the SAME population — every
 * hero-bearer `add` entry seen — so a future edit cannot drop an entry into
 * neither a cell nor a counter (D-06, criterion 5/6): `population` equals
 * the sum of every add that reached a cell plus `illusionCount` plus
 * `unnamedCount` plus `noSourceCount`.
 */
export interface AbilityMatrix {
  rows: readonly AbilityMatrixRow[];
  /** The match roster, in column order. */
  heroIds: readonly number[];
  /** Every hero-bearer `add` entry seen — the population the other three counters are checked against. */
  population: number;
  /** `add` entries with no `modifierAbility` — no row can be named (D-06's «без назви здібності» hole). */
  unnamedCount: number;
  /** `add` entries borne by an illusion — never folded into the real hero's own cell (D-06's illusion hole, criterion 5). */
  illusionCount: number;
  /** `add` entries with no `sourceHeroId`, or one outside the roster — no caster relation could be classified. */
  noSourceCount: number;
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
