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
  // Any other key (`$comment`, `entities`, a future addition) is present on
  // the real document and deliberately unread here.
  [key: string]: unknown;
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
    ],
    generatedOn,
    types,
    fields,
    observed: {
      replays: [...accumulated.replays].sort((a, b) =>
        a.replay.localeCompare(b.replay),
      ),
    },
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
export const INVENTORY_LAYERS: readonly {
  layer: InventoryLayerName;
  file: string;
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

export type InventoryIndexRow =
  | ({ layer: InventoryLayerName; file: string } & InventoryLayerCounts)
  | { layer: InventoryLayerName; file: string; state: string };

export interface InventoryIndex {
  $comment: string[];
  generatedOn: string;
  layers: InventoryIndexRow[];
}

/**
 * renderInventoryIndex emits one row per `INVENTORY_LAYERS` entry. A layer
 * with no artifact yet emits an EXPLICIT state string rather than being
 * omitted — the same "NULL is a true and useful statement" convention
 * `parser_version` already uses, applied to a generated document: an
 * unfinished layer must stay distinguishable from one nobody planned.
 */
export function renderInventoryIndex(
  summaries: Partial<Record<InventoryLayerName, InventoryLayerCounts>>,
  generatedOn: string,
): InventoryIndex {
  const layers: InventoryIndexRow[] = INVENTORY_LAYERS.map(
    ({ layer, file }) => {
      const counts = summaries[layer];
      if (counts === undefined) {
        return {
          layer,
          file,
          state: "not yet emitted — see ADR-0025 § the three layers",
        };
      }
      return { layer, file, ...counts };
    },
  );
  return {
    $comment: [
      "GENERATED (Task 3, 01.3-10, D-05) — the summary numbers across all",
      "three inventory layers. A layer with no artifact yet carries an",
      "explicit `state` string rather than being omitted from this list.",
    ],
    generatedOn,
    layers,
  };
}
