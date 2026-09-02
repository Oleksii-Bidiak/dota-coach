/**
 * inventoryMerge.ts — the merge algorithm and index scaffold Plans 11 and 12
 * import (Task 3, 01.3-10, D-01/D-02/D-05).
 *
 * A PURE module — no `node:` imports, no drizzle, no DOM, no clock. The date
 * every merge is stamped with is a PARAMETER, never `new Date()`, so every
 * rule below is testable without freezing time and so a re-render cannot
 * silently re-date history.
 *
 * Deliberately NOT named with a `replay` prefix: `replayAcquisitionBoundary.test.ts`
 * enumerates every `src/corpus/replay*.ts` module into its forbidden-imports
 * list, and this module has no acquisition surface to forbid — the same
 * reason `streamManifest.ts` deliberately does not carry that prefix either.
 *
 * ## The problem (D-02, ADR-0013)
 *
 * Replays die in under 57 days and cannot be re-acquired. A disk-snapshot
 * artifact rebuilt from whatever `.dem` happens to be on disk would SHRINK
 * with that window, and "not in the dump" would drift into meaning "the
 * replay expired" rather than "the client never sends it" — unless
 * observations accumulate across replays and across time instead of being
 * overwritten by the next run.
 *
 * ## The merge contract — six rules, each with the one-sentence reason it exists
 *
 * 1. **Additive-only.** A merge never subtracts a count, never removes a
 *    `byBuild` row, never drops a name from the ledger.
 * 2. **Idempotent by replay identity.** A census whose `source.replay` is
 *    already in the accumulated ledger is a NO-OP — `alreadyMerged: true`,
 *    every number unchanged — so a re-run of the same pass twice cannot
 *    double-count a replay it already saw.
 * 3. **Never erasing (D-02).** A type or field present in a PREVIOUS
 *    artifact and absent from the INCOMING census keeps every number it
 *    had, including the build and date it was last seen on — a field Valve
 *    stops sending becomes "last seen build N", a fact this artifact could
 *    not express if absence meant deletion.
 * 4. **`declared` and `read` are RECOMPUTED, never merged.** Both are
 *    properties of the pinned library and the current parser contract, not
 *    of any one replay — a type the pinned manta no longer declares becomes
 *    `declared: false` on the NEXT render while every observation it ever
 *    earned stays exactly as it was.
 * 5. **Deterministic key order and array order.** Two runs over the same
 *    accumulated state produce byte-identical JSON — sorted type/field
 *    names, `byBuild` rows ascending by build number, the replay ledger
 *    sorted by replay name — so a real diff is a real change, never a
 *    reordering.
 * 6. **Dates at DAY granularity.** `observedOn` is a `YYYY-MM-DD` string
 *    parameter; a same-day re-render therefore produces the identical
 *    string and does not churn the diff the way a timestamp would.
 *
 * Without rule 2, "accumulating" becomes "inflating" and every count in the
 * artifact becomes a number nobody can check against anything. Without rule
 * 3, "not in the dump" drifts back into meaning "the replay expired", which
 * is the exact defect this module exists to end.
 *
 * ## `observed: null`
 *
 * A type or field with `observed: null` was never observed on any replay
 * merged into this artifact. It is NOT a statement that the field does not
 * exist — that distinction is the entire point of the three-column model,
 * and it is written into the artifact's own `$comment` header (below) so a
 * reader who opens the file sees it, not only a reader of this module's
 * TSDoc or the ADR.
 *
 * ## Nothing here is given a meaning
 *
 * Names, counts, builds and dates — the standing rule `censusjson.go` and
 * `census.go` both state in writing, on the two field misreadings that
 * produced it (`value` is not gold; `is_target_hero` is false on a purchase
 * whose target IS the hero). Meanings are SPEC-0090's, behind a provenance
 * tag.
 */

import { isPropertyRead } from "./entityReadSet";

// --- the census this module consumes (the TS mirror of censusjson.go's Go
// struct) --------------------------------------------------------------

/** One combat-log field, as the wire showed it on this one replay. */
export interface CensusFieldObservation {
  setOn: number;
  sample: string;
}

/** One combat-log entry type and every field the wire populated on it. */
export interface CensusLogType {
  entries: number;
  fields: Record<string, CensusFieldObservation>;
}

/** The `declared` section — a property of the pinned LIBRARY, not the replay. */
export interface CensusDeclared {
  manta: string;
  types: string[];
  fields: string[];
}

/** Which replay produced this census, and the build it carries. */
export interface CensusSource {
  replay: string;
  container: string;
  gameBuild: number;
}

/**
 * CensusDocument is what `BuildCensusDocument` (censusjson.go) hands this
 * module — validated here rather than trusted, because this module is the
 * boundary between an untyped `.dem`-derived JSON blob and everything
 * downstream that assumes a shape. Every field this module does NOT read
 * (`$comment`, `entities`, and any field a newer parser adds) is ignored
 * rather than rejected — see `validateCensus`'s own comment for why that is
 * a feature, not a gap.
 */
export interface CensusDocument {
  source: CensusSource;
  declared: CensusDeclared;
  combatLog: Record<string, CensusLogType>;
  /**
   * `entities`/`sampling` are Task 1/2's additions (01.3-11, D-01/D-03) —
   * ABSENT on a census built before those tasks existed, which is why they
   * are optional here rather than required the way `combatLog` is. Layer
   * 2's own merge (`mergeEntityObservation` below) refuses a census missing
   * either, with a named error saying so, rather than silently treating a
   * pre-Task-1 census as "zero entities observed".
   */
  entities?: Record<string, CensusClass>;
  sampling?: CensusSampling;
  /**
   * `messages` is Task 2's addition (01.3-12, D-04) — layer 3, ABSENT
   * unless the Go census was run with `--census-messages`. Layer 3's own
   * merge (`mergeMessageObservation` below) refuses a census missing it,
   * with a named error, rather than silently treating an ordinary census
   * as "zero messages observed" — an ordinary census never registers the
   * 282 callbacks at all, so its silence is not a fact about the replay.
   */
  messages?: CensusMessages;
  // Any other key (`$comment`, a future addition) is present on the real
  // document and deliberately unread here.
  [key: string]: unknown;
}

// --- D-09: the acknowledgement ledger, shared by all three renderers -------

/**
 * InventoryAcknowledgement is D-09's recorded halt, carried on every layer
 * artifact's own top-level `acknowledgements` key (Task 2, 01.3-13) —
 * copied deliberately from `ABSENT_BY_RECORD`'s own shape
 * (`apps/api/src/scripts/docsFieldAudit.ts`): a reason-bearing record that
 * FAILS when the world it describes changes back. It applies ONLY to the
 * exact set difference it names (the build it was recorded at, the layer,
 * the appeared/disappeared names, and the signature rows — composite
 * `"ClassName.propertyName"` keys — it covers), never as a blanket
 * allowlist. `inventoryDrift.ts`'s `verifyAcknowledgement` is the
 * falsifiability check: an acknowledgement whose named difference no longer
 * matches the CURRENT drift is STALE and fails, the same way
 * `ABSENT_BY_RECORD` fails when the dump the acknowledgement described
 * starts carrying the name again.
 *
 * Defined here (not in `inventoryDrift.ts`) because the ARTIFACT — this
 * module's own `CombatLogInventory`/`EntityInventory`/`MessageInventory` —
 * is what carries the ledger; `inventoryDrift.ts` is built on TOP of this
 * module and imports this type from here, never the reverse (a circular
 * import between the two).
 */
export interface InventoryAcknowledgement {
  build: number;
  layer: InventoryLayerName;
  appeared: string[];
  disappeared: string[];
  signatureRows: string[];
  date: string;
  reason: string;
}

/**
 * sortedAcknowledgements orders a ledger deterministically (rule 5 — two
 * runs over the same accumulated state produce byte-identical JSON) — by
 * build, then layer, then date, then reason, so a real change in the
 * ledger is a real diff, never a reordering.
 */
function sortedAcknowledgements(
  acknowledgements: readonly InventoryAcknowledgement[],
): InventoryAcknowledgement[] {
  return [...acknowledgements].sort(
    (a, b) =>
      a.build - b.build ||
      a.layer.localeCompare(b.layer) ||
      a.date.localeCompare(b.date) ||
      a.reason.localeCompare(b.reason),
  );
}

// --- LAYER 2: entities — the census's own shapes (Task 1/2, 01.3-11) --

/**
 * One entity property's D-08 statistical signature, as `censusjson.go`'s
 * `censusPropertySignatureJSON` renders it (`presentOn`/`ofSamples` are a
 * PAIR, never a precomputed percentage; `valueSet` and `distinctAtLeast` are
 * mutually exclusive; `min`/`max` are present only when every observed
 * value parsed as numeric). Also the shape of ONE build-row of the
 * ACCUMULATED signature (`EntityPropertyBuildObservation` below) — the two
 * differ only by the bookkeeping fields the merge adds (`build`, `replays`,
 * `firstSeen`, `lastSeen`), so this interface is reused as the base of both
 * rather than duplicated.
 */
export interface CensusPropertySignature {
  presentOn: number;
  ofSamples: number;
  sample: string;
  signatureMode: string;
  valueSet?: string[];
  distinctAtLeast?: number;
  min?: number;
  max?: number;
  rangeUnavailable?: string;
}

/** One entity class, as `censusjson.go`'s `censusClassJSON` renders it. */
export interface CensusClass {
  entities: number;
  updates: number;
  keys: Record<string, string>;
  properties: Record<string, CensusPropertySignature>;
  keysSampled?: string[];
  keysAdaptive?: string[];
}

/** The three key-union counts, `null` for a union THIS run's mode did not measure — never a zero. */
export interface CensusKeyUnionCounts {
  sampled: number | null;
  adaptive: number | null;
  exhaustive: number | null;
}

