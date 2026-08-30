import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { familiesOf } from "../corpus/entityFamilyCollapse";

/**
 * ```
 * pnpm replay:families
 * ```
 *
 * D-02's census: counts the UNIT OF MEASUREMENT (the family,
 * `apps/api/src/corpus/entityFamilyCollapse.ts`) per layer, with every count
 * printed as a PAIR with its denominator. **Zero vendor calls, writes
 * nothing** — reads the three generated inventory files off disk
 * (`docs/generated/replay-inventory-{combatlog,entities,messages}.json`) and
 * prints a report. This script is a reporting tool, not a gate: it always
 * exits 0, even when an input file is missing.
 *
 * **Why per-layer, not one combined number.** The three layers disagree on
 * what a "raw name" even is — a combat-log field name, an entity property
 * PATH (which the collapse rule actually applies to), a message leaf field
 * path, a game-event name — and D-02's rule is a no-op on two of them (no
 * combat-log field name or game-event name ever carries a per-instance
 * numeric index). Printing one merged total would hide that the collapse
 * only does work on the entity and message layers, which is itself a fact
 * worth stating rather than averaging away.
 *
 * **Why the entities layer's own replay population is printed beside the
 * combat log layer's.** The two layers are merged from different replay
 * counts (`observed.replays.length` on each layer file) — the entities
 * layer's full-signature capture is newer and far smaller. Every
 * entities-layer family verdict this phase produces rests on whichever
 * population is SMALLER, so the two counts are printed side by side rather
 * than one being silently assumed to cover the other.
 */

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { root: { type: "string" } },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");

console.log(`root ${repoRoot}`);

const combatLogPath = join(
  repoRoot,
  "docs/generated/replay-inventory-combatlog.json",
);
const entitiesPath = join(
  repoRoot,
  "docs/generated/replay-inventory-entities.json",
);
const messagesPath = join(
  repoRoot,
  "docs/generated/replay-inventory-messages.json",
);

/** Thousands-separated, matching `streamManifest.ts`'s `formatCoveragePair`. */
function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

/** Every count is a pair with its denominator (`.claude/rules/analysis-quality.md`). */
function pair(n: number, m: number): string {
  return `${fmt(n)} / ${fmt(m)}`;
}

// -------------------------------------------------------------- combatLog

interface CombatLogEntryRow {
  declared: boolean;
  observed: unknown;
  read: boolean;
}
interface CombatLogInventory {
  types: Record<string, CombatLogEntryRow>;
  fields: Record<string, CombatLogEntryRow>;
  observed: { replays: unknown[] };
}

function countTriple(rows: Record<string, CombatLogEntryRow>): {
  declared: number;
  observed: number;
  read: number;
  total: number;
} {
  const names = Object.keys(rows);
  let declared = 0;
  let observed = 0;
  let read = 0;
  for (const name of names) {
    const row = rows[name];
    if (row === undefined) continue;
    if (row.declared) declared++;
    if (row.observed !== null) observed++;
    if (row.read) read++;
  }
  return { declared, observed, read, total: names.length };
}

// ---------------------------------------------------------------- entities

interface EntityClassRow {
  signatureScope: "full" | "namesOnly";
  propertyNames: string[];
}
interface EntityInventory {
  classes: Record<string, EntityClassRow>;
  observed: { replays: unknown[] };
}

/** The 12 `signatureScope: "full"` classes, in the fixed order D-02 measured them. */
const FULL_SIGNATURE_CLASS_ORDER = [
  "CDOTAGamerulesProxy",
  "CDOTA_PlayerResource",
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
];

// ---------------------------------------------------------------- messages

interface MessageEntryRow {
  read: boolean;
  observed: unknown;
  fields?: Record<string, unknown>;
}
interface MessagesInventory {
  messages: Record<string, MessageEntryRow>;
  gameEvents: {
    declared: { events: Record<string, unknown> };
    observed: Record<string, unknown>;
    read: unknown[];
  };
  observed: { replays: unknown[] };
}

