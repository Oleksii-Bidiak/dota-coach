import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  describeFieldShape,
  FIELD_SHAPE_ENUM_CEILING,
  type FieldShapeVerdict,
  type FieldValueProfile,
  type ObservedValueCount,
} from "@dotacoach/core";

import { formatCoveragePair } from "../corpus/streamManifest";

/**
 * ```
 * pnpm replay:describe [-- --coverage]
 * ```
 *
 * SPEC-0090 — mints an entry per DISTINCT NAME across the accumulated
 * inventory's layers 1 (combat-log fields) and 2 (entity properties),
 * derives its mechanical shape via `describeFieldShape` (`@dotacoach/core`),
 * validates every AUTHORED entry's evidence against SPEC-0090 §B, and writes
 * `docs/generated/replay-field-descriptions.json`. **Zero vendor calls** —
 * reads `docs/generated/replay-inventory-index.json` and the layer files it
 * names off disk, nothing else. **This tool AUTHORS NOTHING**: it mints
 * entries, refreshes machine-derived shape, validates evidence, and prints a
 * rate. A `description`/`provenance` field is written ONLY by a human
 * editing the artifact between runs — a generator that could write a
 * description could write a wrong one at ~4,002x scale (SPEC-0090 §A).
 *
 * The FOUR permitted inputs (SPEC-0090 §A) are: Valve's proto comments, the
 * banked `data/mechanics-snapshot.json`, our own parser code, and the
 * generated value profile this script itself derives via `describeFieldShape`.
 * Nothing here ever fetches a vendor or opens a `.dem`.
 *
 * **Layer 3 (network messages) is IN SCOPE (01.7-13, D-01/D-22).** One entry
 * is minted per DISTINCT leaf path across every observed callback in
 * `docs/generated/replay-inventory-messages.json`, namespaced `msg:<path>` so
 * a message leaf can never collide with a combat-log field name or an entity
 * property name (the messages layer's own field names are frequently bare
 * leaves — `stun_duration`, `type`, `value` — that already mean something
 * different on the other two layers). The 67 leaf paths observed under the
 * `OnCMsgDOTACombatLogEntry` callback are themselves combat-log field names;
 * each one INHERITS its full verdict (`provenance`/`description`/`evidence`/
 * `opaque`/`opacityEvidence`/`family`/`routes`/`tier`/`subject`/`subjectNote`)
 * from its combat-log sibling at generation time via a resolved
 * `inheritsFrom` field — never a copy, so a later correction to the
 * combat-log entry is picked up on the next run automatically.
 *
 * **Layer 4 (game events) is IN SCOPE (01.7-14).** The `OnGameEvent`
 * mechanism, the messages inventory's own SIBLING section, mints one entry
 * per DECLARED event name (364), namespaced `gameEvent:<name>` for the SAME
 * collision-avoidance reason `msg:`/`type:` already exist. `declared` here
 * is a RUNTIME artifact (a replay's own descriptor table), never a proto
 * declaration — a different kind of "declared" than layer 1's, stated in
 * every minted record's own evidence. No per-key value profile exists for a
 * game event (only event-level fire/replay/build counts), so
 * `shapeCandidate` is always `unresolvedOnThisSignature` for this layer.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "../../../..");

const INDEX_PATH = join(
  REPO_ROOT,
  "docs/generated/replay-inventory-index.json",
);
const OUTPUT_PATH = join(
  REPO_ROOT,
  "docs/generated/replay-field-descriptions.json",
);

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// ---------------------------------------------------------------------- args

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    coverage: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const repoRoot = values.root !== undefined ? resolve(values.root) : REPO_ROOT;
const indexPath =
  values.root !== undefined
    ? join(repoRoot, "docs/generated/replay-inventory-index.json")
    : INDEX_PATH;
const outputPath =
  values.root !== undefined
    ? join(repoRoot, "docs/generated/replay-field-descriptions.json")
    : OUTPUT_PATH;

// ------------------------------------------------------------- index + layers

interface InventoryIndexLayer {
  layer: string;
  file: string;
  /** The uncommitted full-statistics accumulator, when the layer has one (ADR-0030). */
  valuesFile?: string;
}
interface InventoryIndex {
  generatedOn: string;
  mantaVersion: string;
  layers: InventoryIndexLayer[];
}

if (!existsSync(indexPath)) {
  fail(
    `${indexPath} is missing — run \`pnpm replay:reparse-local -- --census-only\` ` +
      "(or `pnpm replay:inventory` if the accumulated state already exists) first.",
  );
}
const index = JSON.parse(readFileSync(indexPath, "utf8")) as InventoryIndex;

function layerFile(layerName: string): string | undefined {
  return index.layers.find((l) => l.layer === layerName)?.file;
}

const combatLogFile = layerFile("combatLog");
// This tool mints descriptions from per-property VALUE rows (presentOn,
// valueSet), so it needs the accumulator, not the committed names projection
// (ADR-0030). An index written before the split names no `valuesFile`, and
// the fixtures under testdata/ carry full rows in `file` — hence the fallback.
const entitiesFile =
  index.layers.find((l) => l.layer === "entities")?.valuesFile ??
  layerFile("entities");
