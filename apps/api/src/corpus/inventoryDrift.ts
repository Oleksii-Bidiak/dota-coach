/**
 * inventoryDrift.ts — the drift comparison (Task 2, 01.3-13, D-08/D-09,
 * SPEC-0087).
 *
 * A PURE module, held to the SAME standard `inventoryMerge.ts` already is:
 * no `node:` import, no drizzle, no DOM, no clock, no file write. Plain data
 * in, plain data out — every export's TSDoc names D-08 (the signature is
 * NAMES plus a statistical shape, never a name alone), D-09 (firing HALTS
 * and demands a recorded, falsifiable acknowledgement — never a silent
 * warning) and SPEC-0087 (the pre-registered bar, ladder and controls this
 * module's threshold-crossing logic implements).
 *
 * ## What this module compares, and what it deliberately does NOT
 *
 * D-08's full statistical signature — fill rate as the `presentOn`/
 * `ofSamples` PAIR, a bounded value set, a numeric range — exists ONLY on
 * ENTITY properties (`CensusPropertySignature`, Plan 11). Combat-log fields
 * and message-callback fields carry a bare `setOn` count with no comparable
 * per-name `ofSamples` denominator in the ACCUMULATED shape
 * (`mergeCombatLogObservation`'s own comment: "a field's observation is a
 * property of the REPLAY, not of any one type" — the accumulator sums a
 * field's `setOn` across every combat-log TYPE it appears on, so a single
 * comparable ratio does not exist for it the way it does for one entity
 * property). This is a measured, documented scope decision, not an
 * oversight: the `combatLog` and `messages` layers get NAMES drift only
 * (appeared / disappeared / never-observed) — which is exactly what SPEC-
 * 0087's own Kill rule 1 says the check ships as a fallback when no
 * signature threshold clears its bar ("the drift check ships NAMES-only,
 * which still catches appeared, disappeared and renamed"). `entities` gets
 * NAMES **plus** the full D-08 SIGNATURE, restricted to the classes
 * `entityClassSignatureScope` (`inventoryMerge.ts`) already marks `"full"`
 * — a `namesOnly` class carries no per-property signature to compare
 * against, by the SAME size-bound reasoning that scope split was built for.
 *
 * ## No precomputed ratio, ever (D-08's own twice-burned lesson)
 *
 * Every number this module reports is a RAW COUNT PAIR — `presentOn`/
 * `ofSamples`, a raw list of added/removed values, a raw min/max — never a
 * stored percentage, share or rate. `censusPropertySignatureJSON`'s own Go
 * doc already states the reason: "no percentage is ever precomputed into
 * this type ... a human renderer calls" it. This module is that same rule
 * applied to a COMPARISON instead of a single observation: the pair decides
 * whether a threshold fires (computed transiently, never stored), and
 * nothing here ever names a field "percent", "Percent" or "share".
 */

import type {
  CensusClass,
  CensusDocument,
  CensusMessageCallback,
  CensusPropertySignature,
  CombatLogInventory,
  EntityClassInventoryEntry,
  EntityInventory,
  InventoryAcknowledgement,
  InventoryLayerName,
  MessageInventory,
} from "./inventoryMerge";
import { entityClassSignatureScope } from "./inventoryMerge";

// --- the layer this comparison runs over -----------------------------------
//
// Re-exported under this module's own name so a caller need import only
// ONE of the two modules for the concept — `InventoryLayerName` is defined
// in `inventoryMerge.ts` (the artifact's own vocabulary) and reused here
// rather than duplicated, the same "one derivation" discipline the static
// leg (declared.go) applies on the Go side.
export type InventoryDriftLayer = InventoryLayerName;

/**
 * Thrown when the input the comparison was asked to run over cannot honestly
 * support one — a missing layer section on the census, or a census whose
 * relevant section is EMPTY. SPEC-0087's Verification protocol item 6 (the
 * instrument control): "Any run that reports on the absent must first
 * reproduce the present ... If it does not, the run is VOID and reports
 * nothing about drift." An empty census against a populated artifact is
 * reported as THIS — a parse problem — never as every name in the artifact
 * having disappeared at once.
 */
export class DriftInputError extends Error {
  constructor(detail: string) {
    super(`cannot compare drift: ${detail}`);
    this.name = "DriftInputError";
  }
}

// --- NAMES (D-08's first half — every layer) --------------------------------

