/**
 * SPEC-0090 §C — the MECHANICAL depth pass. «В глибину» never means «read the
 * name and decide what it probably holds» — it means «look at the census's
 * own observed value profile and report a SHAPE, not a MEANING». Every
 * verdict this module returns keeps the word Candidate in its name except
 * the three that are not claiming structure at all (`scalar`, `opaque`,
 * `unresolvedOnThisSignature`) — because the inventory this module reads
 * interprets nothing by construction (Plan 11's own prohibition) and a
 * mechanical derivation is a shape, never a decoded meaning.
 *
 * Pure: no Node, no DOM, no I/O, no dates, no randomness
 * (`.claude/rules/core-portability.md`). `describeFieldShape` is
 * deterministic — the same profile always produces the same verdict object —
 * so `pnpm replay:describe` can re-run it against an unchanged inventory and
 * expect byte-identical output.
 */

/** One observed value and how many times it was seen, on the census's own
 * string-keyed terms (`renderValueSet`, `apps/api/src/corpus/inventoryMerge.ts`).
 * Kept as a string rather than re-parsed to a JS `number`: a Source 2 handle
 * or `m_iHeroFacetKey`-shaped `uint64` can exceed `Number.MAX_SAFE_INTEGER`,
 * and the census itself already learned this lesson (SPEC-0066 needed BigInt
 * for `behavior`, which exceeded 32 bits). */
export interface ObservedValueCount {
  value: string;
  count: number;
}

/**
 * The input this module needs to decide a field's shape — the census's own
 * observed value profile for one name, never the name itself. SPEC-0090 §C
 * refusal branch 2 (`unresolvedOnThisSignature`) is what a completely empty
 * profile means: every field here is optional, and a profile with every
 * field absent is exactly "the layer file carries no value profile for this
 * name today."
 */
export interface FieldValueProfile {
  /**
   * The UNTRUNCATED set of distinct values the census observed, one entry
   * per distinct value. Absent when the layer file carries no discrete value
   * set for this name — either because nothing was ever observed, or because
   * `distinctAtLeast` below says the true set overflowed the census's own
   * cap and only a partial (or no) list survived.
   */
  valueCounts?: readonly ObservedValueCount[];
  /**
   * Present EXACTLY when the census's own value-set collection overflowed
   * its cap (`ENTITY_VALUE_SET_CAP` / `censusValueSetCap`, both 32,
   * `apps/api/src/corpus/inventoryMerge.ts` / `services/replay-parser/internal/parse/census.go`).
   * When this is present, `valueCounts` — if present at all — is a PARTIAL
   * list and must never be read as the complete observed set (SPEC-0090 §C
   * refusal branch 1).
   */
  distinctAtLeast?: number;
  /** The observed numeric range, present only when every observed value parsed as numeric. */
  min?: number;
  max?: number;
  /** Why no numeric range exists — carried through unchanged into a `scalar` verdict when present. */
  rangeUnavailable?: string;
  /**
   * True when the field's OWN NAME follows Source 2's `CHandle<T>` naming
   * convention (manta's `m_h*` property-name prefix) — a wire-STRUCTURE fact
   * the parser SDK itself enforces on every handle-typed property, never a
   * guess about what a specific handle points at. This is input #3 of
   * SPEC-0090 §A (our own parser code / the SDK it is built on), not a fifth
   * input: the convention is checked by the CALLER against the property's
   * name and handed in here as a plain boolean, so this module itself never
   * reads a name. Always absent for combat-log fields, which carry no such
   * convention.
   */
  looksLikeHandleByConvention?: boolean;
}

/** One bit's decomposition row — SPEC-0090 §C, the `behavior` (SPEC-0066) precedent. */
export interface BitDecomposition {
  /** The bit position, 0-based from the least significant bit. */
  bit: number;
  /** Sum of occurrence counts across every observed value that carries this bit set. */
  count: number;
}

export type FieldShapeVerdict =
  | { kind: "bitmaskCandidate"; bits: readonly BitDecomposition[] }
  | { kind: "enumCandidate"; values: readonly ObservedValueCount[] }
  | { kind: "referenceCandidate"; reason: string }
  | { kind: "scalar"; min?: number; max?: number }
  | {
      kind: "opaque";
      reason: "truncatedValueSet" | "cardinalityAboveCeiling";
      evidence: string;
    }
  | { kind: "unresolvedOnThisSignature" };

/**
 * SPEC-0090 §C — the enum ceiling, frozen as a NUMBER rather than chosen
 * from a run's own output. Reuses `ENTITY_VALUE_SET_CAP` / `censusValueSetCap`
 * (both 32, `inventoryMerge.ts` / `census.go`) — the SAME bound the census
 * itself already uses to decide "small enough to keep in full" — rather than
 * inventing a second cap that could quietly drift from the first. Justified
 * against the two precedents this repo already has: `damageCategory`
 * (SPEC-0056) is the known NEGATIVE case at 382 distinct values, nowhere
 * near 32; `behavior` (SPEC-0066) is the known POSITIVE case and is a
 * bitmask rather than an enum, so it does not bound this ceiling from the
 * other side.
 */
export const FIELD_SHAPE_ENUM_CEILING = 32;

function isNonNegativeInteger(text: string): boolean {
  return /^\d+$/.test(text);
}