const messagesFile = layerFile("messages");
if (
  combatLogFile === undefined ||
  entitiesFile === undefined ||
  messagesFile === undefined
) {
  fail(
    `${indexPath} does not name a combatLog, an entities and a messages ` +
      "layer — run the inventory generator first.",
  );
}
const combatLogPath = join(repoRoot, combatLogFile);
const entitiesPath = join(repoRoot, entitiesFile);
const messagesPath = join(repoRoot, messagesFile);
if (
  !existsSync(combatLogPath) ||
  !existsSync(entitiesPath) ||
  !existsSync(messagesPath)
) {
  fail(
    `A layer file the index names is missing on disk (${combatLogPath} / ` +
      `${entitiesPath} / ${messagesPath}) — the index and the layer files ` +
      "have drifted; re-run the inventory generator.",
  );
}

// -------------------------------------------------------- layer 1: combat log

interface CombatLogFieldRow {
  declared: boolean;
  observed: { byBuild: { build: number; setOn: number }[] } | null;
}
interface CombatLogTypeRow {
  declared: boolean;
  observed: {
    byBuild: { build: number; replays: number; entries: number }[];
  } | null;
}
interface CombatLogInventory {
  fields: Record<string, CombatLogFieldRow>;
  types: Record<string, CombatLogTypeRow>;
}
const combatLogInventory = JSON.parse(
  readFileSync(combatLogPath, "utf8"),
) as CombatLogInventory;

/**
 * 01.7-07 Task 3 Part A — event TYPES are minted alongside field names, but
 * a type can never collide with a field name (e.g. a field literally named
 * `type` already exists on the combat log). Namespaced with this prefix,
 * stated in the artifact's own `$comment` header (SPEC-0090 amended in the
 * same commit).
 */
const TYPE_NAME_PREFIX = "type:";

/**
 * 01.7-13 — a message leaf path is namespaced `msg:<path>`, never a bare
 * name. The messages layer's own field names are frequently bare leaves
 * (`stun_duration`, `type`, `value`) that already mean something DIFFERENT
 * on the combat-log or entity layers, so this prefix makes a collision
 * impossible BY CONSTRUCTION rather than by convention — stated here and in
 * the artifact's own `$comment` header (SPEC-0090 amended in the same
 * commit, D-01/D-22).
 */
const MESSAGE_NAME_PREFIX = "msg:";

/**
 * Every leaf path observed under this callback is itself a combat-log field
 * name (measured at planning time, 01.7-02: all 67) — the one callback whose
 * own leaf paths INHERIT their full verdict from the combat-log layer rather
 * than needing a fresh one.
 */
const COMBAT_LOG_MESSAGE_CALLBACK = "OnCMsgDOTACombatLogEntry";

interface MintedName {
  layer: "combatLog" | "entities" | "messages" | "gameEvents";
  /**
   * combat-log fields: total `setOn` observations summed across every
   * banked build. combat-log TYPES: total `entries` count summed across
   * every banked build (the layer-1 types artifact's own per-build shape).
   * entity properties: the number of DISTINCT entity classes this name was
   * observed on. The plan's own authoring text asked for "the number of
   * combat-log TYPES a field appears on" — the layer-1 artifact carries no
   * per-type breakdown for fields today (only a cross-type `setOn` total),
   * so this substitutes the closest real number the artifact actually
   * supports rather than inventing a count nothing measured (a
   * plan-instrument finding, recorded in the plan's SUMMARY).
   * messages: total `setOn` summed across every callback this leaf path was
   * observed under.
   */
  observedOn: number;
  lastSeenBuild?: number;
  observedOnCdotaClass?: boolean;
  profile: FieldValueProfile;
  /** messages layer only (01.7-13) — every callback this leaf path was
   * observed under, sorted. A path appearing under two callbacks is one
   * name, per D-22's own measured collapse. */
  callbacks?: string[];
  /** messages layer only (01.7-13) — set when this leaf path was observed
   * under `OnCMsgDOTACombatLogEntry` AND its bare name matches a combat-log
   * field name: names that combat-log field's own minted key, so the
   * generator can resolve this entry's full verdict from it at render time. */
  inheritsFrom?: string;
}

const minted = new Map<string, MintedName>();

for (const [name, row] of Object.entries(combatLogInventory.fields)) {
  const byBuild = row.observed?.byBuild ?? [];
  const observedOn = byBuild.reduce((sum, b) => sum + b.setOn, 0);
  const lastSeenBuild = byBuild.reduce<number | undefined>(
    (max, b) => (max === undefined || b.build > max ? b.build : max),
    undefined,
  );
  // Layer 1's own artifact carries no per-value profile today (only setOn
  // counts) — the shape verdict is therefore `unresolvedOnThisSignature` for
  // every combat-log field, a designed outcome per SPEC-0090 §C refusal
  // branch 2, not a bug in this generator.
  minted.set(name, {
    layer: "combatLog",
    observedOn,
    lastSeenBuild,
    profile: {},
  });
}

// 01.7-07 Task 3 Part A — the 45 combat-log event TYPES, namespaced so a
// type can never collide with a field name (the combat log carries a field
// literally named `type`, the entry's own kind discriminator).
for (const [name, row] of Object.entries(combatLogInventory.types)) {
  const byBuild = row.observed?.byBuild ?? [];
  const observedOn = byBuild.reduce((sum, b) => sum + b.entries, 0);
  const lastSeenBuild = byBuild.reduce<number | undefined>(
    (max, b) => (max === undefined || b.build > max ? b.build : max),
    undefined,
  );
  minted.set(`${TYPE_NAME_PREFIX}${name}`, {
    layer: "combatLog",
    observedOn,
    lastSeenBuild,
    profile: {},
  });
}

