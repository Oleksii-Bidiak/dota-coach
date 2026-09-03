import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  auditMeanings,
  formatMeaningReport,
  parseCoverageLedgerJson,
  type CoveredGroup,
  type DescriptionEntry,
} from "../corpus/inventoryMeaningAudit";
import type { InventoryAcknowledgement } from "../corpus/inventoryMerge";

/**
 * ```
 * pnpm docs:meaning-audit
 * ```
 *
 * D-14/D-15 (01.7-01) — the NEW gate: does every name in a COVERED GROUP
 * (`docs/REPLAY-FIELD-BARS.md` § Coverage ledger) carry a meaning and a
 * route decision in `docs/generated/replay-field-descriptions.json`?
 * `pnpm docs:field-audit` answers a different question ("did a doc invent a
 * field?"); this one answers "does a name in the inventory have no
 * meaning?" — different questions, different commands, so a failure names
 * itself.
 *
 * **0 vendor calls** — every input below is already on disk.
 *
 * **The self-invalidation guard (D-14).** The DENOMINATOR is
 * `docs/generated/replay-inventory-{combatlog,entities,messages}.json` —
 * read-only, outside this phase's write zone. The NUMERATOR is
 * `docs/generated/replay-field-descriptions.json` — inside it. Reversing
 * that (deriving "how many names need grading" from the descriptions
 * artifact's own key set) would let a run inflate its own coverage by
 * authoring more of the artifact it is graded against; `auditMeanings`
 * never does that — every covered group's numerator/denominator comes from
 * that group's own `names` array, frozen in the ledger.
 *
 * **`--root <dir>`.** With no flag this resolves the repo root exactly as
 * `docsFieldAudit.ts` does, from `import.meta.url`. The seam exists so this
 * script's own gate test can spawn it against a throwaway fixture tree.
 *
 * **D-16 (01.7-03).** Also reads each layer file's own top-level
 * `acknowledgements` key (absent -> treated as `[]`, so the minimal fixture
 * trees this gate already has need no edit) and merges them across layers
 * before handing them to `auditMeanings` — see that module's own D-16
 * comment for the falsifiability check this reuses.
 *
 * **`--json` (01.7-03, Task 3).** Emits ONE JSON object on stdout — no
 * `root`/`read`/`covered groups` lines, no `formatMeaningReport` text — for
 * the D-17 table generator (`01.7-08`) to consume. Exit-code semantics are
 * unchanged: `--json` only changes what is PRINTED, never whether the gate
 * fires.
 */

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    root: { type: "string" },
    json: { type: "boolean", default: false },
  },
});

const jsonMode = values.json === true;

/** Suppressed entirely in `--json` mode — the D-17 consumer wants exactly
 * one parseable object on stdout, nothing else. */
function log(message: string): void {
  if (!jsonMode) console.log(message);
}

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");

log(`root ${repoRoot}`);

const COMBATLOG_REL = "docs/generated/replay-inventory-combatlog.json";
const ENTITIES_REL = "docs/generated/replay-inventory-entities.json";
const MESSAGES_REL = "docs/generated/replay-inventory-messages.json";
const DESCRIPTIONS_REL = "docs/generated/replay-field-descriptions.json";
const LEDGER_REL = "docs/generated/field-coverage-ledger.json";

const combatLogPath = join(repoRoot, COMBATLOG_REL);
const entitiesPath = join(repoRoot, ENTITIES_REL);
const messagesPath = join(repoRoot, MESSAGES_REL);
const descriptionsPath = join(repoRoot, DESCRIPTIONS_REL);
const ledgerPath = join(repoRoot, LEDGER_REL);

if (!existsSync(combatLogPath)) {
  fail(
    `${COMBATLOG_REL} is missing (${combatLogPath}) — run ` +
      "`pnpm replay:reparse-local -- --census-only` (or `pnpm replay:inventory` " +
      "if the accumulated state already exists) first.",
  );
}
if (!existsSync(entitiesPath)) {
  fail(
    `${ENTITIES_REL} is missing (${entitiesPath}) — run ` +
      "`pnpm replay:reparse-local -- --census-only` (or `pnpm replay:inventory` " +
      "if the accumulated state already exists) first.",
  );
}
if (!existsSync(messagesPath)) {
  fail(
    `${MESSAGES_REL} is missing (${messagesPath}) — run ` +
      "`pnpm replay:inventory` first.",
  );
}
if (!existsSync(descriptionsPath)) {
  fail(
    `${DESCRIPTIONS_REL} is missing (${descriptionsPath}) — run ` +
      "`pnpm replay:describe` first.",
  );
}
if (!existsSync(ledgerPath)) {
  fail(
    `${LEDGER_REL} is missing (${ledgerPath}) — it is committed by ` +
      "01.7-01 Task 1 and must exist before this gate can run.",
  );
}

