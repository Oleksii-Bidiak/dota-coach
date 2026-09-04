import type { DerivedDamageEvent } from "@dotacoach/core";

/**
 * The two mechanics SPEC-0066 rests on, extracted so they have ONE home:
 * Valve's `behavior` bitfield read as bits (§A), and an incoming-damage BURST
 * read backwards from a moment (§B).
 *
 * Both are swept rather than asserted — §A tries every bit and every pair, §B
 * runs the whole analysis at three gap widths — so a second copy of either
 * would let the sweep and the headline drift apart while printing identically.
 * That is the same reason `packages/core/src/analysis/disableIntervals.ts`
 * exists.
 *
 * Pure — no I/O, no database, no snapshot loading. It lives in `apps/api`
 * rather than `packages/core` because nothing in the product reads it: SPEC-0066
 * §C is conditional on two gates that have not been measured yet, and until one
 * of them passes this is measurement code. If §C ever ships, this module MOVES
 * to `core` rather than being copied.
 */

// ---------------------------------------------------------------------------
// §A — the `behavior` bitmask
// ---------------------------------------------------------------------------

/**
 * **`behavior` exceeds 32 bits and JavaScript's bitwise operators do not.**
 * `item_blink` carries 274,878,432,272, whose highest set bit is 38; `&` and
 * `<<` coerce to int32, so `value & (1 << 38)` is not merely wrong, it cannot
 * see the bit at all. Every read of this field goes through BigInt.
 */
export const behaviorBitSet = (value: number, bit: number): boolean =>
  ((BigInt(value) >> BigInt(bit)) & 1n) === 1n;

/** Every bit position any of these values sets, ascending. */
export function behaviorBitsPresent(values: readonly number[]): number[] {
  const bits = new Set<number>();
  for (const value of values) {
    let remainder = BigInt(value);
    let position = 0;
    while (remainder > 0n) {
      if ((remainder & 1n) === 1n) bits.add(position);
      remainder >>= 1n;
      position += 1;
    }
  }
  return [...bits].sort((a, b) => a - b);
}

/** One candidate decode against the measured labels, as a 2×2 table. */
export interface AgreementTable {
  /** Predicted activatable AND measured activated. */
  truePositive: number;
  /** Predicted activatable, measured never. */
  falsePositive: number;
  /** Predicted passive, measured activated. */
  falseNegative: number;
  /** Predicted passive AND measured never. */
  trueNegative: number;
  rows: number;
  /**
   * The main diagonal over the rows — «the bit is set ⇒ somebody activates it»,
   * which is the direction SPEC-0066 §A writes down.
   */
  agreement: number;
  /**
   * The anti-diagonal: what the same bit would score if its meaning were
   * inverted. Printed, never a gate. The spec admits «a single bit, or a stated
   * disjunction of at most two bits» and says nothing about negation, so a
   * failing bit must not be rescued by reading it upside down after the numbers
   * exist — but hiding the figure would be the other half of the same sin.
   */
  invertedAgreement: number;
}

export interface LabelledKey {
  /** Whether the candidate decode predicts this key is activatable. */
  predicted: boolean;
  /** Whether the corpus ever saw an owner activate it. */
  activated: boolean;
}

export function agreementOf(rows: readonly LabelledKey[]): AgreementTable {
  let truePositive = 0;
  let falsePositive = 0;
  let falseNegative = 0;
  let trueNegative = 0;
  for (const row of rows) {
    if (row.predicted && row.activated) truePositive += 1;
    else if (row.predicted) falsePositive += 1;
    else if (row.activated) falseNegative += 1;
    else trueNegative += 1;
  }
  const total = rows.length;
  return {
    truePositive,
    falsePositive,
    falseNegative,
    trueNegative,
    rows: total,
    agreement: total === 0 ? 0 : (truePositive + trueNegative) / total,
    invertedAgreement:
      total === 0 ? 0 : (falsePositive + falseNegative) / total,
  };
}

// ---------------------------------------------------------------------------
// §B — the burst
// ---------------------------------------------------------------------------