// -------------------------------------------------------- layer 2: entities

/** One build's own value profile for a property signature — the census's
 * per-build row (`censusjson.go`'s `censusPropertySignatureJSON`), the SAME
 * shape a class's own `observed.byBuild[]` uses one level up. */
interface EntityPropertySignatureBuild {
  presentOn: number;
  ofSamples: number;
  valueSet?: string[];
  distinctAtLeast?: number;
  min?: number;
  max?: number;
  rangeUnavailable?: string;
}
interface EntityPropertySignature {
  observed?: { byBuild: EntityPropertySignatureBuild[] };
}
interface EntityClass {
  observed?: { byBuild: { build: number }[] };
  signatureScope: string;
  propertyNames: string[];
  properties: Record<string, EntityPropertySignature>;
}
interface EntityInventory {
  classes: Record<string, EntityClass>;
}
const entityInventory = JSON.parse(
  readFileSync(entitiesPath, "utf8"),
) as EntityInventory;

/** Every `m_`-prefixed segment of a dotted property path — mirrors
 * `docsFieldAudit.ts`'s own `properties` Set builder exactly, so a name this
 * generator mints is a name the audit can also recognise as a valid claim. */
function m_segmentsOf(path: string): string[] {
  return path.split(".").filter((segment) => segment.startsWith("m_"));
}

/** The RIGHTMOST `m_`-prefixed segment of a dotted path — the one segment a
 * full-signature class's own `properties` entry (keyed by the FULL path)
 * actually describes the VALUE of. An intermediate segment (an array
 * container, e.g. `m_vecDataTeam` in `m_vecDataTeam.0000.m_iGoldLostToDeath`)
 * never receives a value profile from a path it merely contains.
 *
 * **Bug found and fixed 01.7-09**: Source 2 does not require a LEAF property
 * name to start with `m_` — a handful of names across this artifact's own
 * classes use Hungarian prefixes other than `m_` at the leaf
 * (`m_pGameRules.nAssassinState`, `m_pGameRules.nVictimHeroID`, and 46 more
 * spanning quest/fog/skybox/soundscape classes — measured directly against
 * the live inventory, `apps/api/src/scripts/replayDescribe.ts`'s own git
 * history for the exact count). The OLD implementation filtered to
 * `m_`-prefixed segments before taking the last one, so a path whose own
 * true leaf was NOT `m_`-prefixed fell through to whatever CONTAINER
 * ancestor segment happened to be `m_`-prefixed instead — silently BLENDING
 * that container's minted entry with every non-`m_` leaf's own value
 * profile (`m_pGameRules` itself carried `nAssassinState`'s AND
 * `nVictimHeroID`'s combined sample counts as if it were one property,
 * before this fix). Fixed by using the path's own RAW last segment when it
 * is non-empty and not a bare numeric index (an array-slot container, never
 * a leaf on its own) — this reproduces the OLD (correct) behaviour for
 * every `m_`-prefixed leaf unchanged, and additionally mints the ~48
 * non-`m_` leaf names their own correct entries instead of corrupting their
 * nearest container's. */
function terminalM_SegmentOf(path: string): string | undefined {
  const rawSegments = path.split(".");
  const lastRaw = rawSegments.at(-1);
  if (lastRaw !== undefined && lastRaw !== "" && !/^\d+$/.test(lastRaw)) {
    return lastRaw;
  }
  const segments = m_segmentsOf(path);
  return segments.at(-1);
}

interface ValueSetAccumulator {
  counts: Map<string, number>;
  truncated: boolean;
  maxDistinctAtLeast: number;
  min?: number;
  max?: number;
  rangeUnavailable?: string;
}

function newAccumulator(): ValueSetAccumulator {
  return { counts: new Map(), truncated: false, maxDistinctAtLeast: 0 };
}

function parseValueSetEntry(entry: string): ObservedValueCount {
  const separator = entry.lastIndexOf("=");
  if (separator < 0) return { value: entry, count: 1 };
  const value = entry.slice(0, separator);
  const countText = entry.slice(separator + 1);
  const count = Number.parseInt(countText, 10);
  return { value, count: Number.isFinite(count) ? count : 1 };
}

/**
 * The census nests a property's own value profile one level deeper than a
 * first read of the artifact suggests: `properties[path].observed.byBuild[]`,
 * the SAME per-build shape a class's own `observed.byBuild[]` uses one level
 * up — never flat fields directly on `properties[path]`. Verified by direct
 * inspection of the real artifact before this was written (a plan-instrument
 * finding, recorded in this plan's SUMMARY): the first implementation
 * assumed the flat shape and silently produced `unresolvedOnThisSignature`
 * for every entity property, including `m_iHealth` on ten hero classes with
 * a real, populated `valueSet`.
 */