/** Task 2's sampling-step measurement block, as `censusjson.go`'s `censusSamplingJSON` renders it. */
export interface CensusSampling {
  censusSampleEvery: number;
  mode: string;
  keyUnion: CensusKeyUnionCounts;
  scope: string;
  elapsedSeconds: number;
  replay: string;
}

// --- LAYER 3: messages — the census's own shapes (Task 2, 01.3-12) --------

/** One declared field of one message type, as `messagecensus.go`'s `declaredMessageFieldJSON` renders it — reflected, never a replay property. */
export interface CensusDeclaredMessageField {
  kind: string;
  cardinality: string;
  message?: string;
}

/** One field path's observation on ONE replay — the same shape `CensusFieldObservation` already carries. */
export type CensusMessageFieldObservation = CensusFieldObservation;

/** One callback's declared+observed halves on ONE replay, as `messagecensus.go`'s `censusMessageCallbackJSON` renders it. */
export interface CensusMessageCallback {
  message: string;
  enum: string;
  family: string;
  domain: boolean;
  read: boolean;
  declared: Record<string, CensusDeclaredMessageField>;
  occurrences: number;
  sampledOccurrences?: number;
  fields: Record<string, CensusMessageFieldObservation>;
}

/** One game event's runtime-declared shape, as `messagecensus.go`'s `censusGameEventTypeJSON` renders it. */
export interface CensusGameEventType {
  eventId: number;
  keys: { name: string; wireType: number }[];
}

/** The game-event section on ONE replay, as `messagecensus.go`'s `censusGameEventsJSON` renders it. */
export interface CensusGameEvents {
  declared: {
    note: string;
    events: Record<string, CensusGameEventType>;
  };
  observed: Record<string, number>;
  read: string[];
}

/** Layer 3's whole section on ONE replay, as `messagecensus.go`'s `censusMessagesJSON` renders it. */
export interface CensusMessages {
  manta: string;
  callbacks: Record<string, CensusMessageCallback>;
  gameEvents: CensusGameEvents;
}

// --- the accumulated (unrendered) observation state ---------------------

/** One name's observation history for ONE game build. */
export interface TypeBuildObservation {
  build: number;
  replays: number;
  /** Combined entry count of this TYPE, summed across every merged replay of this build. */
  entries: number;
  firstSeen: string;
  lastSeen: string;
}

/** The field-column analogue of `TypeBuildObservation`. */
export interface FieldBuildObservation {
  build: number;
  replays: number;
  /** Combined count of entries (of ANY type) that SET this field, for this build. */
  setOn: number;
  firstSeen: string;
  lastSeen: string;
}

interface AccumulatedName<Row> {
  byBuild: Row[];
}

/** One row of the replay ledger — the idempotency key (rule 2 above). */
export interface LedgerEntry {
  replay: string;
  gameBuild: number;
  mergedAt: string;
}

/**
 * ObservedColumn is the ACCUMULATED, UNRENDERED state: every name that has
 * EVER been observed, by build. It carries no `declared`/`read` — those are
 * recomputed at render time (rule 4) — and it never removes an entry.
 */
export interface ObservedColumn {
  replays: LedgerEntry[];
  types: Record<string, AccumulatedName<TypeBuildObservation>>;
  fields: Record<string, AccumulatedName<FieldBuildObservation>>;
}

function emptyObservedColumn(): ObservedColumn {
  return { replays: [], types: {}, fields: {} };
}

// --- validation -----------------------------------------------------------

/**
 * Thrown when a census is malformed rather than merely newer than this
 * module expects. The distinction that keeps `[key: string]: unknown`
 * honest: an UNKNOWN extra key is a newer parser and is ignored; a MISSING
 * required section (`declared`, `source`, `combatLog`) is a broken input
 * and this module refuses to guess at it.
 */
export class CensusValidationError extends Error {
  constructor(detail: string) {
    super(`invalid census payload: ${detail}`);
    this.name = "CensusValidationError";
  }
}

/**
 * Thrown when a census carries `gameBuild: 0` — the merge REFUSES rather
 * than defaulting or guessing, because D-02's whole design rests on the
 * build being the machine unit of the artifact, and a wrong key poisons
 * every row keyed by it.
 */
export class UnkeyableObservationError extends Error {
  constructor(replay: string) {
    super(
      `refusing to merge ${replay}: source.gameBuild is 0 — the build could ` +
        "not be determined for this replay, and a zero-keyed observation " +
        "would poison every row keyed by it. This is not defaulted or " +
        "guessed; the replay is not merged.",
    );
    this.name = "UnkeyableObservationError";
  }
}

function validateCensus(census: CensusDocument): void {
  if (
    typeof census.source !== "object" ||
    census.source === null ||
    typeof census.source.replay !== "string" ||
    typeof census.source.container !== "string" ||
    typeof census.source.gameBuild !== "number"
  ) {
    throw new CensusValidationError(
      "source is missing or malformed (need replay, container, gameBuild)",
    );
  }
  if (
    typeof census.declared !== "object" ||
    census.declared === null ||
    typeof census.declared.manta !== "string" ||
    !Array.isArray(census.declared.types) ||
    !Array.isArray(census.declared.fields)
  ) {
    throw new CensusValidationError(
      "declared is missing or malformed (need manta, types[], fields[]) — " +
        "was this census built by a parser older than Task 2 (01.3-10)?",
    );
  }
  if (typeof census.combatLog !== "object" || census.combatLog === null) {
    throw new CensusValidationError("combatLog is missing or malformed");
  }
}

// --- the merge --------------------------------------------------------------

export interface MergeInput {
  /** The artifact as it stands, or `undefined` for the very first merge. */
  previous: ObservedColumn | undefined;
  census: CensusDocument;
  /** `YYYY-MM-DD` — a parameter, never `new Date()` (rule 6). */
  observedOn: string;
}

export interface MergeResult {
  merged: ObservedColumn;
  /** True when `census.source.replay` was already in the ledger — a no-op. */
  alreadyMerged: boolean;
}

function upsertBuildRow<
  Row extends {
    build: number;
    replays: number;
    firstSeen: string;
    lastSeen: string;
  },
>(
  rows: Row[],
  build: number,
  observedOn: string,
  addCount: (row: Row | undefined) => Row,
): Row[] {
  const existing = rows.find((row) => row.build === build);
  const updated = addCount(existing);
  if (existing === undefined) {
    return [...rows, updated].sort((a, b) => a.build - b.build);
  }
  return rows
    .map((row) => (row.build === build ? updated : row))
    .sort((a, b) => a.build - b.build);
}

/**
 * mergeCombatLogObservation — the ONE merge (Task 3, 01.3-10). See the
 * module header for the six numbered rules this function implements.
 */
export function mergeCombatLogObservation({
  previous,
  census,
  observedOn,
}: MergeInput): MergeResult {
  validateCensus(census);
  const { replay, gameBuild } = census.source;
  if (gameBuild === 0) {
    throw new UnkeyableObservationError(replay);
  }

  const base = previous ?? emptyObservedColumn();
  if (base.replays.some((entry) => entry.replay === replay)) {
    // Rule 2 — idempotent by replay identity. Nothing changes, and the
    // caller is told so rather than left to infer it from an unchanged
    // count.
    return { merged: base, alreadyMerged: true };
  }

  const types: Record<string, AccumulatedName<TypeBuildObservation>> = {
    ...base.types,
  };
  // Field counts are summed ACROSS every combat-log type this census
  // carries — CMsgDOTACombatLogEntry is ONE flat message and the proto does
  // not declare which field belongs to which type (SPEC-0088), so a field's
  // observation is a property of the REPLAY, not of any one type.
  const fieldSetOn: Record<string, number> = {};

  for (const [typeName, logType] of Object.entries(census.combatLog)) {
    const existing = types[typeName]?.byBuild ?? [];
    types[typeName] = {
      byBuild: upsertBuildRow<TypeBuildObservation>(
        existing,
        gameBuild,
        observedOn,
        (row) =>
          row === undefined
            ? {
                build: gameBuild,
                replays: 1,
                entries: logType.entries,
                firstSeen: observedOn,
                lastSeen: observedOn,
              }
            : {
                build: gameBuild,
                replays: row.replays + 1,
                entries: row.entries + logType.entries,
                firstSeen: row.firstSeen,
                lastSeen: laterDate(row.lastSeen, observedOn),
              },
      ),
    };
    for (const [fieldName, field] of Object.entries(logType.fields)) {
      fieldSetOn[fieldName] = (fieldSetOn[fieldName] ?? 0) + field.setOn;
    }
  }

  const fields: Record<string, AccumulatedName<FieldBuildObservation>> = {
    ...base.fields,
  };
  for (const [fieldName, setOn] of Object.entries(fieldSetOn)) {
    const existing = fields[fieldName]?.byBuild ?? [];
    fields[fieldName] = {
      byBuild: upsertBuildRow<FieldBuildObservation>(
        existing,
        gameBuild,
        observedOn,
        (row) =>
          row === undefined
            ? {
                build: gameBuild,
                replays: 1,
                setOn,
                firstSeen: observedOn,
                lastSeen: observedOn,
              }
            : {
                build: gameBuild,
                replays: row.replays + 1,
                setOn: row.setOn + setOn,
                firstSeen: row.firstSeen,
                lastSeen: laterDate(row.lastSeen, observedOn),
              },
      ),
    };
  }

  const merged: ObservedColumn = {
    replays: [
      ...base.replays,
      { replay, gameBuild, mergedAt: observedOn },
    ].sort((a, b) => a.replay.localeCompare(b.replay)),
    types,
    fields,
  };
  return { merged, alreadyMerged: false };
}

/** `YYYY-MM-DD` string comparison is lexicographic-safe by construction. */
function laterDate(a: string, b: string): string {
  return a >= b ? a : b;
}

// --- the render -------------------------------------------------------------

export interface InventoryColumnSet {
  types: readonly string[];
  fields: readonly string[];
}