/**
 * NameDriftReport is D-08's NAMES half, for one layer's one namespace
 * (types, fields, classes, property names, callbacks, or game events —
 * `compareInventoryDrift` runs this once per namespace a layer carries).
 *
 * `appeared`: present in the incoming census, absent from the artifact's
 * OWN observed set (`observed !== null` in the rendered artifact) — this
 * INCLUDES the first-ever sighting of a name the artifact had only ever
 * carried as `observed: null` (declared-but-unseen), which is D-12's open
 * question resolving itself as a side effect of this comparison.
 *
 * `disappeared`: present in the artifact's observed set, absent from the
 * incoming census. Reported as a disappearance and NOTHING STRONGER — never
 * a removal, a deprecation or a Valve decision. One replay is one replay,
 * and `PICKUP_RUNE`'s absence from a single match is the open question
 * D-12 records, not a verdict.
 *
 * `neverObserved`: declared in the artifact with `observed: null` (never
 * seen on any replay merged so far) AND still absent from this census. Kept
 * SEPARATE from `disappeared` by design — the artifact's own `observed:
 * null` distinction: "a declared name that has never been observed anywhere
 * cannot disappear."
 */
export interface NameDriftReport {
  appeared: string[];
  disappeared: string[];
  neverObserved: string[];
}

/**
 * compareNames is the one NAMES comparison every layer/namespace runs
 * through — `artifactObserved` is every name the accumulated artifact has
 * EVER observed (its `observed !== null` rows); `artifactNeverObserved` is
 * every name the artifact carries with `observed: null`; `censusNames` is
 * what THIS one incoming census carries. Sorted, deduplicated output.
 */
export function compareNames(
  artifactObserved: readonly string[],
  artifactNeverObserved: readonly string[],
  censusNames: readonly string[],
): NameDriftReport {
  const observedSet = new Set(artifactObserved);
  const censusSet = new Set(censusNames);
  const appeared = [...censusSet].filter((n) => !observedSet.has(n)).sort();
  const disappeared = [...observedSet].filter((n) => !censusSet.has(n)).sort();
  const neverObserved = [...new Set(artifactNeverObserved)]
    .filter((n) => !censusSet.has(n))
    .sort();
  return { appeared, disappeared, neverObserved };
}

// --- SIGNATURE (D-08's second half — entity properties only) ---------------

export interface DriftThresholds {
  /** Fill-rate delta bar, in PERCENTAGE POINTS — SPEC-0087's ladder: {2, 5, 15}. */
  fillRateDeltaPp: number;
  /** Value-set novelty bar, a FRACTION 0..1 — SPEC-0087's ladder: {0.05, 0.15, 0.40}. */
  valueSetNoveltyFraction: number;
  /** Range-span multiple bar — SPEC-0087's ladder: {1.5, 3, 8}. */
  rangeSpanMultiple: number;
}

/**
 * MIN_SIGNATURE_FILL_RATE_DELTA_PP — the ONE signature component that
 * SHIPS (Task 4, 01.3-13). SPEC-0087's pre-registered ladder for this axis
 * is {2, 5, 15} (percentage points); the sweep (240 ordered same-build
 * pairs across the 16-replay corpus, 249,500 full-signature comparisons)
 * cleared BOTH the specificity ceiling (<=5%) and the sensitivity floor
 * (a 100pp drop-to-zero and a 50pp halve both fired; a 1pp sub-smallest
 * injection stayed silent) at EVERY candidate on the ladder:
 *
 *   2pp fires on 60/249,500 (0.024%), where 15pp fires on 0/249,500 (0.000%).
 *
 * 2pp SHIPS — the tightest candidate that still clears the ceiling, which
 * maximises sensitivity margin (`MIN_DARK_SECONDS`'s own register: state the
 * rate the shipped value produces AND the rate a rejected value produced).
 * Full ladder, every value's fire rate: SPEC-0087 `## Results`, "Plan 13".
 */
export const MIN_SIGNATURE_FILL_RATE_DELTA_PP = 2;