function accumulate(
  acc: ValueSetAccumulator,
  sig: EntityPropertySignature,
): void {
  for (const build of sig.observed?.byBuild ?? []) {
    if (build.distinctAtLeast !== undefined) {
      acc.truncated = true;
      acc.maxDistinctAtLeast = Math.max(
        acc.maxDistinctAtLeast,
        build.distinctAtLeast,
      );
    }
    for (const entry of build.valueSet ?? []) {
      const { value, count } = parseValueSetEntry(entry);
      acc.counts.set(value, (acc.counts.get(value) ?? 0) + count);
    }
    if (build.min !== undefined) {
      acc.min =
        acc.min === undefined ? build.min : Math.min(acc.min, build.min);
    }
    if (build.max !== undefined) {
      acc.max =
        acc.max === undefined ? build.max : Math.max(acc.max, build.max);
    }
    if (build.rangeUnavailable !== undefined) {
      acc.rangeUnavailable = build.rangeUnavailable;
    }
  }
}

function accumulatorToProfile(acc: ValueSetAccumulator): FieldValueProfile {
  if (acc.truncated) {
    return {
      distinctAtLeast: Math.max(acc.maxDistinctAtLeast, acc.counts.size),
      min: acc.min,
      max: acc.max,
      rangeUnavailable: acc.rangeUnavailable,
    };
  }
  if (acc.counts.size > 0) {
    const valueCounts: ObservedValueCount[] = [...acc.counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, count]) => ({ value, count }));
    return {
      valueCounts,
      min: acc.min,
      max: acc.max,
      rangeUnavailable: acc.rangeUnavailable,
    };
  }
  return { min: acc.min, max: acc.max, rangeUnavailable: acc.rangeUnavailable };
}

/** Source 2's `CHandle<T>` naming convention — an `m_h` prefix followed by an
 * uppercase letter. A wire-STRUCTURE fact the SDK itself enforces on every
 * handle-typed property, never a guess about what a specific handle points
 * at (SPEC-0090 §A input #3 — our own parser's SDK). */
function looksLikeHandleByConvention(name: string): boolean {
  return /^m_h[A-Z]/.test(name);
}

const entityClassCount = new Map<string, number>();
const entityObservedOnCdota = new Map<string, boolean>();
const entityLastSeenBuild = new Map<string, number>();
const entityAccumulators = new Map<string, ValueSetAccumulator>();

for (const [className, cls] of Object.entries(entityInventory.classes)) {
  const isCdota = className.startsWith("CDOTA");
  const classMaxBuild = (cls.observed?.byBuild ?? []).reduce<
    number | undefined
  >(
    (max, b) => (max === undefined || b.build > max ? b.build : max),
    undefined,
  );
  const namesOnThisClass = new Set<string>();
  for (const path of cls.propertyNames) {
    for (const segment of m_segmentsOf(path)) namesOnThisClass.add(segment);
    // 01.7-09 fix: a path's TRUE leaf is not always `m_`-prefixed (Source 2
    // does not require it — `m_pGameRules.nAssassinState` and 47 more,
    // measured against the live inventory). The loop above still adds every
    // `m_`-prefixed segment (containers included, D-04's "named and
    // counted" even without a value profile); this also adds the path's own
    // raw terminal so a non-`m_` leaf is named too, never silently dropped.
    const terminal = terminalM_SegmentOf(path);
    if (terminal !== undefined) namesOnThisClass.add(terminal);
  }
  for (const name of namesOnThisClass) {
    entityClassCount.set(name, (entityClassCount.get(name) ?? 0) + 1);
    if (isCdota) entityObservedOnCdota.set(name, true);
    if (classMaxBuild !== undefined) {
      const prior = entityLastSeenBuild.get(name);
      if (prior === undefined || classMaxBuild > prior) {
        entityLastSeenBuild.set(name, classMaxBuild);
      }
    }
  }
  // Attribute each full-path signature's value profile to its TERMINAL
  // segment only — an intermediate array-container segment never gets a
  // meaning-bearing profile from a path it merely contains.
  for (const [path, sig] of Object.entries(cls.properties)) {
    const terminal = terminalM_SegmentOf(path);
    if (terminal === undefined) continue;
    const acc = entityAccumulators.get(terminal) ?? newAccumulator();
    accumulate(acc, sig);
    entityAccumulators.set(terminal, acc);
  }
}

for (const name of entityClassCount.keys()) {
  const acc = entityAccumulators.get(name);
  const profile = acc === undefined ? {} : accumulatorToProfile(acc);
  if (looksLikeHandleByConvention(name))
    profile.looksLikeHandleByConvention = true;
  minted.set(name, {
    layer: "entities",
    observedOn: entityClassCount.get(name) ?? 0,
    lastSeenBuild: entityLastSeenBuild.get(name),
    observedOnCdotaClass: entityObservedOnCdota.get(name) ?? false,
    profile,
  });
}

// -------------------------------------------------------- layer 3: messages

/** One field's own row inside a callback's `fields{}` object — a single
 * accumulated occurrence count and one representative example value. No
 * per-value histogram, no per-instance/per-player keying survives the
 * census merge (`docs/generated/replay-inventory-messages.json`'s own
 * `$comment` header — "nothing here is given a MEANING"). */
