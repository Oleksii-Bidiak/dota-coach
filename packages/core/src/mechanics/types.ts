/**
 * The vocabulary for SPEC-0020: what Valve's datafeed says about a mechanic, and
 * what a piece of authored content claims to rest on.
 *
 * Field names here follow the FEED, not our own vocabulary, and values stay
 * raw. That is deliberate: renaming `immunity` to something that reads better
 * would be inventing a meaning we have not confirmed, and this whole spec exists
 * because invented meanings rot silently (ADR-0015).
 */

/**
 * One ability or item, reduced to the fields content can depend on.
 *
 * `behavior` is the raw `DOTA_ABILITY_BEHAVIOR` bitfield and is deliberately
 * NOT decoded into flag names. The bit-to-name table is unconfirmed — the
 * arithmetic `135176 = 131072 + 4096 + 8` is certain, the names of those bits
 * are recalled rather than read (ADR-0015 follow-up). A wrong decode would put
 * an invented mechanic into user-facing content, so we compare the number and
 * let a human read the meaning.
 */
export interface MechanicFacts {
  readonly id: number;
  /** Internal name, e.g. `drow_ranger_frost_arrows`. */
  readonly name: string;
  /**
   * `name_loc` — what Dota shows a player, e.g. `Blade Dance`, `Blink Dagger`.
   *
   * The one field in this interface that exists to be READ ALOUD, and the
   * reason SPEC-0047 exists: it sat in the same JSON object as `desc_loc` for
   * months while a spec declared no verified display-name source existed.
   * Optional because the schema does not promise it; absent ⇒ the caller
   * renders the key, never an invented label.
   */
  readonly displayName?: string;
  /** `desc_loc` — the tooltip text. A legitimate thing to depend on. */
  readonly desc: string;
  readonly behavior: number;
  readonly immunity: number;
  readonly dispellable: number;
  /** `cooldowns` — per level, in seconds. BKB's is the SPEC-0049 input. */
  readonly cooldowns?: readonly number[];
  /** `mana_costs` — per level. */
  readonly manaCosts?: readonly number[];
  /**
   * `gold_costs` — the gold an ACTIVATION costs (Hand of Midas has none of
   * these; the census saw `[]` on most items). **This is not the shop price** —
   * that is `itemCost`, and confusing the two is the trap this comment exists
   * to close.
   */
  readonly goldCosts?: readonly number[];
  /** `health_costs` — the health an activation costs, per level. */
  readonly healthCosts?: readonly number[];
  /** `item_cost` — the SHOP price in gold. Items only; `0` on abilities. */
  readonly itemCost?: number;
  /** `item_initial_charges` — charges a fresh purchase carries. */
  readonly itemInitialCharges?: number;
  /** `special_values`: name → per-level values, e.g. `damage_per_health`. */
  readonly specialValues: Readonly<Record<string, readonly number[]>>;
}

/**
 * A committed picture of the mechanics we depend on, at one patch. Kept in the
 * repo so its history is git's and a diff costs nothing.
 */
export interface MechanicSnapshot {
  /** Patch name from `patchnoteslist`, e.g. `7.41d`. */
  readonly patch: string;
  /** Taken at, ISO date. Provenance for a human, never used for comparison. */
  readonly takenAt: string;
  readonly abilities: Readonly<Record<number, MechanicFacts>>;
  readonly items: Readonly<Record<number, MechanicFacts>>;
}

/** One observable a claim rests on. */
export interface MechanicRef {
  readonly kind: "ability" | "item";
  readonly id: number;
  /**
   * A top-level field (`desc`, `behavior`, `immunity`, `dispellable`) or the
   * name of a special value (`damage_per_health`).
   */
  readonly field: string;
}

/** Which tier of ADR-0015 a claim sits on. */
export type MechanicTier = "declared" | "derived" | "emergent";

/**
 * Why we believe a piece of content, in a form code can re-evaluate.
 *
 * The union is the point: a declared or derived claim MUST name at least one
 * observable, because a claim resting on nothing is not a claim. An emergent
 * claim has no observable by definition — engine behaviour is in no feed — so it
 * names a written lobby procedure instead, and MUST carry topics, because the
 * patch-note keyword watch is the only warning it will ever get.
 */
export type ContentProvenance =
  | {
      readonly tier: "declared" | "derived";
      readonly dependsOn: readonly [MechanicRef, ...MechanicRef[]];
      readonly topics?: readonly string[];
      readonly sourceNote: string;
    }
  | {
      readonly tier: "emergent";
      readonly verifiedBy: {
        /** Where the reproducible demo-lobby procedure is written down. */
        readonly protocol: string;
        readonly onPatch: string;
        readonly by: string;
        /**
         * Queue this claim for a fresh lobby run once this many patches have
         * shipped since `onPatch`, whether or not anything matched its topics.
         *
         * Required, because the keyword watch measurably does not cover this
         * tier: over the 16-patch window the general section used the word
         * "aggro" ZERO times, and there is no buildings section for a tower
         * change to appear in at all (SPEC-0020 §E). Age is the only signal
         * left, so it is not optional.
         */
        readonly recheckAfterPatches: number;
      };
      readonly topics: readonly [string, ...string[]];
      readonly sourceNote: string;
    };

const TOP_LEVEL_FIELDS = [
  "desc",
  "behavior",
  "immunity",
  "dispellable",
] as const;

/**
 * The comparable value of one field, or `undefined` when the field is absent.
 *
 * Everything is reduced to a string on purpose: comparison only ever asks "is
 * this the same as it was", and a string makes a per-level array and a scalar
 * answer that question the same way.
 */
export function readMechanicField(
  facts: MechanicFacts,
  field: string,
): string | undefined {
  switch (field) {
    case "desc":
      return facts.desc;
    case "behavior":
      return String(facts.behavior);
    case "immunity":
      return String(facts.immunity);
    case "dispellable":
      return String(facts.dispellable);
    default: {
      const values = facts.specialValues[field];
      return values === undefined ? undefined : values.join("/");
    }
  }
}

/** Every field name a ref may legally use against these facts. */
export function knownFields(facts: MechanicFacts): string[] {
  return [...TOP_LEVEL_FIELDS, ...Object.keys(facts.specialValues)];
}

/** Looks a ref up in a snapshot, across both id spaces. */
export function resolveRef(
  snapshot: MechanicSnapshot,
  ref: MechanicRef,
): MechanicFacts | undefined {
  const pool = ref.kind === "ability" ? snapshot.abilities : snapshot.items;
  return pool[ref.id];
}