/**
 * Value-set novelty and range-span-multiple are DISABLED — SPEC-0087 kill
 * rule 1, Task 4, 01.3-13. EVERY candidate on BOTH pre-registered ladders
 * failed the 5% specificity ceiling, measured on the SAME 240-pair
 * same-build corpus:
 *
 *   value-set novelty fired on 23.5%-27.0% of comparisons (58,447-66,932 of
 *   248,204) across {0.05, 0.15, 0.40} — its BEST candidate (0.40) still 4.7x
 *   over the ceiling; range span multiple fired on 16.6%-20.9%
 *   (32,725-41,084 of 196,680) across {1.5, 3, 8} — its BEST candidate (8x)
 *   still 3.3x over the ceiling.
 *
 * The cause is structural, not a calibration miss: most full-signature
 * properties are HANDLE-typed (`m_hItems`, `m_hOwnerEntity`, `m_nEntityId`,
 * ...) or table-index-typed (`m_pEntity.m_nameStringTableIndex`) fields
 * whose concrete VALUES are inherently match-specific — two matches of the
 * IDENTICAL build produce near-disjoint value sets and wildly different
 * ranges by construction, which is exactly the false-positive-by-
 * construction the same-build placebo exists to catch. Per kill rule 1,
 * these two components do NOT ship: `compareValueSet`/`compareRange` still
 * compute and report the PAIR (evidence for a human), but the drift report
 * never GATES on them — `Number.POSITIVE_INFINITY` is the disabling
 * sentinel a finite fraction or span multiple can never reach. This is
 * category 3's "fallback trap" clause honoured on purpose: an unreachable
 * bar, not a silently generous default.
 */
export const DISABLED_SIGNATURE_THRESHOLD = Number.POSITIVE_INFINITY;

interface FillRatePair {
  presentOn: number;
  ofSamples: number;
}

export interface FillRateDrift {
  previous: FillRatePair;
  incoming: FillRatePair;
  exceedsThreshold: boolean;
}

export interface ValueSetDrift {
  refused: boolean;
  refusedReason?: string;
  /** Present in `incoming`'s value set, absent from `previous`'s. */
  addedValues: string[];
  /** Present in `previous`'s value set, absent from `incoming`'s. */
  removedValues: string[];
  exceedsThreshold: boolean;
}

export interface RangeDrift {
  refused: boolean;
  refusedReason?: string;
  previous?: { min: number; max: number };
  incoming?: { min: number; max: number };
  exceedsThreshold: boolean;
}

/**
 * One class×property row's full D-08 signature comparison — entities only.
 * `signatureMode` is checked FIRST: a mismatch VOIDS the row entirely (fill
 * rate / value set / range are all `null`) and the row is counted in
 * `modeMismatches` instead, never compared. Plan 11 made cross-mode
 * comparison void by construction; this is the honouring half.
 */
export interface SignatureRowDrift {
  className: string;
  property: string;
  fillRate: FillRateDrift | null;
  valueSet: ValueSetDrift | null;
  range: RangeDrift | null;
}

export interface ModeMismatch {
  className: string;
  property: string;
  previousMode: string;
  incomingMode: string;
}

/**
 * fillRateExceedsThreshold computes the delta TRANSIENTLY — never stored —
 * to decide the boolean. Refuses (returns false) when either denominator is
 * zero: an unsampled side cannot support a fill-rate comparison, and a
 * refusal to compare is not the same claim as "no drift".
 */
function fillRateExceedsThreshold(
  previous: FillRatePair,
  incoming: FillRatePair,
  thresholdPp: number,
): boolean {
  if (previous.ofSamples === 0 || incoming.ofSamples === 0) return false;
  const previousRate = previous.presentOn / previous.ofSamples;
  const incomingRate = incoming.presentOn / incoming.ofSamples;
  const deltaInPoints = Math.abs(incomingRate - previousRate) * 100;
  return deltaInPoints >= thresholdPp;
}

/**
 * compareValueSet — the symmetric difference over the bounded set, REFUSED
 * with a stated reason when EITHER side overflowed (`distinctAtLeast`
 * present instead of `valueSet`): "a set that overflowed is not a set."
 */