interface MessageFieldRow {
  setOn: number;
  sample: string;
}
interface MessageCallbackRow {
  fields?: Record<string, MessageFieldRow>;
}
/** `gameEvents` (01.7-14) — the `OnGameEvent` mechanism, the messages
 * inventory's own SIBLING section (its `$comment` header), never folded
 * into the 282 callbacks above. `declared` is a RUNTIME artifact (a
 * replay's own `CMsgSource1LegacyGameEventList` descriptor table) — a
 * DIFFERENT kind of declaration than the 282 callbacks' own proto-membership
 * test, so its 364-vs-2 pair is never compared against combat-log's own
 * declared/observed pair as if they measured the same fact. */
interface GameEventDeclaredRow {
  eventId: number;
  keys: { name: string; wireType: number }[];
}
interface GameEventObservedRow {
  byBuild: {
    build: number;
    replays: number;
    fires: number;
    firstSeen: string;
    lastSeen: string;
  }[];
}
interface GameEventsBlock {
  declared: { events: Record<string, GameEventDeclaredRow> };
  observed: Record<string, GameEventObservedRow> | null;
  read: string[];
}
interface MessageInventory {
  messages: Record<string, MessageCallbackRow>;
  gameEvents?: GameEventsBlock;
}
const messageInventory = JSON.parse(
  readFileSync(messagesPath, "utf8"),
) as MessageInventory;

interface MessagePathAccumulator {
  callbacks: Set<string>;
  totalSetOn: number;
}

const messagePaths = new Map<string, MessagePathAccumulator>();
for (const [callbackName, callback] of Object.entries(
  messageInventory.messages ?? {},
)) {
  for (const [path, row] of Object.entries(callback.fields ?? {})) {
    const acc = messagePaths.get(path) ?? {
      callbacks: new Set<string>(),
      totalSetOn: 0,
    };
    acc.callbacks.add(callbackName);
    acc.totalSetOn += row.setOn;
    messagePaths.set(path, acc);
  }
}

for (const [path, acc] of messagePaths) {
  const callbacks = [...acc.callbacks].sort();
  // The inheritance rule (01.7-13): a leaf path observed under
  // OnCMsgDOTACombatLogEntry whose bare name is ALSO a combat-log field name
  // inherits that field's full verdict — scoped to this one callback so a
  // DIFFERENT callback's own field of the same bare name (a genuine
  // collision, e.g. `type`/`value`/`timestamp` on other user messages) is
  // never silently folded in.
  const inheritsFrom =
    callbacks.includes(COMBAT_LOG_MESSAGE_CALLBACK) &&
    combatLogInventory.fields[path] !== undefined
      ? path
      : undefined;
  minted.set(`${MESSAGE_NAME_PREFIX}${path}`, {
    layer: "messages",
    observedOn: acc.totalSetOn,
    profile: {},
    callbacks,
    inheritsFrom,
  });
}

// ----------------------------------------------------- layer 4: game events
//
// 01.7-14 — namespaced `gameEvent:<name>`, never bare: a declared event name
// could otherwise collide with a combat-log/entity/message name (the SAME
// collision-avoidance discipline `TYPE_NAME_PREFIX`/`MESSAGE_NAME_PREFIX`
// already apply). No per-key VALUE profile exists in this artifact for a
// game event (the census banks fire/replay/build counts for the EVENT as a
// whole, never a per-key `{ setOn, sample }` histogram the way a message
// FIELD carries) — `profile` stays `{}` for every one, same as every
// combat-log field above.
const GAME_EVENT_NAME_PREFIX = "gameEvent:";

for (const [name] of Object.entries(
  messageInventory.gameEvents?.declared.events ?? {},
)) {
  const observedRow = messageInventory.gameEvents?.observed?.[name];
  const observedOn = (observedRow?.byBuild ?? []).reduce(
    (sum, b) => sum + b.fires,
    0,
  );
  const lastSeenBuild = (observedRow?.byBuild ?? []).reduce<number | undefined>(
    (max, b) => (max === undefined || b.build > max ? b.build : max),
    undefined,
  );
  minted.set(`${GAME_EVENT_NAME_PREFIX}${name}`, {
    layer: "gameEvents",
    observedOn,
    lastSeenBuild,
    profile: {},
  });
}

// -------------------------------------------------------------- shape derive

const shapeByName = new Map<string, FieldShapeVerdict>();
for (const [name, entry] of minted) {
  shapeByName.set(name, describeFieldShape(entry.profile));
}

// ---------------------------------------------------------- merge with disk

const PROVENANCE_TAGS = [
  "measured",
  "datafeed",
  "proto",
  "inferred",
  "undecidable",
] as const;
type ProvenanceTag = (typeof PROVENANCE_TAGS)[number];

/**
 * D-10 (01.7-01) — a candidate or pre-registered analysis route for a name.
 * `tier` is per-ROUTE (D-12): every replay field is tier 3 at the input, so a
 * route is what actually reaches tier 4, and only when it names a `rule` —
 * the referee a tier-4 counterfactual owes under `.claude/rules/analysis-quality.md`.
 */
interface RouteDecision {
  id: string;
  statement: string;
  tier: 1 | 2 | 3 | 4;
  rule?: string;
  status: "candidate" | "pre-registered" | "shipped-elsewhere";
}

