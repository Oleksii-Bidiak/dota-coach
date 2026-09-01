/**
 * The entity-layer batch value-shape classifier (01.7-09), pre-registered in
 * `docs/REPLAY-FIELD-BARS.md` § "The entity-layer batch bar" BEFORE this
 * module's first run against real data. Reused by `01.7-10`/`01.7-11` for
 * their own classes — this module knows nothing about `m_pGameRules` or any
 * other class name; it classifies a FAMILY's observed value PROFILE only.
 *
 * A shape statement is a statement about the DATA, never a MEANING — the
 * batch bar's own prohibition. This module never receives a family's NAME,
 * only its measured profile, so it cannot smuggle a name-derived guess in
 * even by accident.
 *
 * Five shapes, chosen by the data:
 * - `constant` — one distinct value across every sample.
 * - `enumerated` — a small, COMPLETE (non-truncated) closed value set.
 * - `counter` — monotone non-decreasing against the match clock on >=95% of
 *   adjacent sample pairs (requires a clocked/ordered sample series).
 * - `continuous` — a numeric range (requires numeric min/max).
 * - `clock-coupled` — correlated with the match clock beyond a stated
 *   threshold (requires a clocked/ordered sample series).
 *
 * **`counter`/`clock-coupled` are UNREACHABLE from the entities census
 * artifact as it exists today.** `docs/generated/replay-inventory-entities.json`
 * carries a per-build VALUE-COUNT HISTOGRAM (`valueSet`: value -> occurrence
 * count, merged across every sample in every replay) — no per-tick, per-match
 * timestamp axis survives that merge. Only a caller that supplies
 * `orderedSamples` (a genuinely timestamped series — exercised by this
 * module's own fixtures, never by the live artifact) can produce these two
 * shapes. A family that cannot be resolved to `constant`/`enumerated`/
 * `continuous` and carries no `orderedSamples` becomes `undecidable`, never a
 * guess.
 *
 * Pure module — no `node:` import, no filesystem, no clock, no
 * non-deterministic randomness (`shuffledEnumerationControl` takes an
 * explicit seed) — `.claude/rules/core-portability.md`.
 */

import type { EntityPropertyBuildObservation } from "./inventoryMerge";

/** One observed value and its occurrence count, on the census's own
 * string-keyed terms (mirrors `ObservedValueCount` in
 * `packages/core/src/domain/fieldShape.ts`, kept as a STRING because a
 * Source 2 handle or a `uint64` can exceed `Number.MAX_SAFE_INTEGER`). */
export interface FamilyValueCount {
  value: string;
  count: number;
}

/** A single timestamped numeric observation — the input `counter`/
 * `clock-coupled` need and the entities census does not carry. */
export interface ClockedSample {
  clockSeconds: number;
  value: number;
}

export interface FamilyShapeInput {
  /** Total observed sample count (`presentOn`/`ofSamples` in the census). */
  sampleCount: number;
  /** Distinct replays this family's profile was merged from. */
  replayCount: number;
  /** The COMPLETE observed value set, present only when the census did not
   * truncate it (i.e. `distinctAtLeast` below is absent). */
  valueCounts?: readonly FamilyValueCount[];
  /** Present exactly when the census's own value-set collection overflowed
   * its cap (`ENTITY_VALUE_SET_CAP`, 32, `apps/api/src/corpus/inventoryMerge.ts`)
   * — `valueCounts` is then omitted (a partial list is never trustworthy
   * enough to compute an exact median from). */
  distinctAtLeast?: number;
  /** The observed numeric range, present only when every observed value
   * parsed as numeric (survives the cap — the census keeps min/max even when
   * the full value set is truncated). */
  min?: number;
  max?: number;
  /** A genuinely timestamped, ordered series — see the module doc comment.
   * When present and long enough, `counter`/`clock-coupled` are attempted
   * before falling back to the histogram-based shapes. */
  orderedSamples?: readonly ClockedSample[];
}