function compareValueSet(
  previous: Pick<CensusPropertySignature, "valueSet" | "distinctAtLeast">,
  incoming: Pick<CensusPropertySignature, "valueSet" | "distinctAtLeast">,
  noveltyThreshold: number,
): ValueSetDrift {
  if (
    previous.distinctAtLeast !== undefined ||
    incoming.distinctAtLeast !== undefined
  ) {
    return {
      refused: true,
      refusedReason:
        "one or both sides overflowed censusValueSetCap (distinctAtLeast) " +
        "— a set that overflowed is not a set",
      addedValues: [],
      removedValues: [],
      exceedsThreshold: false,
    };
  }
  const previousValues = new Set(
    (previous.valueSet ?? []).map((entry) => stripCount(entry)),
  );
  const incomingValues = new Set(
    (incoming.valueSet ?? []).map((entry) => stripCount(entry)),
  );
  const addedValues = [...incomingValues]
    .filter((v) => !previousValues.has(v))
    .sort();
  const removedValues = [...previousValues]
    .filter((v) => !incomingValues.has(v))
    .sort();
  const previousCount = previousValues.size;
  const noveltyCount = addedValues.length;
  const noveltyFraction =
    previousCount === 0
      ? noveltyCount > 0
        ? 1
        : 0
      : noveltyCount / previousCount;
  return {
    refused: false,
    addedValues,
    removedValues,
    exceedsThreshold: noveltyFraction >= noveltyThreshold,
  };
}

/** `"value=count"` -> `"value"`, mirroring `parseValueSetEntry` in inventoryMerge.ts. */
function stripCount(entry: string): string {
  const separator = entry.lastIndexOf("=");
  return separator < 0 ? entry : entry.slice(0, separator);
}

/**
 * compareRange — computed ONLY when both sides carry a numeric range;
 * REFUSED with the stored reason when either side refused its own
 * (`rangeUnavailable`).
 */
function compareRange(
  previous: Pick<CensusPropertySignature, "min" | "max" | "rangeUnavailable">,
  incoming: Pick<CensusPropertySignature, "min" | "max" | "rangeUnavailable">,
  spanMultiple: number,
): RangeDrift {
  const reason = previous.rangeUnavailable ?? incoming.rangeUnavailable;
  if (reason !== undefined) {
    return { refused: true, refusedReason: reason, exceedsThreshold: false };
  }
  if (
    previous.min === undefined ||
    previous.max === undefined ||
    incoming.min === undefined ||
    incoming.max === undefined
  ) {
    return {
      refused: true,
      refusedReason: "one or both sides carry no numeric range",
      exceedsThreshold: false,
    };
  }
  const previousSpan = previous.max - previous.min;
  const outsideLow = incoming.min < previous.min;
  const outsideHigh = incoming.max > previous.max;
  let exceedsThreshold = false;
  if (outsideLow || outsideHigh) {
    if (previousSpan <= 0) {
      // A previously degenerate (single-value) range: ANY new value outside
      // it is a span multiple of infinity, so it always exceeds — there is
      // no zero-span baseline to multiply against.
      exceedsThreshold = true;
    } else {
      const newMin = Math.min(previous.min, incoming.min);
      const newMax = Math.max(previous.max, incoming.max);
      const newSpan = newMax - newMin;
      exceedsThreshold = newSpan / previousSpan >= spanMultiple;
    }
  }
  return {
    refused: false,
    previous: { min: previous.min, max: previous.max },
    incoming: { min: incoming.min, max: incoming.max },
    exceedsThreshold,
  };
}

/**
 * compareSignatureRow is ONE class×property row's whole D-08 comparison
 * (Task 2, 01.3-13). Both sides must carry a signature (a name present on
 * only one side is a NAMES fact — `appeared`/`disappeared` — not a
 * signature row). The mode guard runs FIRST and unconditionally: a mismatch
 * voids fillRate/valueSet/range entirely and the row belongs in
 * `modeMismatches`, never in `signatureRows`.
 */
export function compareSignatureRow(
  className: string,
  property: string,
  previous: CensusPropertySignature,
  incoming: CensusPropertySignature,
  thresholds: DriftThresholds,
): { row: SignatureRowDrift | null; modeMismatch: ModeMismatch | null } {
  if (previous.signatureMode !== incoming.signatureMode) {
    return {
      row: null,
      modeMismatch: {
        className,
        property,
        previousMode: previous.signatureMode,
        incomingMode: incoming.signatureMode,
      },
    };
  }
  return {
    row: {
      className,
      property,
      fillRate: {
        previous: {
          presentOn: previous.presentOn,
          ofSamples: previous.ofSamples,
        },
        incoming: {
          presentOn: incoming.presentOn,
          ofSamples: incoming.ofSamples,
        },
        exceedsThreshold: fillRateExceedsThreshold(
          previous,
          incoming,
          thresholds.fillRateDeltaPp,
        ),
      },
      valueSet: compareValueSet(
        previous,
        incoming,
        thresholds.valueSetNoveltyFraction,
      ),
      range: compareRange(previous, incoming, thresholds.rangeSpanMultiple),
    },
    modeMismatch: null,
  };
}