/**
 * D-13 — a closed enum plus the free-text `subjectNote` beside every entry
 * that carries one. PROVISIONAL until `01.7-02` Task 1 rules the final member
 * list (`docs/REPLAY-FIELD-BARS.md` § The record shapes).
 */
type SubjectTag = "player" | "ally" | "enemy" | "pair" | "team" | "neutral";

/**
 * D-07 — the four fields an `undecidable` record's `evidence` must carry,
 * all non-empty, so writing `undecidable` is never cheaper than naming the
 * referee attempted and the number it produced.
 */
interface UndecidableEvidence {
  refereeAttempted: string;
  rung: 1 | 2 | 3;
  number: string;
  recordedIn: string;
}

interface DescribedFields {
  $comment?: string[];
  generatedOn: string;
  inventoryIndex: string;
  mantaVersion: string;
  everSeenNames: string[];
  fields: Record<string, DescriptionEntry>;
}

interface DescriptionEntry {
  layer: "combatLog" | "entities" | "messages" | "gameEvents";
  observedOn: number;
  lastSeenBuild?: number;
  observedOnCdotaClass?: boolean;
  shapeCandidate: FieldShapeVerdict;
  description?: string;
  provenance?: ProvenanceTag;
  evidence?: unknown;
  opaque?: boolean;
  opacityEvidence?: unknown;
  retainedSinceMissingFromInventory?: boolean;
  /** D-02 — the family key this name inherits its verdict from; equal to the
   * name itself when the name is its own family. */
  family?: string;
  /** D-11 — a candidate route for every name; `routes: []` is a valid,
   * cheap answer and requires a non-empty `subjectNote` explaining why. */
  routes?: RouteDecision[];
  /** D-12 — the HIGHEST tier reached by any of this entry's own routes, or
   * `null` when `routes` is empty. Derived on write by the human author,
   * never contradicting the routes. */
  tier?: 1 | 2 | 3 | 4 | null;
  /** D-13 — the closed subject enum. */
  subject?: SubjectTag;
  /** D-13 — free text, REQUIRED non-empty whenever `routes` is present. */
  subjectNote?: string;
  /** messages layer only (01.7-13) — every callback this leaf path was
   * observed under, refreshed every run from the live inventory. */
  callbacks?: string[];
  /** messages layer only (01.7-13) — the combat-log entry (a bare field
   * name, e.g. `stun_duration`) this entry inherits its full verdict from.
   * Resolved at generation time, below — never authored by hand. */
  inheritsFrom?: string;
}

let existing: DescribedFields | undefined;
if (existsSync(outputPath)) {
  existing = JSON.parse(readFileSync(outputPath, "utf8")) as DescribedFields;
}

const everSeenNames = new Set<string>(existing?.everSeenNames ?? []);
for (const name of minted.keys()) everSeenNames.add(name);

if (existing !== undefined) {
  for (const name of Object.keys(existing.fields)) {
    if (!minted.has(name) && !everSeenNames.has(name)) {
      fail(
        `${name} is in the artifact but was never in any layer file this ` +
          "generator has ever seen — the description layer must never invent " +
          "a name. Remove the entry, or confirm it is a legitimate retained " +
          "name (SPEC-0090 §A key link).",
      );
    }
  }
}

const merged: Record<string, DescriptionEntry> = {};

for (const [name, minted_] of minted) {
  const priorEntry = existing?.fields[name];
  merged[name] = {
    layer: minted_.layer,
    observedOn: minted_.observedOn,
    lastSeenBuild: minted_.lastSeenBuild,
    observedOnCdotaClass: minted_.observedOnCdotaClass,
    shapeCandidate: shapeByName.get(name) ?? {
      kind: "unresolvedOnThisSignature",
    },
    description: priorEntry?.description,
    provenance: priorEntry?.provenance,
    evidence: priorEntry?.evidence,
    opaque: priorEntry?.opaque,
    opacityEvidence: priorEntry?.opacityEvidence,
    // D-10 (01.7-01) — FIVE explicit copy lines, no spread. Omitting any one
    // of these makes the very next `pnpm replay:describe` silently delete
    // that hand-authored value with no error printed.
    family: priorEntry?.family,
    routes: priorEntry?.routes,
    tier: priorEntry?.tier,
    subject: priorEntry?.subject,
    subjectNote: priorEntry?.subjectNote,
    // messages layer only (01.7-13) — MACHINE-DERIVED, refreshed from the
    // live inventory every run, exactly like `layer`/`observedOn` above.
    // `undefined` on every combatLog/entities entry.
    callbacks: minted_.callbacks,
    inheritsFrom: minted_.inheritsFrom,
  };
}

// Retain names that left the CURRENT union but were seen by a prior run —
// D-02's accumulate-never-erase discipline applied to this artifact. Never
// refreshed (no fresh minted_ data exists), but never deleted either.
if (existing !== undefined) {
  for (const [name, priorEntry] of Object.entries(existing.fields)) {
    if (minted.has(name)) continue;
    merged[name] = { ...priorEntry, retainedSinceMissingFromInventory: true };
  }
}