export interface RenderInput {
  accumulated: ObservedColumn;
  /** The pinned library's OWN declared set — recomputed on every render (rule 4). */
  declared: InventoryColumnSet;
  /** `contract.json`'s `reads` block — recomputed on every render (rule 4). */
  read: InventoryColumnSet;
  /** `YYYY-MM-DD` — the render's own clock, separate from any merge's `observedOn`. */
  generatedOn: string;
  /**
   * D-09's recorded halts (Task 2, 01.3-13) — CARRIED THROUGH from
   * whatever the caller read off the previous artifact, never invented
   * here. Optional/defaulted to `[]` so every pre-existing call site (a
   * fresh first render, or one that has not yet started writing
   * acknowledgements) keeps working unchanged.
   */
  acknowledgements?: readonly InventoryAcknowledgement[];
}

export interface InventoryEntry<Row> {
  declared: boolean;
  observed: { byBuild: Row[] } | null;
  read: boolean;
}

export interface CombatLogInventory {
  $comment: string[];
  generatedOn: string;
  types: Record<string, InventoryEntry<TypeBuildObservation>>;
  fields: Record<string, InventoryEntry<FieldBuildObservation>>;
  observed: {
    replays: LedgerEntry[];
  };
  /** D-09's recorded-halt ledger — see `InventoryAcknowledgement`. */
  acknowledgements: InventoryAcknowledgement[];
}

function unionSorted(a: readonly string[], b: readonly string[]): string[] {
  return [...new Set([...a, ...b])].sort();
}

/**
 * renderCombatLogInventory joins the three columns (Task 3, 01.3-10, D-01).
 * `declared` and `read` are RECOMPUTED here, never merged (rule 4) — a name
 * that stops being declared or read keeps every observation it ever earned,
 * with `declared`/`read` simply flipping to `false` on the next render.
 */
export function renderCombatLogInventory({
  accumulated,
  declared,
  read,
  generatedOn,
  acknowledgements = [],
}: RenderInput): CombatLogInventory {
  const typeNames = unionSorted(declared.types, Object.keys(accumulated.types));
  const fieldNames = unionSorted(
    declared.fields,
    Object.keys(accumulated.fields),
  );

  const types: Record<string, InventoryEntry<TypeBuildObservation>> = {};
  for (const name of typeNames) {
    const observation = accumulated.types[name];
    types[name] = {
      declared: declared.types.includes(name),
      observed:
        observation === undefined ? null : { byBuild: observation.byBuild },
      read: read.types.includes(name),
    };
  }

  const fields: Record<string, InventoryEntry<FieldBuildObservation>> = {};
  for (const name of fieldNames) {
    const observation = accumulated.fields[name];
    fields[name] = {
      declared: declared.fields.includes(name),
      observed:
        observation === undefined ? null : { byBuild: observation.byBuild },
      read: read.fields.includes(name),
    };
  }

  return {
    $comment: [
      "GENERATED (Task 3, 01.3-10) by apps/api/src/corpus/inventoryMerge.ts.",
      "Never hand-edited. Re-render with `pnpm replay:inventory`.",
      "",
      "Three columns per name: `declared` (the pinned manta proto) x",
      "`observed` (accumulated across every replay merged into this",
      "artifact, keyed by game build, never erasing) x `read`",
      "(services/replay-parser/contract.json's `reads` block).",
      "",
      "`observed: null` means: never observed on any replay merged into this artifact.",
      "It is NOT a statement that the field does",
      'not exist -- a name Valve stops sending becomes "last seen build N"',
      "instead of silently vanishing (D-02, ADR-0013: replays die in under",
      "57 days and cannot be re-acquired).",
      "",
      "Nothing here is given a MEANING. Names, counts, builds and dates --",
      "the standing rule this parser has been bitten by twice already",
      "(`value` on a death entry is not gold; `is_target_hero` is false on",
      "a purchase whose target IS the buying hero). Meanings are",
      "SPEC-0090's, behind a provenance tag.",
      "",
      "acknowledgements: D-09's recorded halts. An entry applies ONLY to",
      "the exact set difference it names (build, appeared, disappeared,",
      "signature rows) and FAILS the drift check (inventoryDrift.ts) the",
      "moment that difference stops matching -- the same falsifiability",
      "ABSENT_BY_RECORD already carries",
      "(apps/api/src/scripts/docsFieldAudit.ts).",
    ],
    generatedOn,
    types,
    fields,
    observed: {
      replays: [...accumulated.replays].sort((a, b) =>
        a.replay.localeCompare(b.replay),
      ),
    },
    acknowledgements: sortedAcknowledgements(acknowledgements),
  };
}

// --- LAYER 2: entities — accumulate (Task 4, 01.3-11, D-01/D-02/D-03) -----

/**
 * `declared` for every entity class and every entity property (Task 4,
 * 01.3-11, D-03) — the EXACT string, never a blank, never `null`, never an
 * absent key. Unlike combat log's `declared` (a real boolean membership
 * test against a reflected proto), the entity serializer's declared set is
 * genuinely UNAVAILABLE: manta v1.5.0 keeps `class`/`serializer`/`field`
 * unexported and `Entity.Map()` is the only public door. A blank would read
 * as "we did not look"; this string reads as "we looked and the library
 * does not expose it" — only one of those is true.
 */
export const ENTITY_DECLARED =
  "unavailable — manta does not export the serializer";

/** The two separate facts D-03 keeps apart, named beside `ENTITY_DECLARED`. */
export const ENTITY_DECLARED_REASON =
  "manta v1.5.0 keeps class, serializer and field unexported (class.go:14, " +
  "serializer.go:8) and Entity.Map() is the only public door, so the " +
  "serializer's declared set is genuinely out of reach — separately, the " +
  "observed union below is bounded by OUR OWN sampling knob, which the " +
  "sampling block measures.";

/**
 * Bounds how many distinct rendered values one property's MERGED value set
 * may hold before the accumulate marks it overflowed, in
 * `censusValueSetCap`'s (census.go) own register and at the SAME value (32)
 * — a merge cannot un-overflow a property Task 1's single-replay signature
 * already capped, and a property under the cap on every individual replay
 * can still cross it once several replays' distinct values are unioned.
 */
const ENTITY_VALUE_SET_CAP = 32;

/** One entity property's observation history for ONE game build. */
export type EntityPropertyBuildObservation = CensusPropertySignature & {
  build: number;
  replays: number;
  firstSeen: string;
  lastSeen: string;
};

/** One entity class's observation history for ONE game build — the class-level analogue of `EntityPropertyBuildObservation`. */
export interface EntityClassBuildObservation {
  build: number;
  replays: number;
  entities: number;
  updates: number;
  /** The class's own sample count — every property's `ofSamples` denominator, summed the same way `entries`/`updates` are. */
  samples: number;
  firstSeen: string;
  lastSeen: string;
}

interface AccumulatedEntityClass {
  byBuild: EntityClassBuildObservation[];
  properties: Record<string, { byBuild: EntityPropertyBuildObservation[] }>;
}

/**
 * `EntityObservedColumn` is entities' analogue of `ObservedColumn` — every
 * class and every property EVER observed, by build, never erasing (rule 3).
 * It carries no `declared`/`read`: `declared` is the constant
 * `ENTITY_DECLARED` applied at render time (trivially "recomputed", since
 * it never varies), and `read` is recomputed from `entityReadSet.ts`'s
 * matcher at render time (rule 4).
 */
export interface EntityObservedColumn {
  replays: LedgerEntry[];
  classes: Record<string, AccumulatedEntityClass>;
}

function emptyEntityObservedColumn(): EntityObservedColumn {
  return { replays: [], classes: {} };
}

/**
 * Thrown when two replays of the SAME build disagree about which predicate
 * produced a property's fill rate. A fill rate over 50 samples and one over
 * 25,000 are different quantities wearing one name (D-03) — merging them
 * would silently misstate both, so the merge refuses rather than picking
 * one side. Not expected to fire in practice: every replay this artifact
 * merges comes through the position pipeline's folded `--census-out` pass,
 * which always runs the shipped default (`adaptive`, `positions.go`); this
 * error exists for the day that stops being true.
 */
export class SignatureModeMismatchError extends Error {
  constructor(
    className: string,
    propertyName: string,
    existing: string,
    incoming: string,
  ) {
    super(
      `refusing to merge ${className}.${propertyName}: existing ` +
        `signatureMode "${existing}" disagrees with incoming "${incoming}" — ` +
        "a fill rate over one sample count is not comparable with a fill " +
        "rate over another, and merging them would silently misstate both",
    );
    this.name = "SignatureModeMismatchError";
  }
}

/** Splits a `sortedCounts`-rendered `"value=count"` entry back into its parts (`possession.go:776`'s own idiom, mirrored here for merging). */
function parseValueSetEntry(entry: string): [string, number] {
  const separator = entry.lastIndexOf("=");
  if (separator < 0) return [entry, 1];
  const value = entry.slice(0, separator);
  const count = Number(entry.slice(separator + 1));
  return [value, Number.isFinite(count) ? count : 1];
}

/** Renders a value→count map as `sortedCounts` does: sorted by VALUE, `"value=count"` per entry. */
function renderValueSet(counts: Map<string, number>): string[] {
  return [...counts.keys()]
    .sort()
    .map((value) => `${value}=${counts.get(value)}`);
}

/**
 * Merges two signatures' value-set halves, additive and never-erasing
 * (rule 1/3): every distinct value either side ever saw keeps its summed
 * count, bounded at `ENTITY_VALUE_SET_CAP` the same way one replay's own
 * signature is bounded at `censusValueSetCap`. Either side already
 * overflowed ⇒ the merge stays overflowed — a merge cannot un-overflow a
 * property, and the true distinct count is at least the larger of what
 * either side already knows.
 */