// -------------------------------------------------------------------- main

const rows: string[] = [];
rows.push(
  "| layer | raw names | families | collapse effect | replays merged | note |",
);
rows.push("| --- | --- | --- | --- | --- | --- |");

let combatLogReplaysMerged: number | null = null;

if (!existsSync(combatLogPath)) {
  console.log(
    `${combatLogPath} is missing — run \`pnpm replay:inventory\` first. ` +
      "combatLog rows skipped.",
  );
} else {
  const combatLog = JSON.parse(
    readFileSync(combatLogPath, "utf8"),
  ) as CombatLogInventory;
  combatLogReplaysMerged = combatLog.observed.replays.length;

  const fieldCounts = countTriple(combatLog.fields);
  const fieldNames = Object.keys(combatLog.fields);
  const fieldFamilies = familiesOf(fieldNames).size;
  rows.push(
    `| combatLog fields | ${pair(fieldCounts.observed, fieldCounts.total)} observed, ` +
      `${pair(fieldCounts.read, fieldCounts.total)} read | ` +
      `${pair(fieldFamilies, fieldCounts.total)} | ` +
      "no-op — no combat-log field name carries an index segment | " +
      `${fmt(combatLogReplaysMerged)} | — |`,
  );

  const typeCounts = countTriple(combatLog.types);
  rows.push(
    `| combatLog types | ${pair(typeCounts.observed, typeCounts.total)} observed, ` +
      `${pair(typeCounts.read, typeCounts.total)} read | n/a | ` +
      "n/a — type names, not property paths; no per-instance index applies | " +
      `${fmt(combatLogReplaysMerged)} | shares the combatLog replay population above |`,
  );
}

let entitiesReplaysMerged: number | null = null;
let entitiesBreakdown: string[] = [];
const inheritLines: string[] = [];

if (!existsSync(entitiesPath)) {
  console.log(
    `${entitiesPath} is missing — run \`pnpm replay:inventory\` first. ` +
      "entities rows skipped.",
  );
} else {
  const entities = JSON.parse(
    readFileSync(entitiesPath, "utf8"),
  ) as EntityInventory;
  entitiesReplaysMerged = entities.observed.replays.length;

  const classNames = Object.keys(entities.classes);
  const fullNames = classNames.filter(
    (name) => entities.classes[name]?.signatureScope === "full",
  );
  const namesOnlyNames = classNames.filter(
    (name) => entities.classes[name]?.signatureScope !== "full",
  );

  function unionOf(names: readonly string[]): string[] {
    const union = new Set<string>();
    for (const className of names) {
      for (const property of entities.classes[className]?.propertyNames ?? []) {
        union.add(property);
      }
    }
    return [...union];
  }

  const fullUnion = unionOf(fullNames);
  const allUnion = unionOf(classNames);
  const namesOnlyUnion = unionOf(namesOnlyNames);

  const fullFamilies = familiesOf(fullUnion);
  const allFamilies = familiesOf(allUnion);

  rows.push(
    `| entities (signatureScope: full, ${fmt(fullNames.length)} classes) | ` +
      `${fmt(fullUnion.length)} | ${pair(fullFamilies.size, fullUnion.length)} | ` +
      `${fmt(fullUnion.length)} raw names collapse to ${fmt(fullFamilies.size)} families | ` +
      `${fmt(entitiesReplaysMerged)} | per-class breakdown below |`,
  );

  const fullUnionSet = new Set(fullUnion);
  let onlyInNamesOnly = 0;
  for (const [, members] of allFamilies) {
    if (!members.some((member) => fullUnionSet.has(member))) onlyInNamesOnly++;
  }

  rows.push(
    `| entities (all ${fmt(classNames.length)} classes) | ` +
      `${fmt(allUnion.length)} | ${pair(allFamilies.size, allUnion.length)} | ` +
      `${fmt(allUnion.length)} raw names collapse to ${fmt(allFamilies.size)} families | ` +
      `${fmt(entitiesReplaysMerged)} | ` +
      `${pair(onlyInNamesOnly, allFamilies.size)} families exist ONLY in namesOnly classes ` +
      `(no per-property detail banked); namesOnly union is ${fmt(namesOnlyUnion.length)} raw names |`,
  );

  entitiesBreakdown = FULL_SIGNATURE_CLASS_ORDER.filter(
    (name) => entities.classes[name] !== undefined,
  ).map((name) => {
    const props = entities.classes[name]?.propertyNames ?? [];
    const families = familiesOf(props).size;
    return `  - ${name}: ${pair(props.length, families)} (raw / families)`;
  });

  if (combatLogReplaysMerged !== null) {
    inheritLines.push(
      `entities layer replays merged: ${fmt(entitiesReplaysMerged)} — ` +
        `combatLog layer's own replays merged: ${fmt(combatLogReplaysMerged)}. ` +
        "The two populations differ, and every entity-layer family verdict " +
        "rests on the smaller one.",
    );
  }
}

