import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import type { MechanicSnapshot } from "@dotacoach/core";

/**
 * Find a file in the committed `data/` directory by walking UP from this
 * module. Same technique as `activatableItems.ts` (this directory) — a
 * fixed `../../../../` is correct in source but not in the bundle
 * (`apps/api/dist`), measured 2026-08-20.
 */
function resolveDataFile(name: string): string {
  let directory = import.meta.dirname;
  for (;;) {
    const candidate = resolve(directory, "data", name);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(directory);
    if (parent === directory) {
      throw new Error(
        `data/${name} not found in any directory above ${import.meta.dirname}`,
      );
    }
    directory = parent;
  }
}

function currentSnapshotPatch(): string {
  const snapshot = JSON.parse(
    readFileSync(resolveDataFile("mechanics-snapshot.json"), "utf8"),
  ) as MechanicSnapshot;
  return snapshot.patch;
}

/**
 * SPEC-0093 Claim D. `damageType` is a GAME CONSTANT, not a corpus
 * statistic — founder ruling 2026-08-29: «не можна змапити його і записати
 * його в патч, щоб більше не виникало питань?» A value is named ONCE,
 * against a mechanically UNAMBIGUOUS case (an ability/item whose own game
 * rules permit no other damage type, or a mechanic-level test like BKB's
 * immunity clause) — never re-measured as an agreement percentage over a
 * heterogeneous corpus, which is what SPEC-0092's Claim B legs tried and
 * correctly refused to name anything from.
 *
 * Every observed value is present here, named or not — an absent value
 * would read as oversight (CLAUDE.md D-06: a name is declared, observed, or
 * neither, and this table's job is the same discipline for an enum with no
 * declared name on the wire at all).
 */
export interface DamageTypeEntry {
  readonly value: number;
  /** `null` = deliberately unnamed — see `authority` for why. */
  readonly name: "physical" | "magical" | "pure/reflected" | null;
  /**
   * For a named entry: the MECHANICAL authority (never a percentage).
   * For an unnamed entry: the reason it stays a number.
   */
  readonly authority: string;
  /** The patch this entry's verdict was checked on. Never hardcoded blind — see `DAMAGE_TYPE_LIVE_PATCH`. */
  readonly patch: string;
  /** Where the verdict was measured. */
  readonly source: string;
}

/**
 * One tier of a Valve-named tiered item/ability FAMILY (Dagon, Aghanim's
 * Scepter, Refresher, ...) — `tier` 1 is the bare base name, `tier` N is
 * the `_N` suffix, matching Valve's own naming convention.
 */
export interface TieredWitness {
  readonly name: string;
  readonly tier: number;
}

/**
 * SPEC-0093 01.4-11 Task 1 — the fix for the defect class this plan exists
 * to correct. 01.4-10's own D2 leg queried `inflictor = 'item_dagon'`
 * LITERALLY, because the plan text that named the witness used the bare
 * name — and missed `item_dagon_2` .. `item_dagon_5` entirely (16 of the
 * true 86 events, 18.6%), landing D2 UNDECIDABLE on a floor it had
 * actually cleared four times over. **Derived from the live snapshot,
 * never hand-listed**, so the NEXT tiered item (any Valve name matching
 * `base` or `base_N`) is caught by construction rather than by remembering
 * to update a witness list — the regression this function's own test
 * exists to prove.
 */