log(`read ${COMBATLOG_REL} (${combatLogPath})`);
log(`read ${ENTITIES_REL} (${entitiesPath})`);
log(`read ${MESSAGES_REL} (${messagesPath})`);
log(`read ${DESCRIPTIONS_REL} (${descriptionsPath})`);
log(`read ${LEDGER_REL} (${ledgerPath})`);

interface CombatLogInventory {
  fields: Record<string, unknown>;
  types: Record<string, unknown>;
  acknowledgements?: InventoryAcknowledgement[];
}
const combatLogInventory = JSON.parse(
  readFileSync(combatLogPath, "utf8"),
) as CombatLogInventory;

interface EntityInventory {
  classes: Record<string, { propertyNames: string[] }>;
  acknowledgements?: InventoryAcknowledgement[];
}
const entityInventory = JSON.parse(
  readFileSync(entitiesPath, "utf8"),
) as EntityInventory;

interface MessageFieldRow {
  setOn: number;
  sample: string;
}
/** `gameEvents` (01.7-14) — the messages inventory's own SIBLING section
 * (the `OnGameEvent` mechanism, never folded into `messages`'s 282
 * callbacks). Only the `declared` population is read here — it is the
 * denominator, mirroring `replayDescribe.ts`'s own minting exactly (every
 * declared name is minted, observed or not), the SAME "count what the
 * generator mints, not what fired" discipline already applied to
 * combat-log's own `declared` field population above `messageInventory`. */
interface MessageInventory {
  messages?: Record<string, { fields?: Record<string, MessageFieldRow> }>;
  gameEvents?: { declared: { events: Record<string, unknown> } };
  acknowledgements?: InventoryAcknowledgement[];
}
// Read for D-16's acknowledgements AND (01.7-13, D-01/D-22) for the message
// layer's own distinct leaf-path names — `replayDescribe.ts` now mints one
// `msg:<path>`-namespaced entry per distinct leaf path across every
// callback, so this gate's denominator must count that population too, on
// the SAME "mirror the generator's own minting exactly" discipline the
// 01.7-12 fix already established for combat-log types and non-`m_` entity
// leaves.
const messageInventory = JSON.parse(
  readFileSync(messagesPath, "utf8"),
) as MessageInventory;

/**
 * Fixed 01.7-12 (blocking Sitting 2 — see `docs/REPLAY-FIELD-BARS.md` §
 * "Sitting 2 — entity families (D-18)"). Mirrors `replayDescribe.ts`'s own
 * `TYPE_NAME_PREFIX` — a combat-log TYPE name is minted into
 * `replay-field-descriptions.json` under this namespace (the combat log
 * already carries a field literally named `type`, so a bare type name would
 * collide). Copied rather than imported: `replayDescribe.ts` executes its
 * full read/mint/write pipeline as a side effect of module load (no
 * `isMainModule` guard), so importing it here would run that pipeline as a
 * side effect of running THIS gate — the same copy-not-import tension
 * `fieldAnalysisTable.ts`'s own `TYPE_NAME_PREFIX` comment already states,
 * for the identical reason.
 */
const TYPE_NAME_PREFIX = "type:";

/**
 * Mirrors `replayDescribe.ts`'s own `MESSAGE_NAME_PREFIX` (01.7-13) — a
 * message leaf path is minted `msg:<path>`, never bare, so a message name
 * can never collide with a combat-log field name or an entity property
 * name (the messages layer's own leaves are frequently bare names like
 * `stun_duration`/`type`/`value` that already mean something different on
 * the other two layers).
 */
const MESSAGE_NAME_PREFIX = "msg:";

/**
 * Mirrors `replayDescribe.ts`'s own `GAME_EVENT_NAME_PREFIX` (01.7-14) — a
 * game-event name is minted `gameEvent:<name>`, never bare, so it can never
 * collide with a combat-log/entity/message name. The DENOMINATOR here is
 * every DECLARED event name (364), not just the 2 observed — `declared` is
 * a RUNTIME artifact (a replay's own descriptor table), a different kind of
 * declaration than layer 1's, but still the full population the generator
 * mints a record for.
 */
const GAME_EVENT_NAME_PREFIX = "gameEvent:";