function bitsOf(value: bigint): number[] {
  const bits: number[] = [];
  let remaining = value;
  let bit = 0;
  while (remaining > 0n) {
    if (remaining & 1n) bits.push(bit);
    remaining >>= 1n;
    bit++;
  }
  return bits;
}

/**
 * SPEC-0090 §C's bitmask predicate: every observed value is a non-negative
 * integer (trivially expressible as a union of powers of two — that is what
 * binary means), at least two distinct values were observed, AND at least
 * one observed value is a genuine COMBINATION — non-zero and not itself a
 * single power of two. That last clause is the actual discriminator: without
 * it, ANY set of ≥2 distinct non-negative integers would trivially "pass",
 * which would make the verdict meaningless. Requiring at least one combined
 * value means the corpus has ACTUALLY witnessed bits co-occurring, which is
 * what `behavior` (SPEC-0066) looked like before its bits were ever named.
 */
/**
 * The density guard, found NECESSARY on the first live run against the real
 * inventory (a plan-instrument fix, recorded in this plan's SUMMARY): the
 * combination check alone is far too weak, because ANY small integer RANGE
 * (a level counter, a rank-tier encoding) contains non-power-of-two values
 * almost by construction — `m_iCurrentLevel` fired at **93%** density
 * (25 distinct values across a 1-27 span) and `m_iRankTier` at **24%**
 * (8 distinct values across a 0-32 span) on the first run, neither a real
 * flag combination. A genuine flag field's observed values are a SPARSE
 * subset of their own numeric span — independent flags rarely saturate
 * every integer in between — so a value set denser than this ceiling is
 * read as a counter/scalar wearing bitmask clothes, and falls through to
 * `enumCandidate` (or `opaque` above the cardinality ceiling) instead. Set
 * below the measured rank-tier false positive (24%) with a safety margin.
 */
const BITMASK_DENSITY_CEILING = 0.2;

function detectBitmask(
  valueCounts: readonly ObservedValueCount[],
): readonly BitDecomposition[] | undefined {
  if (valueCounts.length < 2) return undefined;
  const parsed: { big: bigint; count: number }[] = [];
  for (const { value, count } of valueCounts) {
    if (!isNonNegativeInteger(value)) return undefined;
    parsed.push({ big: BigInt(value), count });
  }
  const hasCombination = parsed.some(
    ({ big }) => big !== 0n && (big & (big - 1n)) !== 0n,
  );
  if (!hasCombination) return undefined;

  const values = parsed.map((p) => p.big);
  const min = values.reduce((a, b) => (a < b ? a : b));
  const max = values.reduce((a, b) => (a > b ? a : b));
  const span = max - min + 1n;
  // BigInt division truncates; compare as a cross-multiplication to avoid
  // precision loss for a span too large for Number.
  const density =
    parsed.length > 0 && span > 0n
      ? (BigInt(parsed.length) * 1000n) / span
      : 0n;
  if (density > BigInt(Math.round(BITMASK_DENSITY_CEILING * 1000))) {
    return undefined;
  }

  const perBit = new Map<number, number>();
  for (const { big, count } of parsed) {
    for (const bit of bitsOf(big)) {
      perBit.set(bit, (perBit.get(bit) ?? 0) + count);
    }
  }
  return [...perBit.entries()]
    .sort(([a], [b]) => a - b)
    .map(([bit, count]) => ({ bit, count }));
}

/**
 * SPEC-0090 §C, in full. Refusal branches are checked FIRST and in a fixed
 * order — a truncated profile can never be read as an enum or a bitmask
 * however plausible the visible partial set looks, and a recognised handle
 * name is always a reference, never accidentally called an enum because a
 * small sample happened to show few distinct values.
 */
export function describeFieldShape(
  profile: FieldValueProfile,
): FieldShapeVerdict {
  if (profile.distinctAtLeast !== undefined) {
    return {
      kind: "opaque",
      reason: "truncatedValueSet",
      evidence: `census reported at least ${profile.distinctAtLeast} distinct values (overflowed the census cap); a truncated set may never be read as a complete enum or bitmask`,
    };
  }

  if (profile.looksLikeHandleByConvention === true) {
    return {
      kind: "referenceCandidate",
      reason:
        "property name follows Source 2's CHandle<T> naming convention (m_h prefix) — names the shape (a handle), never what it points at",
    };
  }

  if (profile.valueCounts !== undefined && profile.valueCounts.length > 0) {
    const bits = detectBitmask(profile.valueCounts);
    if (bits !== undefined) {
      return { kind: "bitmaskCandidate", bits };
    }
    if (profile.valueCounts.length <= FIELD_SHAPE_ENUM_CEILING) {
      return { kind: "enumCandidate", values: profile.valueCounts };
    }
    return {
      kind: "opaque",
      reason: "cardinalityAboveCeiling",
      evidence: `${profile.valueCounts.length} distinct values observed, above the ${FIELD_SHAPE_ENUM_CEILING}-value ceiling (SPEC-0090 §C) — the damageCategory-shaped case (382 values, SPEC-0056)`,
    };
  }

  if (
    profile.min !== undefined ||
    profile.max !== undefined ||
    profile.rangeUnavailable !== undefined
  ) {
    return { kind: "scalar", min: profile.min, max: profile.max };
  }

  return { kind: "unresolvedOnThisSignature" };
}