// --- ACKNOWLEDGEMENTS (D-09) ------------------------------------------------

/**
 * DriftAcknowledgement is `InventoryAcknowledgement` (`inventoryMerge.ts`)
 * under this module's own name — defined THERE, not here, because the
 * ARTIFACT is what carries the ledger (`CombatLogInventory.acknowledgements`
 * etc.) and `inventoryMerge.ts` is the foundational module; this module is
 * built on top of it and imports the type rather than the reverse (a
 * circular import between the two). Its shape is copied deliberately from
 * `ABSENT_BY_RECORD` (`apps/api/src/scripts/docsFieldAudit.ts`): a
 * reason-bearing record that fails when the world it describes changes
 * back. `signatureRows` names rows as `"ClassName.propertyName"`; `appeared`
 * / `disappeared` name bare type/field/callback/event names. It applies
 * ONLY to that exact set difference, recorded at the build it was seen at.
 */
export type DriftAcknowledgement = InventoryAcknowledgement;

export type AcknowledgementVerdict = "matching" | "stale" | "reasonless";

interface RawDrift {
  appeared: string[];
  disappeared: string[];
  firedSignatureRows: string[];
}

/**
 * verifyAcknowledgement returns the THREE distinguishable verdicts D-09
 * demands: `"matching"` (the drift it names is still present — the row(s)
 * it covers may pass), `"stale"` (the drift it names is no longer present —
 * FAILS), `"reasonless"` (an empty/whitespace reason — FAILS; "a record
 * with no reason records nothing"). Reason is checked FIRST.
 */
export function verifyAcknowledgement(
  ack: DriftAcknowledgement,
  raw: RawDrift,
): AcknowledgementVerdict {
  if (!ack.reason || ack.reason.trim() === "") return "reasonless";
  for (const name of ack.appeared) {
    if (!raw.appeared.includes(name)) return "stale";
  }
  for (const name of ack.disappeared) {
    if (!raw.disappeared.includes(name)) return "stale";
  }
  for (const row of ack.signatureRows) {
    if (!raw.firedSignatureRows.includes(row)) return "stale";
  }
  return "matching";
}

export interface AcknowledgementApplication {
  remainingAppeared: string[];
  remainingDisappeared: string[];
  remainingSignatureRows: string[];
  stale: DriftAcknowledgement[];
  reasonless: DriftAcknowledgement[];
}

/**
 * applyAcknowledgements clears every name/row a MATCHING acknowledgement
 * covers from the raw drift, and separately reports every acknowledgement
 * that failed to verify — so a caller (the CLI, Task 3) can print exactly
 * which acknowledgements are stale or reasonless, by name.
 */
export function applyAcknowledgements(
  raw: RawDrift,
  acknowledgements: readonly DriftAcknowledgement[],
): AcknowledgementApplication {
  const coveredAppeared = new Set<string>();
  const coveredDisappeared = new Set<string>();
  const coveredSignatureRows = new Set<string>();
  const stale: DriftAcknowledgement[] = [];
  const reasonless: DriftAcknowledgement[] = [];
  for (const ack of acknowledgements) {
    const verdict = verifyAcknowledgement(ack, raw);
    if (verdict === "reasonless") {
      reasonless.push(ack);
      continue;
    }
    if (verdict === "stale") {
      stale.push(ack);
      continue;
    }
    for (const n of ack.appeared) coveredAppeared.add(n);
    for (const n of ack.disappeared) coveredDisappeared.add(n);
    for (const r of ack.signatureRows) coveredSignatureRows.add(r);
  }
  return {
    remainingAppeared: raw.appeared.filter((n) => !coveredAppeared.has(n)),
    remainingDisappeared: raw.disappeared.filter(
      (n) => !coveredDisappeared.has(n),
    ),
    remainingSignatureRows: raw.firedSignatureRows.filter(
      (r) => !coveredSignatureRows.has(r),
    ),
    stale,
    reasonless,
  };
}

// --- the ONE comparison entry point -----------------------------------------