function mergeValueSet(
  existing:
    Pick<CensusPropertySignature, "valueSet" | "distinctAtLeast"> | undefined,
  incoming: Pick<CensusPropertySignature, "valueSet" | "distinctAtLeast">,
): Pick<CensusPropertySignature, "valueSet" | "distinctAtLeast"> {
  if (
    existing?.distinctAtLeast !== undefined ||
    incoming.distinctAtLeast !== undefined
  ) {
    const knownFloor = Math.max(
      existing?.distinctAtLeast ?? existing?.valueSet?.length ?? 0,
      incoming.distinctAtLeast ?? incoming.valueSet?.length ?? 0,
    );
    return { distinctAtLeast: knownFloor };
  }
  const counts = new Map<string, number>();
  for (const entry of existing?.valueSet ?? []) {
    const [value, count] = parseValueSetEntry(entry);
    counts.set(value, (counts.get(value) ?? 0) + count);
  }
  for (const entry of incoming.valueSet ?? []) {
    const [value, count] = parseValueSetEntry(entry);
    counts.set(value, (counts.get(value) ?? 0) + count);
  }
  if (counts.size > ENTITY_VALUE_SET_CAP) {
    return { distinctAtLeast: counts.size };
  }
  if (counts.size === 0) return {};
  return { valueSet: renderValueSet(counts) };
}

/**
 * Merges two signatures' range halves. One non-numeric value voids a
 * SINGLE replay's range rather than being dropped (`censussignature.go`'s
 * own rule); the merge applies the same force across replays — if EITHER
 * side ever saw a non-numeric value for this property, the accumulated
 * range is void too, and the reason travels with it.
 */
function mergeRange(
  existing:
    | Pick<CensusPropertySignature, "min" | "max" | "rangeUnavailable">
    | undefined,
  incoming: Pick<CensusPropertySignature, "min" | "max" | "rangeUnavailable">,
): Pick<CensusPropertySignature, "min" | "max" | "rangeUnavailable"> {
  const reason = existing?.rangeUnavailable ?? incoming.rangeUnavailable;
  if (reason !== undefined) {
    return { rangeUnavailable: reason };
  }
  if (existing?.min === undefined && incoming.min === undefined) return {};
  const min =
    existing?.min === undefined
      ? incoming.min
      : incoming.min === undefined
        ? existing.min
        : Math.min(existing.min, incoming.min);
  const max =
    existing?.max === undefined
      ? incoming.max
      : incoming.max === undefined
        ? existing.max
        : Math.max(existing.max, incoming.max);
  return { min, max };
}

/**
 * A class's own sample count (`census.samples` in Go, not re-exposed on
 * `censusClassJSON` directly). Every property of one class shares the SAME
 * `ofSamples` denominator (`renderPropertySignature`'s `ofSamples`
 * parameter is `census.samples`, applied uniformly) — reading it off any
 * one property is exact, and the max guards the edge case of an empty
 * `properties` map (a class touched but never sampled).
 */
function classSampleCount(censusClass: CensusClass): number {
  let max = 0;
  for (const signature of Object.values(censusClass.properties)) {
    if (signature.ofSamples > max) max = signature.ofSamples;
  }
  return max;
}

export interface EntityMergeInput {
  previous: EntityObservedColumn | undefined;
  census: CensusDocument;
  /** `YYYY-MM-DD` — a parameter, never `new Date()` (rule 6). */
  observedOn: string;
}

export interface EntityMergeResult {
  merged: EntityObservedColumn;
  alreadyMerged: boolean;
}

/**
 * mergeEntityObservation — layer 2's merge (Task 4, 01.3-11). Same six
 * rules `mergeCombatLogObservation` implements (module header), applied to
 * the class→property nesting entity data carries instead of the flat
 * type→field shape combat log uses. Shares that function's idempotency
 * ledger SEPARATELY (this module's own `replays` list) — a replay merged
 * into the combat-log artifact is not thereby merged into the entity one;
 * the two layers are independent artifacts fed by the same census document.
 */
export function mergeEntityObservation({
  previous,
  census,
  observedOn,
}: EntityMergeInput): EntityMergeResult {
  validateCensus(census);
  if (census.entities === undefined || census.sampling === undefined) {
    throw new CensusValidationError(
      "entities or sampling is missing — was this census built by a " +
        "parser older than Task 1/2 (01.3-11)?",
    );
  }
  const { replay, gameBuild } = census.source;
  if (gameBuild === 0) {
    throw new UnkeyableObservationError(replay);
  }

  const base = previous ?? emptyEntityObservedColumn();
  if (base.replays.some((entry) => entry.replay === replay)) {
    // Rule 2 — idempotent by replay identity, same as the combat-log merge.
    return { merged: base, alreadyMerged: true };
  }

  const classes: Record<string, AccumulatedEntityClass> = { ...base.classes };
  for (const [className, censusClass] of Object.entries(census.entities)) {
    const existingClass = classes[className] ?? {
      byBuild: [],
      properties: {},
    };
    const samples = classSampleCount(censusClass);
    const byBuild = upsertBuildRow<EntityClassBuildObservation>(
      existingClass.byBuild,
      gameBuild,
      observedOn,
      (row) =>
        row === undefined
          ? {
              build: gameBuild,
              replays: 1,
              entities: censusClass.entities,
              updates: censusClass.updates,
              samples,
              firstSeen: observedOn,
              lastSeen: observedOn,
            }
          : {
              build: gameBuild,
              replays: row.replays + 1,
              entities: row.entities + censusClass.entities,
              updates: row.updates + censusClass.updates,
              samples: row.samples + samples,
              firstSeen: row.firstSeen,
              lastSeen: laterDate(row.lastSeen, observedOn),
            },
    );

    const properties: Record<
      string,
      { byBuild: EntityPropertyBuildObservation[] }
    > = { ...existingClass.properties };
    for (const [propName, signature] of Object.entries(
      censusClass.properties,
    )) {
      const existingRows = properties[propName]?.byBuild ?? [];
      properties[propName] = {
        byBuild: upsertBuildRow<EntityPropertyBuildObservation>(
          existingRows,
          gameBuild,
          observedOn,
          (row) => {
            if (
              row !== undefined &&
              row.signatureMode !== signature.signatureMode
            ) {
              throw new SignatureModeMismatchError(
                className,
                propName,
                row.signatureMode,
                signature.signatureMode,
              );
            }
            return {
              build: gameBuild,
              replays: (row?.replays ?? 0) + 1,
              presentOn: (row?.presentOn ?? 0) + signature.presentOn,
              ofSamples: (row?.ofSamples ?? 0) + signature.ofSamples,
              signatureMode: signature.signatureMode,
              sample: row?.sample ?? signature.sample,
              ...mergeValueSet(row, signature),
              ...mergeRange(row, signature),
              firstSeen: row?.firstSeen ?? observedOn,
              lastSeen:
                row === undefined
                  ? observedOn
                  : laterDate(row.lastSeen, observedOn),
            };
          },
        ),
      };
    }
    classes[className] = { byBuild, properties };
  }

  const merged: EntityObservedColumn = {
    replays: [
      ...base.replays,
      { replay, gameBuild, mergedAt: observedOn },
    ].sort((a, b) => a.replay.localeCompare(b.replay)),
    classes,
  };
  return { merged, alreadyMerged: false };
}

// --- LAYER 2: entities — render (Task 4, 01.3-11, D-01/D-04) --------------

/**
 * "full" (D-08's whole signature) for the classes the extractor already
 * treats as Dota-domain gameplay state, "namesOnly" (names plus fill
 * counts) for everything else — D-04's segregation, applied to layer 2.
 *
 * **Measured deviation from the plan's literal "CDOTA-prefixed" rule (Task
 * 4, 01.3-11), using the size gate's own two named levers.** The plan text
 * reads "a class whose name starts with CDOTA is Dota-domain"; measured on
 * the probe replay (`8916184747.dem.bz2`, adaptive census, one replay),
 * that rule marks 409 of 426 classes (96%) "full" — `CDOTA_Ability_*` (170
 * classes, one per spell) and `CDOTA_Item_*` (178 classes, one per item)
 * dominate, because Source 2 gives every individual ability and item its
 * own entity class. Rendered at ONE replay's worth of accumulation, that
 * produces a **31,579,177-byte (31.5 MB) artifact — over FIVE TIMES the 6
 * MB halt bound before a single one of the other fifteen replays is even
 * merged.** This is the "CDOTA-prefix ⇒ Dota-domain gameplay" assumption
 * meeting the Source 2 entity-naming convention where per-ability and
 * per-item classes vastly outnumber core gameplay-state classes — an
 * instrument trap in this phase's own established pattern (see
 * `01.3-08-PLAN.md`'s coverage-gate finding).
 *
 * The size-gate's own halt message names two levers: "narrow
 * `signatureScope`, or lower `censusValueSetCap`". `censusValueSetCap` is
 * Task 1's completed decision (`census.go`, set to 32 with its own
 * fire-rate-free cost-knob justification) and is not revisited here.
 * `signatureScope` is narrowed instead — see the SECOND measured finding
 * below for why a PREFIX rule (even a narrowed one) still isn't enough.
 *
 * **Second measured finding: a hero-PREFIX rule still grows unboundedly
 * across a multi-replay corpus.** The first narrowing (this comment's
 * history) matched any `CDOTA_Unit_Hero_*` class — bounded on ONE replay
 * (12 full classes, 3,594 pairs), but each of the sixteen on-disk replays
 * is a DIFFERENT match with different hero picks: merging replay 1 (10
 * heroes) then replay 2 (10 DIFFERENT heroes, only some overlapping) grew
 * the full-signature population to 20 classes and 6.18 MB; **replay 3
 * pushed a WRITE ATTEMPT to 7,941,777 bytes and the size gate correctly
 * HALTED it** (`replay:reparse-local -- --census-only`, 2026-08-25 —
 * `8916184798: FAILED — HALT: ... would be 7,941,777 bytes, over the
 * 6,291,456-byte bound`), refusing the write exactly as designed rather
 * than committing over the bound. Dota has ~126 heroes; a corpus of
 * sixteen matches can plausibly touch most of them, so "any hero class" is
 * not a bounded population the way "the three classes `censusMatches`
 * treats as its default focus" reads at first — it is bounded PER REPLAY
 * and unbounded ACROSS a corpus.
 *
 * **The fix: a CLOSED set, not a prefix.** `FULL_SIGNATURE_CLASSES` below
 * is exactly the ten hero classes the exhaustive reference measurement
 * itself covers (`EXHAUSTIVE_RUN_FOCUS`, `replayInventory.ts` —
 * `CDOTA_Unit_Hero_Broodmother` through `..._Venomancer`, the probe
 * replay's own roster) plus `CDOTA_PlayerResource`/`CDOTAGamerulesProxy` —
 * twelve classes, forever, regardless of which heroes any later replay
 * picks. This is not arbitrary: it is the SAME twelve a reader can
 * cross-reference against the sampling block's own three-way key-union
 * measurement, which is a stronger property than "whichever heroes
 * happened to appear first." Every OTHER hero a later replay introduces
 * gets `namesOnly` — still named and counted (D-04), just without the
 * expensive signature halves — exactly like any other engine or
 * ability/item class.
 */