export interface ShapeBar {
  /** Below this sample count, a family is `undecidable` regardless of shape
   * — D-07: writing `undecidable` names the count, it never falls through. */
  minSampleCount: number;
  /** Below this replay count, likewise `undecidable` — a shape claim resting
   * on a single replay is a claim about that replay, not the family. */
  minReplayCount: number;
  /** The `enumerated` ceiling — a COMPLETE value set at or under this size is
   * `enumerated`; above it (but still complete, under the census's own 32
   * cap) or truncated, it is `continuous` when numeric. Set to 12 for the
   * `m_pGameRules` run: this class's own observed cardinality distribution
   * has a clean gap there (31 families cluster at 2-12 distinct values; the
   * single complete set above that, `m_iFoWFrameNumber`, jumps straight to
   * 16) — a corpus-grounded threshold, not a round number picked in advance. */
  enumMaxDistinct: number;
  /** `counter`'s own bar — the fraction of adjacent clocked pairs that must
   * be non-decreasing. */
  counterMonotoneBar: number;
  /** `clock-coupled`'s own bar — the minimum absolute Pearson correlation
   * with the match clock. */
  clockCorrelationThreshold: number;
}

/** The bar this plan pre-registered in `docs/REPLAY-FIELD-BARS.md` § "The
 * entity-layer batch bar". Every number here is quoted verbatim in that
 * section — change one, change both. */
export const DEFAULT_SHAPE_BAR: ShapeBar = {
  minSampleCount: 100,
  minReplayCount: 5,
  enumMaxDistinct: 12,
  counterMonotoneBar: 0.95,
  clockCorrelationThreshold: 0.7,
};

export type FamilyShape =
  | { kind: "constant"; value: string; sampleCount: number }
  | {
      kind: "enumerated";
      values: readonly FamilyValueCount[];
      total: number;
    }
  | { kind: "counter"; monotoneRate: number; pairs: number }
  | {
      kind: "clock-coupled";
      correlation: number;
      threshold: number;
      pairs: number;
    }
  | {
      kind: "continuous";
      min: number;
      median: number | null;
      medianUnavailable?: string;
      max: number;
      sampleCount: number;
    }
  | {
      kind: "undecidable";
      reason: string;
      sampleCount: number;
      replayCount: number;
    };

function isNumericValue(value: string): boolean {
  return value.trim() !== "" && Number.isFinite(Number(value));
}

/** Weighted median over a COMPLETE (non-truncated) numeric value-count set.
 * Expands nothing into an array of individual samples (a family can carry
 * thousands of samples) — walks the sorted (value, count) pairs and finds
 * the pair straddling the middle rank instead. */
function weightedMedian(values: readonly FamilyValueCount[]): number | null {
  const numeric = values
    .map((v) => ({ value: Number(v.value), count: v.count }))
    .filter((v) => Number.isFinite(v.value))
    .sort((a, b) => a.value - b.value);
  const total = numeric.reduce((sum, v) => sum + v.count, 0);
  if (total === 0) return null;
  const middleRank = Math.floor((total - 1) / 2);
  let seen = 0;
  for (const entry of numeric) {
    seen += entry.count;
    if (seen > middleRank) return entry.value;
  }
  return numeric.at(-1)?.value ?? null;
}