// ---------------------------------------------------- messages: inheritance
//
// 01.7-13 (D-01/D-22) — a message leaf path observed under
// `OnCMsgDOTACombatLogEntry` that matches a combat-log field name INHERITS
// that field's full verdict — resolved HERE, at generation time, from the
// (already-merged) combat-log source entry, never copied once and left to
// drift. Every `pnpm replay:describe` run re-resolves from whatever the
// source entry currently says, so a later correction to the combat-log
// entry is inherited automatically on the very next run.
for (const entry of Object.values(merged)) {
  if (entry.inheritsFrom === undefined) continue;
  const source = merged[entry.inheritsFrom];
  if (source === undefined) continue; // unreachable in practice — every one of the 67 names a real combat-log field
  entry.provenance = source.provenance;
  entry.description = source.description;
  entry.evidence = source.evidence;
  entry.opaque = source.opaque;
  entry.opacityEvidence = source.opacityEvidence;
  entry.family = source.family;
  entry.routes = source.routes;
  entry.tier = source.tier;
  entry.subject = source.subject;
  entry.subjectNote = source.subjectNote;
}

// -------------------------------------------------------------- §B validate

function evidenceHalt(name: string, message: string): never {
  fail(`${name}: ${message}`);
}

for (const [name, entry] of Object.entries(merged)) {
  if (entry.provenance === undefined) continue; // minted, undescribed — not yet graded
  if (!PROVENANCE_TAGS.includes(entry.provenance)) {
    evidenceHalt(
      name,
      `provenance "${entry.provenance}" is not one of the four permitted tags ` +
        "(measured, datafeed, proto, inferred) — SPEC-0090 §A/§B.",
    );
  }
  if (entry.description === undefined || entry.description.trim() === "") {
    evidenceHalt(name, "carries a provenance tag but no description text.");
  }
  if (entry.provenance === "inferred") {
    if (entry.evidence !== undefined) {
      evidenceHalt(
        name,
        "is tagged inferred and carries an evidence field — inferred entries " +
          "carry NO evidence by definition (SPEC-0090 §B).",
      );
    }
    if (!/unverified/i.test(entry.description)) {
      evidenceHalt(
        name,
        "is tagged inferred and its description does not state in words that " +
          "the reading is unverified (SPEC-0090 §B).",
      );
    }
  } else if (entry.provenance === "undecidable") {
    // D-07 (01.7-01): writing `undecidable` must never be cheaper than
    // naming the referee attempted and the number it produced. All four
    // fields non-empty, or the entry halts naming which one is missing.
    const evidence = entry.evidence as Partial<UndecidableEvidence> | undefined;
    if (evidence === undefined || typeof evidence !== "object") {
      evidenceHalt(
        name,
        "is tagged undecidable but carries no evidence object — D-07 " +
          "requires { refereeAttempted, rung, number, recordedIn }, all non-empty.",
      );
    }
    if (evidence.rung === undefined) {
      evidenceHalt(
        name,
        "is tagged undecidable but its evidence.rung is missing — D-07 " +
          "requires the referee-ladder rung (1, 2 or 3) that was attempted.",
      );
    }
    for (const field of ["refereeAttempted", "number", "recordedIn"] as const) {
      const value = evidence[field];
      if (value === undefined || value.trim() === "") {
        evidenceHalt(
          name,
          `is tagged undecidable but its evidence.${field} is missing or blank ` +
            "— D-07: writing undecidable must never be cheaper than naming " +
            "the referee attempted and the number it produced.",
        );
      }
    }
  } else if (entry.evidence === undefined) {
    evidenceHalt(
      name,
      `is tagged "${entry.provenance}" but carries no evidence field — every ` +
        "non-inferred tag requires its own evidence shape (SPEC-0090 §B).",
    );
  }

  // D-15 (01.7-01), rule (a): a tier-4 route with no named rule halts — a
  // tier-4 counterfactual with nothing to referee it is exactly the gap the
  // gate exists to fail on.
  if (entry.routes !== undefined) {
    for (const route of entry.routes) {
      if (
        route.tier === 4 &&
        (route.rule === undefined || route.rule.trim() === "")
      ) {
        evidenceHalt(
          name,
          `carries a tier-4 route "${route.id}" with no rule — a tier-4 route ` +
            "requires a named referee rule (the insight ladder, " +
            ".claude/rules/analysis-quality.md).",
        );
      }
    }
    // D-15, rule (b): a `routes` decision (including `routes: []`) with no
    // subjectNote halts — the gate demands a DECISION about a route, and an
    // empty routes array is only a valid decision when it explains itself.
    if (entry.subjectNote === undefined || entry.subjectNote.trim() === "") {
      evidenceHalt(
        name,
        "carries a routes decision but no subjectNote — every routes " +
          "decision (including an empty routes: []) requires a non-empty " +
          "subjectNote (D-11/D-15).",
      );
    }
  }
}

// -------------------------------------------------------------------- write

function assertNoNulByte(json: string): void {
  if (json.includes(String.fromCharCode(0))) {
    fail(
      `${outputPath} would contain a NUL byte — git would treat it as binary. ` +
        "Not written.",
    );
  }
}

function priorityGroup(entry: DescriptionEntry): 0 | 1 | 2 {
  if (entry.layer === "combatLog") return 0; // §E priority 1: the whole combat log
  if (entry.observedOnCdotaClass === true) return 1; // §E priority 2: CDOTA-prefixed classes
  return 2; // §E priority 3: the remainder
}