/** SPEC-0066 §B.2 — one run of incoming damage, ending at a stated moment. */
export interface DamageBurst {
  /** Clock of the earliest entry in the chain. */
  startSeconds: number;
  /** The moment the burst is anchored to: the death, or the last entry. */
  endSeconds: number;
  /** `endSeconds − startSeconds`. This is what the reactability bar reads. */
  lengthSeconds: number;
  /** Sum of `value` over the entries in the chain — the stratifier. */
  totalValue: number;
  entryCount: number;
}

/**
 * Walk BACKWARDS from `anchorSeconds` through entries at or before it: the
 * burst begins at the earliest entry whose every consecutive gap is
 * ≤ `gapSeconds`, and never starts more than `capSeconds` before the anchor.
 *
 * `incoming` must be ascending by `timeSeconds` and must already be filtered to
 * the one hero — the caller indexes once per match, because scanning 28,000
 * damage entries per death is what a corpus loop cannot afford.
 *
 * Returns `undefined` when no entry falls in the capped window at all: «no
 * incoming damage on record» is not a burst of length zero, and the two must
 * not print the same.
 */
export function burstEndingAt(
  incoming: readonly DerivedDamageEvent[],
  anchorSeconds: number,
  gapSeconds: number,
  capSeconds: number,
): DamageBurst | undefined {
  // Binary search for the anchor. A backward linear scan is the obvious
  // spelling and it is quadratic per hero: the control arm anchors one burst
  // on EVERY cluster in the match, so the scan re-walks the whole stream once
  // per cluster. Measured as a probe that does not finish.
  let low = 0;
  let high = incoming.length - 1;
  let last = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if ((incoming[mid]?.timeSeconds ?? Infinity) <= anchorSeconds) {
      last = mid;
      low = mid + 1;
    } else high = mid - 1;
  }
  if (last === -1) return undefined;
  const floor = anchorSeconds - capSeconds;
  if ((incoming[last]?.timeSeconds ?? -Infinity) < floor) return undefined;

  let first = last;
  while (first > 0) {
    const previous = incoming[first - 1];
    const current = incoming[first];
    if (previous === undefined || current === undefined) break;
    if (previous.timeSeconds < floor) break;
    if (current.timeSeconds - previous.timeSeconds > gapSeconds) break;
    first -= 1;
  }

  let totalValue = 0;
  for (let index = first; index <= last; index += 1) {
    totalValue += incoming[index]?.value ?? 0;
  }
  const startSeconds = incoming[first]?.timeSeconds ?? anchorSeconds;
  return {
    startSeconds,
    endSeconds: anchorSeconds,
    lengthSeconds: anchorSeconds - startSeconds,
    totalValue,
    entryCount: last - first + 1,
  };
}

/**
 * SPEC-0066 §B.3's control population: maximal incoming-damage clusters on the
 * same hero, under the same gap rule, that did NOT end in a death.
 *
 * A cluster is discarded when any of the hero's deaths falls between its first
 * entry and `gapSeconds` after its last — that trailing allowance is what keeps
 * the burst that actually killed them out of their own control, since a killing
 * blow can land a moment after the last logged entry.
 *
 * The anchor of a survived cluster is its LAST ENTRY, where a killing burst's
 * anchor is the death. The spec defines the two that way, and it is an
 * asymmetry rather than an oversight: a survived cluster has no later moment to
 * point at. It makes survived windows shorter by construction, which the report
 * states beside the reactability filter rather than correcting silently.
 */
export function survivedBursts(
  incoming: readonly DerivedDamageEvent[],
  deathSeconds: readonly number[],
  gapSeconds: number,
  capSeconds: number,
): DamageBurst[] {
  const bursts: DamageBurst[] = [];
  let clusterStart = 0;
  for (let index = 1; index <= incoming.length; index += 1) {
    const previous = incoming[index - 1];
    const current = incoming[index];
    const broken =
      current === undefined ||
      previous === undefined ||
      current.timeSeconds - previous.timeSeconds > gapSeconds;
    if (!broken) continue;

    const firstAt = incoming[clusterStart]?.timeSeconds;
    const lastAt = previous?.timeSeconds;
    clusterStart = index;
    if (firstAt === undefined || lastAt === undefined) continue;
    const killed = deathSeconds.some(
      (at) => at >= firstAt && at <= lastAt + gapSeconds,
    );
    if (killed) continue;
    const burst = burstEndingAt(incoming, lastAt, gapSeconds, capSeconds);
    if (burst !== undefined) bursts.push(burst);
  }
  return bursts;
}