/**
 * The RIGHTMOST `m_`-prefixed segment of a dotted entity property path, OR —
 * when the path's own raw terminal segment is non-blank and not a bare
 * numeric array index — that raw terminal segment itself. Mirrors
 * `replayDescribe.ts`'s own `terminalM_SegmentOf` (01.7-09's fix for the ~48
 * non-`m_`-prefixed entity leaf names Source 2 allows, e.g.
 * `m_pGameRules.nAssassinState`), so THIS gate's denominator recognises
 * every name that generator actually mints a `replay-field-descriptions.json`
 * entry for — not just the `m_`-prefixed subset.
 *
 * **Bug found and fixed 01.7-12.** Before this fix, `inventoryNames` (the
 * denominator for the whole-artifact "meaning: X/Y" pair `formatMeaningReport`
 * prints) omitted both the `type:` prefix on combat-log types AND every
 * non-`m_` entity leaf name, while `overallDescribedCount` (the numerator)
 * counted both — so the printed pair (`1042/1009`) had a numerator
 * EXCEEDING its denominator, which is not a rate at all: the two sides were
 * counting different populations. Found while assembling the Sitting 2
 * reading pack, whose entire purpose is a founder verdict read off pairs
 * with denominators (`.claude/rules/analysis-quality.md`).
 */
function terminalEntityLeafOf(path: string): string | undefined {
  const rawSegments = path.split(".");
  const lastRaw = rawSegments.at(-1);
  if (lastRaw !== undefined && lastRaw !== "" && !/^\d+$/.test(lastRaw)) {
    return lastRaw;
  }
  return rawSegments.filter((segment) => segment.startsWith("m_")).at(-1);
}

const inventoryNames = new Set<string>();
for (const name of Object.keys(combatLogInventory.fields)) {
  inventoryNames.add(name);
}
for (const name of Object.keys(combatLogInventory.types)) {
  inventoryNames.add(`${TYPE_NAME_PREFIX}${name}`);
}
for (const entityClass of Object.values(entityInventory.classes)) {
  for (const path of entityClass.propertyNames) {
    for (const segment of path.split(".")) {
      if (segment.startsWith("m_")) inventoryNames.add(segment);
    }
    const terminal = terminalEntityLeafOf(path);
    if (terminal !== undefined) inventoryNames.add(terminal);
  }
}
// 01.7-13 (D-01/D-22) — one `msg:<path>`-namespaced name per DISTINCT leaf
// path across every callback, mirroring `replayDescribe.ts`'s own minting
// exactly (a whole path is one name here — never decomposed into
// dot-segments the way an entity property path is).
for (const callback of Object.values(messageInventory.messages ?? {})) {
  for (const path of Object.keys(callback.fields ?? {})) {
    inventoryNames.add(`${MESSAGE_NAME_PREFIX}${path}`);
  }
}
// 01.7-14 — one `gameEvent:<name>`-namespaced name per DECLARED event,
// mirroring `replayDescribe.ts`'s own minting exactly (declared, not just
// observed, is the population — 364 names, of which 2 are observed).
for (const name of Object.keys(
  messageInventory.gameEvents?.declared.events ?? {},
)) {
  inventoryNames.add(`${GAME_EVENT_NAME_PREFIX}${name}`);
}

// D-16 — every acknowledgement row across every layer file, merged. A
// missing key (every fixture tree that predates D-16) reads as `[]`.
const acknowledgements: InventoryAcknowledgement[] = [
  ...(combatLogInventory.acknowledgements ?? []),
  ...(entityInventory.acknowledgements ?? []),
  ...(messageInventory.acknowledgements ?? []),
];

interface DescriptionsArtifact {
  fields: Record<string, DescriptionEntry>;
}
const descriptions = JSON.parse(
  readFileSync(descriptionsPath, "utf8"),
) as DescriptionsArtifact;

let coveredGroups: CoveredGroup[];
try {
  coveredGroups = parseCoverageLedgerJson(readFileSync(ledgerPath, "utf8"));
} catch (error) {
  fail((error as Error).message);
}

log(`covered groups: ${coveredGroups.length}`);
log(`acknowledgements in force: ${acknowledgements.length}`);

const report = auditMeanings({
  inventoryNames,
  descriptionFields: descriptions.fields,
  coveredGroups,
  acknowledgements,
});

if (jsonMode) {
  console.log(
    JSON.stringify({
      described: report.overallDescribedCount,
      undecidable: report.overallUndecidableCount,
      inventoryTotal: report.inventoryNameTotal,
      groups: report.byGroup,
    }),
  );
} else {
  for (const line of formatMeaningReport(report)) console.log(line);
}

if (
  report.forwardViolations.length > 0 ||
  report.ratchetViolations.length > 0 ||
  report.buildDriftViolations.length > 0
) {
  process.exit(1);
}
process.exit(0);