function mergedEntry(name: string): DescriptionEntry {
  const entry = merged[name];
  if (entry === undefined)
    throw new Error(`unreachable: ${name} not in merged`);
  return entry;
}

const orderedNames = Object.keys(merged).sort((a, b) => {
  const groupDiff =
    priorityGroup(mergedEntry(a)) - priorityGroup(mergedEntry(b));
  if (groupDiff !== 0) return groupDiff;
  return a.localeCompare(b);
});

const orderedFields: Record<string, DescriptionEntry> = {};
for (const name of orderedNames) orderedFields[name] = mergedEntry(name);

function writeArtifact(): void {
  const rendered: DescribedFields = {
    $comment: [
      "GENERATED + MERGED (SPEC-0090, Plan 16) — `pnpm replay:describe`.",
      "Machine-derived fields (layer, observedOn, lastSeenBuild,",
      "observedOnCdotaClass, shapeCandidate, callbacks, inheritsFrom) are",
      "refreshed on every run. Authored fields (description, provenance,",
      "evidence, opaque, opacityEvidence, family, routes, tier, subject,",
      "subjectNote) are preserved byte-for-byte across runs — this tool",
      "AUTHORS NOTHING. `everSeenNames` accumulates forever (never shrinks) so",
      "a name that leaves the current inventory is RETAINED rather than",
      "silently dropped.",
      "",
      "Layer 3 (network messages, 01.7-13, D-01/D-22) is namespaced",
      "`msg:<path>` — the full dotted leaf path from",
      "docs/generated/replay-inventory-messages.json, prefixed so it can",
      "never collide with a combat-log field name or an entity property name",
      "(the messages layer's own leaves are frequently bare names, e.g.",
      "`stun_duration`, `type`, `value`, that already mean something",
      "different elsewhere). A message leaf path observed under the",
      "`OnCMsgDOTACombatLogEntry` callback whose bare name matches a",
      "combat-log field INHERITS that field's full verdict — carries",
      "`inheritsFrom` naming the combat-log entry, and its own provenance/",
      "description/evidence/opaque/opacityEvidence/family/routes/tier/",
      "subject/subjectNote are RESOLVED from that entry on every run, never",
      "authored separately.",
      "",
      "Layer 4 (game events, 01.7-14) is namespaced `gameEvent:<name>` — the",
      "OnGameEvent mechanism, the messages inventory's own SIBLING section",
      "(never folded into the 282 callbacks layer 3 mints from). `declared`",
      "here is a RUNTIME artifact (a replay's own descriptor table), a",
      "DIFFERENT kind of declaration than layer 1's proto-membership test.",
      "No per-key value profile exists for a game event, so shapeCandidate",
      "is always unresolvedOnThisSignature for this layer.",
    ],
    generatedOn: new Date().toISOString().slice(0, 10),
    inventoryIndex: "docs/generated/replay-inventory-index.json",
    mantaVersion: index.mantaVersion,
    everSeenNames: [...everSeenNames].sort(),
    fields: orderedFields,
  };
  const json = `${JSON.stringify(rendered, null, 2)}\n`;
  assertNoNulByte(json);
  mkdirSync(dirname(outputPath), { recursive: true });
  const tmp = `${outputPath}.tmp-${process.pid}`;
  writeFileSync(tmp, json, "utf8");
  renameSync(tmp, outputPath);
}

// ----------------------------------------------------------------- coverage

function describedCount(names: string[]): number {
  return names.filter((n) => merged[n]?.provenance !== undefined).length;
}

if (values.coverage === true) {
  const allNames = Object.keys(merged);
  const prioritySet = allNames.filter(
    (n) => priorityGroup(mergedEntry(n)) <= 1,
  );
  const priorityPair = formatCoveragePair({
    stream: "priority set (combat log + CDOTA-prefixed entity classes)",
    banked: describedCount(prioritySet),
    bankedAny: describedCount(prioritySet),
    population: prioritySet.length,
  });
  const totalPair = formatCoveragePair({
    stream: "all layer 1/2/3 names",
    banked: describedCount(allNames),
    bankedAny: describedCount(allNames),
    population: allNames.length,
  });
  const byTag: Record<string, number> = {};
  const byVerdict: Record<string, number> = {};
  for (const entry of Object.values(merged)) {
    if (entry.provenance !== undefined) {
      byTag[entry.provenance] = (byTag[entry.provenance] ?? 0) + 1;
    }
    byVerdict[entry.shapeCandidate.kind] =
      (byVerdict[entry.shapeCandidate.kind] ?? 0) + 1;
  }
  console.log(`priority: ${priorityPair}`);
  console.log(`total:    ${totalPair}`);
  console.log(`by tag:    ${JSON.stringify(byTag)}`);
  console.log(`by shape:  ${JSON.stringify(byVerdict)}`);
  console.log(
    "This is a RATE, not a completion — description coverage of " +
      `~${allNames.length} names cannot close in one phase (SPEC-0090 §G, D-14).`,
  );
  process.exit(0);
}

writeArtifact();
console.log(
  `wrote ${outputPath} — ${orderedNames.length} names minted ` +
    `(${describedCount(orderedNames)} described so far). Enum ceiling ` +
    `${FIELD_SHAPE_ENUM_CEILING} (SPEC-0090 §C). Run with --coverage to print ` +
    "the rate.",
);
process.exit(0);