// ---------------------------------------------------------------------------
// Stratification and quantiles
// ---------------------------------------------------------------------------

/** `share` is 0–100, matching `itemMatchupProbe.ts` — the sibling whose p90
 * figures SPEC-0066 §B.1 quotes as its ceiling. */
export function percentileOf(values: readonly number[], share: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((share / 100) * sorted.length) - 1),
  );
  return sorted[index] ?? 0;
}

/**
 * Nine cut points, taken over BOTH populations pooled (SPEC-0066 §B.3): a
 * killing burst is bigger than a survived one by construction, so deciles cut
 * on either population alone would compare different things in the same row.
 */
export function pooledDecileEdges(values: readonly number[]): number[] {
  if (values.length === 0) return [];
  // Sorted ONCE. `percentileOf` copies and sorts on every call, and this is
  // called on every stratified table in the report.
  const sorted = [...values].sort((a, b) => a - b);
  return [10, 20, 30, 40, 50, 60, 70, 80, 90].map((share) => {
    const index = Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil((share / 100) * sorted.length) - 1),
    );
    return sorted[index] ?? 0;
  });
}

/** 0–9. Edges are inclusive upper bounds, so a value sitting exactly on a cut
 * lands in the lower decile — one rule, stated, because the alternative moves
 * counts between rows depending on which side of the file you read. */
export function decileOf(value: number, edges: readonly number[]): number {
  for (let index = 0; index < edges.length; index += 1) {
    if (value <= (edges[index] ?? Infinity)) return index;
  }
  return edges.length;
}

/**
 * The sample-weighted lift of `treatment` over `control` across strata, plus
 * the pooled figure the spec insists is printed beside it.
 *
 * Weight is the stratum's TOTAL population over both arms: a decile where the
 * control is empty contributes nothing rather than an infinite lift, and the
 * count of such deciles is returned so a headline computed on half the data
 * cannot look like one computed on all of it.
 */
export interface Stratum {
  treatmentHits: number;
  treatmentTotal: number;
  controlHits: number;
  controlTotal: number;
}

export interface LiftResult {
  /** Percentage points, treatment share minus control share. */
  stratifiedLift: number;
  unstratifiedLift: number;
  treatmentShare: number;
  controlShare: number;
  usableStrata: number;
  skippedStrata: number;
}

export function liftOf(strata: readonly Stratum[]): LiftResult {
  let weighted = 0;
  let weight = 0;
  let usableStrata = 0;
  let skippedStrata = 0;
  let treatmentHits = 0;
  let treatmentTotal = 0;
  let controlHits = 0;
  let controlTotal = 0;

  for (const stratum of strata) {
    treatmentHits += stratum.treatmentHits;
    treatmentTotal += stratum.treatmentTotal;
    controlHits += stratum.controlHits;
    controlTotal += stratum.controlTotal;
    if (stratum.treatmentTotal === 0 || stratum.controlTotal === 0) {
      if (stratum.treatmentTotal + stratum.controlTotal > 0) skippedStrata += 1;
      continue;
    }
    const local =
      stratum.treatmentHits / stratum.treatmentTotal -
      stratum.controlHits / stratum.controlTotal;
    const localWeight = stratum.treatmentTotal + stratum.controlTotal;
    weighted += local * localWeight;
    weight += localWeight;
    usableStrata += 1;
  }

  const treatmentShare =
    treatmentTotal === 0 ? 0 : treatmentHits / treatmentTotal;
  const controlShare = controlTotal === 0 ? 0 : controlHits / controlTotal;
  return {
    stratifiedLift: weight === 0 ? 0 : (weighted / weight) * 100,
    unstratifiedLift: (treatmentShare - controlShare) * 100,
    treatmentShare,
    controlShare,
    usableStrata,
    skippedStrata,
  };
}