export type EntitySignatureScope = "full" | "namesOnly";

/**
 * The twelve classes carrying the full D-08 signature — a CLOSED set (see
 * this file's own comment above for why a prefix rule was tried and
 * measured to grow unboundedly across a multi-replay corpus). The ten
 * heroes are exactly `EXHAUSTIVE_RUN_FOCUS`'s own roster
 * (`replayInventory.ts`) — the probe replay's ten hero classes, the SAME
 * ones the sampling-step measurement covers.
 */
const FULL_SIGNATURE_CLASSES = new Set([
  "CDOTA_PlayerResource",
  "CDOTAGamerulesProxy",
  "CDOTA_Unit_Hero_Broodmother",
  "CDOTA_Unit_Hero_Centaur",
  "CDOTA_Unit_Hero_DeathProphet",
  "CDOTA_Unit_Hero_Hoodwink",
  "CDOTA_Unit_Hero_PhantomAssassin",
  "CDOTA_Unit_Hero_Pudge",
  "CDOTA_Unit_Hero_SkeletonKing",
  "CDOTA_Unit_Hero_Spectre",
  "CDOTA_Unit_Hero_Techies",
  "CDOTA_Unit_Hero_Venomancer",
]);

/**
 * `extra` is the entity census widening's own door (01.7-04, D-23) into this
 * otherwise-closed function — a SECOND closed set, additive to
 * `FULL_SIGNATURE_CLASSES`, supplied by the CALLER rather than hardcoded
 * here. `renderEntityInventory` is what actually persists a widened class:
 * once it renders a class `full`, `entityCountsOf`'s own re-read of THAT
 * artifact reports it `full` again, so every caller of `renderEntityInventory`
 * (`replayInventory.ts`'s `createInventoryObserver`/`measureSampling`/`main`)
 * passes `currentFullSignatureClasses(existingArtifact)` as `extra` — a
 * self-referential ratchet, never a live prefix rule, so a class widened
 * once by `entityCensusWiden.ts` stays `full` on every ordinary re-render
 * afterward without this function's own closed set ever growing.
 */
export function entityClassSignatureScope(
  className: string,
  extra?: ReadonlySet<string>,
): EntitySignatureScope {
  return FULL_SIGNATURE_CLASSES.has(className) ||
    (extra?.has(className) ?? false)
    ? "full"
    : "namesOnly";
}

/**
 * Every class the LAST render of `artifact` already marked
 * `signatureScope: "full"` — the read half of the ratchet
 * `entityClassSignatureScope`'s `extra` parameter implements. Returns `[]`
 * for `undefined` (no artifact yet) rather than throwing, since every
 * caller already has its own "no artifact" branch.
 */
export function currentFullSignatureClasses(
  artifact: EntityInventory | undefined,
): string[] {
  if (artifact === undefined) return [];
  return Object.entries(artifact.classes)
    .filter(([, entry]) => entry.signatureScope === "full")
    .map(([name]) => name);
}

export interface EntityPropertyInventoryEntry {
  declared: string;
  observed: { byBuild: EntityPropertyBuildObservation[] } | null;
  read: boolean;
}

export interface EntityClassInventoryEntry {
  declared: string;
  observed: { byBuild: EntityClassBuildObservation[] } | null;
  signatureScope: EntitySignatureScope;
  /**
   * Every property name ever observed on this class, sorted — present
   * regardless of `signatureScope` (cheap: bare strings, no repeated
   * per-row structure) so a `namesOnly` class stays "named and counted"
   * (D-04) even though `properties` below is empty for it. See
   * `renderEntityInventory`'s own comment for the measured byte-cost
   * reasoning.
   */
  propertyNames: string[];
  /** Populated ONLY for `signatureScope: "full"` classes — see `renderEntityInventory`. */
  properties: Record<string, EntityPropertyInventoryEntry>;
}

export interface EntityInventory {
  $comment: string[];
  generatedOn: string;
  declared: string;
  declaredReason: string;
  sampling: CensusSampling;
  classes: Record<string, EntityClassInventoryEntry>;
  observed: {
    replays: LedgerEntry[];
  };
  /** D-09's recorded-halt ledger — see `InventoryAcknowledgement`. */
  acknowledgements: InventoryAcknowledgement[];
}

export interface RenderEntityInput {
  accumulated: EntityObservedColumn;
  /**
   * Every `m_`-prefixed key-path literal `extractEntityPropertyLiterals`
   * found in the parser's own source (Task 3, 01.3-11) — I/O lives in the
   * caller script; this module only reasons about the resulting strings.
   */
  readPatterns: readonly string[];
  /** The exhaustive reference run's OWN `sampling` block, verbatim — the merge over 16 adaptive replays never measures `sampled`/`exhaustive`, so this field always comes from that separate, single-replay run. */
  sampling: CensusSampling;
  generatedOn: string;
  /** D-09's recorded halts, carried through — see `RenderInput.acknowledgements`. */
  acknowledgements?: readonly InventoryAcknowledgement[];
  /**
   * The entity census widening's own door (01.7-04, D-23) — every class name
   * that should ALSO render `signatureScope: "full"` beyond the closed
   * twelve, additive to `FULL_SIGNATURE_CLASSES`. Every call site in this
   * repo passes `currentFullSignatureClasses(existingArtifact)` so a class
   * widened once stays widened on every later render — see
   * `entityClassSignatureScope`'s own doc comment for the ratchet this
   * implements. Defaults to `[]`, so every call site written before this
   * parameter existed is byte-identical.
   */
  extraFullSignatureClasses?: readonly string[];
}

/**
 * renderEntityInventory joins layer 2's three columns (Task 4, 01.3-11,
 * D-01). `declared` is the constant `ENTITY_DECLARED` on every row — D-03's
 * whole point — and `read` is recomputed from `readPatterns` on every
 * render (rule 4), never merged.
 */