export function tieredItemWitnesses(
  snapshot: MechanicSnapshot,
  baseName: string,
): readonly TieredWitness[] {
  const escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(?:_([0-9]+))?$`);
  const seen = new Set<string>();
  const witnesses: TieredWitness[] = [];
  for (const item of Object.values(snapshot.items)) {
    if (seen.has(item.name)) continue;
    const match = pattern.exec(item.name);
    if (match === null) continue;
    seen.add(item.name);
    const tier = match[1] === undefined ? 1 : Number(match[1]);
    witnesses.push({ name: item.name, tier });
  }
  return witnesses.sort((a, b) => a.tier - b.tier);
}

/**
 * The datafeed's own listed value for ONE tier of a tiered item, read from
 * a `specialValues` array at that tier's own index (tier 1 = index 0).
 * Every Dagon tier's own JSON entry carries the IDENTICAL five-element
 * `damage` array (`[400,500,600,700,800]`) — a tooltip artifact showing the
 * whole upgrade path on every tier's own card, confirmed by inspecting all
 * five entries directly (2026-08-29) — so the item ACTUALLY dealing damage
 * at tier N is read at index `N-1`, per the item's own upgrade mechanic,
 * not by re-reading the whole array as if it varied per tier.
 */
export function listedValueForTier(
  snapshot: MechanicSnapshot,
  witness: TieredWitness,
  specialValueKey: string,
): number | undefined {
  const item = Object.values(snapshot.items).find(
    (i) => i.name === witness.name,
  );
  return item?.specialValues[specialValueKey]?.[witness.tier - 1];
}

export const DAMAGE_TYPE_TABLE: readonly DamageTypeEntry[] = [
  {
    value: 0,
    name: "pure/reflected",
    authority:
      "Vanishes inside a BKB window (inside 567 vs an outside-scaled 5% bar of 823.5, 3.44% ≤ 5%, n=16,470 outside) — matching item_black_king_bar's own datafeed clause 'immunity to reflected and pure damage', a clause values 1 (physical, unaffected) and 2 (magical, 60% resisted, not immune) do not carry.",
    patch: "7.41e",
    source:
      "SPEC-0092 §B3c vanish leg (01.4-09) — carried over as-is, not re-derived, per SPEC-0093 Claim D reconciliation",
  },
  {
    value: 1,
    name: "physical",
    authority:
      "D1: no named Dota mechanic makes a plain attack (no inflictor credited) deal magical or pure damage. Over the no-inflictor population (n=694,045), dtype 1 is the plurality at 97.55% outright (clears the 95% primary bar without needing the reconciliation reading); excluding events already named type 0 (2.22% of the population — the Blade-Mail-reflect confound SPEC-0093 hypothesized), the plurality rises to 99.77% (n=678,616), corroborating the hypothesis rather than merely asserting it.",
    patch: "7.41e",
    source:
      "SPEC-0093 §Claim D, D1 (01.4-10) / `pnpm probe:damage-semantics -- --type-table`",
  },
  {
    value: 2,
    name: "magical",
    authority:
      "D2 (item_dagon ⇒ magical), CORRECTED 01.4-11: 01.4-10's own probe queried inflictor = 'item_dagon' LITERALLY and undercounted — the witness is Dagon's whole five-tier family (item_dagon, item_dagon_2 .. item_dagon_5), all five sharing the SAME unconditional datafeed clause ('Emits a powerful burst of magical damage upon a targeted enemy unit', no qualifier). Widened to the full family: n=86 across all five tiers (16/14/8/12/36 per tier), 86/86 (100%) carry damageType 2, distinct_types = 1 in EVERY tier — clears the 99% bar outright, the 20-event floor was never the true obstacle. Escalation route (a demo-lobby cast) is no longer needed.",
    patch: "7.41e",
    source:
      "SPEC-0093 §Claim D, D2 (01.4-10, UNDECIDABLE) CORRECTED by 01.4-11 Task 1 (PASS) / `pnpm probe:damage-semantics -- --type-table`",
  },
  {
    value: 4,
    name: null,
    authority:
      "DISQUALIFIED via D3 (pudge_meat_hook ⇒ pure): over the full 43-match corpus, pudge_meat_hook's own events split 632 dtype-4 / 101 dtype-0 (86.22% plurality) — under the 99% bar, and consistent with SPEC-0092's own pilot finding (28/31 on one match, 90.3%). The candidate's own authority (a public, long-documented pure-damage mechanic) is not itself in dispute, but this witness's data does not support naming either value from it. B3c's own vanish leg (SPEC-0092) also missed its 5% bar by a hair (5.65% vs 5%, n=5,308 outside). No unambiguous case has settled this value; it stays a number.",
    patch: "7.41e",
    source:
      "SPEC-0092 §Results (B3c near-miss) + SPEC-0093 §Claim D, D3 (01.4-10) / `pnpm probe:damage-semantics -- --type-table`",
  },
];

/** The name for a `damageType` value, or `undefined` if the value is not in the table at all (never seen). */
export function damageTypeName(value: number): string | undefined {
  const entry = DAMAGE_TYPE_TABLE.find((e) => e.value === value);
  return entry?.name ?? undefined;
}

/**
 * Throws on the FIRST structural defect: a named entry with no authority (or
 * a placeholder-length one), or ANY entry with no patch stamp. Called by
 * `damageTypeTable.test.ts` against both the shipped table (must pass) and
 * deliberately mutated copies (must throw) — the acceptance criterion is
 * "tests fail on an unstamped or unauthored entry", which requires the
 * validator itself to be provably capable of failing, not merely present.
 */
export function validateDamageTypeTable(
  table: readonly DamageTypeEntry[] = DAMAGE_TYPE_TABLE,
): void {
  for (const entry of table) {
    if (entry.patch.trim().length === 0) {
      throw new Error(`damageType ${entry.value}: missing patch stamp`);
    }
    if (entry.authority.trim().length < 10) {
      throw new Error(
        `damageType ${entry.value}: authority is missing or reads like a placeholder`,
      );
    }
    if (entry.name !== null && entry.authority.trim().length < 20) {
      // A NAMED entry's authority must state a real mechanical reason, not a stub.
      throw new Error(
        `damageType ${entry.value}: named "${entry.name}" but its authority is too short to be a mechanical reason`,
      );
    }
  }
}

/**
 * The CURRENT snapshot's patch, read live — never hardcoded. Every entry
 * above was checked on `7.41e`; if this diverges, the table is due for
 * re-verification (a deliberate tripwire, not a defect in the table itself).
 */
export const DAMAGE_TYPE_LIVE_PATCH: string = currentSnapshotPatch();