export interface CompareInventoryDriftInput {
  layer: InventoryDriftLayer;
  /** The previously accumulated, RENDERED layer artifact. */
  previous: CombatLogInventory | EntityInventory | MessageInventory;
  /** The freshly censused layer document — the raw per-replay census. */
  census: CensusDocument;
  build: number;
  thresholds: DriftThresholds;
  acknowledgements: readonly DriftAcknowledgement[];
}

/**
 * DriftReport is a DISCRIMINATED UNION on `layer`, keyed on the exact
 * NAMESPACES that layer carries — `combatLog`: `types`/`fields`;
 * `entities`: `classes`/`properties` (property names ACROSS every class,
 * `namesOnly` included — D-04's "nothing dropped"); `messages`:
 * `callbacks`/`gameEvents`. A caller narrows on `report.layer` and gets
 * exact field names back, never an indexed lookup into a generic map that
 * could silently be `undefined`.
 */
export type DriftReport =
  | {
      layer: "combatLog";
      build: number;
      names: { types: NameDriftReport; fields: NameDriftReport };
      signatureRows: [];
      modeMismatches: [];
      acknowledged: AcknowledgementApplication;
    }
  | {
      layer: "entities";
      build: number;
      names: { classes: NameDriftReport; properties: NameDriftReport };
      /** Entities is the ONLY layer carrying a D-08 signature (see module TSDoc). */
      signatureRows: SignatureRowDrift[];
      modeMismatches: ModeMismatch[];
      acknowledged: AcknowledgementApplication;
    }
  | {
      layer: "messages";
      build: number;
      names: { callbacks: NameDriftReport; gameEvents: NameDriftReport };
      signatureRows: [];
      modeMismatches: [];
      acknowledged: AcknowledgementApplication;
    };

/** true when the report carries ANY unacknowledged drift — the CLI's halt condition (Task 3, D-09). */
export function driftReportFires(report: DriftReport): boolean {
  return (
    report.acknowledged.remainingAppeared.length > 0 ||
    report.acknowledged.remainingDisappeared.length > 0 ||
    report.acknowledged.remainingSignatureRows.length > 0 ||
    report.acknowledged.stale.length > 0 ||
    report.acknowledged.reasonless.length > 0
  );
}

function compositeKey(className: string, property: string): string {
  return `${className}.${property}`;
}

function combatLogDrift(
  previous: CombatLogInventory,
  census: CensusDocument,
): {
  names: { types: NameDriftReport; fields: NameDriftReport };
  raw: RawDrift;
} {
  if (Object.keys(census.combatLog).length === 0) {
    throw new DriftInputError(
      "the incoming census carries zero combat-log types — the instrument " +
        "control (SPEC-0087 item 6) requires reproducing the present before " +
        "reporting on the absent; this run is void",
    );
  }
  const artifactObservedTypes = Object.entries(previous.types)
    .filter(([, entry]) => entry.observed !== null)
    .map(([name]) => name);
  const artifactNeverObservedTypes = Object.entries(previous.types)
    .filter(([, entry]) => entry.observed === null)
    .map(([name]) => name);
  const censusTypes = Object.keys(census.combatLog);
  const types = compareNames(
    artifactObservedTypes,
    artifactNeverObservedTypes,
    censusTypes,
  );

  const artifactObservedFields = Object.entries(previous.fields)
    .filter(([, entry]) => entry.observed !== null)
    .map(([name]) => name);
  const artifactNeverObservedFields = Object.entries(previous.fields)
    .filter(([, entry]) => entry.observed === null)
    .map(([name]) => name);
  const censusFieldSet = new Set<string>();
  for (const logType of Object.values(census.combatLog)) {
    for (const fieldName of Object.keys(logType.fields)) {
      censusFieldSet.add(fieldName);
    }
  }
  const fields = compareNames(
    artifactObservedFields,
    artifactNeverObservedFields,
    [...censusFieldSet],
  );

  return {
    names: { types, fields },
    raw: {
      appeared: [...types.appeared, ...fields.appeared],
      disappeared: [...types.disappeared, ...fields.disappeared],
      firedSignatureRows: [],
    },
  };
}