export function renderEntityInventory({
  accumulated,
  readPatterns,
  sampling,
  generatedOn,
  acknowledgements = [],
  extraFullSignatureClasses = [],
}: RenderEntityInput): EntityInventory {
  const extraFullSet = new Set(extraFullSignatureClasses);
  const classes: Record<string, EntityClassInventoryEntry> = {};
  for (const className of Object.keys(accumulated.classes).sort()) {
    const accClass = accumulated.classes[className];
    if (accClass === undefined) continue;
    const scope = entityClassSignatureScope(className, extraFullSet);
    const propNames = Object.keys(accClass.properties).sort();
    const properties: Record<string, EntityPropertyInventoryEntry> = {};
    // Measured 2026-08-25 (Task 4, 01.3-11): a per-property row carries the
    // MANDATORY `declared` string (D-03, ~52 bytes, verified on every row
    // that exists) plus its own `observed`/`read` structure — repeating
    // that shape across the ~42,500 namesOnly-scope pairs a single replay
    // already produces renders to 25.8 MB pretty / 13 MB minified, well
    // over the 6 MB halt bound, from the MANDATORY per-row cost alone. A
    // `namesOnly` class therefore carries its property NAMES (still named,
    // still counted — D-04's "nothing dropped") without a per-property row
    // for each: `propertyNames` below IS the "names plus" half of "names
    // plus presentOn/ofSamples", and the class's OWN `observed` block
    // already carries the class-level `updates`/`samples` aggregate. Only
    // `full`-scope classes (the twelve `entityClassSignatureScope` now
    // selects) get a per-property row.
    if (scope === "full") {
      for (const propName of propNames) {
        const rows = accClass.properties[propName]?.byBuild ?? [];
        properties[propName] = {
          declared: ENTITY_DECLARED,
          observed: { byBuild: rows },
          read: isPropertyRead(propName, readPatterns),
        };
      }
    }
    classes[className] = {
      declared: ENTITY_DECLARED,
      observed: { byBuild: accClass.byBuild },
      signatureScope: scope,
      propertyNames: propNames,
      properties,
    };
  }
  return {
    $comment: [
      "GENERATED (Task 4, 01.3-11) by apps/api/src/corpus/inventoryMerge.ts.",
      "Never hand-edited. Re-render with `pnpm replay:inventory`.",
      "",
      "Three columns per entity class and per property: `declared` x",
      "`observed` (accumulated across every replay merged into this",
      "artifact, keyed by game build, never erasing) x `read`",
      "(derived from the parser's own source, apps/api/src/corpus/entityReadSet.ts).",
      "",
      `declared is the literal string "${ENTITY_DECLARED}" on every row —`,
      "never a blank, never null. Unlike layer 1's declared column, this one",
      "is not a real membership test: manta v1.5.0 keeps class/serializer/field",
      "unexported and Entity.Map() is the only public door, so the",
      "serializer's declared set is genuinely out of reach. See",
      "`declaredReason` below for the two facts kept separate.",
      "",
      "read may UNDERSTATE what the parser reads and can never OVERSTATE it",
      "(entityReadSet.ts's own TSDoc) — read: false is a prompt to check by",
      "hand, never a proof of absence.",
      "",
      "signatureScope: `full` (fill rate, cardinality, range, one row per",
      "property) for a CLOSED set of twelve classes — the same ten heroes",
      "the sampling-step measurement covers, plus CDOTA_PlayerResource and",
      "CDOTAGamerulesProxy; `namesOnly` (propertyNames only, no",
      "per-property row) for every other class. TWO measured deviations",
      "from the plan's literal text got here (01.3-11 Task 4): (1) a",
      'literal "every CDOTA-prefixed class is full" rule marks 409 of 426',
      "classes full and renders one replay to 31.5 MB (over 5x the 6 MB",
      "bound), because Source 2 gives every ability/item its own class;",
      '(2) narrowing to "any CDOTA_Unit_Hero_* class" still grows',
      "unboundedly across a multi-replay corpus — replay 3 of 16 pushed a",
      "write attempt to 7,941,777 bytes and the size gate correctly halted",
      "it, because each replay is a different match with different hero",
      "picks. A CLOSED set fixes both: bounded regardless of corpus size.",
      "Nothing is dropped either way — propertyNames still names and",
      "counts every namesOnly property.",
      "",
      "The entity census widening (01.7-04, D-23) can grow the full-scope",
      "population beyond these twelve, in named tiers under a pre-registered",
      "budget (docs/REPLAY-FIELD-BARS.md § The entity census widening",
      "(D-23)). A class widened this way stays full on every later render —",
      "see entityClassSignatureScope's own doc comment for the ratchet.",
      "",
      "The sampling block is the ONE exhaustive reference run's own",
      "measurement (Task 2, 01.3-11) — not derived from the merge below,",
      "which only ever runs in adaptive mode.",
      "",
      "`observed: null` means: never observed on any replay merged into",
      "this artifact. It is NOT a statement that the property does not",
      'exist -- a name Valve stops sending becomes "last seen build N"',
      "instead of silently vanishing (D-02, ADR-0013: replays die in under",
      "57 days and cannot be re-acquired).",
      "",
      "Nothing here is given a MEANING. A bounded value set is a value set,",
      "never an enum; a numeric range is a range, never a unit -- this",
      "parser has twice read a field as the thing its name suggested and",
      "been wrong (`value` on a death entry is not gold; `is_target_hero`",
      "is false on a purchase whose target IS the buying hero).",
      "",
      "This file is an INVENTORY, not a licence: a property earns BANKING",
      "by naming the question it answers first (D-16,",
      'docs/REPLAY-INVENTORY.md § "The rule this section must not be read',
      'as licensing").',
      "",
      "acknowledgements: D-09's recorded halts. An entry applies ONLY to",
      "the exact set difference it names (build, appeared, disappeared,",
      'signature rows -- "ClassName.propertyName" keys) and FAILS the drift',
      "check (inventoryDrift.ts) the moment that difference stops matching",
      "-- the same falsifiability ABSENT_BY_RECORD already carries",
      "(apps/api/src/scripts/docsFieldAudit.ts).",
    ],
    generatedOn,
    declared: ENTITY_DECLARED,
    declaredReason: ENTITY_DECLARED_REASON,
    sampling,
    classes,
    observed: {
      replays: [...accumulated.replays].sort((a, b) =>
        a.replay.localeCompare(b.replay),
      ),
    },
    acknowledgements: sortedAcknowledgements(acknowledgements),
  };
}

/**
 * The NAMES projection of a rendered entity inventory — the half that goes
 * into git (ADR-0030). Same shape as the full render, so every reader that
 * only ever looked at `classes[*].propertyNames`, `signatureScope` or the
 * class-level `observed.byBuild` keeps working unchanged; the difference is
 * that every class's per-property `properties` map is EMPTY here. Those
 * per-property rows are the value statistics every merged replay rewrites,
 * and they stay in the accumulator under `data/` (`ENTITY_VALUES_FILE`).
 *
 * Round-trip guarantee: `entityAccumulatedFromArtifact` (replayInventory.ts)
 * already seeds an empty `byBuild` for every `propertyNames` entry, so a
 * fresh clone that has only this projection re-accumulates statistics from
 * zero WITHOUT losing a single name — the projection is a valid seed, not a
 * dead end. `signatureScope` is kept verbatim so the widening ratchet
 * (`currentFullSignatureClasses`) reads the same answer from either file.
 */
export function projectEntityNames(rendered: EntityInventory): EntityInventory {
  const classes: Record<string, EntityClassInventoryEntry> = {};
  for (const [className, cls] of Object.entries(rendered.classes)) {
    classes[className] = { ...cls, properties: {} };
  }
  return {
    ...rendered,
    $comment: [
      "NAMES PROJECTION (ADR-0030). This committed file carries every entity",
      "class, every property name observed on it, and the class-level build",
      "ledger — and NO per-property value statistics: `properties` is empty",
      "on every class by construction. The full accumulator with presentOn /",
      `ofSamples / valueSet / min / max lives at ${ENTITY_VALUES_FILE}`,
      "(uncommitted; regenerable from the preserved .dem files via",
      "`pnpm replay:reparse-local -- --census-only`). A tool that needs",
      "values opens that file; a tool that needs names opens this one.",
      "",
      ...rendered.$comment,
    ],
    classes,
  };
}

// --- LAYER 3: messages — accumulate (Task 2, 01.3-12, D-01/D-02/D-04) -----

/**
 * One callback's observation history for ONE game build — the layer-3
 * analogue of `TypeBuildObservation`. `sampledOccurrences` is present only
 * when the census that produced this row carried it (the pre-registered
 * budget cap engaged) — omitted, never zero, on the shipped uncapped
 * default.
 */
export interface MessageCallbackBuildObservation {
  build: number;
  replays: number;
  occurrences: number;
  sampledOccurrences?: number;
  firstSeen: string;
  lastSeen: string;
}

/** One game event's fire-count history for ONE game build. */
export interface GameEventBuildObservation {
  build: number;
  replays: number;
  fires: number;
  firstSeen: string;
  lastSeen: string;
}

interface AccumulatedMessageCallback {
  // The "declared" half (message/enum/family/domain/read/declared) is
  // RECOMPUTED from the incoming census on every successful merge (rule
  // 4) — never itself accumulated. It carries forward untouched across a
  // re-render that merges no new replay, the same way layer 1/2 already
  // do, because every field of DeclaredMessages this repo's own generator
  // renders is a property of the pinned library and the parser's own
  // source, never of any one replay.
  message: string;
  enum: string;
  family: string;
  domain: boolean;
  read: boolean;
  declared: Record<string, CensusDeclaredMessageField>;
  // The "observed" half — ACCUMULATED, build-keyed, never erasing (rules
  // 1-3). A callback with occurrences: 0 on a given census contributes NO
  // byBuild row for that census — occurrences: 0 means "declared, not
  // observed on THIS replay", the same distinction `observed: null` makes
  // for a callback never observed on ANY merged replay.
  byBuild: MessageCallbackBuildObservation[];
  /**
   * Per-field-path accumulation, flat (not build-split) — a deliberate
   * simplification from layer 1/2's per-build field history: nothing in
   * this plan's acceptance criteria or verify gates needs a field's
   * fill-rate broken out BY BUILD, only that it survive accumulation
   * (rules 1/3) and never expand into a second merge algorithm. `setOn`
   * sums across every replay this callback was ever merged from;
   * `sample` keeps the FIRST value ever seen, on `renderPropertySignature`'s
   * own "first sample" idiom.
   */
  fields: Record<string, { setOn: number; sample: string }>;
}

interface AccumulatedGameEvent {
  // eventId/keys are RECOMPUTED from the latest census that declared this
  // event (rule 4) — a manta/build change could in principle alter a
  // key's wire type, and the latest reading is the one worth trusting;
  // the NAME itself is what rule 3 protects from erasure, via this map's
  // own key.
  eventId: number;
  keys: { name: string; wireType: number }[];
  byBuild: GameEventBuildObservation[];
}

/**
 * MessageObservedColumn is layer 3's ACCUMULATED, UNRENDERED state —
 * entities' `EntityObservedColumn` own shape, widened for messages' two
 * sections (callbacks, game events) and the two library-level facts
 * (`manta`, `gameEventsRead`) that travel with the LATEST merged census
 * rather than being accumulated themselves.
 */
export interface MessageObservedColumn {
  replays: LedgerEntry[];
  /** The manta version the LATEST merged census was rendered from (rule 4: recomputed, never accumulated). */
  manta: string;
  /** `GameEventNamesRead` as the LATEST merged census reported it (rule 4). Empty today — nothing in this repo registers a handler. */
  gameEventsRead: string[];
  callbacks: Record<string, AccumulatedMessageCallback>;
  gameEvents: Record<string, AccumulatedGameEvent>;
}

function emptyMessageObservedColumn(): MessageObservedColumn {
  return {
    replays: [],
    manta: "",
    gameEventsRead: [],
    callbacks: {},
    gameEvents: {},
  };
}

export interface MessageMergeInput {
  previous: MessageObservedColumn | undefined;
  census: CensusDocument;
  /** `YYYY-MM-DD` — a parameter, never `new Date()` (rule 6). */
  observedOn: string;
}

export interface MessageMergeResult {
  merged: MessageObservedColumn;
  alreadyMerged: boolean;
}

/**
 * mergeMessageObservation — layer 3's merge (Task 2, 01.3-12). Same six
 * rules `mergeCombatLogObservation`/`mergeEntityObservation` implement
 * (module header), applied to the callback→field and event→build shapes
 * `messagecensus.go` produces. Refuses a census with no `messages`
 * section — an ORDINARY census (built without `--census-messages`) never
 * registers the 282 callbacks at all, so its silence on this section is
 * not a fact about the replay and must not be merged as "zero messages
 * observed".
 */