function classifyFromHistogram(
  input: Pick<
    FamilyShapeInput,
    "valueCounts" | "distinctAtLeast" | "min" | "max"
  >,
  sampleCount: number,
  bar: ShapeBar,
): FamilyShape | undefined {
  if (input.valueCounts !== undefined && input.valueCounts.length > 0) {
    if (input.valueCounts.length === 1) {
      return {
        kind: "constant",
        value: input.valueCounts[0]!.value,
        sampleCount,
      };
    }
    if (input.valueCounts.length <= bar.enumMaxDistinct) {
      return {
        kind: "enumerated",
        values: input.valueCounts,
        total: sampleCount,
      };
    }
    // Complete (untruncated — distinctAtLeast is absent) but above the
    // enumerated ceiling: continuous when numeric, with an EXACT median
    // (the full set survived, so a real weighted median is computable).
    const allNumeric = input.valueCounts.every((v) => isNumericValue(v.value));
    if (allNumeric) {
      return {
        kind: "continuous",
        min:
          input.min ??
          Math.min(...input.valueCounts.map((v) => Number(v.value))),
        median: weightedMedian(input.valueCounts),
        max:
          input.max ??
          Math.max(...input.valueCounts.map((v) => Number(v.value))),
        sampleCount,
      };
    }
    return undefined;
  }

  if (input.distinctAtLeast !== undefined) {
    if (input.min !== undefined && input.max !== undefined) {
      return {
        kind: "continuous",
        min: input.min,
        median: null,
        medianUnavailable: `the census's own value-set cap truncated this family's histogram (distinctAtLeast=${input.distinctAtLeast}); an exact median is not computable from a partial set`,
        max: input.max,
        sampleCount,
      };
    }
    return undefined;
  }

  return undefined;
}

function pearsonCorrelation(
  xs: readonly number[],
  ys: readonly number[],
): number {
  const n = xs.length;
  if (n === 0) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i]! - meanX;
    const dy = ys[i]! - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX === 0 || varY === 0) return 0;
  return cov / Math.sqrt(varX * varY);
}

/** Aggregates a clocked series' own VALUES into a value-count histogram (for
 * the fall-through to constant/enumerated/continuous when the series is
 * neither a counter nor clock-coupled). */
function aggregateOrderedSamples(
  samples: readonly ClockedSample[],
): FamilyValueCount[] {
  const counts = new Map<string, number>();
  for (const sample of samples) {
    const key = String(sample.value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([value, count]) => ({ value, count }));
}

/**
 * Classifies one family's observed value profile into a `FamilyShape`. Pure:
 * the same input always produces the same output.
 *
 * Order of decision (fixed, never re-ordered per family): (1) the minimum
 * sample/replay bar — an insufficiently-sampled family is `undecidable`
 * before any shape is attempted, and never falls through to one; (2) a
 * clocked series, when supplied, is tested for `counter` then
 * `clock-coupled` before falling back to the histogram shapes on the SAME
 * series' own aggregated values; (3) the histogram shapes
 * (`constant`/`enumerated`/`continuous`) in that order; (4) `undecidable`
 * naming why nothing above resolved.
 */
export function classifyFamilyShape(
  input: FamilyShapeInput,
  bar: ShapeBar = DEFAULT_SHAPE_BAR,
): FamilyShape {
  if (
    input.sampleCount < bar.minSampleCount ||
    input.replayCount < bar.minReplayCount
  ) {
    return {
      kind: "undecidable",
      reason:
        `below the pre-registered minimum (${bar.minSampleCount} samples / ` +
        `${bar.minReplayCount} replays)`,
      sampleCount: input.sampleCount,
      replayCount: input.replayCount,
    };
  }

  if (input.orderedSamples !== undefined && input.orderedSamples.length >= 2) {
    const sorted = [...input.orderedSamples].sort(
      (a, b) => a.clockSeconds - b.clockSeconds,
    );
    const pairs = sorted.length - 1;
    let nonDecreasing = 0;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i]!.value >= sorted[i - 1]!.value) nonDecreasing++;
    }
    const monotoneRate = pairs === 0 ? 0 : nonDecreasing / pairs;
    if (monotoneRate >= bar.counterMonotoneBar) {
      return { kind: "counter", monotoneRate, pairs };
    }

    const correlation = pearsonCorrelation(
      sorted.map((s) => s.clockSeconds),
      sorted.map((s) => s.value),
    );
    if (Math.abs(correlation) >= bar.clockCorrelationThreshold) {
      return {
        kind: "clock-coupled",
        correlation,
        threshold: bar.clockCorrelationThreshold,
        pairs,
      };
    }

    const aggregated = aggregateOrderedSamples(sorted);
    const fromAggregate = classifyFromHistogram(
      { valueCounts: aggregated },
      input.sampleCount,
      bar,
    );
    if (fromAggregate !== undefined) return fromAggregate;

    return {
      kind: "undecidable",
      reason:
        "clocked samples are neither monotone against the clock nor " +
        "clock-correlated, and do not reduce to a constant/enumerated/" +
        "continuous value set",
      sampleCount: input.sampleCount,
      replayCount: input.replayCount,
    };
  }

  const fromHistogram = classifyFromHistogram(input, input.sampleCount, bar);
  if (fromHistogram !== undefined) return fromHistogram;

  return {
    kind: "undecidable",
    reason:
      "no classifiable value profile (no complete value set, no numeric " +
      "range, no clocked samples)",
    sampleCount: input.sampleCount,
    replayCount: input.replayCount,
  };
}