let messagesReplaysMerged: number | null = null;

if (!existsSync(messagesPath)) {
  console.log(
    `${messagesPath} is missing — run \`pnpm replay:inventory\` first. ` +
      "messages/gameEvents rows skipped.",
  );
} else {
  const messages = JSON.parse(
    readFileSync(messagesPath, "utf8"),
  ) as MessagesInventory;
  messagesReplaysMerged = messages.observed.replays.length;

  const allLeafPaths = new Set<string>();
  for (const entry of Object.values(messages.messages)) {
    for (const path of Object.keys(entry.fields ?? {})) allLeafPaths.add(path);
  }
  const leafArray = [...allLeafPaths];
  const leafFamilies = familiesOf(leafArray);

  const combatLogEntryFields = new Set(
    Object.keys(messages.messages.OnCMsgDOTACombatLogEntry?.fields ?? {}),
  );
  const inheritedCount = leafArray.filter((name) =>
    combatLogEntryFields.has(name),
  ).length;
  const remainder = leafArray.length - inheritedCount;

  rows.push(
    `| messages | ${fmt(leafArray.length)} | ${pair(leafFamilies.size, leafArray.length)} | ` +
      `no-op, measured not assumed (${pair(leafFamilies.size, leafArray.length)}) | ` +
      `${fmt(messagesReplaysMerged)} | non-inherited remainder ${fmt(remainder)} — see below |`,
  );

  inheritLines.push(
    `${fmt(inheritedCount)} leaf paths under OnCMsgDOTACombatLogEntry are combat-log field ` +
      "names and therefore inherit that layer's verdicts.",
  );
  inheritLines.push(
    `The remainder — ${pair(remainder, leafArray.length)} — is the number every ` +
      "message-layer task in this phase is sized on.",
  );

  const gameEventsDeclared = Object.keys(
    messages.gameEvents.declared.events,
  ).length;
  const gameEventsObserved = Object.keys(messages.gameEvents.observed).length;
  const gameEventsRead = messages.gameEvents.read.length;
  rows.push(
    `| gameEvents | ${pair(gameEventsObserved, gameEventsDeclared)} observed, ` +
      `${pair(gameEventsRead, gameEventsDeclared)} read | n/a | ` +
      "n/a — event names, not per-instance property paths | " +
      `${fmt(messagesReplaysMerged)} | shares the messages replay population above |`,
  );
}

for (const line of rows) console.log(line);

if (entitiesBreakdown.length > 0) {
  console.log("\nPer-class breakdown (signatureScope: full):");
  for (const line of entitiesBreakdown) console.log(line);
}

if (inheritLines.length > 0) {
  console.log("");
  for (const line of inheritLines) console.log(line);
}

process.exit(0);