function entitiesDrift(
  previous: EntityInventory,
  census: CensusDocument,
  thresholds: DriftThresholds,
): {
  names: { classes: NameDriftReport; properties: NameDriftReport };
  signatureRows: SignatureRowDrift[];
  modeMismatches: ModeMismatch[];
  raw: RawDrift;
} {
  if (census.entities === undefined) {
    throw new DriftInputError(
      "the incoming census carries no entities section — was it built " +
        "without the entity census (Task 1/2, 01.3-11)?",
    );
  }
  if (Object.keys(census.entities).length === 0) {
    throw new DriftInputError(
      "the incoming census carries zero entity classes — the instrument " +
        "control (SPEC-0087 item 6) requires reproducing the present before " +
        "reporting on the absent; this run is void",
    );
  }
  const censusEntities: Record<string, CensusClass> = census.entities;

  const artifactObservedClasses = Object.entries(previous.classes)
    .filter(([, entry]) => entry.observed !== null)
    .map(([name]) => name);
  const artifactNeverObservedClasses = Object.entries(previous.classes)
    .filter(([, entry]) => entry.observed === null)
    .map(([name]) => name);
  const classes = compareNames(
    artifactObservedClasses,
    artifactNeverObservedClasses,
    Object.keys(censusEntities),
  );

  // Property NAMES, across every class regardless of signatureScope (D-04:
  // nothing dropped — a namesOnly class's properties still participate in
  // the NAMES half, just never in the signature half below).
  const artifactObservedProperties: string[] = [];
  const artifactNeverObservedProperties: string[] = [];
  for (const [className, classEntry] of Object.entries(previous.classes)) {
    for (const propName of classEntry.propertyNames) {
      const key = compositeKey(className, propName);
      const propEntry = classEntry.properties[propName];
      if (propEntry !== undefined && propEntry.observed !== null) {
        artifactObservedProperties.push(key);
      } else {
        artifactNeverObservedProperties.push(key);
      }
    }
  }
  const censusPropertyKeys: string[] = [];
  for (const [className, censusClass] of Object.entries(censusEntities)) {
    for (const propName of Object.keys(censusClass.properties)) {
      censusPropertyKeys.push(compositeKey(className, propName));
    }
  }
  const properties = compareNames(
    artifactObservedProperties,
    artifactNeverObservedProperties,
    censusPropertyKeys,
  );

  // SIGNATURE — full-scope classes only, and only for property keys present
  // on BOTH sides (a name on only one side is a NAMES fact above, not a
  // signature row).
  const signatureRows: SignatureRowDrift[] = [];
  const modeMismatches: ModeMismatch[] = [];
  const previousFullClasses = Object.keys(previous.classes).filter(
    (name) => entityClassSignatureScope(name) === "full",
  );
  for (const className of previousFullClasses) {
    const previousClass = previous.classes[className];
    const censusClass = censusEntities[className];
    if (previousClass === undefined || censusClass === undefined) continue;
    for (const propName of Object.keys(previousClass.properties)) {
      const previousProp = previousClass.properties[propName];
      const censusProp = censusClass.properties[propName];
      if (
        previousProp === undefined ||
        previousProp.observed === null ||
        censusProp === undefined
      ) {
        continue; // a NAMES-only fact (appeared/disappeared), not a signature row
      }
      const latestBuildRow =
        previousProp.observed.byBuild[previousProp.observed.byBuild.length - 1];
      if (latestBuildRow === undefined) continue;
      const { row, modeMismatch } = compareSignatureRow(
        className,
        propName,
        latestBuildRow,
        censusProp,
        thresholds,
      );
      if (row !== null) signatureRows.push(row);
      if (modeMismatch !== null) modeMismatches.push(modeMismatch);
    }
  }

  const firedSignatureRows = signatureRows
    .filter(
      (row) =>
        row.fillRate?.exceedsThreshold ||
        row.valueSet?.exceedsThreshold ||
        row.range?.exceedsThreshold,
    )
    .map((row) => compositeKey(row.className, row.property));

  return {
    names: { classes, properties },
    signatureRows,
    modeMismatches,
    raw: {
      appeared: [...classes.appeared, ...properties.appeared],
      disappeared: [...classes.disappeared, ...properties.disappeared],
      firedSignatureRows,
    },
  };
}