export function mergeMessageObservation({
  previous,
  census,
  observedOn,
}: MessageMergeInput): MessageMergeResult {
  validateCensus(census);
  if (census.messages === undefined) {
    throw new CensusValidationError(
      "messages is missing — was this census built without --census-messages?",
    );
  }
  const { replay, gameBuild } = census.source;
  if (gameBuild === 0) {
    throw new UnkeyableObservationError(replay);
  }

  const base = previous ?? emptyMessageObservedColumn();
  if (base.replays.some((entry) => entry.replay === replay)) {
    // Rule 2 — idempotent by replay identity, same as layers 1/2.
    return { merged: base, alreadyMerged: true };
  }

  const callbacks: Record<string, AccumulatedMessageCallback> = {
    ...base.callbacks,
  };
  for (const [callback, row] of Object.entries(census.messages.callbacks)) {
    const existing = callbacks[callback];
    const fields: Record<string, { setOn: number; sample: string }> = {
      ...existing?.fields,
    };
    for (const [path, observation] of Object.entries(row.fields)) {
      const prior = fields[path];
      fields[path] = {
        setOn: (prior?.setOn ?? 0) + observation.setOn,
        sample: prior?.sample ?? observation.sample,
      };
    }

    let byBuild = existing?.byBuild ?? [];
    if (row.occurrences > 0) {
      byBuild = upsertBuildRow<MessageCallbackBuildObservation>(
        byBuild,
        gameBuild,
        observedOn,
        (prevRow) => {
          const sampled =
            row.sampledOccurrences === undefined
              ? prevRow?.sampledOccurrences
              : (prevRow?.sampledOccurrences ?? 0) + row.sampledOccurrences;
          return {
            build: gameBuild,
            replays: (prevRow?.replays ?? 0) + 1,
            occurrences: (prevRow?.occurrences ?? 0) + row.occurrences,
            ...(sampled !== undefined ? { sampledOccurrences: sampled } : {}),
            firstSeen: prevRow?.firstSeen ?? observedOn,
            lastSeen:
              prevRow === undefined
                ? observedOn
                : laterDate(prevRow.lastSeen, observedOn),
          };
        },
      );
    }

    callbacks[callback] = {
      message: row.message,
      enum: row.enum,
      family: row.family,
      domain: row.domain,
      read: row.read,
      declared: row.declared,
      byBuild,
      fields,
    };
  }

  const gameEvents: Record<string, AccumulatedGameEvent> = {
    ...base.gameEvents,
  };
  for (const [name, declaration] of Object.entries(
    census.messages.gameEvents.declared.events,
  )) {
    const existing = gameEvents[name];
    const fires = census.messages.gameEvents.observed[name] ?? 0;
    let byBuild = existing?.byBuild ?? [];
    if (fires > 0) {
      byBuild = upsertBuildRow<GameEventBuildObservation>(
        byBuild,
        gameBuild,
        observedOn,
        (prevRow) =>
          prevRow === undefined
            ? {
                build: gameBuild,
                replays: 1,
                fires,
                firstSeen: observedOn,
                lastSeen: observedOn,
              }
            : {
                build: gameBuild,
                replays: prevRow.replays + 1,
                fires: prevRow.fires + fires,
                firstSeen: prevRow.firstSeen,
                lastSeen: laterDate(prevRow.lastSeen, observedOn),
              },
      );
    }
    gameEvents[name] = {
      eventId: declaration.eventId,
      keys: declaration.keys,
      byBuild,
    };
  }

  const merged: MessageObservedColumn = {
    replays: [
      ...base.replays,
      { replay, gameBuild, mergedAt: observedOn },
    ].sort((a, b) => a.replay.localeCompare(b.replay)),
    manta: census.messages.manta,
    gameEventsRead: [...census.messages.gameEvents.read].sort(),
    callbacks,
    gameEvents,
  };
  return { merged, alreadyMerged: false };
}

// --- LAYER 3: messages — render (Task 2, 01.3-12, D-01/D-04) --------------

export interface MessageInventoryEntry {
  message: string;
  enum: string;
  family: string;
  domain: boolean;
  read: boolean;
  declared: Record<string, CensusDeclaredMessageField>;
  observed: { byBuild: MessageCallbackBuildObservation[] } | null;
  fields: Record<string, { setOn: number; sample: string }>;
}

export interface GameEventInventoryEntry {
  eventId: number;
  keys: { name: string; wireType: number }[];
  observed: { byBuild: GameEventBuildObservation[] } | null;
}

export interface MessageInventory {
  $comment: string[];
  generatedOn: string;
  manta: string;
  messages: Record<string, MessageInventoryEntry>;
  gameEvents: {
    declared: {
      note: string;
      events: Record<
        string,
        { eventId: number; keys: { name: string; wireType: number }[] }
      >;
    };
    observed: Record<string, { byBuild: GameEventBuildObservation[] }>;
    read: string[];
  };
  observed: {
    replays: LedgerEntry[];
  };
  /** D-09's recorded-halt ledger — see `InventoryAcknowledgement`. */
  acknowledgements: InventoryAcknowledgement[];
}

export interface RenderMessageInput {
  accumulated: MessageObservedColumn;
  /** `YYYY-MM-DD` — the render's own clock, separate from any merge's `observedOn`. */
  generatedOn: string;
  /** D-09's recorded halts, carried through — see `RenderInput.acknowledgements`. */
  acknowledgements?: readonly InventoryAcknowledgement[];
}

/**
 * renderMessageInventory joins layer 3's three columns (Task 2, 01.3-12,
 * D-01/D-04). `message`/`enum`/`family`/`domain`/`read`/`declared` are
 * RECOMPUTED here from whatever the accumulate step last saw (rule 4);
 * `observed` is the accumulated, build-keyed history, `null` for a
 * callback declared but never observed on any merged replay — the same
 * distinction `observed: null` carries in layers 1 and 2.
 */
export function renderMessageInventory({
  accumulated,
  generatedOn,
  acknowledgements = [],
}: RenderMessageInput): MessageInventory {
  const messages: Record<string, MessageInventoryEntry> = {};
  for (const callback of Object.keys(accumulated.callbacks).sort()) {
    const row = accumulated.callbacks[callback];
    if (row === undefined) continue;
    messages[callback] = {
      message: row.message,
      enum: row.enum,
      family: row.family,
      domain: row.domain,
      read: row.read,
      declared: row.declared,
      observed: row.byBuild.length === 0 ? null : { byBuild: row.byBuild },
      fields: row.fields,
    };
  }

  const declaredEvents: Record<
    string,
    { eventId: number; keys: { name: string; wireType: number }[] }
  > = {};
  const observedEvents: Record<
    string,
    { byBuild: GameEventBuildObservation[] }
  > = {};
  for (const name of Object.keys(accumulated.gameEvents).sort()) {
    const event = accumulated.gameEvents[name];
    if (event === undefined) continue;
    declaredEvents[name] = { eventId: event.eventId, keys: event.keys };
    if (event.byBuild.length > 0) {
      observedEvents[name] = { byBuild: event.byBuild };
    }
  }

  return {
    $comment: [
      "GENERATED (Task 2, 01.3-12) by apps/api/src/corpus/inventoryMerge.ts.",
      "Never hand-edited. Re-render with `pnpm replay:inventory -- --emit-messages`.",
      "",
      "Three columns per CALLBACK (never per message TYPE — 282 callbacks",
      "share only 281 distinct types, see OnCDemoSignonPacket/OnCDemoPacket)",
      "and per field: `declared` (the pinned manta proto, reflected — no",
      "replay needed, present for ALL 282 rows including the ones no",
      "replay ever carried) x `observed` (accumulated across every replay",
      "merged into this artifact, keyed by game build, never erasing) x",
      "`read` (derived from the parser's own source,",
      "internal/gen/messages.ScanReadSites).",
      "",
      "`family`/`domain` are the D-04 segregation: `family` is the",
      "declaring enum manta itself names in its own doc comment; `domain`",
      'is `family === "EDotaUserMessages"` and nothing else — a LABEL,',
      "never a filter. Engine plumbing is kept, never dropped.",
      "",
      "`gameEvents` is the OnGameEvent mechanism, inventoried as its own",
      "sibling section rather than folded into the 282 — its `declared`",
      "column is a RUNTIME one (the replay's own",
      "CMsgSource1LegacyGameEventList descriptor table), a different kind",
      "of declaration than the proto membership test the 282 callbacks",
      "above use, and it accumulates as a union across every merged",
      "replay, never erasing an event a later replay's descriptor table",
      "omits.",
      "",
      "`observed: null` means: never observed on any replay merged into",
      "this artifact. It is NOT a statement that the callback or event",
      "does not exist -- a name Valve stops sending becomes silent rather",
      "than deleted (D-02, ADR-0013: replays die in under 57 days and",
      "cannot be re-acquired).",
      "",
      "Nothing here is given a MEANING. Names, counts, builds and dates --",
      "the standing rule this parser has been bitten by twice already",
      "(`value` on a death entry is not gold; `is_target_hero` is false on",
      "a purchase whose target IS the buying hero). A game-event key's",
      "WIRE TYPE stays an integer, never manta's own unexported label.",
      "",
      "Nothing from this layer is BANKED: no contract.json entry, no zod",
      "schema, no packages/core type, no DERIVED_STREAMS entry, no",
      "database column, no migration, no PARSER_VERSION bump. This phase",
      "inventories layer 3 and stops there.",
      "",
      "acknowledgements: D-09's recorded halts. An entry applies ONLY to",
      "the exact set difference it names and FAILS the drift check",
      "(inventoryDrift.ts) the moment that difference stops matching -- the",
      "same falsifiability ABSENT_BY_RECORD already carries",
      "(apps/api/src/scripts/docsFieldAudit.ts).",
    ],
    generatedOn,
    manta: accumulated.manta,
    messages,
    gameEvents: {
      declared: {
        note:
          "declared AT RUNTIME by a replay's own CMsgSource1LegacyGameEventList " +
          "descriptor table — the proto itself declares NO game-event names at " +
          'all; this is D-03\'s "unavailable" convention applied a second time, ' +
          "to a different kind of declaration than the proto membership test the " +
          "282 callbacks above use. The union below accumulates across every " +
          "merged replay and never erases an event a later replay's descriptor " +
          "table omits.",
        events: declaredEvents,
      },
      observed: observedEvents,
      read: accumulated.gameEventsRead,
    },
    observed: {
      replays: [...accumulated.replays].sort((a, b) =>
        a.replay.localeCompare(b.replay),
      ),
    },
    acknowledgements: sortedAcknowledgements(acknowledgements),
  };
}