// ------------------------------------------------------- shuffled control

/** Deterministic PRNG (mulberry32) — the control must be REPRODUCIBLE across
 * runs, never genuinely random (`describeFieldShape`'s own determinism
 * discipline, `packages/core/src/domain/fieldShape.ts`). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EnumeratedFamilySample {
  family: string;
  valueCounts: readonly FamilyValueCount[];
  sampleCount: number;
}

export interface ShuffledEnumerationControlResult {
  tested: number;
  shuffledEnumeratedCount: number;
  rate: number;
  pass: boolean;
}

/**
 * The `enumerated` shape's own discriminating control, pre-registered in
 * `docs/REPLAY-FIELD-BARS.md` § "The entity-layer batch bar". A classifier
 * that decides `enumerated` purely on DISTINCT-VALUE COUNT cannot be
 * meaningfully re-tested by reshuffling already-deduplicated value SETS
 * between families — any subset of a size already known <= the ceiling
 * trivially reclassifies enumerated regardless of which values it holds, so
 * that shuffle can never fail. The control instead pools every SAMPLED
 * family's own individual (weighted) OBSERVATIONS — not its deduplicated
 * value set — across every OTHER sampled family, and draws a fresh sample of
 * the family's own size from that pool. If OTHER families' observations,
 * drawn to the same size, ALSO come out looking enumerated at a comparable
 * rate, the ceiling is describing the corpus's general value distribution
 * (heavy on small closed sets) rather than this specific family's own
 * behaviour, and the run must void its classifications.
 *
 * Deterministic: the same `families` + `seed` always produce the same
 * result (`.claude/rules/core-portability.md` — no non-deterministic
 * randomness).
 */
export function shuffledEnumerationControl(
  families: readonly EnumeratedFamilySample[],
  bar: ShapeBar = DEFAULT_SHAPE_BAR,
  seed = 42,
  drawCap = 500,
): ShuffledEnumerationControlResult {
  if (families.length < 2) {
    return { tested: 0, shuffledEnumeratedCount: 0, rate: 0, pass: true };
  }

  const rand = mulberry32(seed);

  let tested = 0;
  let shuffledEnumeratedCount = 0;

  for (const family of families) {
    // The pool is every OTHER sampled family's own weighted observations —
    // never this family's own, so the draw genuinely tests "does someone
    // else's data look like this too."
    const pool: string[] = [];
    for (const other of families) {
      if (other.family === family.family) continue;
      for (const entry of other.valueCounts) {
        for (let i = 0; i < entry.count; i++) pool.push(entry.value);
      }
    }
    if (pool.length === 0) continue;

    const drawSize = Math.min(family.sampleCount, drawCap, pool.length);
    const drawn = new Set<string>();
    for (let i = 0; i < drawSize; i++) {
      const index = Math.floor(rand() * pool.length);
      drawn.add(pool[index]!);
    }

    tested += 1;
    if (drawn.size <= bar.enumMaxDistinct) shuffledEnumeratedCount += 1;
  }

  const rate = tested === 0 ? 0 : shuffledEnumeratedCount / tested;
  // Pre-registered kill threshold: the real rate over a set SAMPLED because
  // it classified enumerated is 100% by construction, so any shuffled rate
  // at or above half that (>=50%) means the shuffle is reproducing the same
  // verdict on OTHER families' data — the classifier is not discriminating.
  const pass = rate < 0.5;
  return { tested, shuffledEnumeratedCount, rate, pass };
}