function messagesDrift(
  previous: MessageInventory,
  census: CensusDocument,
): {
  names: { callbacks: NameDriftReport; gameEvents: NameDriftReport };
  raw: RawDrift;
} {
  if (census.messages === undefined) {
    throw new DriftInputError(
      "the incoming census carries no messages section — was it built " +
        "without --census-messages (Task 2, 01.3-12)?",
    );
  }
  const censusMessages = census.messages;
  if (Object.keys(censusMessages.callbacks).length === 0) {
    throw new DriftInputError(
      "the incoming census carries zero message callbacks — the instrument " +
        "control (SPEC-0087 item 6) requires reproducing the present before " +
        "reporting on the absent; this run is void",
    );
  }

  const artifactObservedCallbacks = Object.entries(previous.messages)
    .filter(([, entry]) => entry.observed !== null)
    .map(([name]) => name);
  const artifactNeverObservedCallbacks = Object.entries(previous.messages)
    .filter(([, entry]) => entry.observed === null)
    .map(([name]) => name);
  const censusObservedCallbacks = Object.entries(censusMessages.callbacks)
    .filter(([, row]: [string, CensusMessageCallback]) => row.occurrences > 0)
    .map(([name]) => name);
  const callbacks = compareNames(
    artifactObservedCallbacks,
    artifactNeverObservedCallbacks,
    censusObservedCallbacks,
  );

  const artifactObservedEvents = Object.entries(
    previous.gameEvents.observed,
  ).map(([name]) => name);
  const artifactDeclaredEvents = Object.keys(
    previous.gameEvents.declared.events,
  );
  const artifactNeverObservedEvents = artifactDeclaredEvents.filter(
    (name) => !(name in previous.gameEvents.observed),
  );
  const censusObservedEvents = Object.entries(
    censusMessages.gameEvents.observed,
  )
    .filter(([, fires]) => fires > 0)
    .map(([name]) => name);
  const gameEvents = compareNames(
    artifactObservedEvents,
    artifactNeverObservedEvents,
    censusObservedEvents,
  );

  return {
    names: { callbacks, gameEvents },
    raw: {
      appeared: [...callbacks.appeared, ...gameEvents.appeared],
      disappeared: [...callbacks.disappeared, ...gameEvents.disappeared],
      firedSignatureRows: [],
    },
  };
}

/**
 * compareInventoryDrift is the ONE comparison entry point (Task 2, 01.3-13,
 * D-08/D-09, SPEC-0087) — the pure function `pnpm replay:drift`'s live leg
 * (Task 3) and Task 4's same-build placebo control both call. It refuses
 * (throws `DriftInputError`) rather than silently reporting "everything
 * disappeared" when the requested layer's census section is missing or
 * empty (SPEC-0087's instrument control).
 *
 * Overloaded on a LITERAL `layer` so a caller passing `layer: "combatLog"`
 * (etc.) directly in the input object gets the precisely narrowed
 * `DriftReport` variant back — no runtime narrowing (`if (report.layer ===
 * ...)`) needed at every call site for what is already known statically.
 */
export function compareInventoryDrift(
  input: CompareInventoryDriftInput & { layer: "combatLog" },
): Extract<DriftReport, { layer: "combatLog" }>;
export function compareInventoryDrift(
  input: CompareInventoryDriftInput & { layer: "entities" },
): Extract<DriftReport, { layer: "entities" }>;
export function compareInventoryDrift(
  input: CompareInventoryDriftInput & { layer: "messages" },
): Extract<DriftReport, { layer: "messages" }>;
export function compareInventoryDrift(
  input: CompareInventoryDriftInput,
): DriftReport;
export function compareInventoryDrift(
  input: CompareInventoryDriftInput,
): DriftReport {
  const { layer, previous, census, build, thresholds, acknowledgements } =
    input;
  const relevantAcknowledgements = acknowledgements.filter(
    (ack) => ack.layer === layer,
  );

  if (layer === "combatLog") {
    const { names, raw } = combatLogDrift(
      previous as CombatLogInventory,
      census,
    );
    return {
      layer,
      build,
      names,
      signatureRows: [],
      modeMismatches: [],
      acknowledged: applyAcknowledgements(raw, relevantAcknowledgements),
    };
  }

  if (layer === "entities") {
    const { names, signatureRows, modeMismatches, raw } = entitiesDrift(
      previous as EntityInventory,
      census,
      thresholds,
    );
    return {
      layer,
      build,
      names,
      signatureRows,
      modeMismatches,
      acknowledged: applyAcknowledgements(raw, relevantAcknowledgements),
    };
  }

  const { names, raw } = messagesDrift(previous as MessageInventory, census);
  return {
    layer,
    build,
    names,
    signatureRows: [],
    modeMismatches: [],
    acknowledged: applyAcknowledgements(raw, relevantAcknowledgements),
  };
}

export type { EntityClassInventoryEntry };