// --- the index scaffold (D-05) ----------------------------------------------

export type InventoryLayerName = "combatLog" | "entities" | "messages";

/**
 * INVENTORY_LAYERS is the ONE place a layer is registered. Plans 11
 * (entities) and 12 (messages) fill their rows here rather than adding
 * their own arrays — a second registry would be a second place a layer
 * could be declared and forgotten in the other.
 */
/**
 * ADR-0030: the entity layer is TWO files rendered from ONE accumulation.
 * `file` (in git) carries the NAMES — every class, every property name,
 * which builds saw them — and is what the «declared / observed / neither»
 * rule and `pnpm docs:field-audit` need. `valuesFile` (under `data/`, never
 * committed) is the full accumulator with every per-property value
 * statistic (`presentOn`, `ofSamples`, `valueSet`, `min`/`max`, `sample`),
 * which every merged replay REWRITES across every property it touches —
 * measured 2026-09-02 at ~600,000 changed lines per merged replay, on a
 * 59 MB file. Readers that need values open `valuesFile`; readers that
 * need names open `file`.
 */
export const ENTITY_VALUES_FILE =
  "data/inventory/replay-inventory-entities.json";

export const INVENTORY_LAYERS: readonly {
  layer: InventoryLayerName;
  file: string;
  /** The uncommitted full-statistics accumulator, when a layer has one (ADR-0030). */
  valuesFile?: string;
  description: string;
}[] = [
  {
    layer: "combatLog",
    file: "docs/generated/replay-inventory-combatlog.json",
    description: "combat-log types and CMsgDOTACombatLogEntry's wire fields",
  },
  {
    layer: "entities",
    file: "docs/generated/replay-inventory-entities.json",
    valuesFile: ENTITY_VALUES_FILE,
    description: "entity classes and their property keys",
  },
  {
    layer: "messages",
    file: "docs/generated/replay-inventory-messages.json",
    description: "demo/net messages and game events (layer 3)",
  },
] as const;

/** One layer's headline counts, as its own render already computed them. */
export interface InventoryLayerCounts {
  declaredTypes: number;
  observedTypes: number;
  readTypes: number;
  declaredFields: number;
  observedFields: number;
  readFields: number;
}

/**
 * Layer 2's own headline shape (Task 4, 01.3-11; `declared`/
 * `distinctPropertyNames` added Task 3, 01.3-12) — classes and
 * class×property PAIRS rather than layer 1's types/fields, plus the
 * exhaustive reference run's own three key-union counts (the "old vs new"
 * comparison 01.3-11's own SUMMARY names — sampled vs exhaustive, measured
 * 272 vs 272), so the index carries the sampling-step measurement's
 * headline without a reader having to open the full entities artifact.
 * `declared` is D-03's own sentence, verbatim — a STRING, never a number,
 * because layer 2's declared column is not a real membership test the way
 * layer 1's and layer 3's are.
 */
export interface EntityInventoryLayerCounts {
  declared: string;
  classes: number;
  fullSignatureClasses: number;
  distinctPropertyNames: number;
  pairs: number;
  readPairs: number;
  keyUnion: CensusKeyUnionCounts;
}

/**
 * Layer 3's own headline shape (Task 2, 01.3-12) — declared/observed/read
 * callback counts at parity with layer 1's types, plus the by-family
 * distribution and domain/engine split D-04's segregation produces, plus
 * the game-event mechanism's own three counts so the index states, in one
 * place, how much of `OnGameEvent` the corpus has ever seen fire.
 */
export interface MessageInventoryLayerCounts {
  declaredCallbacks: number;
  declaredMessageTypes: number;
  declaredFieldTotal: number;
  observedCallbacks: number;
  readCallbacks: number;
  byFamily: Record<string, number>;
  domain: number;
  engine: number;
  gameEvents: {
    declared: number;
    observed: number;
    read: number;
  };
}

interface InventoryIndexRowBase {
  layer: InventoryLayerName;
  file: string;
  /** See `INVENTORY_LAYERS[*].valuesFile` (ADR-0030). */
  valuesFile?: string;
}

export type InventoryIndexRow =
  | (InventoryIndexRowBase & InventoryLayerCounts)
  | (InventoryIndexRowBase & EntityInventoryLayerCounts)
  | (InventoryIndexRowBase & MessageInventoryLayerCounts)
  | (InventoryIndexRowBase & { state: string });

/**
 * PatchRecord is D-11's patch-identity leg (Task 3, 01.3-13) — the newest
 * Valve datafeed patch STRING recorded at the generation time of the index
 * carrying it, compared string-for-string against a freshly fetched patch
 * list on the NEXT `pnpm replay:drift` run. Absent until the first run
 * establishes it (D-11: "if the index carries no recorded patch string
 * yet, record the current one and say plainly that this run established
 * the baseline and checked nothing").
 */
export interface PatchRecord {
  number: string;
  recordedOn: string;
}

export interface InventoryIndex {
  $comment: string[];
  generatedOn: string;
  /** Named so a reader (and a test) can confirm which manta version the DECLARED columns above came from without opening a layer file. */
  mantaVersion?: string;
  /** D-11's patch-identity leg — see `PatchRecord`. */
  patch?: PatchRecord;
  layers: InventoryIndexRow[];
}

/**
 * messageCountsOf reduces a rendered MessageInventory into its
 * MessageInventoryLayerCounts headline — the layer-3 analogue of
 * `entityCountsOf`/`countsOf` (apps/api/src/scripts/replayInventory.ts),
 * kept here beside the type it summarizes rather than duplicated at each
 * call site.
 */
export function messageCountsOf(
  rendered: MessageInventory,
): MessageInventoryLayerCounts {
  const rows = Object.values(rendered.messages);
  const byFamily: Record<string, number> = {};
  let domain = 0;
  let engine = 0;
  let observedCallbacks = 0;
  let readCallbacks = 0;
  let declaredFieldTotal = 0;
  const messageTypes = new Set<string>();
  for (const row of rows) {
    byFamily[row.family] = (byFamily[row.family] ?? 0) + 1;
    if (row.domain) domain += 1;
    else engine += 1;
    if (row.observed !== null) observedCallbacks += 1;
    if (row.read) readCallbacks += 1;
    declaredFieldTotal += Object.keys(row.declared).length;
    messageTypes.add(row.message);
  }
  const gameEventRows = Object.values(rendered.gameEvents.declared.events);
  return {
    declaredCallbacks: rows.length,
    declaredMessageTypes: messageTypes.size,
    declaredFieldTotal,
    observedCallbacks,
    readCallbacks,
    byFamily,
    domain,
    engine,
    gameEvents: {
      declared: gameEventRows.length,
      observed: Object.keys(rendered.gameEvents.observed).length,
      read: rendered.gameEvents.read.length,
    },
  };
}

/**
 * renderInventoryIndex emits one row per `INVENTORY_LAYERS` entry. A layer
 * with no artifact yet emits an EXPLICIT state string rather than being
 * omitted — the same "NULL is a true and useful statement" convention
 * `parser_version` already uses, applied to a generated document: an
 * unfinished layer must stay distinguishable from one nobody planned.
 */
export function renderInventoryIndex(
  summaries: Partial<
    Record<
      InventoryLayerName,
      | InventoryLayerCounts
      | EntityInventoryLayerCounts
      | MessageInventoryLayerCounts
    >
  >,
  generatedOn: string,
  mantaVersion?: string,
  /**
   * D-11's patch record — CARRIED THROUGH by the caller from the previous
   * index (the same "recomputed elsewhere, threaded through here" pattern
   * `acknowledgements` follows), never invented in this function. `undefined`
   * until the first `pnpm replay:drift` run establishes it.
   */
  patch?: PatchRecord,
): InventoryIndex {
  const layers: InventoryIndexRow[] = INVENTORY_LAYERS.map(
    ({ layer, file, valuesFile }) => {
      const base: InventoryIndexRowBase =
        valuesFile === undefined
          ? { layer, file }
          : { layer, file, valuesFile };
      const counts = summaries[layer];
      if (counts === undefined) {
        return {
          ...base,
          state: "not yet emitted — see ADR-0025 § the three layers",
        };
      }
      return { ...base, ...counts };
    },
  );
  return {
    $comment: [
      "GENERATED (Task 3, 01.3-10/12, D-05) — the summary numbers across",
      "all three inventory layers, computed from the layer files themselves.",
      "A layer with no artifact yet carries an explicit `state` string",
      "rather than being omitted from this list.",
      "",
      "`patch`: D-11's patch-identity leg. The newest Valve datafeed patch",
      "STRING at the time this index was generated, recorded side by side",
      "with the build integers each layer's own observed rows carry — the",
      "two are NEVER joined (RESEARCH Open Question 1 stays open by",
      "decision, not by oversight). Compared string-for-string on the next",
      "`pnpm replay:drift` run.",
    ],
    generatedOn,
    ...(mantaVersion !== undefined ? { mantaVersion } : {}),
    ...(patch !== undefined ? { patch } : {}),
    layers,
  };
}