// ------------------------------------------------------- census -> profile

/** One family member's census entry, on `inventoryMerge.ts`'s own accumulated
 * shape (`EntityPropertyInventoryEntry`'s `observed` field) — `observed` is
 * `null` for a property that was named but never actually sampled. */
export interface FamilyMember {
  observed: { byBuild: readonly EntityPropertyBuildObservation[] } | null;
}

function parseValueSetEntry(entry: string): FamilyValueCount {
  const separator = entry.lastIndexOf("=");
  if (separator < 0) return { value: entry, count: 1 };
  const value = entry.slice(0, separator);
  const count = Number(entry.slice(separator + 1));
  return { value, count: Number.isFinite(count) ? count : 1 };
}

/**
 * Merges one or more family MEMBERS' own `byBuild` census rows into a single
 * `FamilyShapeInput`. For a family whose collapse is a no-op (D-02,
 * `m_pGameRules.*` — every member of this run's own family IS the family),
 * this reduces to reading that one member's own rows directly. The
 * multi-member path (summed `presentOn`, max `replays`, counts merged by
 * value across members) is exercised so `01.7-10`/`01.7-11` can reuse this
 * function unmodified against a class where the collapse is NOT a no-op.
 */
export function mergeFamilyProfile(
  members: readonly FamilyMember[],
): FamilyShapeInput {
  let sampleCount = 0;
  let replayCount = 0;
  let truncated = false;
  let maxDistinctAtLeast = 0;
  let min: number | undefined;
  let max: number | undefined;
  const counts = new Map<string, number>();

  for (const member of members) {
    for (const row of member.observed?.byBuild ?? []) {
      sampleCount += row.presentOn;
      replayCount = Math.max(replayCount, row.replays);
      if (row.min !== undefined) {
        min = min === undefined ? row.min : Math.min(min, row.min);
      }
      if (row.max !== undefined) {
        max = max === undefined ? row.max : Math.max(max, row.max);
      }
      if (row.distinctAtLeast !== undefined) {
        truncated = true;
        maxDistinctAtLeast = Math.max(maxDistinctAtLeast, row.distinctAtLeast);
      } else if (row.valueSet !== undefined) {
        for (const entry of row.valueSet) {
          const { value, count } = parseValueSetEntry(entry);
          counts.set(value, (counts.get(value) ?? 0) + count);
        }
      }
    }
  }

  return {
    sampleCount,
    replayCount,
    valueCounts: truncated
      ? undefined
      : [...counts.entries()].map(([value, count]) => ({ value, count })),
    // Floored at `counts.size` (WR-01, 01.7-REVIEW.md, corrected 2026-09-01):
    // a truncated member's own `distinctAtLeast` only reflects what THAT
    // member individually counted before hitting its cap — it says nothing
    // about distinct values this SAME merge pass already enumerated from
    // OTHER, non-truncated members via the `valueSet` branch above. Without
    // this floor, a 20-value non-truncated member merged with a truncated
    // member reporting `distinctAtLeast: 10` would understate the bound
    // below what was just counted in the very same pass — the sibling
    // accumulator this repo's own comments already treat as solving the
    // identical problem, `accumulatorToProfile` in
    // `apps/api/src/scripts/replayDescribe.ts`, has always applied this
    // floor.
    distinctAtLeast: truncated
      ? Math.max(maxDistinctAtLeast, counts.size)
      : undefined,
    min,
    max,
  };
}
